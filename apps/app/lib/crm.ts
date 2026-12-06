/**
 * Pure rules of the CRM (docs/plan-crm.md, phase 1). Tested in
 * __tests__/crm.test.ts.
 *
 * Days are «YYYY-MM-DD» keys: birth dates are stored as plain dates, and
 * «today» is dayKey(now, studio zone), so ages and birthdays never depend on
 * the runtime's zone.
 */

import { dayKey } from "./dates";

// --- Client status -----------------------------------------------------------

export type ClientStatus = "lead" | "client" | "repeat" | "inactive";

export const CLIENT_STATUSES: readonly {
  readonly id: ClientStatus;
  readonly label: string;
  readonly hint: string;
}[] = [
  {
    id: "lead",
    label: "Interesado",
    hint: "Todavía no ha tenido ninguna sesión.",
  },
  { id: "client", label: "Cliente", hint: "Ha tenido una sesión." },
  { id: "repeat", label: "Recurrente", hint: "Ha tenido dos o más sesiones." },
  {
    id: "inactive",
    label: "Inactivo",
    hint: "Su última sesión fue hace más de un año y no tiene otra agendada.",
  },
];

export const statusLabel = (status: ClientStatus) =>
  CLIENT_STATUSES.find((entry) => entry.id === status)?.label ?? status;

const DAY_MS = 86_400_000;
export const INACTIVE_AFTER_DAYS = 365;

/**
 * From the dates of the client's sessions (cards without a date count as
 * not held yet): lead (none held), client (one), repeat (two or more),
 * inactive (last one over a year ago and nothing booked).
 */
export const clientStatus = (
  sessionDates: readonly (string | null)[],
  now: number
): ClientStatus => {
  const times = sessionDates
    .filter((date): date is string => Boolean(date))
    .map((date) => Date.parse(date))
    .filter((time) => !Number.isNaN(time));
  const held = times.filter((time) => time <= now);

  if (held.length === 0) {
    return "lead";
  }

  const booked = times.some((time) => time > now);
  const last = Math.max(...held);

  if (!booked && now - last > INACTIVE_AFTER_DAYS * DAY_MS) {
    return "inactive";
  }

  return held.length >= 2 ? "repeat" : "client";
};

// --- Family: ages and birthdays ----------------------------------------------

export type Relation = "child" | "expected" | "partner" | "other";

export const RELATIONS: readonly { id: Relation; label: string }[] = [
  { id: "child", label: "Hijo/a" },
  { id: "expected", label: "Bebé en camino" },
  { id: "partner", label: "Pareja" },
  { id: "other", label: "Otro" },
];

export const relationLabel = (relation: string) =>
  RELATIONS.find((entry) => entry.id === relation)?.label ?? "Otro";

const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

interface Day {
  readonly day: number;
  readonly month: number;
  readonly year: number;
}

const parseDay = (key: string): Day | null => {
  const match = DAY_KEY.exec(key);

  if (!match) {
    return null;
  }

  const [year, month, day] = match.slice(1).map(Number) as [
    number,
    number,
    number,
  ];
  const time = Date.UTC(year, month - 1, day);
  const check = new Date(time);

  return check.getUTCMonth() === month - 1 && check.getUTCDate() === day
    ? { year, month, day }
    : null;
};

