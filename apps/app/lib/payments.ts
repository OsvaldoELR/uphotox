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
