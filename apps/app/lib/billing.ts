// Uphotox's own subscription (docs/plan-lanzamiento.md, step 1). Pure rules,
// shared by the server, the pages and the tests; the database mirrors
// `billingOpen` in private.billing_open (has_permission).

export type BillingStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "canceled"
  | "comp";

export type BillingInterval = "month" | "year";

/** The one plan, in Stripe as prices with these lookup keys. */
export const PLAN = {
  name: "Uphotox",
  trialDays: 7,
  prices: {
    month: { amount: 19, lookupKey: "uphotox_mensual", label: "al mes" },
    year: { amount: 190, lookupKey: "uphotox_anual", label: "al año" },
  },
} as const;

/** Booking form and client gallery keep working this long after closing. */
export const PUBLIC_GRACE_DAYS = 7;

/** The trial email «quedan 2 días» goes this many days before the end. */
export const ENDING_NOTICE_DAYS = 2;

const DAY_MS = 86_400_000;

/** A studios row (snake case, as selected). */
export interface BillingRow {
  readonly billing_status: string;
  readonly current_period_end: string | null;
  readonly trial_ends_at: string | null;
}

const time = (value: string | null) =>
  value ? new Date(value).getTime() : Number.NaN;

/**
 * When the studio closes (or closed): end of the trial or of the last paid
 * period. Null = it does not close (paying or courtesy).
 */
export const closesAt = (row: BillingRow): number | null => {
  switch (row.billing_status) {
    case "trialing":
      return time(row.trial_ends_at);
    case "canceled":
      return time(row.current_period_end);
    case "active":
    case "past_due":
    case "comp":
      return null;
    default:
      return Number.NaN;
  }
};

/** The studio can use the app (same rule as private.billing_open). */
export const billingOpen = (row: BillingRow, now: number = Date.now()) => {
  const end = closesAt(row);
  return end === null || end > now;
};

/** Its clients can still use the booking form and the gallery. */
export const billingPublicOpen = (
  row: BillingRow,
  now: number = Date.now()
) => {
  const end = closesAt(row);
  return end === null || end + PUBLIC_GRACE_DAYS * DAY_MS > now;
};

/** Whole days left before closing, rounded up (0 = closes today or closed). */
export const daysLeft = (row: BillingRow, now: number = Date.now()) => {
  const end = closesAt(row);

  if (end === null || Number.isNaN(end)) {
    return null;
  }

  return Math.max(0, Math.ceil((end - now) / DAY_MS));
};

export type BillingNotice =
  | { readonly kind: "trial"; readonly days: number }
  | { readonly kind: "past_due" }
  | { readonly kind: "canceling"; readonly days: number }
  | null;

/** The line on top of the app: trial days, a failed payment, a cancellation. */
export const billingNotice = (
  row: BillingRow & { readonly cancel_at_period_end?: boolean },
  now: number = Date.now()
): BillingNotice => {
  if (row.billing_status === "trialing") {
    return { kind: "trial", days: daysLeft(row, now) ?? 0 };
  }

  if (row.billing_status === "past_due") {
    return { kind: "past_due" };
  }

  if (row.billing_status === "active" && row.cancel_at_period_end) {
    return {
      kind: "canceling",
      days: Math.max(
        0,
        Math.ceil((time(row.current_period_end) - now) / DAY_MS)
      ),
    };
  }

  return null;
};

/**
 * Stripe's subscription status in ours. A Stripe trial (they subscribed
 * before our trial ended, so the first charge waits) counts as active.
 * Null = leave the studio as it is (checkout not finished yet).
 */
export const statusFromStripe = (status: string): BillingStatus | null => {
  switch (status) {
    case "active":
    case "trialing":
      return "active";
    case "past_due":
      return "past_due";
    case "canceled":
    case "unpaid":
    case "incomplete_expired":
    case "paused":
      return "canceled";
    default:
      return null;
  }
};

/** Stripe needs a trial end at least 48 h ahead; with less, charge now. */
const MIN_STRIPE_TRIAL_MS = 49 * 60 * 60 * 1000;

/**
 * Subscribing during the free trial: the first charge waits until the trial
 * ends (seconds since epoch for Stripe), or undefined to charge now.
 */
export const stripeTrialEnd = (
  row: BillingRow,
  now: number = Date.now()
): number | undefined => {
  if (row.billing_status !== "trialing") {
    return;
  }

  const end = time(row.trial_ends_at);
  return end - now >= MIN_STRIPE_TRIAL_MS ? Math.floor(end / 1000) : undefined;
};

/**
 * Which trial email is due today: «ending» once 2 days or fewer are left,
 * «ended» once closed. Each goes once (billing_notice remembers the last).
 */
export const trialNoticeDue = (
  row: BillingRow & { readonly billing_notice: string | null },
  now: number = Date.now()
): "ending" | "ended" | null => {
  if (row.billing_status !== "trialing") {
    return null;
  }

  const left = daysLeft(row, now);

  if (left === null) {
    return null;
  }

  if (!billingOpen(row, now)) {
    return row.billing_notice === "ended" ? null : "ended";
  }

  return left <= ENDING_NOTICE_DAYS && row.billing_notice === null
    ? "ending"
    : null;
};

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

/** «$19 al mes», «$190 al año». */
export const priceText = (interval: BillingInterval) =>
  `${money.format(PLAN.prices[interval].amount)} ${PLAN.prices[interval].label}`;

/** «Prueba gratis», «Activo», … for the platform panel and the plan page. */
export const BILLING_LABELS: Record<BillingStatus, string> = {
  trialing: "Prueba gratis",
  active: "Activo",
  past_due: "Pago pendiente",
  canceled: "Cancelado",
  comp: "Cortesía",
};

export const billingLabel = (status: string) =>
  BILLING_LABELS[status as BillingStatus] ?? status;
