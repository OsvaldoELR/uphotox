/**
 * Pure rules of email campaigns (docs/plan-crm.md). Tested in
 * __tests__/campaigns.test.ts.
 *
 * Two kinds: a broadcast goes once to the clients its audience picks; an
 * automation runs every day (cron) and sends to whoever its trigger picks
 * that day: a baby's 3/6/9/12 months or a birthday, a due date, some days
 * after a card entered a stage, or some days before a session. Days are «YYYY-MM-DD» in the studio's zone.
 */

import { type ClientStatus, clientStatus, nextMilestone } from "./crm";
import { addDays, dayKey, formatInZone, isDayOnly } from "./dates";

// --- Data ----------------------------------------------------------------------

export interface CampaignPerson {
  readonly birthDate: string | null;
  readonly id: number;
  readonly name: string;
  readonly relation: string;
}

export interface CampaignCard {
  /** A booking waiting for its deposit: until when (ISO); null = firm. */
  readonly holdUntil?: string | null;
  readonly id: number;
  readonly sessionAt: string | null;
  /** Proposed by the client and not confirmed: no reminder yet. */
  readonly sessionPending?: boolean;
  readonly sessionTypeId: number | null;
  readonly stageEnteredAt: string;
  readonly stageId: number;
  readonly title: string;
}

export interface CampaignClient {
  readonly cards: readonly CampaignCard[];
  readonly email: string | null;
  readonly fullName: string;
  readonly id: number;
  readonly people: readonly CampaignPerson[];
  readonly tags: readonly string[];
  readonly unsubscribed: boolean;
}

/** Whether marketing email may go to this client at all. */
export const canReceive = (client: CampaignClient) =>
  Boolean(client.email) && !client.unsubscribed;

// --- Audience (broadcasts) -------------------------------------------------------

export type FamilyFilter = "any" | "children" | "expecting";

export interface Audience {
  readonly family: FamilyFilter;
  readonly sessionTypeIds: readonly number[];
  readonly stageIds: readonly number[];
  readonly statuses: readonly ClientStatus[];
  readonly tags: readonly string[];
}

export const EMPTY_AUDIENCE: Audience = {
  family: "any",
  sessionTypeIds: [],
  stageIds: [],
  statuses: [],
  tags: [],
};

export const FAMILY_FILTERS: readonly { id: FamilyFilter; label: string }[] = [
  { id: "any", label: "Todos" },
  { id: "children", label: "Con hijos" },
  { id: "expecting", label: "Con bebé en camino" },
];

const numbers = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((item): item is number => Number.isInteger(item))
    : [];

const strings = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];

const STATUSES: readonly ClientStatus[] = [
  "lead",
  "client",
  "repeat",
  "inactive",
];

/** A stored (or browser-sent) audience made safe. */
export const toAudience = (value: unknown): Audience => {
  const raw = (value && typeof value === "object" ? value : {}) as Record<
    string,
    unknown
  >;
  const family = FAMILY_FILTERS.some((entry) => entry.id === raw.family)
    ? (raw.family as FamilyFilter)
    : "any";

  return {
    family,
    sessionTypeIds: numbers(raw.sessionTypeIds),
    stageIds: numbers(raw.stageIds),
    statuses: strings(raw.statuses).filter((status): status is ClientStatus =>
      STATUSES.includes(status as ClientStatus)
    ),
    tags: strings(raw.tags),
  };
};

/**
 * Each filled group must match (AND); inside a group, any value does (OR).
 * «In stage X» = has a card in that stage now.
 */
