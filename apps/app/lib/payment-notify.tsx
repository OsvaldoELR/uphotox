import "server-only";

import { createAdminClient } from "@repo/database/admin";
import { PaymentReceivedTemplate } from "@repo/email/templates/payment-received";
import { PaymentRequestTemplate } from "@repo/email/templates/payment-request";
import { log } from "@repo/observability/log";
import { brandAssetUrl } from "./brand-assets";
import { isEmailEnabled, sendEmail } from "./email";
import { appUrl, loadCardMoney, paymentUrl } from "./payment-requests";
import { formatMoney } from "./payments";
import { whatsappUrl } from "./whatsapp";

// Pagos, phase 5b: the link by email (the studio presses «Enviar por
// correo»; WhatsApp is a wa.me link the member opens) and «Pago recibido»
// to the team. Read with the service role after the caller's checks.

const NAME_SPLIT = /\s+/;

const firstName = (fullName: string) =>
  fullName.trim().split(NAME_SPLIT)[0] ?? "";

/** «Pagar $100» to the client. Each press within an hour sends once. */
export const emailPaymentLink = async (
  paymentId: number
): Promise<"sent" | "disabled" | "no-email" | "failed"> => {
  const admin = createAdminClient();
  const { data: payment } = await admin
    .from("payments")
    .select(
      "id, studio_id, card_id, token, status, description, amount_cents, client:clients!payments_client_id_studio_id_fkey(full_name, email), studio:studios(name, whatsapp, brand_logo_path, owner:profiles!studios_owner_id_fkey(email))"
    )
    .eq("id", paymentId)
    .maybeSingle();

  if (!(payment?.studio && payment.token && payment.status === "pending")) {
    return "failed";
  }

  const client = payment.client;

  if (!client?.email) {
    return "no-email";
  }

  if (!isEmailEnabled()) {
    return "disabled";
  }

  const { studio } = payment;
  const amount = formatMoney(payment.amount_cents);
  const result = await sendEmail({
    fromName: studio.name,
    to: client.email,
    replyTo: studio.owner?.email,
    subject: `${payment.description}: ${amount} · ${studio.name}`,
    idempotencyKey: `payment-request/${payment.id}/${new Date().toISOString().slice(0, 13)}`,
    react: (
      <PaymentRequestTemplate
        amount={amount}
        clientName={firstName(client.full_name)}
        description={payment.description}
        logoUrl={brandAssetUrl(studio.brand_logo_path)}
        payUrl={paymentUrl(payment.token)}
        studioName={studio.name}
        whatsappUrl={
          studio.whatsapp
            ? whatsappUrl(
                studio.whatsapp,
                `Hola ${studio.name}, soy ${client.full_name}. Te escribo por el pago «${payment.description}».`
              )
            : null
        }
      />
    ),
  });

  if (payment.card_id && result.status !== "disabled") {
    const recipient = `Cliente ${client.email}`;
    await admin.from("card_events").insert({
      studio_id: payment.studio_id,
      card_id: payment.card_id,
      kind: result.status === "sent" ? "email_sent" : "email_failed",
      detail:
        result.status === "sent"
          ? `${recipient}: ${payment.description}`.slice(0, 500)
          : `${recipient}: ${result.message}`.slice(0, 500),
    });
  }

  if (result.status === "sent") {
    await admin
      .from("payments")
      .update({ emailed_at: new Date().toISOString() })
      .eq("id", payment.id);
    return "sent";
  }

  return result.status === "disabled" ? "disabled" : "failed";
};

/** «Pago recibido» to the owner and the card's assignee. */
export const notifyPaymentReceived = async (paymentId: number) => {
  if (!isEmailEnabled()) {
    return;
  }

  try {
    const admin = createAdminClient();
    const { data: payment } = await admin
      .from("payments")
      .select(
        "id, card_id, amount_cents, description, client:clients!payments_client_id_studio_id_fkey(full_name), studio:studios(name, owner:profiles!studios_owner_id_fkey(id, email))"
      )
      .eq("id", paymentId)
      .maybeSingle();

    if (!(payment?.studio && payment.card_id)) {
      return;
    }

    const money = await loadCardMoney(admin, payment.card_id);

    if (!money) {
      return;
    }

    const { card, balance } = money;
    const { data: assignee } = card.assigned_to
      ? await admin
          .from("profiles")
          .select("id, email")
          .eq("id", card.assigned_to)
          .maybeSingle()
      : { data: null };
    let left: string | null = null;

    if (balance.dueCents !== null) {
      left =
        balance.dueCents === 0
          ? "Pagado del todo"
          : `Falta ${formatMoney(balance.dueCents)}`;
    }

    const seen = new Set<string>();

    for (const person of [payment.studio.owner, assignee]) {
      if (!person?.email || seen.has(person.id)) {
        continue;
      }

      seen.add(person.id);
      await sendEmail({
        fromName: "Uphotox",
        to: person.email,
        subject: `Pago recibido: ${formatMoney(payment.amount_cents)} · ${card.title}`,
        idempotencyKey: `payment-received/${payment.id}/${person.id}`,
        react: (
          <PaymentReceivedTemplate
            amount={formatMoney(payment.amount_cents)}
            cardTitle={card.title}
            cardUrl={`${appUrl()}/tableros/${card.board_id}?tarjeta=${card.id}`}
            clientName={payment.client?.full_name ?? "Tu cliente"}
            description={payment.description}
            left={left}
            studioName={payment.studio.name}
          />
        ),
      });
    }
  } catch (error) {
    log.error("payments: could not notify the team", {
      payment: paymentId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
