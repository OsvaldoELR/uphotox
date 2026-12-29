/**
 * Pure rules of the Agenda (module «calendar», step 3 of
 * docs/plan-lanzamiento.md). Tested in __tests__/calendar.test.ts.
 *
 * Days are «YYYY-MM-DD» in the studio's zone; instants are ms. Sessions are
 * the cards with session_at (a card at 00:00 is «day only», shown as a
 * whole-day entry); blocks and events come from calendar_events. Weeks start
 * on Sunday, as calendars in the US do.
 */

import {
  addDays,
  dayKey,
  dayStart,
  formatInZone,
  isDayOnly,
  weekdayOf,
  zonedTimeToIso,
} from "./dates";

// --- Views and ranges --------------------------------------------------------------

export type CalendarView = "mes" | "semana" | "dia" | "lista";

export const CALENDAR_VIEWS: readonly { id: CalendarView; label: string }[] = [
  { id: "mes", label: "Mes" },
  { id: "semana", label: "Semana" },
  { id: "dia", label: "Día" },
  { id: "lista", label: "Lista" },
];

export const isCalendarView = (value: unknown): value is CalendarView =>
  CALENDAR_VIEWS.some((view) => view.id === value);

/** Days the list view shows from its first day. */
export const LIST_DAYS = 30;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A «YYYY-MM-DD» from the address bar, or null. */
export const toDay = (value: unknown) =>
  typeof value === "string" &&
  DAY.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
  new Date(`${value}T00:00:00Z`).toISOString().startsWith(value)
    ? value
    : null;

/** Sunday of the week a day falls in. */
export const weekStart = (day: string) => addDays(day, -weekdayOf(day));

const firstOfMonth = (day: string) => `${day.slice(0, 7)}-01`;

const nextMonth = (day: string) => {
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(5, 7));
  return month === 12
    ? `${year + 1}-01-01`
    : `${year}-${String(month + 1).padStart(2, "0")}-01`;
};

const previousMonth = (day: string) => {
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(5, 7));
  return month === 1
    ? `${year - 1}-12-01`
    : `${year}-${String(month - 1).padStart(2, "0")}-01`;
};

/** The days a view shows: [from, to) as «YYYY-MM-DD». */
export const viewRange = (view: CalendarView, day: string) => {
  if (view === "mes") {
    const first = firstOfMonth(day);
    const last = addDays(nextMonth(first), -1);
    return { from: weekStart(first), to: addDays(weekStart(last), 7) };
  }

  if (view === "semana") {
    const from = weekStart(day);
    return { from, to: addDays(from, 7) };
  }

  if (view === "dia") {
    return { from: day, to: addDays(day, 1) };
  }

  return { from: day, to: addDays(day, LIST_DAYS) };
};

/** The day «‹» or «›» goes to. */
export const shiftDay = (view: CalendarView, day: string, step: 1 | -1) => {
  if (view === "mes") {
    return step === 1 ? nextMonth(day) : previousMonth(day);
  }

  const days = { semana: 7, dia: 1, lista: LIST_DAYS }[view];
  return addDays(day, step * days);
};

/** Every day of [from, to). */
export const daysBetween = (from: string, to: string) => {
  const days: string[] = [];

  for (let day = from; day < to; day = addDays(day, 1)) {
    days.push(day);
  }

  return days;
};

/** The month view as weeks of seven days. */
export const monthWeeks = (day: string) => {
  const { from, to } = viewRange("mes", day);
  const days = daysBetween(from, to);
  const weeks: string[][] = [];

  for (let index = 0; index < days.length; index += 7) {
    weeks.push(days.slice(index, index + 7));
  }

  return weeks;
};

// Day strings carry no zone: they are formatted at noon UTC in UTC.
const dayText = (day: string, options: Intl.DateTimeFormatOptions) =>
  formatInZone(`${day}T12:00:00Z`, "UTC", options);

/** «diciembre de 2026», «14 – 20 dic 2026», «domingo, 14 de diciembre». */
export const rangeLabel = (view: CalendarView, day: string) => {
  if (view === "mes") {
    return dayText(day, { month: "long", year: "numeric" });
  }

  if (view === "dia") {
    return dayText(day, { weekday: "long", day: "numeric", month: "long" });
  }

  const { from, to } = viewRange(view, day);
  const last = addDays(to, -1);
  const sameMonth = from.slice(0, 7) === last.slice(0, 7);
  const start = sameMonth
    ? dayText(from, { day: "numeric" })
    : dayText(from, { day: "numeric", month: "short" });

  return `${start} – ${dayText(last, { day: "numeric", month: "short", year: "numeric" })}`;
};

