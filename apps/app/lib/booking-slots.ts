import "server-only";

import type { createAdminClient } from "@repo/database/admin";
import {
  type BookingDate,
  busyTimes,
  freeSlots,
  sessionMinutes,
  slotEnd,
  toBookingDates,
} from "./calendar";
import { loadAgenda, loadAgendaSettings } from "./calendar-data";
import { addDays } from "./dates";

/**
 * Free times of the public booking form (step 4 of
 * docs/plan-lanzamiento.md), read with the service role and scoped to the
 * form's studio: the same rules as «Buscar hueco» in the Agenda. A mini
 * session type is offered only on its own dates.
 */

type Admin = ReturnType<typeof createAdminClient>;

/** Days the form shows at a time («Ver más fechas» adds as many). */
export const SLOT_PAGE_DAYS = 14;

export interface TypeTiming {
  readonly buffer: number;
  readonly dates: readonly BookingDate[] | null;
  readonly minutes: number;
}

/** How long a type lasts and when it is offered. Null when not the studio's. */
export const typeTiming = async (
  admin: Admin,
  studioId: number,
  sessionTypeId: number
) => {
  const [settings, { data: type }] = await Promise.all([
    loadAgendaSettings(admin, studioId),
    admin
      .from("session_types")
      .select("duration_minutes, booking_dates")
      .eq("id", sessionTypeId)
      .eq("studio_id", studioId)
      .is("archived_at", null)
      .maybeSingle(),
  ]);

  if (!type) {
    return null;
  }

  const dates = toBookingDates(type.booking_dates);
  const timing: TypeTiming = {
    minutes: sessionMinutes(type.duration_minutes, settings.sessionMinutes),
    dates,
    buffer: dates ? 0 : settings.rules.bufferMinutes,
  };

  return { settings, timing };
};

/** Free start times (ms) of a type for [from, from + days). */
export const bookingSlots = async (
  admin: Admin,
  input: {
    readonly days: number;
    readonly from: string;
    readonly sessionTypeId: number;
    readonly studioId: number;
    readonly timeZone: string;
  }
) => {
  const found = await typeTiming(admin, input.studioId, input.sessionTypeId);

  if (!found) {
    return null;
  }

  const { settings, timing } = found;
  // A mini session's dates are few and known: all of them at once.
  const lastDate = timing.dates?.at(-1)?.day;
  const to = lastDate ? addDays(lastDate, 1) : addDays(input.from, input.days);
  const items = await loadAgenda(admin, {
    from: input.from,
    to,
    timeZone: input.timeZone,
    sessionMinutes: settings.sessionMinutes,
    studioId: input.studioId,
  });

  return {
    timing,
    days: freeSlots({
      busy: busyTimes(items, settings.rules.bufferMinutes),
      dates: timing.dates,
      from: input.from,
      to,
      minutes: timing.minutes,
      now: Date.now(),
      rules: settings.rules,
      timeZone: input.timeZone,
    }),
  };
};

/** Whether a start time is still free, and where its booked time ends. */
export const checkSlot = async (
  admin: Admin,
  input: {
    readonly day: string;
    readonly sessionTypeId: number;
    readonly start: number;
    readonly studioId: number;
    readonly timeZone: string;
  }
) => {
  const found = await bookingSlots(admin, {
    days: 1,
    from: input.day,
    sessionTypeId: input.sessionTypeId,
    studioId: input.studioId,
    timeZone: input.timeZone,
  });
  const free = found?.days.some((group) => group.starts.includes(input.start));

  return found && free
    ? {
        end: slotEnd(input.start, found.timing.minutes, found.timing.buffer),
      }
    : null;
};
