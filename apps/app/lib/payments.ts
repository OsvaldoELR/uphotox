// Pagos (docs/plan-pagos.md), phase 5a: rules without Stripe calls, so they
// are tested. The studio's Stripe account is a v2 connected account with no
// Stripe Dashboard; what Stripe still needs comes as requirement entries.

export type PaymentsStatus = "none" | "incomplete" | "review" | "active";

export const PAYMENTS_STATUSES: readonly PaymentsStatus[] = [
  "none",
  "incomplete",
  "review",
  "active",
];

export const toPaymentsStatus = (value: string | null | undefined) =>
  PAYMENTS_STATUSES.includes(value as PaymentsStatus)
    ? (value as PaymentsStatus)
    : "none";

/** The part of a v2 account (with include requirements and
 * configuration.merchant) these rules read. */
export interface AccountSnapshot {
  readonly cardPayments: string | null;
  readonly requirements: readonly {
    readonly awaitingFrom: string;
    readonly field: string;
  }[];
}

/**
 * active: card payments on (even if Stripe will ask something later, the
 * banner says it). incomplete: something waits for the studio. review: the
 * rest (Stripe is checking what was sent).
 */
export const paymentsStatus = (
  account: AccountSnapshot | null
): PaymentsStatus => {
  if (!account) {
    return "none";
  }

  if (account.cardPayments === "active") {
    return "active";
  }

  return account.requirements.some((entry) => entry.awaitingFrom === "user")
    ? "incomplete"
    : "review";
};

export type OnboardingStepId = "business" | "you" | "bank" | "terms";

/** The four cards of «Activar cobros», in the order Stripe asks. */
export const ONBOARDING_STEPS: readonly {
  readonly id: OnboardingStepId;
  readonly title: string;
  readonly detail: string;
}[] = [
  {
    id: "business",
    title: "Tu negocio",
    detail: "Si es a tu nombre o una empresa, su nombre legal y el EIN.",
  },
  {
    id: "you",
    title: "Tú",
    detail:
      "Nombre, fecha de nacimiento, dirección y los 4 últimos del SSN o ITIN.",
  },
  {
    id: "bank",
    title: "Tu banco",
    detail: "La cuenta donde llega el dinero cada día.",
  },
  {
    id: "terms",
    title: "Revisar y aceptar",
    detail: "Repasas los datos y aceptas las condiciones de Stripe.",
  },
];

/** Which card a requirement belongs to (Stripe's field path). */
export const stepOf = (field: string): OnboardingStepId => {
  if (field === "external_account" || field.startsWith("external_account")) {
    return "bank";
  }

  if (field.startsWith("identity.attestations.terms_of_service")) {
    return "terms";
  }

  if (
    field.startsWith("representative") ||
    field.startsWith("identity.individual") ||
    field.startsWith("persons") ||
    field.startsWith("person_") ||
    field.startsWith("owners") ||
    field.startsWith("identity.attestations")
  ) {
    return "you";
  }

  return "business";
};

/**
 * Each card done or not. Without an account nothing is done; with one, a
 * card is done when nothing of its part waits for the studio.
 */
export const onboardingProgress = (
  account: AccountSnapshot | null
): Record<OnboardingStepId, boolean> => {
  const pending = new Set(
    (account?.requirements ?? [])
      .filter((entry) => entry.awaitingFrom === "user")
      .map((entry) => stepOf(entry.field))
  );
  const done = (id: OnboardingStepId) => Boolean(account) && !pending.has(id);

  return {
    business: done("business"),
    you: done("you"),
    bank: done("bank"),
    terms: done("terms"),
  };
};

/** Card 0, «Antes de empezar»: what to have at hand. */
export const PAYMENTS_CHECKLIST: readonly {
  readonly item: string;
  readonly note: string;
}[] = [
  {
    item: "Cómo está registrado tu negocio",
    note: "A tu nombre (sole proprietor) o empresa (LLC, corporación). Si no tienes empresa, es «a tu nombre».",
  },
  {
    item: "Tu SSN, o el ITIN si no tienes SSN",
    note: "Suele pedir los 4 últimos dígitos. Con empresa, también el EIN.",
  },
  {
    item: "Tu fecha de nacimiento y la dirección de tu casa",
    note: "Con empresa, también las de quien tenga el 25 % o más.",
  },
  {
    item: "Los datos de tu banco",
    note: "Routing y número de cuenta, o entrar con tu banco. También vale una tarjeta de débito.",
  },
  {
    item: "Tu móvil",
    note: "Stripe te manda un código por SMS.",
  },
  {
    item: "Una foto de tu licencia o pasaporte",
    note: "Solo si Stripe no puede verificarte con los datos.",
  },
];