/** «dom 14» for column headers. */
export const dayHeader = (day: string) => ({
  weekday: dayText(day, { weekday: "short" }).replace(".", ""),
  number: Number(day.slice(8, 10)),
});

/** «sábado, 20 de diciembre» for the list view and dialogs. */
export const longDay = (day: string) =>
  dayText(day, { weekday: "long", day: "numeric", month: "long" });

// --- Entries ----------------------------------------------------------------------

export type EntryKind = "session" | "block" | "event";

export interface CalendarEntry {
  readonly allDay: boolean;
  /** Board of a session (its colour); null for blocks and events. */
  readonly boardId: number | null;
  /** Free time a session keeps after it; unset = the studio's (0 for minis). */
  readonly bufferMinutes?: number;
  /** Last instant, exclusive (ms). */
  readonly end: number;
  /** calendar_events.id or cards.id. */
  readonly id: number;
  readonly kind: EntryKind;
  /** Whose it is: the card's assignee or the event's person; null = studio. */
  readonly memberId: string | null;
  readonly start: number;
  readonly title: string;
}

/** An entry with what its popover shows. */
export interface AgendaItem extends CalendarEntry {
  readonly boardName?: string;
  readonly clientName?: string;
  readonly clientPhone?: string;
  /** A booking waiting for its deposit: held until then (ISO). */
  readonly holdUntil?: string;
  /** Sessions: where the card opens. */
  readonly href?: string;
  /** Whose it is, in a studio of several people. */
  readonly memberName?: string;
  readonly notes?: string;
  /** Proposed in the booking form or waiting for the deposit: not firm. */
  readonly pending?: boolean;
  readonly stageName?: string;
  readonly typeName?: string;
}

export interface AgendaBoard {
  readonly id: number;
  readonly name: string;
  readonly stages: readonly { readonly id: number; readonly name: string }[];
}

export interface AgendaSessionType {
  /** Mini sessions: their days and hours; null = the studio hours. */
  readonly dates: readonly BookingDate[] | null;
  readonly id: number;
  readonly minutes: number | null;
  readonly name: string;
}

/** How long a card's session lasts: its type's minutes or the studio's. */
export const sessionMinutes = (
  typeMinutes: number | null | undefined,
  studioMinutes: number
) => typeMinutes ?? studioMinutes;

/** A card with session_at as an agenda entry. */
export const sessionEntry = (
  card: {
    readonly assignedTo: string | null;
    readonly boardId: number;
    readonly id: number;
    readonly minutes: number;
    readonly sessionAt: string;
    readonly title: string;
  },
  timeZone: string
): CalendarEntry => {
  const allDay = isDayOnly(card.sessionAt, timeZone);
  const start = allDay
    ? dayStart(dayKey(card.sessionAt, timeZone), timeZone)
    : Date.parse(card.sessionAt);
  const end = allDay
    ? dayStart(addDays(dayKey(card.sessionAt, timeZone), 1), timeZone)
    : start + card.minutes * 60_000;

  return {
    kind: "session",
    id: card.id,
    title: card.title,
    start,
    end,
    allDay,
    memberId: card.assignedTo,
    boardId: card.boardId,
  };
};

/** Entries that touch a day (sorted: whole days first, then by start). */
export const entriesOnDay = <T extends CalendarEntry>(
  entries: readonly T[],
  day: string,
  timeZone: string
): T[] => {
  const from = dayStart(day, timeZone);
  const to = dayStart(addDays(day, 1), timeZone);

  return entries
    .filter((entry) => entry.start < to && entry.end > from)
    .sort(
      (a, b) =>
        Number(b.allDay) - Number(a.allDay) ||
        a.start - b.start ||
        b.end - a.end ||
        a.id - b.id
    );
};

/** Only the entries of one person (theirs and the studio's), or all. */
export const forMember = <T extends CalendarEntry>(
  entries: readonly T[],
  memberId: string | null
): T[] =>
  memberId
    ? entries.filter(
        (entry) =>
          entry.memberId === memberId ||
          (entry.kind === "block" && entry.memberId === null)
      )
    : [...entries];

export interface PlacedEntry<T extends CalendarEntry = CalendarEntry> {
  readonly column: number;
  readonly columns: number;
  readonly entry: T;
  readonly height: number;
  /** Minutes from the top of the grid. */
  readonly top: number;
}

/** Shortest block drawn, so a 10-minute event can still be read. */
const MIN_HEIGHT = 20;

