// «Acompañamiento» (platform panel): the short emails Uphotox sends to the
// owner of each new studio during its first days, the set-up call they can
// book and the opinion they can leave. Pure rules, so they are tested: who
// gets what and when, the merge fields, the progress the panel shows.

import { APP_LINKS, type AppLink } from "./assistant";
import { billingOpen, PLAN } from "./billing";
import { addDays, dayKey } from "./dates";
import { firstSteps, firstStepsPending } from "./first-steps";
import type { Module } from "./permissions";

// ---------------------------------------------------------------------------
// When a tip goes
// ---------------------------------------------------------------------------

/** Tips are written for the first month (platform_tips.day 0–30). */
export const TIP_MAX_DAY = 30;

/**
 * A tip whose day was missed (the cron did not run, the tip was written
 * later, another tip took that day) still goes this many days after.
 * Older ones are skipped: a studio on day 20 never gets the day-1 tip.
 */
export const TIP_CATCH_UP_DAYS = 2;

/** «stalled»: days without anyone of the studio coming in. */
export const STALLED_DAYS = 2;

export const TIP_CONDITIONS = {
  always: { label: "Siempre" },
  stalled: {
    label:
      "Si lleva 2 días sin entrar o sin terminar «Primeros pasos» (y no ha agendado llamada)",
  },
  no_whatsapp: { label: "Si no ha puesto su WhatsApp" },
  no_logo: { label: "Si no ha subido su logo" },
  no_offers: { label: "Si no ha creado sus ofertas", module: "catalog" },
  no_form: {
    label: "Si no ha encendido su formulario de reserva",
    module: "booking",
  },
  no_cards: { label: "Si no tiene ninguna tarjeta" },
  no_gallery: {
    label: "Si no ha enviado ninguna galería",
    module: "galleries",
  },
  not_paying: { label: "Si todavía no ha elegido su plan" },
} as const satisfies Record<string, { label: string; module?: Module }>;

export type TipCondition = keyof typeof TIP_CONDITIONS;

export const TIP_CONDITION_KEYS = Object.keys(TIP_CONDITIONS) as TipCondition[];

export const isTipCondition = (value: unknown): value is TipCondition =>
  typeof value === "string" && value in TIP_CONDITIONS;

/** What a studio has done, read once per run (lib/tips-data.ts). */
export interface StudioProgress {
  readonly billingStatus: string;
  readonly boards: number;
  readonly callBooked: boolean;
  readonly cards: number;
  readonly formEnabled: boolean;
  readonly galleriesSent: number;
  readonly hasLogo: boolean;
  /** Last sign-in of the owner or last change in the studio (ms). */
  readonly lastSeenAt: number;
  readonly members: number;
  readonly modules: readonly string[];
  readonly sessionTypes: number;
  readonly whatsapp: boolean;
}

/** Whole days since the studio was last seen (0 = today). */
export const daysAway = (
  progress: Pick<StudioProgress, "lastSeenAt">,
  now: number
) => Math.max(0, Math.floor((now - progress.lastSeenAt) / 86_400_000));

/** «Primeros pasos» (the Panel's list) still has something to do. */
export const setupPending = (progress: StudioProgress) =>
  firstStepsPending(firstSteps(progress));

export const tipHolds = (
  condition: string,
  progress: StudioProgress,
  now: number
): boolean => {
  if (!isTipCondition(condition)) {
    return false;
  }

  const rule: { readonly label: string; readonly module?: Module } =
    TIP_CONDITIONS[condition];

  // Never a tip about something the studio cannot use.
  if (rule.module && !progress.modules.includes(rule.module)) {
    return false;
  }

  switch (condition) {
    case "always":
      return true;
    case "stalled":
      return (
        !progress.callBooked &&
        (daysAway(progress, now) >= STALLED_DAYS || setupPending(progress))
      );
    case "no_whatsapp":
      return !progress.whatsapp;
    case "no_logo":
      return !progress.hasLogo;
    case "no_offers":
      return progress.sessionTypes === 0;
    case "no_form":
      return !progress.formEnabled;
    case "no_cards":
      return progress.cards === 0;
    case "no_gallery":
      return progress.galleriesSent === 0;
    case "not_paying":
      return progress.billingStatus === "trialing";
    default:
      return false;
  }
};

/** The day of the studio, 0 = the day it signed up (in its zone). */
export const studioDay = (
  createdAt: string | number,
  now: number,
  timeZone: string
) => {
  const first = dayKey(createdAt, timeZone);
  const today = dayKey(now, timeZone);
  let day = 0;

  // At most a month and a bit: the loop stays short.
  while (
    day <= TIP_MAX_DAY + TIP_CATCH_UP_DAYS &&
    addDays(first, day) < today
  ) {
    day += 1;
  }

  return day;
};