export const matchesAudience = (
  client: CampaignClient,
  audience: Audience,
  now: number
) => {
  if (
    audience.stageIds.length > 0 &&
    !client.cards.some((card) => audience.stageIds.includes(card.stageId))
  ) {
    return false;
  }

  if (
    audience.sessionTypeIds.length > 0 &&
    !client.cards.some(
      (card) =>
        card.sessionTypeId !== null &&
        audience.sessionTypeIds.includes(card.sessionTypeId)
    )
  ) {
    return false;
  }

  if (
    audience.tags.length > 0 &&
    !client.tags.some((tag) =>
      audience.tags.some((wanted) => wanted.toLowerCase() === tag.toLowerCase())
    )
  ) {
    return false;
  }

  if (
    audience.statuses.length > 0 &&
    !audience.statuses.includes(
      clientStatus(
        client.cards.map((card) => card.sessionAt),
        now
      )
    )
  ) {
    return false;
  }

  if (audience.family === "children") {
    return client.people.some((person) => person.relation === "child");
  }

  if (audience.family === "expecting") {
    return client.people.some((person) => person.relation === "expected");
  }

  return true;
};

// --- Triggers (automations) ------------------------------------------------------

export type MilestoneSet = "all" | "months" | "birthdays";

export type Trigger =
  | {
      readonly daysBefore: number;
      readonly type: "milestone";
      readonly which: MilestoneSet;
    }
  | {
      /** Negative = before the due date, positive = after it. */
      readonly days: number;
      readonly type: "due";
    }
  | {
      readonly daysAfter: number;
      readonly stageId: number;
      readonly type: "stage";
    }
  | {
      /** 0 = the day of the session. */
      readonly daysBefore: number;
      readonly type: "session";
    }
  | {
      /** Days after the time to pay a booking's deposit ran out. */
      readonly daysAfter: number;
      readonly type: "unpaid";
    };

export const MILESTONE_SETS: readonly { id: MilestoneSet; label: string }[] = [
  { id: "all", label: "3, 6, 9 meses y cada cumpleaños" },
  { id: "months", label: "Solo 3, 6 y 9 meses" },
  { id: "birthdays", label: "Solo cumpleaños" },
];

export const MAX_TRIGGER_DAYS = 365;
/** A reminder goes at most this many days before the session. */
export const MAX_SESSION_DAYS = 60;

/** A follow-up of an unpaid booking goes at most this many days later. */
export const MAX_UNPAID_DAYS = 30;

const clampDays = (value: unknown, min: number, max: number) => {
  const number = Number(value);
  return Number.isInteger(number) ? Math.min(max, Math.max(min, number)) : null;
};

/** A stored (or browser-sent) trigger made safe, or null when unusable. */
export const toTrigger = (value: unknown): Trigger | null => {
  if (!value || typeof value !== "object") {
    return null;
  }

  const raw = value as Record<string, unknown>;

  if (raw.type === "milestone") {
    const daysBefore = clampDays(raw.daysBefore, 0, 90);
    const which = MILESTONE_SETS.some((entry) => entry.id === raw.which)
      ? (raw.which as MilestoneSet)
      : "all";
    return daysBefore === null
      ? null
      : { type: "milestone", daysBefore, which };
  }

  if (raw.type === "due") {
    const days = clampDays(raw.days, -280, 180);
    return days === null ? null : { type: "due", days };
  }

  if (raw.type === "session") {
    const daysBefore = clampDays(raw.daysBefore, 0, MAX_SESSION_DAYS);
    return daysBefore === null ? null : { type: "session", daysBefore };
  }

  if (raw.type === "unpaid") {
    // From the next day: on the day itself they may still have time.
    const daysAfter = clampDays(raw.daysAfter, 1, MAX_UNPAID_DAYS);
    return daysAfter === null ? null : { type: "unpaid", daysAfter };
  }

  if (raw.type === "stage") {
    const daysAfter = clampDays(raw.daysAfter, 0, MAX_TRIGGER_DAYS);
    const stageId = Number(raw.stageId);
    return daysAfter === null || !Number.isInteger(stageId) || stageId <= 0
      ? null
      : { type: "stage", stageId, daysAfter };
  }

  return null;
};

// Kept here for existing imports (tests); it lives in lib/dates.ts.
export { addDays } from "./dates";

