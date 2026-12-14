import { createAdminClient } from "@repo/database/admin";
import { log } from "@repo/observability/log";
import type Stripe from "stripe";
import { env } from "@/env";
import { getStripe, syncSubscription } from "@/lib/stripe";

// Stripe events of Uphotox's subscriptions (public in proxy.ts; the
// signature is the gate). Every subscription event re-reads the
// subscription from Stripe (syncSubscription), so order and repeats don't
// matter. Risk events are logged for the platform to act on.

const SUBSCRIPTION_EVENTS = new Set([
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
]);

const RISK_EVENTS = new Set([
  "charge.dispute.created",
  "charge.refunded",
  "radar.early_fraud_warning.created",
]);

const idOf = (value: string | { id: string } | null | undefined) =>
  typeof value === "string" ? value : (value?.id ?? null);

/** The subscription an event is about, if any. */
const subscriptionOf = (event: Stripe.Event): string | null => {
  const object = event.data.object as unknown as Record<string, unknown>;

  if (SUBSCRIPTION_EVENTS.has(event.type)) {
    return (object.id as string) ?? null;
  }

  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    const session = event.data.object as Stripe.Checkout.Session;
    return session.mode === "subscription" ? idOf(session.subscription) : null;
  }

  if (
    event.type === "invoice.paid" ||
    event.type === "invoice.payment_failed"
  ) {
    const invoice = event.data.object as Stripe.Invoice;
    return idOf(invoice.parent?.subscription_details?.subscription);
  }

  return null;
};

export const POST = async (request: Request) => {
  const stripe = getStripe();

  if (!(stripe && env.STRIPE_WEBHOOK_SECRET)) {
    return new Response("Stripe no está configurado", { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  const body = await request.text();
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature ?? "",
      env.STRIPE_WEBHOOK_SECRET
    );
  } catch {
    return new Response("Firma no válida", { status: 400 });
  }

  if (RISK_EVENTS.has(event.type)) {
    const object = event.data.object as unknown as Record<string, unknown>;
    log.warn("Stripe: risk event on a subscription payment", {
      type: event.type,
      id: event.id,
      customer: object.customer ?? null,
    });
    return Response.json({ received: true });
  }

  const subscription = subscriptionOf(event);

  if (subscription) {
    try {
      await syncSubscription(createAdminClient(), subscription);
    } catch (error) {
      log.error("Stripe: could not sync a subscription", {
        event: event.id,
        error: String(error),
      });
      // Stripe retries the event.
      return new Response("No se pudo guardar", { status: 500 });
    }
  }

  return Response.json({ received: true });
};