export interface TipRule {
  readonly condition: string;
  readonly day: number;
  readonly enabled: boolean;
  readonly id: number;
}

/**
 * Whether the tip may go on this day of the studio: from its day for a few
 * days (TIP_CATCH_UP_DAYS); a «stalled» one for the rest of the month,
 * since a studio can stall at any time.
 */
export const inWindow = (
  tip: Pick<TipRule, "condition" | "day">,
  day: number
) =>
  day >= tip.day &&
  (tip.condition === "stalled"
    ? day <= TIP_MAX_DAY
    : day - tip.day <= TIP_CATCH_UP_DAYS);

const order = (a: TipRule, b: TipRule) =>
  // The call offer first: it is the one that changes how the trial goes.
  Number(b.condition === "stalled") - Number(a.condition === "stalled") ||
  a.day - b.day ||
  a.id - b.id;

/**
 * The tip to send a studio today, or null: at most one a day, each once,
 * only while its condition holds.
 */
export const dueTip = <T extends TipRule>(
  tips: readonly T[],
  input: {
    readonly day: number;
    readonly now: number;
    readonly progress: StudioProgress;
    readonly sent: ReadonlySet<number>;
    readonly sentToday: boolean;
  }
): T | null => {
  if (input.sentToday) {
    return null;
  }

  return (
    tips
      .filter(
        (tip) =>
          tip.enabled &&
          !input.sent.has(tip.id) &&
          inWindow(tip, input.day) &&
          tipHolds(tip.condition, input.progress, input.now)
      )
      .sort(order)[0] ?? null
  );
};

/** What the studio would get next (for the panel), ignoring today's cap. */
export const nextTip = <T extends TipRule>(
  tips: readonly T[],
  input: {
    readonly day: number;
    readonly now: number;
    readonly progress: StudioProgress;
    readonly sent: ReadonlySet<number>;
  }
): T | null =>
  tips
    .filter(
      (tip) =>
        tip.enabled &&
        !input.sent.has(tip.id) &&
        (tip.day > input.day || inWindow(tip, input.day)) &&
        // A later one is guessed from what the studio has done so far.
        tipHolds(tip.condition, input.progress, input.now)
    )
    .sort((a, b) => a.day - b.day || order(a, b))[0] ?? null;

// ---------------------------------------------------------------------------
// Who gets tips
// ---------------------------------------------------------------------------

export interface TipAudienceRow {
  readonly billing_status: string;
  readonly created_at: string;
  readonly current_period_end: string | null;
  readonly suspended_at: string | null;
  readonly tips_stopped_at: string | null;
  readonly trial_ends_at: string | null;
}

/**
 * New studios that are trying or paying for Uphotox: not the courtesy ones
 * (they are ours), not paused, closed or that said «no more tips».
 */
export const getsTips = (row: TipAudienceRow, now: number) =>
  row.billing_status !== "comp" &&
  row.suspended_at === null &&
  row.tips_stopped_at === null &&
  billingOpen(row, now);

/**
 * The browser tests' accounts (delivered+…@resend.dev): the daily run never
 * writes to them, so a temporary studio left behind costs no email.
 */
export const isTestAddress = (email: string) =>
  email.toLowerCase().endsWith("@resend.dev");

// ---------------------------------------------------------------------------
// The text
// ---------------------------------------------------------------------------

export interface TipValues {
  /** Days of trial left; null when not on trial. */
  readonly daysLeft: number | null;
  /** The owner's first name, or empty. */
  readonly name: string;
  readonly studioName: string;
}

export const TIP_FIELDS = [
  { token: "{nombre}", text: "nombre de la dueña" },
  { token: "{estudio}", text: "nombre del estudio" },
  { token: "{dias}", text: "días de prueba que le quedan" },
] as const;

const SPACES = /\s+/;
const LEADING_NAME = /^\{nombre\},\s*/u;
const NAME = /,?\s*\{nombre\}/gu;
const SOURCE = /^[a-z0-9-]{1,40}$/;

/** «Osvaldo López» → «Osvaldo». */
export const firstName = (fullName: string | null | undefined) =>
  fullName?.trim().split(SPACES)[0] ?? "";

/**
 * Merge fields. Without a name, «Hola {nombre}:» reads «Hola:» and
 * «{nombre}, ¿lo…» reads «¿lo…».
 */