/**
 * Timed entries of a day placed on a grid that shows [fromMinute,
 * toMinute): overlapping entries share the width in columns.
 */
export const layoutDay = <T extends CalendarEntry>(
  entries: readonly T[],
  day: string,
  timeZone: string,
  fromMinute: number,
  toMinute: number
): PlacedEntry<T>[] => {
  const base = dayStart(day, timeZone);
  const timed = entriesOnDay(entries, day, timeZone)
    .filter((entry) => !entry.allDay)
    .map((entry) => {
      const start = Math.max(fromMinute, (entry.start - base) / 60_000);
      const end = Math.min(toMinute, (entry.end - base) / 60_000);
      return { entry, start, end: Math.max(end, start + MIN_HEIGHT) };
    })
    .filter((item) => item.start < toMinute && item.end > fromMinute)
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const placed: PlacedEntry<T>[] = [];
  let group: { item: (typeof timed)[number]; column: number }[] = [];
  let groupEnd = Number.NEGATIVE_INFINITY;

  const flush = () => {
    const columns = Math.max(1, ...group.map((member) => member.column + 1));
    for (const { item, column } of group) {
      placed.push({
        entry: item.entry,
        column,
        columns,
        top: item.start - fromMinute,
        height: item.end - item.start,
      });
    }
    group = [];
  };

  for (const item of timed) {
    if (item.start >= groupEnd && group.length > 0) {
      flush();
      groupEnd = Number.NEGATIVE_INFINITY;
    }

    // The first column whose last entry has ended.
    let column = 0;
    while (
      group.some(
        (member) => member.column === column && member.item.end > item.start
      )
    ) {
      column += 1;
    }

    group.push({ item, column });
    groupEnd = Math.max(groupEnd, item.end);
  }

  if (group.length > 0) {
    flush();
  }

  return placed;
};

/** «10:00» in the studio's zone. */
export const timeText = (value: number, timeZone: string) =>
  formatInZone(value, timeZone, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

/** «10:00 – 11:30», «Todo el día», «14 – 16 dic». */
export const entryTimeText = (entry: CalendarEntry, timeZone: string) => {
  if (entry.allDay) {
    const first = dayKey(entry.start, timeZone);
    const last = dayKey(entry.end - 1, timeZone);
    return first === last
      ? "Todo el día"
      : `${dayText(first, { day: "numeric", month: "short" })} – ${dayText(last, { day: "numeric", month: "short" })}`;
  }

  return `${timeText(entry.start, timeZone)} – ${timeText(entry.end, timeZone)}`;
};

// --- Studio hours -------------------------------------------------------------------

export interface HoursRange {
  readonly from: string;
  readonly to: string;
}

/** Seven days, Sunday first; an empty day is closed. */
export type WeekHours = readonly (readonly HoursRange[])[];

export const WEEKDAYS = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
] as const;

export const DEFAULT_HOURS: WeekHours = [
  [],
  [{ from: "09:00", to: "18:00" }],
  [{ from: "09:00", to: "18:00" }],
  [{ from: "09:00", to: "18:00" }],
  [{ from: "09:00", to: "18:00" }],
  [{ from: "09:00", to: "18:00" }],
  [{ from: "10:00", to: "15:00" }],
];

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** «09:30» → 570; null when unreadable. «24:00» is the end of the day. */
export const minutesOf = (value: string) => {
  if (value === "24:00") {
    return 1440;
  }

  const match = TIME.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};

/** 570 → «09:30». */
export const clockOf = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** Ranges per day at most (a lunch break needs two). */
export const MAX_RANGES = 3;

/** Stored (or browser-sent) hours made safe: valid, sorted, not overlapping. */
export const toWeekHours = (value: unknown): WeekHours => {
  if (!Array.isArray(value) || value.length !== 7) {
    return DEFAULT_HOURS;
  }

  return value.map((day) => {
    if (!Array.isArray(day)) {
      return [];
    }

    const ranges = day
      .map((range) => {
        const raw = (range ?? {}) as Record<string, unknown>;
        const from = typeof raw.from === "string" ? minutesOf(raw.from) : null;
        const to = typeof raw.to === "string" ? minutesOf(raw.to) : null;
        return from !== null && to !== null && to > from ? { from, to } : null;
      })
      .filter((range): range is { from: number; to: number } => range !== null)
      .sort((a, b) => a.from - b.from);

    const merged: { from: number; to: number }[] = [];
    for (const range of ranges) {
      const last = merged.at(-1);
      if (last && range.from <= last.to) {
        last.to = Math.max(last.to, range.to);
      } else {
        merged.push({ ...range });
      }
    }

    return merged
      .slice(0, MAX_RANGES)
      .map((range) => ({ from: clockOf(range.from), to: clockOf(range.to) }));
  });
};