/**
 * How many days back an automation still sends what it missed (the daily
 * job failed or ran late). Each occurrence goes once anyway.
 */
export const CATCH_UP_DAYS = 2;

export interface Occurrence {
  /** The card it is about (stage and session triggers), for the task. */
  readonly cardId?: number;
  /** Unique per client and campaign: what this email is for. */
  readonly key: string;
  /** Merge values for this email. */
  readonly vars: Readonly<Record<string, string>>;
}

const inWindow = (fireDay: string, today: string) =>
  fireDay <= today && fireDay >= addDays(today, -CATCH_UP_DAYS);

const isBirthday = (label: string) =>
  label.endsWith("año") || label.endsWith("años");

/** «sábado, 20 de diciembre» and «10:00» (empty without a time). */
export const sessionVars = (sessionAt: string, timeZone: string) => ({
  fecha: formatInZone(sessionAt, timeZone, {
    weekday: "long",
    day: "numeric",
    month: "long",
  }),
  hora: isDayOnly(sessionAt, timeZone)
    ? ""
    : formatInZone(sessionAt, timeZone, {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }),
});

/**
 * Cards whose session is `daysBefore` days from today (or was in the last
 * CATCH_UP_DAYS of the window), not yet past. A new date is a new
 * occurrence, so a moved session gets its reminder again.
 */
const sessionOccurrences = (
  daysBefore: number,
  client: CampaignClient,
  today: string,
  timeZone: string
): Occurrence[] =>
  client.cards.flatMap((card) => {
    if (!card.sessionAt || card.sessionPending) {
      return [];
    }

    const day = dayKey(card.sessionAt, timeZone);

    return day >= today && inWindow(addDays(day, -daysBefore), today)
      ? [
          {
            key: `x:${card.id}:${day}`,
            cardId: card.id,
            vars: {
              sesion: card.title,
              ...sessionVars(card.sessionAt, timeZone),
            },
          },
        ]
      : [];
  });

/** Bookings whose deposit never came: `daysAfter` days past their deadline. */
const unpaidOccurrences = (
  daysAfter: number,
  client: CampaignClient,
  today: string,
  timeZone: string
): Occurrence[] =>
  client.cards.flatMap((card) => {
    if (!card.holdUntil) {
      return [];
    }

    const day = dayKey(card.holdUntil, timeZone);

    return day < today && inWindow(addDays(day, daysAfter), today)
      ? [
          {
            key: `u:${card.id}:${day}`,
            cardId: card.id,
            vars: { sesion: card.title },
          },
        ]
      : [];
  });

/**
 * What the trigger picks for this client today (and the last
 * CATCH_UP_DAYS days): one occurrence per child, baby or card.
 */
export const occurrences = (
  trigger: Trigger,
  client: CampaignClient,
  today: string,
  timeZone: string
): Occurrence[] => {
  if (trigger.type === "milestone") {
    // The first milestone on or after the window's first day (milestones
    // are months apart, so at most one falls in a 3-day window).
    const from = addDays(today, trigger.daysBefore - CATCH_UP_DAYS);

    return client.people.flatMap((person) => {
      if (person.relation !== "child" || !person.birthDate) {
        return [];
      }

      const milestone = nextMilestone(person.birthDate, from);

      if (!milestone) {
        return [];
      }

      const fireDay = addDays(milestone.date, -trigger.daysBefore);
      const birthday = isBirthday(milestone.label);
      const wanted =
        trigger.which === "all" ||
        (trigger.which === "birthdays" ? birthday : !birthday);

      return wanted && inWindow(fireDay, today)
        ? [
            {
              key: `m:${person.id}:${milestone.date}`,
              vars: { hijo: person.name, edad: milestone.label },
            },
          ]
        : [];
    });
  }

  if (trigger.type === "due") {
    return client.people.flatMap((person) =>
      person.relation === "expected" &&
      person.birthDate &&
      inWindow(addDays(person.birthDate, trigger.days), today)
        ? [
            {
              key: `d:${person.id}:${person.birthDate}`,
              vars: { hijo: person.name },
            },
          ]
        : []
    );
  }

  if (trigger.type === "session") {
    return sessionOccurrences(trigger.daysBefore, client, today, timeZone);
  }

  if (trigger.type === "unpaid") {
    return unpaidOccurrences(trigger.daysAfter, client, today, timeZone);
  }

  return client.cards.flatMap((card) => {
    if (card.stageId !== trigger.stageId) {
      return [];
    }

    const entered = dayKey(card.stageEnteredAt, timeZone);

    return inWindow(addDays(entered, trigger.daysAfter), today)
      ? [
          {
            key: `s:${card.id}:${entered}`,
            cardId: card.id,
            vars: { sesion: card.title },
          },
        ]
      : [];
  });
};