/** The status line under the steps. */
export const PAYMENTS_STATUS_TEXT: Record<
  PaymentsStatus,
  { readonly title: string; readonly detail: string }
> = {
  none: {
    title: "Cobros sin activar",
    detail:
      "Activa los cobros para recibir pagos con tarjeta, Apple Pay y Google Pay. El dinero va directo a tu banco.",
  },
  incomplete: {
    title: "Te falta terminar el alta",
    detail:
      "Sigue donde lo dejaste: Stripe guarda lo que ya escribiste. Puedes terminarlo cuando quieras.",
  },
  review: {
    title: "Stripe está revisando tus datos",
    detail:
      "Suele tardar unos minutos, a veces unas horas. Si necesita algo más, lo verás aquí.",
  },
  active: {
    title: "Listo para cobrar",
    detail:
      "Tu cuenta está verificada. El dinero que cobres llegará a tu banco cada día.",
  },
};

/** Stripe's codes for Spanish; «es» alone is not one of them. */
export const CONNECT_LOCALE = "es-419";

const TRAILING_SLASH = /\/$/;
const PHONE_DIGITS = /^\d{8,15}$/;

/** What the studio gives Stripe up front, so it asks less. */
export const accountPrefill = ({
  appUrl,
  email,
  name,
  slug,
  whatsapp,
}: {
  readonly appUrl: string;
  readonly email: string | null;
  readonly name: string;
  /** Booking form address, when the studio has one. */
  readonly slug: string | null;
  /** Digits only, international (studios.whatsapp). */
  readonly whatsapp: string | null;
}) => ({
  displayName: name.trim().slice(0, 100) || "Estudio",
  email,
  // A website or social profile; the booking form is one the studio always
  // has with Uphotox, otherwise the app's own page.
  businessUrl: slug
    ? `${appUrl.replace(TRAILING_SLASH, "")}/reservar/${slug}`
    : "https://uphotox.com",
  phone: whatsapp && PHONE_DIGITS.test(whatsapp) ? `+${whatsapp}` : null,
  // Photographic studios, portrait.
  mcc: "7221",
  productDescription: "Sesiones de fotografía y fotos impresas",
});

// ---------------------------------------------------------------------------
// Phase 5b: asking for payments and writing them down (docs/plan-pagos.md).
// Amounts are cents (integers) everywhere; the catalog keeps dollars.
// ---------------------------------------------------------------------------

export type PaymentKind =
  | "deposit"
  | "balance"
  | "extras"
  | "full_gallery"
  | "installment"
  | "other";

export type PaymentStatus =
  | "pending"
  | "paid"
  | "canceled"
  | "refunded"
  | "partially_refunded"
  | "disputed";

export type PaymentMethod = "stripe" | "offline";

/** Stripe's smallest charge in dollars ($0.50), and our largest. */
export const MIN_PAYMENT_CENTS = 50;
export const MAX_PAYMENT_CENTS = 9_999_999;

export const PAYMENT_KIND_LABEL: Record<PaymentKind, string> = {
  deposit: "Depósito",
  balance: "Resto",
  extras: "Fotos extra",
  full_gallery: "Galería completa",
  installment: "Plazo",
  other: "Pago",
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: "Sin pagar",
  paid: "Pagado",
  canceled: "Cancelado",
  refunded: "Devuelto",
  partially_refunded: "Devuelto en parte",
  disputed: "En disputa",
};

/** Dollars from the catalog (numeric, maybe a string) to cents. */
export const toCents = (dollars: number | string | null | undefined) => {
  const value = typeof dollars === "string" ? Number(dollars) : dollars;
  return typeof value === "number" && Number.isFinite(value)
    ? Math.round(value * 100)
    : null;
};

