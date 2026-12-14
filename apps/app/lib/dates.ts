/**
 * Dates in the studio's time zone (studios.timezone). Pure, tested in
 * __tests__/dates.test.ts.
 *
 * Vercel renders in UTC and the browser in its local zone, so formatting a
 * date «locally» gave different text on each side (a session at 20:00 in
 * Miami showed as «28 nov, 01:00»). Every date the app shows — on the server,
 * in the browser and in emails — is formatted here in one explicit zone, so
 * both sides agree and no hydration warning has to be silenced.
 */

/** Where every studio so far works (Miami). */
export const DEFAULT_TIME_ZONE = "America/New_York";

/** Zones offered in Ajustes (any valid IANA name is accepted). */
export const TIME_ZONES: readonly { id: string; label: string }[] = [
  { id: "America/New_York", label: "Miami / Nueva York (hora del Este)" },
  { id: "America/Chicago", label: "Chicago / Texas (hora central)" },
  { id: "America/Denver", label: "Denver (hora de la montaña)" },
  { id: "America/Phoenix", label: "Arizona" },
  { id: "America/Los_Angeles", label: "Los Ángeles (hora del Pacífico)" },
  { id: "America/Puerto_Rico", label: "Puerto Rico" },
  { id: "America/Havana", label: "Cuba" },
  { id: "America/Santo_Domingo", label: "República Dominicana" },
  { id: "America/Mexico_City", label: "Ciudad de México" },
  { id: "America/Bogota", label: "Colombia" },
  { id: "America/Lima", label: "Perú" },
  { id: "America/Caracas", label: "Venezuela" },
  { id: "America/Santiago", label: "Chile" },
  { id: "America/Argentina/Buenos_Aires", label: "Argentina" },
  { id: "Europe/Madrid", label: "España (península)" },
];

const INPUT_VALUE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;

/** A name Intl understands, e.g. «America/New_York». */
export const isTimeZone = (value: string) => {
  if (!value) {
    return false;
  }

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

/** The studio's zone, or the default when missing or unknown. */
export const safeTimeZone = (value: string | null | undefined) =>
  value && isTimeZone(value) ? value : DEFAULT_TIME_ZONE;

const formatters = new Map<string, Intl.DateTimeFormat>();

const formatter = (
  locale: string,
  options: Intl.DateTimeFormatOptions,
  timeZone: string
) => {
  const key = `${locale}|${timeZone}|${JSON.stringify(options)}`;
  let found = formatters.get(key);

  if (!found) {
    found = new Intl.DateTimeFormat(locale, { ...options, timeZone });
    formatters.set(key, found);
  }

  return found;
};

const toDate = (value: string | number | Date) =>
  value instanceof Date ? value : new Date(value);

/** Spanish text of a date in a zone, e.g. options {day, month:"short"} → «27 nov». */
export const formatInZone = (
  value: string | number | Date,
  timeZone: string,
  options: Intl.DateTimeFormatOptions
) => formatter("es", options, timeZone).format(toDate(value));

export interface ZonedParts {
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
  readonly month: number;
  readonly year: number;
}

/** Calendar fields of an instant as seen in a zone. */
export const zonedParts = (
  value: string | number | Date,
  timeZone: string
): ZonedParts => {
  const parts = formatter(
    "en-US",
    {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    },
    timeZone
  ).formatToParts(toDate(value));
  const field = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  return {
    year: field("year"),
    month: field("month"),
    day: field("day"),
    hour: field("hour") % 24,
    minute: field("minute"),
  };
};

const pad = (value: number) => String(value).padStart(2, "0");

/** «2026-11-27»: the day of an instant in a zone (sortable). */
export const dayKey = (value: string | number | Date, timeZone: string) => {
  const { year, month, day } = zonedParts(value, timeZone);
  return `${year}-${pad(month)}-${pad(day)}`;
};

/**
 * Midnight in the studio's zone means «only the day is known» (imports from
 * a sheet with just a date): no photo session starts at 00:00.
 */
export const isDayOnly = (value: string | number | Date, timeZone: string) => {
  const { hour, minute } = zonedParts(value, timeZone);
  return hour === 0 && minute === 0;
};

/** Value for <input type="datetime-local"> showing the time in the zone. */
export const toZonedInput = (iso: string | null, timeZone: string) => {
  if (!iso) {
    return "";
  }

  const { year, month, day, hour, minute } = zonedParts(iso, timeZone);
  return `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}`;
};

/** The same calendar fields read as if they were UTC, in ms. */
const zonedAsUtc = (ms: number, timeZone: string) => {
  const { year, month, day, hour, minute } = zonedParts(ms, timeZone);
  return Date.UTC(year, month - 1, day, hour, minute);
};

/**
 * Wall-clock time in a zone → instant. «2026-11-27T20:00» in
 * America/New_York → «2026-11-28T01:00:00.000Z». Null when unreadable.
 * Times that do not exist (the hour skipped when clocks go forward) land
 * one hour later, as clocks do.
 */
export const zonedTimeToIso = (value: string, timeZone: string) => {
  const match = INPUT_VALUE.exec(value);

  if (!match) {
    return null;
  }

  const [year, month, day, hour, minute] = match.slice(1).map(Number) as [
    number,
    number,
    number,
    number,
    number,
  ];
  const wall = Date.UTC(year, month - 1, day, hour, minute);

  if (Number.isNaN(wall)) {
    return null;
  }

  // The zone's offset at that moment; recomputed once in case the first
  // guess fell on the other side of a daylight-saving change. The reading
  // that shows the same wall clock wins; in the hour that does not exist,
  // neither does and the later one is taken (as clocks jump forward).
  const first = wall - (zonedAsUtc(wall, timeZone) - wall);
  const second = wall - (zonedAsUtc(first, timeZone) - first);
  const matches = [first, second].find(
    (candidate) => zonedAsUtc(candidate, timeZone) === wall
  );

  return new Date(matches ?? Math.max(first, second)).toISOString();
};

/** First instant of the day an instant falls on, in a zone (ms). */
export const startOfDay = (value: string | number | Date, timeZone: string) =>
  Date.parse(
    zonedTimeToIso(`${dayKey(value, timeZone)}T00:00`, timeZone) ?? ""
  );

const DAY_MS = 86_400_000;

/** «2026-12-04» + 3 → «2026-12-07» (days as text, no zone involved). */
export const addDays = (day: string, days: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS)
    .toISOString()
    .slice(0, 10);

/** Weekday of a «YYYY-MM-DD» day: 0 = Sunday … 6 = Saturday. */
export const weekdayOf = (day: string) =>
  new Date(Date.parse(`${day}T00:00:00Z`)).getUTCDay();

/** Instant where a day starts in a zone (ms). */
export const dayStart = (day: string, timeZone: string) =>
  Date.parse(zonedTimeToIso(`${day}T00:00`, timeZone) ?? `${day}T00:00:00Z`);
