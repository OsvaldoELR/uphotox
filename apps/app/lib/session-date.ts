import { dayKey, formatInZone, isDayOnly } from "./dates";

const WITH_TIME: Intl.DateTimeFormatOptions = {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
};

const DAY_ONLY: Intl.DateTimeFormatOptions = {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
};

const SHORT: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };

const SHORT_WITH_YEAR: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
};

// Dates are shown in the studio's time zone (lib/dates.ts), so the server
// and the browser write the same text.

/** "15 nov" this year, "15 nov 2027" otherwise. */
export const formatShortDate = (
  iso: string,
  timeZone: string,
  now: Date = new Date()
) => {
  const sameYear =
    dayKey(iso, timeZone).slice(0, 4) === dayKey(now, timeZone).slice(0, 4);
  return formatInZone(iso, timeZone, sameYear ? SHORT : SHORT_WITH_YEAR);
};

/** "sáb, 15 nov 2026, 10:30"; just the day when the time is 00:00. */
export const formatSessionDate = (iso: string, timeZone: string) =>
  formatInZone(iso, timeZone, isDayOnly(iso, timeZone) ? DAY_ONLY : WITH_TIME);