/** The grid's hours: from the earliest opening to the latest closing. */
export const gridHours = (
  hours: WeekHours,
  entries: readonly { readonly from: number; readonly to: number }[] = []
) => {
  const opens = hours.flat().map((range) => minutesOf(range.from) ?? 0);
  const closes = hours.flat().map((range) => minutesOf(range.to) ?? 1440);
  const from = Math.min(8 * 60, ...opens, ...entries.map((item) => item.from));
  const to = Math.max(20 * 60, ...closes, ...entries.map((item) => item.to));

  return {
    from: Math.max(0, Math.floor(from / 60) * 60),
    to: Math.min(1440, Math.ceil(to / 60) * 60),
  };
};

/** «Lun a vie 9:00–18:00 · sáb 10:00–15:00» style summary per day. */
export const hoursText = (ranges: readonly HoursRange[]) =>
  ranges.length === 0
    ? "Cerrado"
    : ranges.map((range) => `${range.from}–${range.to}`).join(", ");

/** «Abierto 6 días · sesiones de 60 min» for the Ajustes index. */
export const agendaStatus = (hours: WeekHours, sessionMinutes: number) => {
  const open = hours.filter((ranges) => ranges.length > 0).length;
  const days =
    open === 0
      ? "Cerrado todos los días"
      : `Abierto ${open} ${open === 1 ? "día" : "días"}`;
  return `${days} · sesiones de ${sessionMinutes} min`;
};

// --- Who does it -------------------------------------------------------------------

/** What someone already has at a time. */
export interface Clash {
  readonly allDay: boolean;
  readonly end: number;
  /** Null = a block of the whole studio. */
  readonly memberId: string | null;
  readonly start: number;
  readonly title: string;
}

/**
 * What the team already has between two instants: each person's sessions,
 * blocks and events, and the studio's blocks. Not day-only sessions (their
 * time is not known), sessions nobody has, nor studio events.
 */
export const clashesAt = (
  entries: readonly CalendarEntry[],
  start: number,
  end: number
): Clash[] =>
  entries
    .filter((entry) =>
      entry.kind === "session"
        ? !entry.allDay && entry.memberId !== null
        : entry.kind === "block" || entry.memberId !== null
    )
    .filter((entry) => entry.start < end && entry.end > start)
    .map(({ allDay, end: until, memberId, start: from, title }) => ({
      allDay,
      end: until,
      memberId,
      start: from,
      title,
    }));

const ROLE_ORDER = ["photographer", "owner", "editor", "assistant"];

/** Who takes the photos goes first; the same role, by name. */
export const byPhotographer = <
  T extends { readonly name: string; readonly role: string },
>(
  team: readonly T[]
) =>
  [...team].sort(
    (a, b) =>
      ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) ||
      a.name.localeCompare(b.name, "es")
  );

// --- Free slots ---------------------------------------------------------------------

export interface BusyTime {
  readonly end: number;
  /** A block: nothing can be booked, whatever the capacity. */
  readonly full: boolean;
  readonly start: number;
}

export interface SlotRules {
  readonly bufferMinutes: number;
  readonly capacity: number;
  readonly hours: WeekHours;
  readonly maxDays: number;
  readonly minNoticeHours: number;
}

/** Start times are offered every this many minutes. */
export const SLOT_STEP = 30;

/**
 * What a session takes on the agenda: its own time plus the buffer after
 * it. Day-only sessions (no time) and person blocks are not counted.
 */
export const busyTimes = (
  entries: readonly CalendarEntry[],
  bufferMinutes: number
): BusyTime[] =>
  entries.flatMap((entry): BusyTime[] => {
    if (entry.kind === "session" && !entry.allDay) {
      return [
        {
          start: entry.start,
          end: entry.end + (entry.bufferMinutes ?? bufferMinutes) * 60_000,
          full: false,
        },
      ];
    }

    if (entry.kind === "block" && entry.memberId === null) {
      return [{ start: entry.start, end: entry.end, full: true }];
    }

    return [];
  });

