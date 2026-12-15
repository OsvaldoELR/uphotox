/**
 * Reading an .ics file (RFC 5545) exported from Google Calendar, Apple
 * Calendar or Outlook, to bring its events into the Agenda as blocks (or
 * events). Runs in the browser for the preview; the server action checks
 * every event again. Pure, tested in __tests__/ics-import.test.ts.
 *
 * What it understands: single events (timed or whole days), repeating ones
 * (daily, weekly on some days, monthly by day or «the second Monday»,
 * yearly) with their exceptions and moved occurrences, cancelled ones,
 * «free» ones (shown, not ticked). Only what has not ended yet, and repeats
 * up to a year ahead.
 */
import {
  addDays,
  dayKey,
  dayStart,
  isTimeZone,
  zonedParts,
  zonedTimeToIso,
} from "./dates";

export interface ImportedEvent {
  readonly allDay: boolean;
  /** Name of the calendar it came from (X-WR-CALNAME or the file name). */
  readonly calendar: string;
  /** Exclusive end (ms); for whole days, 00:00 after the last day. */
  readonly end: number;
  /** Whole days: the day after the last; else the day it ends. */
  readonly endDay: string;
  /** Marked «free» (TRANSP:TRANSPARENT) in the other calendar. */
  readonly free: boolean;
  readonly notes: string | null;
  /** One occurrence of a repeating event. */
  readonly repeats: boolean;
  readonly start: number;
  readonly startDay: string;
  readonly title: string;
  /** Stable across imports: the event's UID, «uid#start» for occurrences. */
  readonly uid: string;
}

export interface ImportSkipped {
  /** Cancelled in the other calendar. */
  cancelled: number;
  /** Over MAX_IMPORT_EVENTS. */
  limit: number;
  /** Already over. */
  past: number;
  /** A repetition rule this reader does not follow. */
  unsupported: number;
  /** Uphotox's own entries (its calendar link): they are here already. */
  uphotox: number;
}

export interface IcsResult {
  readonly events: ImportedEvent[];
  readonly skipped: ImportSkipped;
}

/** At most this many events per import. */
export const MAX_IMPORT_EVENTS = 1000;
/** Repeating events are followed up to this many days ahead. */
export const REPEAT_DAYS = 366;
export const MAX_TITLE = 120;
export const MAX_NOTES = 1000;
export const MAX_UID = 300;
/** The browser sends the events in pieces this size (action body limit). */
export const IMPORT_CHUNK = 200;

const DAY_MS = 86_400_000;
const pad = (value: number) => String(value).padStart(2, "0");
const HOUR_MS = 3_600_000;

export const emptySkipped = (): ImportSkipped => ({
  cancelled: 0,
  limit: 0,
  past: 0,
  unsupported: 0,
  uphotox: 0,
});

// --- Lines and properties ---------------------------------------------------------

interface Property {
  readonly name: string;
  readonly params: Readonly<Record<string, string>>;
  readonly value: string;
}

const FOLDED = /\r?\n[ \t]|\r[ \t]/g;
const LINE_BREAK = /\r\n|\r|\n/;
const QUOTES = /^"|"$/g;

/** «NAME;PARAM=x:value» → property; null when there is no colon. */
const parseLine = (line: string): Property | null => {
  let quoted = false;
  let colon = -1;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      quoted = !quoted;
    } else if (char === ":" && !quoted) {
      colon = index;
      break;
    }
  }

  if (colon < 1) {
    return null;
  }

  const [name = "", ...rest] = line.slice(0, colon).split(";");
  const params: Record<string, string> = {};

  for (const part of rest) {
    const equals = part.indexOf("=");
    if (equals > 0) {
      params[part.slice(0, equals).toUpperCase()] = part
        .slice(equals + 1)
        .replace(QUOTES, "");
    }
  }

  return { name: name.toUpperCase(), params, value: line.slice(colon + 1) };
};

const ESCAPED = /\\([\\;,nN])/g;

/** «a\, b\nc» → «a, b⏎c». */
export const unescapeText = (value: string) =>
  value.replace(ESCAPED, (_, char: string) =>
    char === "n" || char === "N" ? "\n" : char
  );

