// The 15-minute set-up call a new studio's owner books with Osvaldo from
// /llamada (offered by the «stalled» onboarding tip, lib/tips.ts). Pure
// rules, so they are tested: the free times, what blocks them and the
// calendar file sent with the emails. Settings live in
// platform_call_settings (platform panel → Acompañamiento).

import {
  type BusyTime,
  freeSlots,
  toWeekHours,
  type WeekHours,
} from "./calendar";
import { addDays, dayKey, formatInZone, TIME_ZONES } from "./dates";
import { buildCalendar } from "./ical";
import type { ImportedEvent } from "./ics-import";

/** Start times are offered every half hour, so calls never go back to back. */
export const CALL_STEP = 30;

export interface CallSettings {
  readonly enabled: boolean;
  readonly hours: WeekHours;
  readonly maxDays: number;
  readonly meetingUrl: string | null;
  readonly minNoticeHours: number;
  readonly minutes: number;
  readonly notifyEmails: readonly string[];
  readonly timeZone: string;
}

/** The settings row made safe (hours cleaned like the studio's). */
export const toCallSettings = (row: {
  readonly enabled: boolean;
  readonly hours: unknown;
  readonly max_days: number;
  readonly meeting_url: string | null;
  readonly min_notice_hours: number;
  readonly minutes: number;
  readonly notify_emails: readonly string[];
  readonly time_zone: string;
}): CallSettings => ({
  enabled: row.enabled,
  hours: toWeekHours(row.hours),
  maxDays: row.max_days,
  meetingUrl: row.meeting_url,
  minNoticeHours: row.min_notice_hours,
  minutes: row.minutes,
  notifyEmails: row.notify_emails,
  timeZone: row.time_zone,
});

/** Booked calls and Osvaldo's own appointments: nothing else fits then. */
export const callBusy = (
  calls: readonly { readonly ends_at: string; readonly starts_at: string }[],
  events: readonly Pick<
    ImportedEvent,
    "allDay" | "end" | "free" | "start"
  >[] = []
): BusyTime[] => [
  ...calls.map((call) => ({
    start: Date.parse(call.starts_at),
    end: Date.parse(call.ends_at),
    full: true,
  })),
  // Whole-day entries in a personal calendar are mostly birthdays and
  // reminders: only timed, busy ones block a call.
  ...events
    .filter((event) => !(event.allDay || event.free))
    .map((event) => ({ start: event.start, end: event.end, full: true })),
];

/** Free start times per day, from today to the last day offered. */
export const callSlots = (
  settings: CallSettings,
  busy: readonly BusyTime[],
  now: number
) => {
  const from = dayKey(now, settings.timeZone);

  return freeSlots(
    {
      busy,
      from,
      to: addDays(from, settings.maxDays + 1),
      minutes: settings.minutes,
      now,
      rules: {
        bufferMinutes: 0,
        capacity: 1,
        hours: settings.hours,
        maxDays: settings.maxDays,
        minNoticeHours: settings.minNoticeHours,
      },
      timeZone: settings.timeZone,
    },
    CALL_STEP
  );
};

/** Whether this start is still free (re-checked when booking). */
export const isFreeSlot = (
  settings: CallSettings,
  busy: readonly BusyTime[],
  now: number,
  start: number
) =>
  callSlots(settings, busy, now).some((group) => group.starts.includes(start));

// 12-hour clock («4:30 p. m.»): how the studios (in the US) read times.
const LONG: Intl.DateTimeFormatOptions = {
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
};

const CLOCK: Intl.DateTimeFormatOptions = {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
};

/** «4:30 p. m.» in that zone. */
export const callClock = (start: number, timeZone: string) =>
  formatInZone(start, timeZone, CLOCK);

export interface SlotDay {
  readonly day: string;
  /** «martes, 29 de diciembre». */
  readonly label: string;
  /** «mar 29». */
  readonly short: string;
  readonly times: readonly {
    readonly afternoon: boolean;
    readonly label: string;
    readonly start: number;
  }[];
}

/**
 * The free starts grouped by day in the studio's zone (the first `days`
 * days that have any), each time marked morning or afternoon.
 */
export const slotDays = (
  starts: readonly number[],
  timeZone: string,
  days: number
): SlotDay[] => {
  const groups = new Map<string, number[]>();

  for (const start of [...starts].sort((a, b) => a - b)) {
    const day = dayKey(start, timeZone);

    if (!groups.has(day) && groups.size >= days) {
      break;
    }

    groups.set(day, [...(groups.get(day) ?? []), start]);
  }

  return [...groups].map(([day, list]) => {
    const first = list[0] ?? 0;
    return {
      day,
      label: formatInZone(first, timeZone, {
        weekday: "long",
        day: "numeric",
        month: "long",
      }),
      short: formatInZone(first, timeZone, {
        weekday: "short",
        day: "numeric",
      }).replace(".", ""),
      times: list.map((start) => ({
        start,
        label: callClock(start, timeZone),
        afternoon:
          Number(
            formatInZone(start, timeZone, { hour: "numeric", hourCycle: "h23" })
          ) >= 12,
      })),
    };
  });
};

/** «Miami / Nueva York (hora del Este)», or the zone's name. */
export const zoneLabel = (timeZone: string) =>
  TIME_ZONES.find((zone) => zone.id === timeZone)?.label ??
  timeZone.replaceAll("_", " ");

/** «martes, 30 de diciembre, 10:00» in that zone. */
export const callWhen = (start: number | string, timeZone: string) =>
  formatInZone(start, timeZone, LONG);

/** How the call happens, in the owner's words. */
export const callHow = (meetingUrl: string | null, phone: string | null) =>
  meetingUrl
    ? `Entra a la videollamada desde este enlace: ${meetingUrl}`
    : `Osvaldo te llamará por WhatsApp${phone ? ` al +${phone}` : ""}.`;

/** The .ics attached to both emails («Añadir al calendario» in Gmail). */
export const callCalendarFile = (input: {
  readonly description: string;
  readonly end: number;
  readonly id: number;
  readonly now: number;
  readonly start: number;
  readonly summary: string;
  readonly timeZone: string;
  readonly url: string | null;
}) =>
  buildCalendar({
    name: "Uphotox",
    now: input.now,
    timeZone: input.timeZone,
    events: [
      {
        uid: `llamada-${input.id}@uphotox.com`,
        start: input.start,
        end: input.end,
        allDay: false,
        summary: input.summary,
        description: input.description,
        url: input.url ?? undefined,
      },
    ],
  });

export const MAX_CALL_NOTE = 1000;