/** «7 días antes de los 3, 6, 9 meses y cada cumpleaños». */
export const describeTrigger = (
  trigger: Trigger,
  stageName: (id: number) => string
) => {
  const days = (count: number) => (count === 1 ? "1 día" : `${count} días`);

  if (trigger.type === "milestone") {
    const set =
      MILESTONE_SETS.find((entry) => entry.id === trigger.which)?.label ?? "";
    return trigger.daysBefore === 0
      ? `El mismo día · ${set}`
      : `${days(trigger.daysBefore)} antes · ${set}`;
  }

  if (trigger.type === "due") {
    if (trigger.days === 0) {
      return "El día de la fecha prevista de parto";
    }

    return trigger.days < 0
      ? `${days(-trigger.days)} antes de la fecha prevista de parto`
      : `${days(trigger.days)} después de la fecha prevista de parto`;
  }

  if (trigger.type === "session") {
    return trigger.daysBefore === 0
      ? "El día de la sesión"
      : `${days(trigger.daysBefore)} antes de la sesión`;
  }

  if (trigger.type === "unpaid") {
    return `${days(trigger.daysAfter)} después de una prereserva sin pagar`;
  }

  return trigger.daysAfter === 0
    ? `Al entrar en «${stageName(trigger.stageId)}»`
    : `${days(trigger.daysAfter)} después de entrar en «${stageName(trigger.stageId)}»`;
};

// --- Merge fields ------------------------------------------------------------------

export const MERGE_FIELDS: readonly { key: string; hint: string }[] = [
  { key: "nombre", hint: "nombre del cliente" },
  { key: "hijo", hint: "nombre del niño/a o bebé" },
  { key: "edad", hint: "«6 meses», «2 años» (automáticas de cumpleaños)" },
  {
    key: "sesion",
    hint: "título de la sesión (automáticas por etapa o sesión)",
  },
  { key: "fecha", hint: "«sábado, 20 de diciembre» (antes de la sesión)" },
  { key: "hora", hint: "«10:00» (antes de la sesión)" },
  { key: "estudio", hint: "nombre de tu estudio" },
];

const FIELD = /\{(\w+)\}/g;

/** «Hola {nombre}» → «Hola Ana». Fields without a value become empty. */
export const fillTemplate = (
  text: string,
  vars: Readonly<Record<string, string | undefined>>
) =>
  text
    .replace(FIELD, (_, key: string) => vars[key.toLowerCase()] ?? "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ ([,.!?])/g, "$1");

const NAME_SPLIT = /\s+/;

/** First word of the client's name («Ana María Pérez» → «Ana»). */
export const firstName = (fullName: string) =>
  fullName.trim().split(NAME_SPLIT)[0] ?? "";

/** The client's first child, for broadcasts that mention {hijo}. */
export const firstChild = (client: CampaignClient) =>
  client.people.find((person) => person.relation === "child")?.name ??
  client.people.find((person) => person.relation === "expected")?.name ??
  "";
