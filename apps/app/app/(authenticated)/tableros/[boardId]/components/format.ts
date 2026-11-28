import {
  formatInZone,
  isDayOnly,
  toZonedInput,
  zonedTimeToIso,
} from "@/lib/dates";

const DATE_TIME: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
};

const DATE_ONLY: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
};

const DAY = 86_400_000;
const NAME_SEPARATORS = /[\s@._-]+/;

/**
 * In the studio's time zone (same text on the server and in the browser).
 * Midnight shows only the day (imported sessions without a time).
 */
export const formatDateTime = (iso: string, timeZone: string) =>
  formatInZone(iso, timeZone, isDayOnly(iso, timeZone) ? DATE_ONLY : DATE_TIME);

export const timeInStage = (iso: string) => {
  const days = Math.floor((Date.now() - Date.parse(iso)) / DAY);
  return days <= 0 ? "hoy" : `${days} d`;
};

export const initials = (name: string) =>
  name
    .split(NAME_SEPARATORS)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

/** ISO timestamp → <input type="datetime-local"> value in the studio's zone. */
export const toLocalInput = (iso: string | null, timeZone: string) =>
  toZonedInput(iso, timeZone);

/** datetime-local value (studio's wall clock) → ISO timestamp. */
export const fromLocalInput = (value: string, timeZone: string) =>
  value ? zonedTimeToIso(value, timeZone) : null;

/** Halfway between the neighbours a card is dropped between. */
export const positionBetween = (
  before: number | undefined,
  after: number | undefined
) => {
  if (before === undefined && after === undefined) {
    return 1024;
  }

  if (before === undefined) {
    return (after as number) / 2;
  }

  if (after === undefined) {
    return before + 1024;
  }

  return (before + after) / 2;
};