const toKey = ({ year, month, day }: Day) =>
  `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

const daysInMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

/** Adds whole months; the 31st lands on the last day of shorter months. */
const addMonths = (from: Day, months: number): Day => {
  const index = from.year * 12 + (from.month - 1) + months;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  return { year, month, day: Math.min(from.day, daysInMonth(year, month)) };
};

const daysBetween = (from: Day, to: Day) =>
  Math.round(
    (Date.UTC(to.year, to.month - 1, to.day) -
      Date.UTC(from.year, from.month - 1, from.day)) /
      DAY_MS
  );

/** Whole months from birth to today (negative before birth). */
const monthsOld = (birth: Day, today: Day) =>
  (today.year - birth.year) * 12 +
  (today.month - birth.month) -
  (today.day < birth.day ? 1 : 0);

/**
 * «12 días», «4 meses», «18 meses», «3 años»: months up to two years (how
 * baby sessions are sold), then years. Null when the date is unreadable;
 * «Por nacer» before the birth date.
 */
export const ageLabel = (birthDate: string, today: string) => {
  const birth = parseDay(birthDate);
  const now = parseDay(today);

  if (!(birth && now)) {
    return null;
  }

  const days = daysBetween(birth, now);

  if (days < 0) {
    return "Por nacer";
  }

  const months = monthsOld(birth, now);

  if (months < 1) {
    if (days === 0) {
      return "Nació hoy";
    }

    return days === 1 ? "1 día" : `${days} días`;
  }

  if (months < 24) {
    return months === 1 ? "1 mes" : `${months} meses`;
  }

  const years = Math.floor(months / 12);
  return `${years} años`;
};

/** Baby milestones studios sell sessions for, in months. */
const BABY_MILESTONES = [3, 6, 9, 12] as const;

export interface Milestone {
  /** «YYYY-MM-DD». */
  readonly date: string;
  /** Days from today (0 = today). */
  readonly inDays: number;
  /** «3 meses», «1 año», «5 años». */
  readonly label: string;
}

const milestoneLabel = (months: number) => {
  if (months < 12) {
    return `${months} meses`;
  }

  const years = months / 12;
  return years === 1 ? "1 año" : `${years} años`;
};

/**
 * The next date worth a session: before the first birthday, the next of 3,
 * 6, 9 and 12 months; after it, the next birthday. Today counts. Null for an
 * unreadable date or someone not born yet.
 */
export const nextMilestone = (
  birthDate: string,
  today: string
): Milestone | null => {
  const birth = parseDay(birthDate);
  const now = parseDay(today);

  if (!(birth && now) || daysBetween(birth, now) < 0) {
    return null;
  }

  const candidates = [
    ...BABY_MILESTONES,
    ...Array.from({ length: 120 }, (_, index) => (index + 2) * 12),
  ];

  for (const months of candidates) {
    const date = addMonths(birth, months);
    const inDays = daysBetween(now, date);

    if (inDays >= 0) {
      return { date: toKey(date), inDays, label: milestoneLabel(months) };
    }
  }

  return null;
};

export interface DatedPerson {
  readonly birthDate: string | null;
  readonly relation?: string;
}

/** A baby on the way: the due date, today or later. */
export const dueDate = (birthDate: string, today: string): Milestone | null => {
  const due = parseDay(birthDate);
  const now = parseDay(today);

  if (!(due && now)) {
    return null;
  }

  const inDays = daysBetween(now, due);
  return inDays >= 0
    ? { date: birthDate, inDays, label: "fecha prevista de parto" }
    : null;
};

/**
 * People whose next date falls within `days` days, soonest first: a
 * child's milestone or birthday, or the due date of a baby on the way.
 */
export const upcomingMilestones = <T extends DatedPerson>(
  people: readonly T[],
  today: string,
  days: number
) =>
  people
    .flatMap((person) => {
      if (!person.birthDate) {
        return [];
      }

      const expected = person.relation === "expected";
      const milestone = expected
        ? dueDate(person.birthDate, today)
        : nextMilestone(person.birthDate, today);

      return milestone && milestone.inDays <= days
        ? [{ person, milestone, expected }]
        : [];
    })
    .sort((a, b) => a.milestone.inDays - b.milestone.inDays);

// --- Tags --------------------------------------------------------------------

export const MAX_TAGS = 20;
export const MAX_TAG_LENGTH = 40;

const SPACES = /\s+/g;

/** Trimmed, single spaces; null when empty or too long. */
export const cleanTag = (value: string) => {
  const tag = value.replace(SPACES, " ").trim();
  return tag && tag.length <= MAX_TAG_LENGTH ? tag : null;
};

export const sameTag = (a: string, b: string) =>
  a.toLocaleLowerCase("es") === b.toLocaleLowerCase("es");

/**
 * The studio's tags, from every client's: one spelling per tag (the most
 * used), most used first, then A–Z.
 */
export const tagCatalog = (tags: readonly string[]) => {
  const groups = new Map<string, Map<string, number>>();

  for (const tag of tags) {
    const key = tag.toLocaleLowerCase("es");
    const spellings = groups.get(key) ?? new Map<string, number>();
    spellings.set(tag, (spellings.get(tag) ?? 0) + 1);
    groups.set(key, spellings);
  }

  return [...groups.values()]
    .map((spellings) => {
      const sorted = [...spellings.entries()].sort((a, b) => b[1] - a[1]);
      const total = sorted.reduce((sum, [, count]) => sum + count, 0);
      return { name: sorted[0]?.[0] ?? "", count: total };
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "es"));
};

// --- Tasks -------------------------------------------------------------------

export type TaskBucket = "overdue" | "today" | "upcoming" | "someday" | "done";

export const TASK_BUCKETS: readonly { id: TaskBucket; label: string }[] = [
  { id: "overdue", label: "Atrasados" },
  { id: "today", label: "Hoy" },
  { id: "upcoming", label: "Próximos" },
  { id: "someday", label: "Sin fecha" },
  { id: "done", label: "Hechos" },
];

/** Where a task goes in «Hoy», by day in the studio's zone. */
export const taskBucket = (
  task: { readonly doneAt: string | null; readonly dueAt: string | null },
  now: Date | number,
  timeZone: string
): TaskBucket => {
  if (task.doneAt) {
    return "done";
  }

  if (!task.dueAt) {
    return "someday";
  }

  const due = dayKey(task.dueAt, timeZone);
  const today = dayKey(now, timeZone);

  if (due < today) {
    return "overdue";
  }

  return due === today ? "today" : "upcoming";
};

/** Open tasks first by due date (undated last), then done ones, newest first. */
export const compareTasks = (
  a: { readonly doneAt: string | null; readonly dueAt: string | null },
  b: { readonly doneAt: string | null; readonly dueAt: string | null }
) => {
  if (Boolean(a.doneAt) !== Boolean(b.doneAt)) {
    return a.doneAt ? 1 : -1;
  }

  if (a.doneAt && b.doneAt) {
    return b.doneAt.localeCompare(a.doneAt);
  }

  if (a.dueAt && b.dueAt) {
    return Date.parse(a.dueAt) - Date.parse(b.dueAt);
  }

  return Number(Boolean(b.dueAt)) - Number(Boolean(a.dueAt));
};

// --- Timeline ----------------------------------------------------------------

export type ActivityKind = "note" | "call" | "whatsapp" | "email" | "meeting";

export const ACTIVITY_KINDS: readonly { id: ActivityKind; label: string }[] = [
  { id: "note", label: "Nota" },
  { id: "call", label: "Llamada" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "email", label: "Correo" },
  { id: "meeting", label: "Reunión" },
];

export const activityLabel = (kind: string) =>
  ACTIVITY_KINDS.find((entry) => entry.id === kind)?.label ?? "Nota";

// --- Value -------------------------------------------------------------------

/**
 * What the client's sessions are worth at today's catalog prices: each
 * card's package plus its extras. Cards without a package add nothing.
 */
export const estimatedValue = (
  cards: readonly {
    readonly extraPrices: readonly number[];
    readonly packagePrice: number | null;
  }[]
) =>
  cards.reduce(
    (sum, card) =>
      sum +
      (card.packagePrice ?? 0) +
      card.extraPrices.reduce((total, price) => total + price, 0),
    0
  );