const whole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const exact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
});

/** «$245», or «$245.50» when there are cents. */
export const formatMoney = (cents: number) =>
  (cents % 100 === 0 ? whole : exact).format(cents / 100);

const SPACES = /\s+/g;
const SPACE = /\s+/;
const MONEY = /^\$?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/;

/** What the studio typed («245», «$1,200.50») in cents, or null. */
export const parseMoney = (input: string) => {
  const match = MONEY.exec(input.trim());

  if (!match) {
    return null;
  }

  const dollars = Number(match[1].replaceAll(",", ""));
  const cents = Number((match[2] ?? "").padEnd(2, "0"));
  return dollars * 100 + cents;
};

export type DepositMode = "off" | "fixed" | "percent";

export interface DepositSetting {
  /** Dollars (fixed) or a percent (1–100). */
  readonly amount: number | null;
  readonly mode: DepositMode;
}

export const toDepositMode = (value: string | null | undefined): DepositMode =>
  value === "fixed" || value === "percent" ? value : "off";

/**
 * The session type's own deposit when it has one ("studio" = the studio's).
 */
export const depositSettingFor = (
  studio: DepositSetting,
  type: { readonly amount: number | null; readonly mode: string } | null
): DepositSetting =>
  type && type.mode !== "studio"
    ? { mode: toDepositMode(type.mode), amount: type.amount }
    : studio;

/**
 * The deposit in cents, or null without one. A percent is of the package
 * and its extras, rounded to whole dollars; neither kind is ever more than
 * the total, nor less than Stripe's minimum.
 */
export const depositFor = (
  setting: DepositSetting,
  totalCents: number | null
) => {
  if (setting.mode === "off" || !setting.amount || setting.amount <= 0) {
    return null;
  }

  let cents: number | null = null;

  if (setting.mode === "fixed") {
    cents = Math.round(setting.amount * 100);
  } else if (totalCents && totalCents > 0) {
    cents =
      Math.round((totalCents * Math.min(setting.amount, 100)) / 100 / 100) *
      100;
  }

  if (cents !== null && totalCents && totalCents > 0) {
    cents = Math.min(cents, totalCents);
  }

  return cents !== null && cents >= MIN_PAYMENT_CENTS ? cents : null;
};

/** The part of a payment row these rules read. */
export interface PaymentLine {
  readonly amountCents: number;
  readonly kind: PaymentKind;
  readonly refundedCents: number;
  readonly status: PaymentStatus;
}

/** What still counts as paid: refunds and open disputes take it back. */
export const keptCents = (payment: PaymentLine) => {
  switch (payment.status) {
    case "paid":
    case "partially_refunded":
      return payment.amountCents - payment.refundedCents;
    default:
      return 0;
  }
};

export interface CardBalance {
  /** Left to pay, or null when the card has no package price. */
  readonly dueCents: number | null;
  readonly paidCents: number;
  /** Asked and not paid yet. */
  readonly pendingCents: number;
  readonly totalCents: number | null;
}

/** Total of the package and extras against what was paid and asked. */
export const cardBalance = (
  totalCents: number | null,
  payments: readonly PaymentLine[]
): CardBalance => {
  const paidCents = payments.reduce((sum, p) => sum + keptCents(p), 0);
  const pendingCents = payments
    .filter((p) => p.status === "pending")
    .reduce((sum, p) => sum + p.amountCents, 0);
  const total = totalCents && totalCents > 0 ? totalCents : null;

  return {
    totalCents: total,
    paidCents,
    pendingCents,
    dueCents: total === null ? null : Math.max(total - paidCents, 0),
  };
};

export type BadgeTone = "ok" | "due" | "warn";

/**
 * The mark on the board card: «Pagado», «Falta $245», «Sin pagar» or «En
 * disputa». Null when nothing was asked or paid (most cards).
 */
