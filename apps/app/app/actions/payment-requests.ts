"use server";

import { createAdminClient } from "@repo/database/admin";
import { createClient } from "@repo/database/server";
import { log } from "@repo/observability/log";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { zonedTimeToIso } from "@/lib/dates";
import { emailBookingConfirmed, emailPaymentLink } from "@/lib/payment-notify";
import {
  cancelRequest,
  cardDepositCents,
  confirmHeldCard,
  loadCardMoney,
  newPaymentToken,
  paymentUrl,
  toLine,
} from "@/lib/payment-requests";
import {
  type CardBalance,
  cleanPaymentMethods,
  MAX_PAYMENT_CENTS,
  MIN_PAYMENT_CENTS,
  type PaymentKind,
  type PaymentStatus,
  paymentDescription,
  requestOptions,
} from "@/lib/payments";
import { getStripe } from "@/lib/stripe";
import { syncPaymentsStatus } from "@/lib/stripe-connect";
import { getStudioContext } from "@/lib/studio";
import { clientWhatsappDigits } from "@/lib/whatsapp";

// The card's «Pagos» block (docs/plan-pagos.md, phase 5b). Seeing it needs
// payments.view (or .manage); asking and writing down, payments.manage. The
// card is read through RLS first (a member who cannot see it gets nothing).
// Stripe requests are written with the admin client after those checks;
// payments made outside Uphotox go through RLS.

const OFF = "Los cobros no están activados para tu estudio.";
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SPACES = /\s+/g;

const paymentsContext = async (manage: boolean) => {
  const context = await getStudioContext();

  if (
    !(
      context &&
      !context.studio.paused &&
      context.studio.billing.open &&
      context.studio.modules.includes("payments")
    )
  ) {
    return null;
  }

  const allowed = manage
    ? context.can("payments.manage")
    : context.can("payments.view") || context.can("payments.manage");
  return allowed ? context : null;
};

export interface CardPayment {
  readonly amountCents: number;
  readonly createdAt: string;
  readonly description: string;
  readonly emailedAt: string | null;
  readonly id: number;
  readonly kind: PaymentKind;
  readonly method: "stripe" | "offline";
  readonly methodLabel: string | null;
  readonly note: string | null;
  readonly paidAt: string | null;
  readonly refundedCents: number;
  readonly status: PaymentStatus;
  /** /pagar/<token> while it can be paid. */
  readonly url: string | null;
}

export interface CardPaymentsData {
  readonly balance: CardBalance;
  readonly canManage: boolean;
  /** The studio has its Stripe account (asking checks it can charge). */
  readonly cardReady: boolean;
  readonly client: {
    readonly email: string | null;
    readonly name: string | null;
    /** wa.me digits, or null without a phone with country code. */
    readonly whatsapp: string | null;
  };
  /** «Apuntar un pago» and its ways (Ajustes → Pagos). */
  readonly methods: readonly string[];
  readonly offline: boolean;
  readonly options: ReturnType<typeof requestOptions>;
  readonly payments: readonly CardPayment[];
  readonly sessionType: string | null;
  readonly studioName: string;
}

const STUDIO_SELECT =
  "name, stripe_account_id, payments_status, offline_payments, payment_methods, deposit_mode, deposit_amount";

const loadStudio = async (studioId: number) => {
  const { data } = await (await createClient())
    .from("studios")
    .select(STUDIO_SELECT)
    .eq("id", studioId)
    .single();
  return data;
};

/** Everything the card's block shows. Null without access. */
export const getCardPayments = async (
  cardId: number
): Promise<CardPaymentsData | null> => {
  const context = await paymentsContext(false);

  if (!(context && Number.isSafeInteger(cardId))) {
    return null;
  }

  const supabase = await createClient();
  const [money, studio] = await Promise.all([
    loadCardMoney(supabase, cardId),
    loadStudio(context.studio.id),
  ]);

  if (!(money && studio)) {
    return null;
  }

  const { card, balance, payments, totalCents } = money;
  const lines = payments.map(toLine);

  return {
    balance,
    canManage: context.can("payments.manage"),
    cardReady: Boolean(studio.stripe_account_id),
    client: {
      name: card.client?.full_name ?? null,
      email: card.client?.email ?? null,
      whatsapp: clientWhatsappDigits(card.client?.phone),
    },
    methods: studio.payment_methods,
    offline: studio.offline_payments,
    options: requestOptions({
      balance,
      depositCents: cardDepositCents(studio, card.session_type, totalCents),
      payments: lines,
    }),
    payments: payments.map((row) => ({
      id: row.id,
      kind: row.kind as PaymentKind,
      description: row.description,
      amountCents: row.amount_cents,
      method: row.method as "stripe" | "offline",
      methodLabel: row.method_label,
      status: row.status as PaymentStatus,
      paidAt: row.paid_at,
      refundedCents: row.refunded_cents,
      createdAt: row.created_at,
      emailedAt: row.emailed_at,
      note: row.note,
      url: row.token && row.status === "pending" ? paymentUrl(row.token) : null,
    })),
    sessionType: card.session_type?.name ?? null,
    studioName: studio.name,
  };
};