/** Free start times on one day (see freeSlots). */
const daySlots = (
  day: string,
  ranges: readonly HoursRange[],
  input: {
    readonly buffer: number;
    readonly busy: readonly BusyTime[];
    readonly earliest: number;
    readonly minutes: number;
    readonly rules: SlotRules;
    readonly step: number;
    readonly timeZone: string;
  }
) => {
  const { buffer, busy, earliest, minutes, rules, step, timeZone } = input;
  const length = (minutes + buffer) * 60_000;
  const starts = new Set<number>();

  for (const range of ranges) {
    const close = minutesOf(range.to) ?? 0;

    for (
      let minute = minutesOf(range.from) ?? 0;
      minute + minutes <= close;
      minute += step
    ) {
      const start = Date.parse(
        zonedTimeToIso(`${day}T${clockOf(minute)}`, timeZone) ?? ""
      );
      const end = start + length;
      const overlapping = busy.filter(
        (item) => item.start < end && item.end > start
      );

      if (
        start >= earliest &&
        !overlapping.some((item) => item.full) &&
        overlapping.length < rules.capacity
      ) {
        starts.add(start);
      }
    }
  }

  return [...starts].sort((a, b) => a - b);
};

/**
 * Start times free for a session of `minutes` on each day of [from, to):
 * inside the studio hours, after the minimum notice, before the last day
 * offered, without a block and with fewer than `capacity` sessions at once
 * (each session keeps its buffer after it). A mini session (`dates`) is
 * offered only on its own days and hours, back to back, without buffer.
 */
export const freeSlots = (
  input: {
    readonly busy: readonly BusyTime[];
    /** Mini sessions: their days and hours instead of the studio's. */
    readonly dates?: readonly BookingDate[] | null;
    readonly from: string;
    readonly minutes: number;
    readonly now: number;
    readonly rules: SlotRules;
    readonly timeZone: string;
    readonly to: string;
  },
  step = SLOT_STEP
) => {
  const lastDay = addDays(
    dayKey(input.now, input.timeZone),
    input.rules.maxDays
  );
  const mini = Boolean(input.dates);
  const options = {
    ...input,
    buffer: mini ? 0 : input.rules.bufferMinutes,
    earliest: input.now + input.rules.minNoticeHours * 3_600_000,
    step: mini ? input.minutes : step,
  };
  const rangesOf = (day: string): readonly HoursRange[] =>
    input.dates
      ? input.dates.filter((date) => date.day === day)
      : (input.rules.hours[weekdayOf(day)] ?? []);

  return daysBetween(input.from, input.to)
    .filter((day) => day <= lastDay)
    .map((day) => ({ day, starts: daySlots(day, rangesOf(day), options) }))
    .filter((group) => group.starts.length > 0);
};

/** Where a booked session's time ends, buffer included (submit_booking). */
export const slotEnd = (start: number, minutes: number, buffer: number) =>
  start + (minutes + buffer) * 60_000;

// --- Mini sessions ---------------------------------------------------------------------

/** One day (and hours) a mini session is offered. */
export interface BookingDate extends HoursRange {
  readonly day: string;
}

/** Days a mini session can list. */
export const MAX_BOOKING_DATES = 60;

/**
 * Stored (or browser-sent) mini-session dates made safe: valid days and
 * hours, sorted, without repeats; null when there are none (= studio hours).
 */
export const toBookingDates = (value: unknown): BookingDate[] | null => {
  if (!Array.isArray(value)) {
    return null;
  }

  const seen = new Set<string>();
  const dates = value
    .map((raw) => {
      const item = (raw ?? {}) as Record<string, unknown>;
      const day = toDay(item.day);
      const from = typeof item.from === "string" ? minutesOf(item.from) : null;
      const to = typeof item.to === "string" ? minutesOf(item.to) : null;
      return day && from !== null && to !== null && to > from
        ? { day, from: clockOf(from), to: clockOf(to) }
        : null;
    })
    .filter((date): date is BookingDate => {
      if (!date) {
        return false;
      }
      const key = `${date.day}|${date.from}|${date.to}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    })
    .sort((a, b) => a.day.localeCompare(b.day) || a.from.localeCompare(b.from))
    .slice(0, MAX_BOOKING_DATES);

  return dates.length > 0 ? dates : null;
};

// --- Colours --------------------------------------------------------------------------

/** Board colours on the agenda (CSS colours, readable with dark text). */
export const BOARD_COLORS = [
  "var(--signal)",
  "var(--flare)",
  "#f59e0b",
  "#10b981",
  "var(--bloom)",
  "#3b82f6",
] as const;

/** A board's colour, by its place among the studio's boards. */
export const boardColor = (boardIds: readonly number[], boardId: number) =>
  BOARD_COLORS[
    Math.max(0, boardIds.indexOf(boardId)) % BOARD_COLORS.length
  ] as string;
