import "server-only";

import { createAdminClient } from "@repo/database/admin";
import { BookingConfirmedTemplate } from "@repo/email/templates/booking-confirmed";
import { PaymentReceivedTemplate } from "@repo/email/templates/payment-received";
import { PaymentRequestTemplate } from "@repo/email/templates/payment-request";
import { log } from "@repo/observability/log";
import { depositReminderDue, holdState, momentText } from "./booking-deposit";
import { brandAssetUrl } from "./brand-assets";
import { dailyReaches } from "./daily-reach";
import { safeTimeZone } from "./dates";
import { isEmailEnabled, sendEmail } from "./email";
import {
  appUrl,
  loadCardMoney,
  paymentUrl,
  type ReceivedPayment,
  studioFormOf,
} from "./payment-requests";
import { formatMoney } from "./payments";
import { moduleAvailable } from "./permissions";
import { whatsappUrl } from "./whatsapp";

// Pagos, phase 5b: the link by email (the studio presses «Enviar por
// correo»; WhatsApp is a wa.me link the member opens) and «Pago recibido»
// to the team. Read with the service role after the caller's checks.

const NAME_SPLIT = /\s+/;

const firstName = (fullName: string) =>
  fullName.trim().split(NAME_SPLIT)[0] ?? "";

type Admin = ReturnType<typeof createAdminClient>;

/** What a waiting booking's email says: its time, until when, the policy. */
const bookingDetails = async (
  admin: Admin,
  payment: {
    readonly card: {
      readonly hold_until: string | null;
      readonly session_at: string | null;
    } | null;
    readonly studio_id: number;
  },
  timeZone: string,
  reminder: boolean
) => {
  const hold = payment.card?.hold_until;

  if (!(hold && holdState(hold, Date.now()) === "held")) {
    return null;
  }

  const form = await studioFormOf(admin, payment.studio_id);
  return {
    heldUntil: momentText(hold, timeZone),
    policy: form?.deposit_policy ?? null,
    reminder,
    when: payment.card?.session_at
      ? momentText(payment.card.session_at, timeZone)
      : null,
  };
};

const subjectOf = (
  booking: { readonly reminder: boolean } | null,
  description: string,
  amount: string
) => {
  if (!booking) {
    return `${description}: ${amount}`;
  }

  return booking.reminder
    ? `Tu fecha sigue guardada: falta el depósito de ${amount}`
    : `Asegura tu fecha con el depósito de ${amount}`;
};

/**
 * The link to the client: asked from the card (each press within an hour
 * sends once), right after booking, or the reminder of an unpaid deposit.
 */
