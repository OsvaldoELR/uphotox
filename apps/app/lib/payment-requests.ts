import "server-only";

import { randomBytes } from "node:crypto";
import { createAdminClient } from "@repo/database/admin";
import type { createClient } from "@repo/database/server";
import { log } from "@repo/observability/log";
import type Stripe from "stripe";
import { env } from "@/env";
import {
  CHECKOUT_MINUTES,
  cardBalance,
  checkoutReusable,
  depositFor,
  depositSettingFor,
  type PaymentKind,
  type PaymentLine,
  type PaymentStatus,
  paymentBadge,
  statusAfterRefund,
  toCents,
  toDepositMode,
} from "./payments";
import { moduleAvailable } from "./permissions";
import { getStripe } from "./stripe";
import { syncPaymentsStatus } from "./stripe-connect";

// Pagos, phase 5b (docs/plan-pagos.md): a payment the studio asks for is a
// row with a secret token; the client opens /pagar/<token> without an
// account and pays on a Stripe Checkout page created on the studio's own
// account (a direct charge: the money and the receipt are the studio's).
// Stripe tells us through the Connect webhook; the row is found by the
// Checkout Session id we stored, never by metadata alone.

type Admin = ReturnType<typeof createAdminClient>;
type Client = Admin | Awaited<ReturnType<typeof createClient>>;

const TOKEN = /^[\w-]{32,64}$/;
/** Tags our Checkout sessions in the Stripe Dashboard. */
const INTEGRATION_ID = "uphotox_pagos_vxkqmfrt";

export const appUrl = () =>
  env.NEXT_PUBLIC_APP_URL ?? "https://app.uphotox.com";

export const newPaymentToken = () => randomBytes(24).toString("base64url");

/** The link the client opens (no account needed). */
export const paymentUrl = (token: string) => `${appUrl()}/pagar/${token}`;

const idOf = (value: string | { id: string } | null | undefined) =>
  typeof value === "string" ? value : (value?.id ?? null);

// ---------------------------------------------------------------------------
// What the card owes: its package and extras at today's catalog prices
// ---------------------------------------------------------------------------

export const CARD_MONEY_SELECT =
  "id, title, board_id, assigned_to, client_id, session_type:session_types!cards_session_type_fkey(name, deposit_mode, deposit_amount), package:packages!cards_package_fkey(price), card_extras(extra:extras!card_extras_extra_fkey(price)), client:clients(full_name, email, phone)";

export const PAYMENT_SELECT =
  "id, kind, description, amount_cents, method, method_label, status, paid_at, refunded_cents, created_at, emailed_at, token, note";

export interface CardMoneyRow {
  readonly card_extras: readonly {
    readonly extra: { readonly price: number } | null;
  }[];
  readonly package: { readonly price: number } | null;
}

/** Package + extras in cents, or null when the card has no package. */
export const cardTotalCents = (card: CardMoneyRow) => {
  const base = toCents(card.package?.price);

  if (base === null) {
    return null;
  }

  return card.card_extras.reduce(
    (sum, row) => sum + (toCents(row.extra?.price) ?? 0),
    base
  );
};

export const toLine = (row: {
  readonly amount_cents: number;
  readonly kind: string;
  readonly refunded_cents: number;
  readonly status: string;
}): PaymentLine => ({
  amountCents: row.amount_cents,
  kind: row.kind as PaymentKind,
  refundedCents: row.refunded_cents,
  status: row.status as PaymentStatus,
});

/** The studio's deposit for this card's session type, in cents. */
export const cardDepositCents = (
  studio: {
    readonly deposit_amount: number | null;
    readonly deposit_mode: string;
  },
  type: {
    readonly deposit_amount: number | null;
    readonly deposit_mode: string;
  } | null,
  totalCents: number | null
) =>
  depositFor(
    depositSettingFor(
      {
        mode: toDepositMode(studio.deposit_mode),
        amount: studio.deposit_amount,
      },
      type ? { mode: type.deposit_mode, amount: type.deposit_amount } : null
    ),
    totalCents
  );

/** Total, paid and payments of one card (the client decides what it sees). */
export const loadCardMoney = async (client: Client, cardId: number) => {
  const [card, payments] = await Promise.all([
    client
      .from("cards")
      .select(CARD_MONEY_SELECT)
      .eq("id", cardId)
      .maybeSingle(),
    client
      .from("payments")
      .select(PAYMENT_SELECT)
      .eq("card_id", cardId)
      .order("created_at"),
  ]);

  if (!card.data) {
    return null;
  }

  const rows = payments.data ?? [];
  const totalCents = cardTotalCents(card.data);

  return {
    card: card.data,
    payments: rows,
    totalCents,
    balance: cardBalance(totalCents, rows.map(toLine)),
  };
};