export const paymentBadge = (
  balance: CardBalance,
  payments: readonly PaymentLine[]
): { readonly text: string; readonly tone: BadgeTone } | null => {
  if (payments.some((p) => p.status === "disputed")) {
    return { text: "En disputa", tone: "warn" };
  }

  if (balance.paidCents > 0) {
    if (balance.dueCents === null) {
      return { text: `Pagado ${formatMoney(balance.paidCents)}`, tone: "ok" };
    }

    return balance.dueCents === 0
      ? { text: "Pagado", tone: "ok" }
      : { text: `Falta ${formatMoney(balance.dueCents)}`, tone: "due" };
  }

  return balance.pendingCents > 0 ? { text: "Sin pagar", tone: "due" } : null;
};

/** «Pedir un pago»: what the studio can ask for now, with its amount. */
export const requestOptions = ({
  balance,
  depositCents,
  payments,
}: {
  readonly balance: CardBalance;
  readonly depositCents: number | null;
  readonly payments: readonly PaymentLine[];
}): readonly {
  readonly amountCents: number | null;
  readonly kind: "deposit" | "balance" | "other";
}[] => {
  const options: {
    amountCents: number | null;
    kind: "deposit" | "balance" | "other";
  }[] = [];
  const depositTaken = payments.some(
    (p) => p.kind === "deposit" && (p.status === "pending" || keptCents(p) > 0)
  );

  if (depositCents && !depositTaken && balance.paidCents === 0) {
    options.push({ kind: "deposit", amountCents: depositCents });
  }

  // The rest: what is left once what was asked is paid.
  const rest =
    balance.dueCents === null ? null : balance.dueCents - balance.pendingCents;

  if (rest !== null && rest >= MIN_PAYMENT_CENTS) {
    options.push({ kind: "balance", amountCents: rest });
  }

  options.push({ kind: "other", amountCents: null });
  return options;
};

/** What the client reads on the link, the email and Stripe's page. */
export const paymentDescription = (
  kind: PaymentKind,
  sessionTypeName: string | null
) => {
  const session = sessionTypeName?.trim()
    ? `tu sesión de ${sessionTypeName.trim().toLowerCase()}`
    : "tu sesión";

  switch (kind) {
    case "deposit":
      return `Depósito de ${session}`;
    case "balance":
      return `Resto de ${session}`;
    case "extras":
      return `Fotos extra de ${session}`;
    case "full_gallery":
      return `Galería completa de ${session}`;
    case "installment":
      return `Plazo de ${session}`;
    default:
      return `Pago de ${session}`;
  }
};

/** The studio's own ways of being paid: trimmed, no repeats, at most 12. */
export const cleanPaymentMethods = (methods: readonly string[]) => {
  const seen = new Set<string>();
  const clean: string[] = [];

  for (const method of methods) {
    const label = method.replace(SPACES, " ").trim().slice(0, 40);
    const key = label.toLocaleLowerCase("es");

    if (label && !seen.has(key) && clean.length < 12) {
      seen.add(key);
      clean.push(label);
    }
  }

  return clean;
};

/** The WhatsApp message with the link, in the studio's voice. */
export const paymentRequestMessage = ({
  amountCents,
  clientName,
  description,
  studioName,
  url,
}: {
  readonly amountCents: number;
  readonly clientName: string | null;
  readonly description: string;
  readonly studioName: string;
  readonly url: string;
}) => {
  const first = clientName?.trim().split(SPACE)[0];
  const hello = first ? `Hola ${first}` : "Hola";

  return `${hello}, soy de ${studioName}. Este es el enlace para pagar «${description}» (${formatMoney(amountCents)}) con tarjeta, Apple Pay o Google Pay: ${url}`;
};

/** Stripe keeps a Checkout page open at least 30 minutes; we ask for 31. */
export const CHECKOUT_MINUTES = 31;

/**
 * Whether the open Checkout page can still be sent to the client, or a new
 * one is needed (it closes in under 5 minutes, or it is gone).
 */
export const checkoutReusable = (
  expiresAt: string | null,
  now: Date = new Date()
) =>
  Boolean(expiresAt) &&
  new Date(expiresAt as string).getTime() - now.getTime() > 5 * 60 * 1000;

/** Status after Stripe's refund total for the charge. */
export const statusAfterRefund = (
  amountCents: number,
  refundedCents: number
): PaymentStatus => {
  if (refundedCents <= 0) {
    return "paid";
  }

  return refundedCents >= amountCents ? "refunded" : "partially_refunded";
};