export const fillTip = (text: string, values: TipValues) => {
  const filled = text
    .replaceAll("{estudio}", values.studioName)
    .replaceAll(
      "{dias}",
      values.daysLeft === null ? "unos" : String(values.daysLeft)
    );

  if (values.name) {
    return filled.replaceAll("{nombre}", values.name);
  }

  return filled.replace(LEADING_NAME, "").replaceAll(NAME, "");
};

// ---------------------------------------------------------------------------
// The button
// ---------------------------------------------------------------------------

/** Where a tip's button may go: the app's own screens (the call and the opinion included). */
export const TIP_LINKS: readonly AppLink[] = APP_LINKS;

const TIP_LINKS_BY_HREF = new Map(TIP_LINKS.map((link) => [link.href, link]));

export const isTipLink = (href: string) => TIP_LINKS_BY_HREF.has(href);

/** The button's screen for this studio, or null (unknown, or its module is off). */
export const tipLink = (href: string | null, modules: readonly string[]) => {
  const link = href ? TIP_LINKS_BY_HREF.get(href) : undefined;

  if (!link || (link.module && !modules.includes(link.module))) {
    return null;
  }

  return link;
};

// ---------------------------------------------------------------------------
// The platform panel
// ---------------------------------------------------------------------------

/** The checks shown for each new studio (only the modules it has). */
export const progressItems = (progress: StudioProgress) =>
  [
    { label: "WhatsApp", done: progress.whatsapp },
    { label: "Logo", done: progress.hasLogo },
    ...(progress.modules.includes("catalog")
      ? [{ label: "Ofertas", done: progress.sessionTypes > 0 }]
      : []),
    ...(progress.modules.includes("booking")
      ? [{ label: "Formulario", done: progress.formEnabled }]
      : []),
    { label: "Tarjetas", done: progress.cards > 0 },
    ...(progress.modules.includes("galleries")
      ? [{ label: "Galería enviada", done: progress.galleriesSent > 0 }]
      : []),
    { label: "Equipo", done: progress.members > 1 },
  ] as const;

/**
 * A first WhatsApp message from Osvaldo to the owner, about the first thing
 * still to do (he edits it before sending).
 */
export const whatsappOpener = (
  progress: StudioProgress,
  values: Pick<TipValues, "name" | "studioName">
) => {
  const pending = progressItems(progress).find((item) => !item.done);
  const help = pending
    ? {
        WhatsApp: "a dejar listo tu estudio",
        Logo: "a poner tu logo y tu color",
        Ofertas: "a montar tus ofertas y paquetes",
        Formulario: "a dejar listo tu formulario de reserva",
        Tarjetas: "a pasar tus sesiones al tablero",
        "Galería enviada": "a mandar tu primera galería",
        Equipo: "a dar de alta a tu equipo",
      }[pending.label]
    : "con lo que necesites";
  const greeting = values.name ? `Hola ${values.name}` : "Hola";

  return `${greeting}, soy Osvaldo, de Uphotox. Vi que empezaste a probarlo con ${values.studioName}. ¿Te ayudo ${help}? En 15 minutos lo dejamos listo.`;
};

// ---------------------------------------------------------------------------
// Courtesy days (lib/courtesy-notify.tsx)
// ---------------------------------------------------------------------------

/**
 * Whole days given: from the old end (or now, if it had passed). Saving the
 * same end again counts from the end of the first 7 days, so a trial
 * lengthened before this email existed can still be told.
 */
export const extraDays = (input: {
  readonly createdAt: string;
  readonly newEnd: string;
  readonly now: number;
  readonly previousEnd: string | null;
}) => {
  const end = Date.parse(input.newEnd);
  const previous = input.previousEnd ? Date.parse(input.previousEnd) : null;
  const base =
    previous !== null && end > previous
      ? previous
      : Date.parse(input.createdAt) + PLAN.trialDays * 86_400_000;

  return Math.round((end - Math.max(base, input.now)) / 86_400_000);
};

// ---------------------------------------------------------------------------
// Opinions
// ---------------------------------------------------------------------------

export const FEEDBACK_SCORES = [
  { score: 1, label: "Nada útil" },
  { score: 2, label: "Poco" },
  { score: 3, label: "Regular" },
  { score: 4, label: "Útil" },
  { score: 5, label: "Me encanta" },
] as const;

export const MAX_FEEDBACK_TEXT = 2000;

/** Where an opinion came from (`?de=`), kept short and plain. */
export const feedbackSource = (value: unknown) =>
  typeof value === "string" && SOURCE.test(value) ? value : null;