/** The board's marks, from its cards' payments (with the card's prices). */
export const boardPaymentBadges = (
  rows: readonly (Parameters<typeof toLine>[0] & {
    readonly card: CardMoneyRow | null;
    readonly card_id: number | null;
  })[]
) => {
  const byCard = new Map<
    number,
    { lines: PaymentLine[]; total: number | null }
  >();

  for (const row of rows) {
    if (!(row.card_id && row.card)) {
      continue;
    }

    const entry = byCard.get(row.card_id) ?? {
      lines: [],
      total: cardTotalCents(row.card),
    };
    entry.lines.push(toLine(row));
    byCard.set(row.card_id, entry);
  }

  return new Map(
    [...byCard].map(([cardId, entry]) => [
      cardId,
      paymentBadge(cardBalance(entry.total, entry.lines), entry.lines),
    ])
  );
};

/** The marks of a board's cards (RLS decides which payments count). */
export const loadBoardPaymentBadges = async (
  client: Client,
  boardId: number
) => {
  const { data } = await client
    .from("payments")
    .select(
      "card_id, kind, amount_cents, refunded_cents, status, card:cards!payments_card_id_studio_id_fkey!inner(board_id, package:packages!cards_package_fkey(price), card_extras(extra:extras!card_extras_extra_fkey(price)))"
    )
    .eq("card.board_id", boardId)
    .neq("status", "canceled");
  return boardPaymentBadges(data ?? []);
};

// ---------------------------------------------------------------------------
// The client's side: /pagar/<token>
// ---------------------------------------------------------------------------

export const paymentByToken = async (token: string) => {
  if (!TOKEN.test(token)) {
    return null;
  }

  const { data } = await createAdminClient()
    .from("payments")
    .select(
      "id, studio_id, card_id, kind, description, amount_cents, status, paid_at, refunded_cents, checkout_session_id, checkout_expires_at, token, studio:studios(name, whatsapp, timezone, modules, suspended_at, billing_status, trial_ends_at, current_period_end, brand_color, brand_logo_path, stripe_account_id, payments_status), client:clients!payments_client_id_studio_id_fkey(full_name, email), card:cards!payments_card_id_studio_id_fkey(id, title, session_at, hold_until, session_type_id)"
    )
    .eq("token", token)
    .eq("method", "stripe")
    .maybeSingle();

  if (!data?.studio) {
    return null;
  }

  // Closed: the studio has no Pagos now (switched off, closed by Uphotox,
  // or no Stripe account), or it deleted the session, so nobody can pay.
  const open =
    moduleAvailable(data.studio, "payments", "public") &&
    Boolean(data.studio.stripe_account_id && data.card);

  return { ...data, studio: data.studio, open } as const;
};

export type PaymentByToken = NonNullable<
  Awaited<ReturnType<typeof paymentByToken>>
>;

const NOT_READY =
  "El estudio todavía no puede cobrar con tarjeta. Escríbele por WhatsApp.";

/** A payment that has just come in: whom to tell (lib/payment-notify). */
export interface ReceivedPayment {
  /** It was the deposit a booking was waiting for: now it is firm. */
  readonly confirmedCard: number | null;
  readonly id: number;
}

type CheckoutResult =
  | { url: string }
  | { paid: true; received?: ReceivedPayment | null }
  /** The booking's time went to someone else: choose another first. */
  | { taken: true }
  | { error: string };
interface StripeOptions {
  readonly stripeAccount: string;
}

/**
 * The Checkout page already made for the link: reused while it has time
 * left, otherwise closed (a late payment on it cannot happen). Null when a
 * new one is needed.
 */
const previousCheckout = async (
  stripe: Stripe,
  payment: PaymentByToken,
  options: StripeOptions
): Promise<CheckoutResult | null> => {
  if (!payment.checkout_session_id) {
    return null;
  }

  let old = await stripe.checkout.sessions.retrieve(
    payment.checkout_session_id,
    {},
    options
  );

  if (old.status === "open") {
    if (old.url && checkoutReusable(payment.checkout_expires_at)) {
      return { url: old.url };
    }

    try {
      old = await stripe.checkout.sessions.expire(old.id, {}, options);
    } catch {
      // Paid meanwhile: read it again.
      old = await stripe.checkout.sessions.retrieve(old.id, {}, options);
    }
  }

  if (old.status !== "complete") {
    return null;
  }

  const received = await applyCheckoutSession(old, options.stripeAccount);
  return old.payment_status === "paid"
    ? { paid: true, received }
    : { error: "Tu pago se está procesando. Te llegará el recibo." };
};