export const emailPaymentLink = async (
  paymentId: number,
  reason: "asked" | "booking" | "reminder" = "asked"
): Promise<"sent" | "disabled" | "no-email" | "failed"> => {
  const admin = createAdminClient();
  const { data: payment } = await admin
    .from("payments")
    .select(
      "id, studio_id, card_id, token, status, description, amount_cents, client:clients!payments_client_id_studio_id_fkey(full_name, email), card:cards!payments_card_id_studio_id_fkey(session_at, hold_until), studio:studios(name, whatsapp, timezone, brand_logo_path, owner:profiles!studios_owner_id_fkey(email))"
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
  const booking = await bookingDetails(
    admin,
    payment,
    safeTimeZone(studio.timezone),
    reason === "reminder"
  );
  const result = await sendEmail({
    fromName: studio.name,
    to: client.email,
    replyTo: studio.owner?.email,
    subject: `${subjectOf(booking, payment.description, amount)} · ${studio.name}`,
    idempotencyKey: `payment-request/${payment.id}/${reason === "asked" ? new Date().toISOString().slice(0, 13) : reason}`,
    react: (
      <PaymentRequestTemplate
        amount={amount}
        booking={booking}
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

/** «Reserva confirmada» to the client whose deposit has just come in. */
export const emailBookingConfirmed = async (cardId: number) => {
  if (!isEmailEnabled()) {
    return;
  }

  try {
    const admin = createAdminClient();
    const { data: card } = await admin
      .from("cards")
      .select(
        "id, studio_id, title, session_at, client:clients(full_name, email), studio:studios(name, whatsapp, timezone, brand_logo_path, owner:profiles!studios_owner_id_fkey(email))"
      )
      .eq("id", cardId)
      .maybeSingle();
    const client = card?.client;

    if (!(card?.studio && client?.email)) {
      return;
    }

    const { studio } = card;
    const form = await studioFormOf(admin, card.studio_id);
    const result = await sendEmail({
      fromName: studio.name,
      to: client.email,
      replyTo: studio.owner?.email,
      subject: `Tu reserva está confirmada · ${studio.name}`,
      idempotencyKey: `booking-confirmed/${card.id}`,
      react: (
        <BookingConfirmedTemplate
          clientName={firstName(client.full_name)}
          logoUrl={brandAssetUrl(studio.brand_logo_path)}
          policy={form?.deposit_policy}
          sessionTitle={card.title}
          studioName={studio.name}
          whatsappUrl={
            studio.whatsapp
              ? whatsappUrl(
                  studio.whatsapp,
                  `Hola ${studio.name}, soy ${client.full_name}. Te escribo por mi reserva de «${card.title}».`
                )
              : null
          }
          when={
            card.session_at
              ? momentText(card.session_at, safeTimeZone(studio.timezone))
              : null
          }
        />
      ),
    });

    if (result.status !== "disabled") {
      const recipient = `Cliente ${client.email}`;
      await admin.from("card_events").insert({
        studio_id: card.studio_id,
        card_id: card.id,
        kind: result.status === "sent" ? "email_sent" : "email_failed",
        detail:
          result.status === "sent"
            ? `${recipient}: reserva confirmada`
            : `${recipient}: ${result.message}`.slice(0, 500),
      });
    }
  } catch (error) {
    log.error("payments: could not confirm the booking by email", {
      card: cardId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
};

const MAX_REMINDERS = 200;

/**
 * Daily (campaigns cron, in the morning): once to each client whose booking
 * still waits for its deposit and has time left, if the studio wants it.
 */
export const sendDepositReminders = async (admin: Admin, now = new Date()) => {
  if (!isEmailEnabled()) {
    return 0;
  }

  const { data, error } = await admin
    .from("payments")
    .select(
      "id, studio_id, created_at, reminded_at, card:cards!payments_card_id_studio_id_fkey!inner(hold_until), client:clients!payments_client_id_studio_id_fkey!inner(email), studio:studios(modules, suspended_at, billing_status, trial_ends_at, current_period_end, owner:profiles!studios_owner_id_fkey(email))"
    )
    .eq("status", "pending")
    .eq("method", "stripe")
    .eq("kind", "deposit")
    .is("reminded_at", null)
    .gt("card.hold_until", now.toISOString())
    .not("client.email", "is", null)
    .order("created_at")
    .limit(MAX_REMINDERS);

  if (error) {
    throw new Error(`Could not read deposits to remind: ${error.message}`);
  }

  let sent = 0;

  for (const payment of data) {
    if (
      !(
        moduleAvailable(payment.studio, "payments", "public") &&
        dailyReaches(payment.studio?.owner?.email)
      )
    ) {
      continue;
    }

    const form = await studioFormOf(admin, payment.studio_id);
    const due = depositReminderDue(
      {
        createdAt: payment.created_at,
        holdUntil: payment.card.hold_until,
        remindedAt: payment.reminded_at,
        wanted: form?.deposit_reminder ?? false,
      },
      now.getTime()
    );

    if (!due) {
      continue;
    }

    // Marked first: a run cut short never writes to them twice.
    const { data: claimed } = await admin
      .from("payments")
      .update({ reminded_at: now.toISOString() })
      .eq("id", payment.id)
      .eq("status", "pending")
      .is("reminded_at", null)
      .select("id");

    if (
      claimed?.length &&
      (await emailPaymentLink(payment.id, "reminder")) === "sent"
    ) {
      sent += 1;
    }
  }

  return sent;
};

/** Everyone who should know that a payment came in. */
export const afterPayment = async (received: ReceivedPayment) => {
  await Promise.all([
    notifyPaymentReceived(received.id),
    received.confirmedCard
      ? emailBookingConfirmed(received.confirmedCard)
      : null,
  ]);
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
