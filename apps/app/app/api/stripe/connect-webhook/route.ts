import { createAdminClient } from "@repo/database/admin";
import { log } from "@repo/observability/log";
import { after } from "next/server";
import type Stripe from "stripe";
import { env } from "@/env";
import { notifyPaymentReceived } from "@/lib/payment-notify";
import {
  applyCheckoutSession,
  applyDispute,
  applyRefund,
} from "@/lib/payment-requests";
import { getStripe } from "@/lib/stripe";
import { syncPaymentsStatus } from "@/lib/stripe-connect";

// Events on the studios' own Stripe accounts (docs/plan-pagos.md §6): the
// payments of their clients. Its own endpoint and secret, apart from the
// subscription webhook; public in proxy.ts, the signature is the gate.
// Each event is applied once (stripe_events), and every change is also
// safe to apply twice (rows move only from the state they were in).

export const POST = async (request: Request) => {
  const stripe = getStripe();

  if (!(stripe && env.STRIPE_CONNECT_WEBHOOK_SECRET)) {
    return new Response("Stripe no está configurado", { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  const body = await request.text();
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature ?? "",
      env.STRIPE_CONNECT_WEBHOOK_SECRET
    );
  } catch {
    return new Response("Firma no válida", { status: 400 });
  }

  const account = event.account;

  if (!account) {
    return Response.json({ received: true, ignored: "no account" });
  }

  const admin = createAdminClient();
  const { data: seen } = await admin
    .from("stripe_events")
    .select("id")
    .eq("id", event.id)
    .maybeSingle();

  if (seen) {
    return Response.json({ received: true, repeated: true });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const paid = await applyCheckoutSession(event.data.object, account);

        if (paid) {
          after(() => notifyPaymentReceived(paid));
        }
        break;
      }
      case "charge.refunded":
        await applyRefund(event.data.object, account);
        break;
      case "charge.dispute.created":
      case "charge.dispute.closed":
      case "charge.dispute.funds_reinstated":
      case "charge.dispute.funds_withdrawn":
        await applyDispute(event.data.object, account);
        break;
      case "account.updated": {
        const { data: studio } = await admin
          .from("studios")
          .select("id")
          .eq("stripe_account_id", account)
          .maybeSingle();

        if (studio) {
          await syncPaymentsStatus(admin, studio.id, account);
        }
        break;
      }
      default:
        break;
    }
  } catch (error) {
    log.error("connect: could not apply an event", {
      event: event.id,
      type: event.type,
      error: error instanceof Error ? error.message : String(error),
    });
    // Stripe retries the event.
    return new Response("No se pudo guardar", { status: 500 });
  }

  await admin
    .from("stripe_events")
    .upsert(
      { id: event.id, type: event.type, account },
      { onConflict: "id", ignoreDuplicates: true }
    );

  return Response.json({ received: true });
};