/** A new Checkout page on the studio's account, stored on the payment. */
const newCheckout = async (
  stripe: Stripe,
  payment: PaymentByToken,
  options: StripeOptions
): Promise<CheckoutResult> => {
  const url = paymentUrl(payment.token as string);
  const email = payment.client?.email ?? undefined;
  const metadata = {
    payment_id: String(payment.id),
    studio_id: String(payment.studio_id),
  };
  const session = await stripe.checkout.sessions.create(
    {
      mode: "payment",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: payment.amount_cents,
            product_data: { name: payment.description },
          },
        },
      ],
      customer_email: email,
      client_reference_id: String(payment.id),
      locale: "es",
      expires_at: Math.floor(Date.now() / 1000) + CHECKOUT_MINUTES * 60,
      success_url: `${url}?pago={CHECKOUT_SESSION_ID}`,
      cancel_url: url,
      metadata,
      // The receipt always goes to the client's email, whatever the
      // studio's account has set.
      payment_intent_data: {
        description: payment.description,
        metadata,
        receipt_email: email,
      },
      integration_identifier: INTEGRATION_ID,
    },
    options
  );

  // Only over the session we read: two clicks racing keep one.
  let stored = createAdminClient()
    .from("payments")
    .update({
      checkout_session_id: session.id,
      checkout_expires_at: new Date(session.expires_at * 1000).toISOString(),
    })
    .eq("id", payment.id)
    .eq("status", "pending");
  stored = payment.checkout_session_id
    ? stored.eq("checkout_session_id", payment.checkout_session_id)
    : stored.is("checkout_session_id", null);
  const { data } = await stored.select("id");

  if (!(data?.length && session.url)) {
    await stripe.checkout.sessions
      .expire(session.id, {}, options)
      .catch(() => null);
    return { error: "Vuelve a pulsar «Pagar» en un momento." };
  }

  return { url: session.url };
};

/** Longer than the Stripe page stays open, so a paid time is never gone. */
const PAYING_MINUTES = CHECKOUT_MINUTES + 4;

/**
 * Keeps the time of a booking that waits for its deposit while the client
 * pays (hold_booking checks under the studio's lock), or moves it to
 * another one. False when that time is taken or past.
 */
export const keepBookingTime = async (
  cardId: number,
  options: {
    readonly minutes?: number;
    readonly slot?: { readonly end: number; readonly start: number };
  } = {}
) => {
  const { data, error } = await createAdminClient().rpc("hold_booking", {
    target_card: cardId,
    hold_minutes: options.minutes ?? PAYING_MINUTES,
    ...(options.slot
      ? {
          new_start: new Date(options.slot.start).toISOString(),
          new_end: new Date(options.slot.end).toISOString(),
        }
      : {}),
  });

  if (error) {
    throw new Error(error.message);
  }

  return data;
};

/** The studio's booking form (one per studio): address and deposit texts. */
export const studioFormOf = async (admin: Admin, studioId: number) => {
  const { data } = await admin
    .from("booking_forms")
    .select("slug, deposit_policy, deposit_reminder")
    .eq("studio_id", studioId)
    .maybeSingle();
  return data;
};

/** Whether the studio can take cards now (read again from Stripe if not). */
const canCharge = async (payment: PaymentByToken, account: string) =>
  payment.studio.payments_status === "active" ||
  (await syncPaymentsStatus(createAdminClient(), payment.studio_id, account))
    .status === "active";

/**
 * A Stripe page to pay the link: the open one while it has time left, or a
 * new one (Stripe keeps it 30 minutes). Never two open at once.
 */
export const checkoutForPayment = async (
  payment: PaymentByToken
): Promise<CheckoutResult> => {
  const stripe = getStripe();
  const account = payment.studio.stripe_account_id;

  if (!(stripe && account && payment.open)) {
    return { error: NOT_READY };
  }

  if (payment.status !== "pending") {
    return payment.status === "paid"
      ? { paid: true }
      : { error: "Este pago ya no está activo." };
  }

  if (!(await canCharge(payment, account))) {
    return { error: NOT_READY };
  }

  if (payment.card?.hold_until && !(await keepBookingTime(payment.card.id))) {
    return { taken: true };
  }

  const options = { stripeAccount: account };
  return (
    (await previousCheckout(stripe, payment, options)) ??
    newCheckout(stripe, payment, options)
  );
};

// ---------------------------------------------------------------------------
// What Stripe tells us (Connect webhook, and the return from Checkout)
// ---------------------------------------------------------------------------

