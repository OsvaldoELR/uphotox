// The deposit when booking (docs/plan-pagos.md, phase 5c): the form always
// saves the booking first (a «prereserva», its time held for some hours) and
// the deposit is a second step. Pure rules, used by the form and the server
// (which works the amount out again).

import { longDay, timeText } from "./calendar";
import type { Catalog } from "./catalog";
import { dayKey } from "./dates";
import { type DepositSetting, depositFor, toCents } from "./payments";

export const HOLD_HOURS = [2, 24, 48, 72] as const;
export const DEFAULT_HOLD_HOURS = 24;
export const MAX_DEPOSIT_POLICY = 1000;

export const toHoldHours = (value: number | null | undefined) =>
  HOLD_HOURS.find((hours) => hours === value) ?? DEFAULT_HOLD_HOURS;

/** What the public form needs to know about the deposit. */
export interface FormDeposit {
  readonly holdHours: number;
  /** Cancellation policy, next to the amount. */
  readonly policy: string | null;
  /** Each session type's deposit, already resolved (type or studio). */
  readonly settings: Readonly<Record<number, DepositSetting>>;
}

/** The deposit of what the client chose, in cents, or null without one. */
export const bookingDepositCents = (
  deposit: FormDeposit | null,
  catalog: Pick<Catalog, "extras" | "packages">,
  choice: {
    readonly extraIds: readonly number[];
    readonly packageId: number | null;
    readonly sessionTypeId: number | null;
  }
) => {
  const setting =
    deposit && choice.sessionTypeId
      ? deposit.settings[choice.sessionTypeId]
      : undefined;

  if (!setting) {
    return null;
  }

  const base = toCents(
    catalog.packages.find((pkg) => pkg.id === choice.packageId)?.price
  );
  const total =
    base === null
      ? null
      : catalog.extras
          .filter((extra) => choice.extraIds.includes(extra.id))
          .reduce((sum, extra) => sum + (toCents(extra.price) ?? 0), base);

  return depositFor(setting, total);
};

// --- A booking that waits ----------------------------------------------------------------

/** none: a firm session. expired: not paid in time, its time is free again. */
export type HoldState = "none" | "held" | "expired";

export const holdState = (
  holdUntil: string | null | undefined,
  now: number
): HoldState => {
  if (!holdUntil) {
    return "none";
  }

  return Date.parse(holdUntil) > now ? "held" : "expired";
};

/** A session's date, only when it is firm (paid, confirmed or no deposit). */
export const firmSessionAt = (card: {
  readonly hold_until: string | null;
  readonly session_at: string | null;
}) => (card.hold_until ? null : card.session_at);

/** «lunes, 29 de diciembre a las 17:00». */
export const momentText = (at: string | number, timeZone: string) =>
  `${longDay(dayKey(at, timeZone))} a las ${timeText(new Date(at).getTime(), timeZone)}`;

export interface CardHold {
  readonly state: "held" | "expired";
  /** «lunes, 29 de diciembre a las 17:00». */
  readonly until: string;
}

export const cardHold = (
  holdUntil: string | null | undefined,
  timeZone: string,
  now: number
): CardHold | null => {
  const state = holdState(holdUntil, now);
  return state === "none" || !holdUntil
    ? null
    : { state, until: momentText(holdUntil, timeZone) };
};

// --- The reminder -------------------------------------------------------------------------

const HOUR_MS = 3_600_000;
/** Not to someone who booked a moment ago… */
export const REMIND_AFTER_MS = HOUR_MS;
/** …nor when there is no time left to pay. */
export const REMIND_BEFORE_MS = HOUR_MS;

/**
 * Whether the daily job (mornings) reminds of an unpaid deposit: once, while
 * the time is still held.
 */
export const depositReminderDue = (
  input: {
    readonly createdAt: string;
    readonly holdUntil: string | null;
    readonly remindedAt: string | null;
    readonly wanted: boolean;
  },
  now: number
) =>
  input.wanted &&
  !input.remindedAt &&
  Boolean(input.holdUntil) &&
  now - Date.parse(input.createdAt) >= REMIND_AFTER_MS &&
  Date.parse(input.holdUntil as string) - now >= REMIND_BEFORE_MS;