const revalidate = (boardId: number | null) => {
  if (boardId) {
    revalidatePath(`/tableros/${boardId}`);
  }

  revalidatePath("/clientes/[clientId]", "page");
};

/** «Pedir un pago»: a link for the deposit, the rest or another amount. */
export const requestPayment = async (input: {
  readonly amountCents?: number;
  readonly cardId: number;
  readonly description?: string;
  readonly kind: "deposit" | "balance" | "other";
}): Promise<{ id: number; url: string } | { error: string }> => {
  const context = await paymentsContext(true);

  if (!context) {
    return { error: OFF };
  }

  const supabase = await createClient();
  const [money, studio] = await Promise.all([
    loadCardMoney(supabase, input.cardId),
    loadStudio(context.studio.id),
  ]);

  if (!(money && studio)) {
    return { error: "No se encontró la tarjeta." };
  }

  if (!studio.stripe_account_id) {
    return {
      error: "Primero activa los cobros con tarjeta en Ajustes → Pagos.",
    };
  }

  const admin = createAdminClient();

  if (studio.payments_status !== "active" && getStripe()) {
    const { status } = await syncPaymentsStatus(
      admin,
      context.studio.id,
      studio.stripe_account_id
    );

    if (status !== "active") {
      return {
        error:
          "Stripe todavía no te deja cobrar: termina el alta en Ajustes → Pagos.",
      };
    }
  }

  const { card, balance, payments, totalCents } = money;
  // The deposit and the rest are worked out here, never taken from the
  // browser; «Otra cantidad» is what the member typed.
  const option = requestOptions({
    balance,
    depositCents: cardDepositCents(studio, card.session_type, totalCents),
    payments: payments.map(toLine),
  }).find((entry) => entry.kind === input.kind);
  const amountCents = option?.amountCents ?? input.amountCents ?? null;

  if (!option) {
    return { error: "Ese pago ya no se puede pedir. Recarga la tarjeta." };
  }

  if (
    !(
      amountCents &&
      Number.isSafeInteger(amountCents) &&
      amountCents >= MIN_PAYMENT_CENTS &&
      amountCents <= MAX_PAYMENT_CENTS
    )
  ) {
    return { error: "Escribe una cantidad de al menos $0.50." };
  }

  const description =
    input.description?.replace(SPACES, " ").trim().slice(0, 200) ||
    paymentDescription(input.kind, card.session_type?.name ?? null);
  const token = newPaymentToken();
  const { data, error } = await admin
    .from("payments")
    .insert({
      studio_id: context.studio.id,
      card_id: card.id,
      client_id: card.client_id,
      kind: input.kind,
      description,
      amount_cents: amountCents,
      method: "stripe",
      status: "pending",
      token,
      created_by: context.userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    log.error("payments: could not create a request", {
      card: card.id,
      error: error?.message,
    });
    return { error: "No se pudo crear el enlace de pago." };
  }

  await admin.from("card_events").insert({
    studio_id: context.studio.id,
    card_id: card.id,
    actor_id: context.userId,
    kind: "payment_requested",
    detail: description.slice(0, 500),
  });

  revalidate(card.board_id);
  return { id: data.id, url: paymentUrl(token) };
};

/** The payment as the member can see it (RLS), or null. */
const visiblePayment = async (paymentId: number) => {
  if (!Number.isSafeInteger(paymentId)) {
    return null;
  }

  const { data } = await (await createClient())
    .from("payments")
    .select(
      "id, card_id, method, status, checkout_session_id, card:cards!payments_card_id_studio_id_fkey(board_id)"
    )
    .eq("id", paymentId)
    .maybeSingle();
  return data;
};

/** «Enviar por correo»: the link to the client's email. */
export const emailPaymentRequest = async (
  paymentId: number
): Promise<{ ok: true } | { error: string }> => {
  const context = await paymentsContext(true);
  const payment = context ? await visiblePayment(paymentId) : null;

  if (
    !(payment && payment.method === "stripe" && payment.status === "pending")
  ) {
    return { error: "Ese pago ya no está pendiente." };
  }

  const result = await emailPaymentLink(payment.id);

  switch (result) {
    case "sent":
      revalidate(payment.card?.board_id ?? null);
      return { ok: true };
    case "no-email":
      return { error: "El cliente no tiene correo. Mándalo por WhatsApp." };
    case "disabled":
      return { error: "El correo no está configurado todavía." };
    default:
      return { error: "No se pudo enviar el correo. Inténtalo otra vez." };
  }
};

/** «Cancelar»: the link stops working (its Stripe page is closed too). */
export const cancelPaymentRequest = async (
  paymentId: number
): Promise<{ ok: true } | { error: string }> => {
  const context = await paymentsContext(true);
  const payment = context ? await visiblePayment(paymentId) : null;

  if (
    !(payment && payment.method === "stripe" && payment.status === "pending")
  ) {
    return { error: "Ese pago ya no está pendiente." };
  }

  const studio = await loadStudio(context?.studio.id ?? 0);

  if (
    !(await cancelRequest(
      createAdminClient(),
      payment,
      studio?.stripe_account_id ?? null
    ))
  ) {
    return { error: "Ese pago ya no está pendiente." };
  }

  revalidate(payment.card?.board_id ?? null);
  return { ok: true };
};

/** «Apuntar un pago»: money the studio got outside Uphotox. */
export const recordPayment = async (input: {
  readonly amountCents: number;
  readonly cardId: number;
  readonly kind: PaymentKind;
  readonly method: string;
  readonly note?: string;
  /** YYYY-MM-DD in the studio's zone. */
  readonly paidOn: string;
}): Promise<{ ok: true } | { error: string }> => {
  const context = await paymentsContext(true);

  if (!context) {
    return { error: OFF };
  }

  const supabase = await createClient();
  const [money, studio] = await Promise.all([
    loadCardMoney(supabase, input.cardId),
    loadStudio(context.studio.id),
  ]);

  if (!(money && studio)) {
    return { error: "No se encontró la tarjeta." };
  }

  if (!studio.offline_payments) {
    return { error: "Apuntar pagos está apagado en Ajustes → Pagos." };
  }

  const [label] = cleanPaymentMethods([input.method]);
  const known = studio.payment_methods.find(
    (method) =>
      method.toLocaleLowerCase("es") === label?.toLocaleLowerCase("es")
  );

  if (!known) {
    return { error: "Elige cómo te pagó." };
  }

  if (
    !(
      Number.isSafeInteger(input.amountCents) &&
      input.amountCents >= MIN_PAYMENT_CENTS &&
      input.amountCents <= MAX_PAYMENT_CENTS
    )
  ) {
    return { error: "Escribe una cantidad de al menos $0.50." };
  }

  const paidAt = DATE.test(input.paidOn)
    ? zonedTimeToIso(`${input.paidOn}T12:00`, context.studio.timeZone)
    : null;

  if (!paidAt || new Date(paidAt).getTime() > Date.now() + 86_400_000) {
    return { error: "Elige el día en que te pagó." };
  }

  const kind: PaymentKind = ["deposit", "balance", "other"].includes(input.kind)
    ? input.kind
    : "other";
  const description = paymentDescription(
    kind,
    money.card.session_type?.name ?? null
  );
  const { error } = await supabase.from("payments").insert({
    studio_id: context.studio.id,
    card_id: money.card.id,
    client_id: money.card.client_id,
    kind,
    description,
    amount_cents: input.amountCents,
    method: "offline",
    method_label: known,
    status: "paid",
    paid_at: paidAt,
    note: input.note?.trim().slice(0, 500) || null,
  });

  if (error) {
    log.error("payments: could not write down a payment", {
      card: money.card.id,
      error: error.message,
    });
    return { error: "No se pudo apuntar el pago." };
  }

  const admin = createAdminClient();
  await admin.from("card_events").insert({
    studio_id: context.studio.id,
    card_id: money.card.id,
    actor_id: context.userId,
    kind: "payment_received",
    detail: `${known} · ${description}`.slice(0, 500),
  });

  // A booking waiting for its deposit: paid another way, so it is firm and
  // its link must not take the money again.
  if (await confirmHeldCard(admin, money.card.id)) {
    const { data: asked } = await admin
      .from("payments")
      .select("id, checkout_session_id")
      .eq("card_id", money.card.id)
      .eq("kind", "deposit")
      .eq("status", "pending");
    await Promise.all(
      (asked ?? []).map((row) =>
        cancelRequest(admin, row, studio.stripe_account_id)
      )
    );
    after(() => emailBookingConfirmed(money.card.id));
  }

  revalidate(money.card.board_id);
  return { ok: true };
};

/** «Quitar» a payment written down by mistake (never a Stripe one). */
export const removePayment = async (
  paymentId: number
): Promise<{ ok: true } | { error: string }> => {
  const context = await paymentsContext(true);
  const payment = context ? await visiblePayment(paymentId) : null;

  if (!(payment && payment.method === "offline")) {
    return { error: "Ese pago no se puede quitar." };
  }

  const { error, count } = await (await createClient())
    .from("payments")
    .delete({ count: "exact" })
    .eq("id", payment.id);

  if (error || !count) {
    return { error: "No se pudo quitar el pago." };
  }

  revalidate(payment.card?.board_id ?? null);
  return { ok: true };
};