/** The payment behind a Checkout Session of this account, or null. */
const paymentOfSession = async (
  admin: Admin,
  sessionId: string,
  account: string
) => {
  const { data } = await admin
    .from("payments")
    .select("id, studio_id, status, studio:studios(stripe_account_id)")
    .eq("checkout_session_id", sessionId)
    .maybeSingle();

  if (!data || data.studio?.stripe_account_id !== account) {
    return null;
  }

  return data;
};

/**
 * Any payment makes a waiting booking firm. True when it was waiting (only
 * the first call), so the client is told once.
 */
export const confirmHeldCard = async (admin: Admin, cardId: number) => {
  const { data } = await admin
    .from("cards")
    .update({ hold_until: null })
    .eq("id", cardId)
    .not("hold_until", "is", null)
    .select("id");
  return Boolean(data?.length);
};

/** Cancels a pending request and closes its Stripe page. False if not pending. */
export const cancelRequest = async (
  admin: Admin,
  payment: {
    readonly checkout_session_id: string | null;
    readonly id: number;
  },
  account: string | null
) => {
  const { data } = await admin
    .from("payments")
    .update({ status: "canceled" })
    .eq("id", payment.id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  const stripe = getStripe();

  if (data && stripe && payment.checkout_session_id && account) {
    await stripe.checkout.sessions
      .expire(payment.checkout_session_id, {}, { stripeAccount: account })
      .catch(() => null);
  }

  return Boolean(data);
};

/** Marks the payment paid once Stripe says the money is in. */
export const applyCheckoutSession = async (
  session: Stripe.Checkout.Session,
  account: string
): Promise<ReceivedPayment | null> => {
  if (session.payment_status !== "paid") {
    return null;
  }

  const admin = createAdminClient();
  const payment = await paymentOfSession(admin, session.id, account);

  if (!payment) {
    log.warn("connect: checkout session without a payment", {
      session: session.id,
      account,
    });
    return null;
  }

  const { data } = await admin
    .from("payments")
    .update({
      status: "paid",
      paid_at: new Date().toISOString(),
      payment_intent_id: idOf(session.payment_intent),
    })
    .eq("id", payment.id)
    .eq("status", "pending")
    .select("id, studio_id, card_id, amount_cents, description")
    .maybeSingle();

  // Already applied (the webhook and the return page both arrive).
  if (!data) {
    return null;
  }

  if (data.card_id) {
    await admin.from("card_events").insert({
      studio_id: data.studio_id,
      card_id: data.card_id,
      kind: "payment_received",
      detail: data.description.slice(0, 500),
    });
  }

  const confirmed = data.card_id
    ? await confirmHeldCard(admin, data.card_id)
    : false;
  return { id: data.id, confirmedCard: confirmed ? data.card_id : null };
};

/** Payment of a charge (refunds and disputes), on this account. */
const paymentOfIntent = async (
  admin: Admin,
  intent: string | null,
  account: string
) => {
  if (!intent) {
    return null;
  }

  const { data } = await admin
    .from("payments")
    .select(
      "id, studio_id, card_id, amount_cents, refunded_cents, status, description, studio:studios(stripe_account_id)"
    )
    .eq("payment_intent_id", intent)
    .maybeSingle();

  return data && data.studio?.stripe_account_id === account ? data : null;
};

/** A refund made from Pagos (Stripe's component) or Stripe itself. */
export const applyRefund = async (charge: Stripe.Charge, account: string) => {
  const admin = createAdminClient();
  const payment = await paymentOfIntent(
    admin,
    idOf(charge.payment_intent),
    account
  );

  if (!payment || charge.amount_refunded <= payment.refunded_cents) {
    return;
  }

  const refunded = Math.min(charge.amount_refunded, payment.amount_cents);
  await admin
    .from("payments")
    .update({
      refunded_cents: refunded,
      ...(payment.status === "disputed"
        ? {}
        : { status: statusAfterRefund(payment.amount_cents, refunded) }),
    })
    .eq("id", payment.id);

  if (payment.card_id) {
    await admin.from("card_events").insert({
      studio_id: payment.studio_id,
      card_id: payment.card_id,
      kind: "payment_refunded",
      detail: payment.description.slice(0, 500),
    });
  }
};

/** A dispute opened (money held) or closed (won: it counts again). */
export const applyDispute = async (
  dispute: Stripe.Dispute,
  account: string
) => {
  const admin = createAdminClient();
  const payment = await paymentOfIntent(
    admin,
    idOf(dispute.payment_intent),
    account
  );

  if (!payment) {
    return;
  }

  const closed = ["won", "lost"].includes(dispute.status);
  const status: PaymentStatus =
    closed && dispute.status === "won"
      ? statusAfterRefund(payment.amount_cents, payment.refunded_cents)
      : "disputed";

  if (status !== payment.status) {
    await admin.from("payments").update({ status }).eq("id", payment.id);
  }
};