const BREAK_TAGS = /<br\s*\/?>|<\/p>|<\/div>|<\/li>/gi;
const TAGS = /<[^>]*>/g;
const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
};
const ENTITY = /&(?:amp|lt|gt|quot|#39|nbsp);/g;
const SPACES = /[ \t]+/g;
const BLANK_LINES = /\n{3,}/g;

/** Google writes descriptions as HTML: plain text with its line breaks. */
export const plainText = (value: string) =>
  value
    .replace(BREAK_TAGS, "\n")
    .replace(TAGS, "")
    .replace(ENTITY, (entity) => ENTITIES[entity] ?? entity)
    .split("\n")
    .map((line) => line.replace(SPACES, " ").trim())
    .join("\n")
    .replace(BLANK_LINES, "\n\n")
    .trim();

// --- Dates --------------------------------------------------------------------------

/** Outlook writes Windows zone names. The usual ones, to IANA. */
const WINDOWS_ZONES: Readonly<Record<string, string>> = {
  "Eastern Standard Time": "America/New_York",
  "Central Standard Time": "America/Chicago",
  "Mountain Standard Time": "America/Denver",
  "US Mountain Standard Time": "America/Phoenix",
  "Pacific Standard Time": "America/Los_Angeles",
  "Alaskan Standard Time": "America/Anchorage",
  "Hawaiian Standard Time": "Pacific/Honolulu",
  "Atlantic Standard Time": "America/Halifax",
  "SA Pacific Standard Time": "America/Bogota",
  "Central America Standard Time": "America/Guatemala",
  "Central Standard Time (Mexico)": "America/Mexico_City",
  "Venezuela Standard Time": "America/Caracas",
  "Argentina Standard Time": "America/Argentina/Buenos_Aires",
  "Pacific SA Standard Time": "America/Santiago",
  "Cuba Standard Time": "America/Havana",
  "Romance Standard Time": "Europe/Madrid",
  UTC: "UTC",
};

const zoneOf = (name: string | undefined) => {
  if (!name) {
    return null;
  }
  const windows = WINDOWS_ZONES[name];
  if (windows) {
    return windows;
  }
  return isTimeZone(name) ? name : null;
};

/** A DTSTART/DTEND/EXDATE value: a day, an instant, or a wall clock. */
type When =
  | { readonly kind: "date"; readonly day: string }
  | { readonly kind: "time"; readonly ms: number; readonly zone: string };

const DATE = /^(\d{4})(\d{2})(\d{2})$/;
const DATE_TIME = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/;

/** Wall clock «2026-12-15» + minutes after midnight in a zone → instant. */
const wallToMs = (day: string, minutes: number, zone: string) =>
  Date.parse(
    zonedTimeToIso(
      `${day}T${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`,
      zone
    ) ?? ""
  );

const readValue = (value: string, tzid: string | undefined, zone: string) => {
  const date = DATE.exec(value);
  if (date) {
    return { kind: "date", day: `${date[1]}-${date[2]}-${date[3]}` } as When;
  }

  const match = DATE_TIME.exec(value);
  if (!match) {
    return null;
  }

  const [y, mo, d, h, mi, s] = match.slice(1, 7).map(Number) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  if (match[7]) {
    const ms = Date.UTC(y, mo - 1, d, h, mi, s);
    return Number.isNaN(ms) ? null : ({ kind: "time", ms, zone } as When);
  }

  const wallZone = zoneOf(tzid) ?? zone;
  const ms = wallToMs(
    `${match[1]}-${match[2]}-${match[3]}`,
    h * 60 + mi,
    wallZone
  );
  return Number.isNaN(ms)
    ? null
    : ({ kind: "time", ms, zone: wallZone } as When);
};

const readWhen = (property: Property | undefined, zone: string) =>
  property
    ? readValue(property.value.trim(), property.params.TZID, zone)
    : null;

/** EXDATE can hold several values separated by commas. */
const readWhens = (property: Property, zone: string) =>
  property.value
    .split(",")
    .map((value) => readValue(value.trim(), property.params.TZID, zone))
    .filter((when): when is When => when !== null);

const DURATION =
  /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/;

/** «PT1H30M» → ms; null when unreadable. */
export const durationMs = (value: string) => {
  const match = DURATION.exec(value.trim());
  if (!match) {
    return null;
  }
  const [, sign, weeks, days, hours, minutes, seconds] = match;
  const total =
    Number(weeks ?? 0) * 7 * DAY_MS +
    Number(days ?? 0) * DAY_MS +
    Number(hours ?? 0) * HOUR_MS +
    Number(minutes ?? 0) * 60_000 +
    Number(seconds ?? 0) * 1000;
  return sign === "-" ? -total : total;
};

// --- Repetition (RRULE) ---------------------------------------------------------------

type Frequency = "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";

interface Rule {
  readonly byDay: readonly { readonly nth: number; readonly weekday: number }[];
  readonly byMonth: readonly number[];
  readonly byMonthDay: readonly number[];
  readonly count: number | null;
  readonly frequency: Frequency;
  readonly interval: number;
  readonly until: When | null;
}

const WEEKDAY_CODES = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const BY_DAY = /^([+-]?\d{1,2})?(SU|MO|TU|WE|TH|FR|SA)$/;
const FREQUENCIES = new Set(["DAILY", "WEEKLY", "MONTHLY", "YEARLY"]);
const KNOWN_PARTS = new Set([
  "FREQ",
  "INTERVAL",
  "COUNT",
  "UNTIL",
  "BYDAY",
  "BYMONTH",
  "BYMONTHDAY",
  "WKST",
]);

const numbers = (value: string | undefined) =>
  value ? value.split(",").map(Number) : [];

const readByDay = (value: string | undefined) => {
  const days: { nth: number; weekday: number }[] = [];
  for (const part of value ? value.split(",") : []) {
    const match = BY_DAY.exec(part.trim());
    if (!match) {
      return null;
    }
    days.push({
      nth: Number(match[1] ?? 0),
      weekday: WEEKDAY_CODES.indexOf(match[2] ?? ""),
    });
  }
  return days;
};

/** null when the rule uses something this reader does not follow. */
export const parseRule = (value: string, zone: string): Rule | null => {
  const parts: Record<string, string> = {};
  for (const part of value.split(";")) {
    const [key = "", rest = ""] = part.split("=");
    parts[key.toUpperCase()] = rest;
  }

  const frequency = parts.FREQ ?? "";
  const byDay = readByDay(parts.BYDAY);
  const byMonth = numbers(parts.BYMONTH);
  const byMonthDay = numbers(parts.BYMONTHDAY);
  const interval = Number(parts.INTERVAL ?? 1);
  const count = parts.COUNT ? Number(parts.COUNT) : null;

  const unknown = Object.keys(parts).some((key) => !KNOWN_PARTS.has(key));
  const wrongNumbers = [...byMonth, ...byMonthDay, interval, count ?? 1].some(
    (n) => !Number.isInteger(n) || n === 0
  );
  // «The second Monday» only makes sense by month (or in one month a year).
  const nthDays = byDay?.some((day) => day.nth !== 0) ?? false;
  const nthOutOfPlace =
    nthDays &&
    !(frequency === "MONTHLY" || (frequency === "YEARLY" && byMonth.length));

  if (
    !(FREQUENCIES.has(frequency) && byDay) ||
    unknown ||
    wrongNumbers ||
    interval < 1 ||
    nthOutOfPlace ||
    (frequency === "YEARLY" && byDay.length > 0 && !byMonth.length)
  ) {
    return null;
  }

  return {
    byDay,
    byMonth,
    byMonthDay,
    count,
    frequency: frequency as Frequency,
    interval,
    until: parts.UNTIL ? readValue(parts.UNTIL, undefined, zone) : null,
  };
};

const weekdayOf = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();

const daysInMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

const dayText = (year: number, month: number, day: number) =>
  `${year}-${pad(month)}-${pad(day)}`;

/** Days of one month matching BYDAY (with or without «2MO», «-1FR»). */
const monthWeekdays = (year: number, month: number, byDay: Rule["byDay"]) => {
  const length = daysInMonth(year, month);
  const found: number[] = [];

  for (const { nth, weekday } of byDay) {
    const matching: number[] = [];
    for (let day = 1; day <= length; day += 1) {
      if (weekdayOf(dayText(year, month, day)) === weekday) {
        matching.push(day);
      }
    }
    if (nth === 0) {
      found.push(...matching);
    } else {
      const pick = nth > 0 ? matching[nth - 1] : matching.at(nth);
      if (pick !== undefined) {
        found.push(pick);
      }
    }
  }

  return found;
};

/** Days of one month matching BYMONTHDAY (negative = from the end). */
const monthDays = (year: number, month: number, byMonthDay: number[]) => {
  const length = daysInMonth(year, month);
  return byMonthDay
    .map((day) => (day > 0 ? day : length + day + 1))
    .filter((day) => day >= 1 && day <= length);
};

/** Candidate days of one period (a day, a week, a month or a year). */
const periodDays = (rule: Rule, first: string, period: number): string[] => {
  const [year = 0, month = 1, day = 1] = first.split("-").map(Number);

  if (rule.frequency === "DAILY") {
    return [addDays(first, period * rule.interval)];
  }

  if (rule.frequency === "WEEKLY") {
    // Weeks start on Monday (RFC default).
    const monday = addDays(first, -((weekdayOf(first) + 6) % 7));
    const base = addDays(monday, period * rule.interval * 7);
    const weekdays = rule.byDay.length
      ? rule.byDay.map((entry) => entry.weekday)
      : [weekdayOf(first)];
    return weekdays.map((weekday) => addDays(base, (weekday + 6) % 7)).sort();
  }

  const months =
    rule.frequency === "MONTHLY"
      ? [month - 1 + period * rule.interval]
      : (rule.byMonth.length
          ? [...rule.byMonth].sort((a, b) => a - b)
          : [month]
        ).map((m) => (year + period * rule.interval - year) * 12 + m - 1);

  return months.flatMap((offset) => {
    const y = year + Math.floor(offset / 12);
    const m = (offset % 12) + 1;
    let days: number[];
    if (rule.byDay.length) {
      days = monthWeekdays(y, m, rule.byDay);
    } else if (rule.byMonthDay.length) {
      days = monthDays(y, m, [...rule.byMonthDay]);
    } else {
      days = day <= daysInMonth(y, m) ? [day] : [];
    }
    return [...new Set(days)]
      .sort((a, b) => a - b)
      .map((d) => dayText(y, m, d));
  });
};

/** Enough for a daily event that started decades ago. */
const MAX_PERIODS = 40_000;

/** Days of a repeating event from its first day to `lastDay` (included). */
export const repeatDays = (rule: Rule, first: string, lastDay: string) => {
  const days: string[] = [];
  let seen = 0;

  for (let period = 0; period < MAX_PERIODS; period += 1) {
    const candidates = periodDays(rule, first, period).filter(
      (day) =>
        day >= first &&
        (rule.frequency !== "DAILY" ||
          !rule.byDay.length ||
          rule.byDay.some((entry) => entry.weekday === weekdayOf(day))) &&
        (rule.frequency !== "DAILY" ||
          !rule.byMonth.length ||
          rule.byMonth.includes(Number(day.slice(5, 7))))
    );

    for (const day of candidates) {
      if (day > lastDay || (rule.count !== null && seen >= rule.count)) {
        return days;
      }
      seen += 1;
      days.push(day);
    }

    if (candidates.length === 0) {
      const next = periodDays(rule, first, period + 1)[0];
      if (next && next > lastDay) {
        return days;
      }
    }
  }

  return days;
};

// --- Events ---------------------------------------------------------------------------

type Fields = Map<string, Property[]>;

const field = (fields: Fields, name: string) => fields.get(name)?.[0];

const text = (fields: Fields, name: string) => {
  const property = field(fields, name);
  return property ? unescapeText(property.value).trim() : "";
};

/** One VEVENT as it is in the file, before following its repetition. */
interface Source {
  readonly allDay: boolean;
  /** Minutes after midnight in `zone` (timed). */
  readonly clock: number;
  readonly exceptions: ReadonlySet<string>;
  readonly firstDay: string;
  readonly free: boolean;
  /** Whole days: number of days; else ms. */
  readonly length: number;
  readonly notes: string | null;
  readonly recurrence: When | null;
  readonly rule: string | null;
  readonly start: When;
  readonly title: string;
  readonly uid: string;
  readonly zone: string;
}

/** Key that matches an occurrence with its EXDATE or RECURRENCE-ID. */
const whenKey = (when: When) =>
  when.kind === "date" ? `d:${when.day}` : `t:${when.ms}`;

const notesOf = (fields: Fields) => {
  const location = plainText(text(fields, "LOCATION"));
  const description = plainText(text(fields, "DESCRIPTION"));
  const joined = [location && `Lugar: ${location}`, description]
    .filter(Boolean)
    .join("\n\n");
  return joined ? joined.slice(0, MAX_NOTES) : null;
};

const lengthOf = (fields: Fields, start: When, zone: string) => {
  const end = readWhen(field(fields, "DTEND"), zone);
  const duration = field(fields, "DURATION");
  const fromDuration = duration ? durationMs(duration.value) : null;

  if (start.kind === "date") {
    const days =
      end?.kind === "date"
        ? Math.round(
            (Date.parse(`${end.day}T00:00:00Z`) -
              Date.parse(`${start.day}T00:00:00Z`)) /
              DAY_MS
          )
        : Math.round((fromDuration ?? DAY_MS) / DAY_MS);
    return Math.min(Math.max(days, 1), 366);
  }

  const ms = end?.kind === "time" ? end.ms - start.ms : fromDuration;
  // Without an end, an hour (RFC says an instant, which blocks nothing).
  return ms && ms > 0 ? Math.min(ms, 366 * DAY_MS) : HOUR_MS;
};

const sourceOf = (fields: Fields, zone: string): Source | null => {
  const start = readWhen(field(fields, "DTSTART"), zone);
  if (!start) {
    return null;
  }

  const startZone = start.kind === "time" ? start.zone : zone;
  const parts = start.kind === "time" ? zonedParts(start.ms, startZone) : null;
  const exceptions = new Set<string>();
  for (const property of fields.get("EXDATE") ?? []) {
    for (const when of readWhens(property, zone)) {
      exceptions.add(whenKey(when));
    }
  }

  const uidText = text(fields, "UID");
  const title = text(fields, "SUMMARY").slice(0, MAX_TITLE).trim() || "Ocupado";

  return {
    allDay: start.kind === "date",
    clock: parts ? parts.hour * 60 + parts.minute : 0,
    exceptions,
    firstDay: start.kind === "date" ? start.day : dayKey(start.ms, startZone),
    free: text(fields, "TRANSP").toUpperCase() === "TRANSPARENT",
    length: lengthOf(fields, start, zone),
    notes: notesOf(fields),
    recurrence: readWhen(field(fields, "RECURRENCE-ID"), zone),
    rule: field(fields, "RRULE")?.value ?? null,
    start,
    title,
    uid: uidText || `${title}-${field(fields, "DTSTART")?.value ?? ""}`,
    zone: startZone,
  };
};

/** An occurrence of `source` starting on `day`. */
const occurrence = (
  source: Source,
  day: string,
  input: { calendar: string; timeZone: string; uid: string; repeats: boolean }
): ImportedEvent => {
  if (source.allDay) {
    const endDay = addDays(day, source.length);
    return {
      allDay: true,
      calendar: input.calendar,
      end: dayStart(endDay, input.timeZone),
      endDay,
      free: source.free,
      notes: source.notes,
      repeats: input.repeats,
      start: dayStart(day, input.timeZone),
      startDay: day,
      title: source.title,
      uid: input.uid,
    };
  }

  const start = wallToMs(day, source.clock, source.zone);
  const end = start + source.length;
  return {
    allDay: false,
    calendar: input.calendar,
    end,
    endDay: dayKey(end, input.timeZone),
    free: source.free,
    notes: source.notes,
    repeats: input.repeats,
    start,
    startDay: dayKey(start, input.timeZone),
    title: source.title,
    uid: input.uid,
  };
};

const occurrenceUid = (uid: string, when: When) =>
  `${uid}#${when.kind === "date" ? when.day : new Date(when.ms).toISOString()}`.slice(
    0,
    MAX_UID
  );

interface FileState {
  current: Fields | null;
  /** Components nested in the event (VALARM): their lines are ignored. */
  depth: number;
  readonly events: Fields[];
  name: string;
  zone: string;
}

const readProperty = (state: FileState, property: Property) => {
  const value = property.value.trim().toUpperCase();
  const { current } = state;

  if (property.name === "BEGIN") {
    if (!current && value === "VEVENT") {
      state.current = new Map();
    } else if (current) {
      state.depth += 1;
    }
    return;
  }

  if (property.name === "END") {
    if (current && state.depth === 0 && value === "VEVENT") {
      state.events.push(current);
      state.current = null;
    } else if (current) {
      state.depth -= 1;
    }
    return;
  }

  if (current) {
    if (state.depth === 0) {
      current.set(property.name, [
        ...(current.get(property.name) ?? []),
        property,
      ]);
    }
  } else if (property.name === "X-WR-CALNAME") {
    state.name = unescapeText(property.value).trim();
  } else if (property.name === "X-WR-TIMEZONE") {
    state.zone = property.value.trim();
  }
};

/** The VEVENT blocks of a file and the calendar's own name and zone. */
const readFile = (content: string) => {
  const state: FileState = {
    current: null,
    depth: 0,
    events: [],
    name: "",
    zone: "",
  };

  for (const line of content.replace(FOLDED, "").split(LINE_BREAK)) {
    const property = parseLine(line);
    if (property) {
      readProperty(state, property);
    }
  }

  return state;
};

interface ParseContext {
  readonly calendar: string;
  readonly lastDay: string;
  /** Moved or cancelled occurrences of repeating events, by UID. */
  readonly overridden: ReadonlyMap<string, ReadonlySet<string>>;
  readonly timeZone: string;
  readonly zone: string;
}

/** The occurrences of a repeating event up to `lastDay`. */
const expandSeries = (source: Source, rule: Rule, context: ParseContext) => {
  const moved = context.overridden.get(source.uid);

  return repeatDays(rule, source.firstDay, context.lastDay).flatMap((day) => {
    const when: When = source.allDay
      ? { kind: "date", day }
      : {
          kind: "time",
          ms: wallToMs(day, source.clock, source.zone),
          zone: context.zone,
        };
    const key = whenKey(when);
    const removed =
      source.exceptions.has(key) ||
      source.exceptions.has(`d:${day}`) ||
      moved?.has(key) ||
      beyondUntil(rule.until, when);

    return removed
      ? []
      : [
          occurrence(source, day, {
            calendar: context.calendar,
            timeZone: context.timeZone,
            uid: occurrenceUid(source.uid, when),
            repeats: true,
          }),
        ];
  });
};

/** What one VEVENT adds, or why it adds nothing. */
const sourceEvents = (
  source: Source,
  cancelled: boolean,
  context: ParseContext
): ImportedEvent[] | keyof ImportSkipped => {
  const single = (uid: string, repeats: boolean) => [
    occurrence(source, source.firstDay, {
      calendar: context.calendar,
      timeZone: context.timeZone,
      uid,
      repeats,
    }),
  ];

  if (source.uid.toLowerCase().endsWith("@uphotox.com")) {
    return "uphotox";
  }

  if (source.recurrence) {
    // A moved occurrence: its own event, keyed by the original time.
    return cancelled
      ? []
      : single(occurrenceUid(source.uid, source.recurrence), true);
  }

  if (cancelled) {
    return "cancelled";
  }

  if (!source.rule) {
    return single(source.uid.slice(0, MAX_UID), false);
  }

  const rule = parseRule(source.rule, context.zone);
  return rule ? expandSeries(source, rule, context) : "unsupported";
};

/**
 * The events of one .ics file that have not ended yet, in the studio zone
 * (floating times and unknown zones are read in the calendar's or the
 * studio's zone).
 */
export const parseIcs = (
  content: string,
  input: {
    /** Shown when the file has no X-WR-CALNAME. */
    readonly fileName: string;
    readonly now: number;
    readonly timeZone: string;
  }
): IcsResult => {
  const file = readFile(content);
  const zone = zoneOf(file.zone) ?? input.timeZone;
  const skipped = emptySkipped();
  const events: ImportedEvent[] = [];

  const sources = file.events.flatMap((fields) => {
    const source = sourceOf(fields, zone);
    const cancelled = text(fields, "STATUS").toUpperCase() === "CANCELLED";
    return source ? [{ cancelled, source }] : [];
  });

  const overridden = new Map<string, Set<string>>();
  for (const { source } of sources) {
    if (source.recurrence) {
      const keys = overridden.get(source.uid) ?? new Set<string>();
      keys.add(whenKey(source.recurrence));
      overridden.set(source.uid, keys);
    }
  }

  const context: ParseContext = {
    calendar: file.name || input.fileName,
    lastDay: addDays(dayKey(input.now, input.timeZone), REPEAT_DAYS),
    overridden,
    timeZone: input.timeZone,
    zone,
  };

  for (const { cancelled, source } of sources) {
    const found = sourceEvents(source, cancelled, context);

    if (typeof found === "string") {
      skipped[found] += 1;
      continue;
    }

    const upcoming = found.filter((event) => event.end > input.now);
    // A repeating event's past occurrences are not news; a single one is.
    if (!(source.rule || source.recurrence)) {
      skipped.past += found.length - upcoming.length;
    }
    events.push(...upcoming);
  }

  return finish(events, skipped);
};

const beyondUntil = (until: When | null, when: When) => {
  if (!until) {
    return false;
  }
  if (until.kind === "date") {
    return (
      (when.kind === "date" ? when.day : dayKey(when.ms, when.zone)) > until.day
    );
  }
  return when.kind === "time"
    ? when.ms > until.ms
    : dayStart(when.day, until.zone) > until.ms;
};

/** Sorted by start, one per UID, capped at MAX_IMPORT_EVENTS. */
const finish = (events: ImportedEvent[], skipped: ImportSkipped): IcsResult => {
  const unique = new Map<string, ImportedEvent>();
  for (const event of events) {
    unique.set(event.uid, event);
  }
  const sorted = [...unique.values()].sort(
    (a, b) => a.start - b.start || a.title.localeCompare(b.title)
  );
  skipped.limit += Math.max(0, sorted.length - MAX_IMPORT_EVENTS);
  return { events: sorted.slice(0, MAX_IMPORT_EVENTS), skipped };
};

/** Several files (a Google export has one per calendar) into one list. */
export const mergeResults = (results: readonly IcsResult[]): IcsResult => {
  const skipped = emptySkipped();
  for (const result of results) {
    for (const key of Object.keys(skipped) as (keyof ImportSkipped)[]) {
      skipped[key] += result.skipped[key];
    }
  }
  return finish(
    results.flatMap((result) => result.events),
    skipped
  );
};

/** «3 ya pasados · 1 cancelado» for the preview; empty when none. */
export const skippedText = (skipped: ImportSkipped) => {
  const parts: string[] = [];
  const plural = (n: number, one: string, many: string) =>
    `${n} ${n === 1 ? one : many}`;
  if (skipped.past) {
    parts.push(plural(skipped.past, "ya pasado", "ya pasados"));
  }
  if (skipped.cancelled) {
    parts.push(plural(skipped.cancelled, "cancelado", "cancelados"));
  }
  if (skipped.uphotox) {
    parts.push(plural(skipped.uphotox, "de Uphotox", "de Uphotox"));
  }
  if (skipped.unsupported) {
    parts.push(
      plural(
        skipped.unsupported,
        "que se repite de una forma que no sé leer",
        "que se repiten de una forma que no sé leer"
      )
    );
  }
  if (skipped.limit) {
    parts.push(
      plural(skipped.limit, "de más (máximo 1000)", "de más (máximo 1000)")
    );
  }
  return parts.join(" · ");
};
