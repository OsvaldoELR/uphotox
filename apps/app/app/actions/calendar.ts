"use server";

import { createClient } from "@repo/database/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  busyTimes,
  type Clash,
  clashesAt,
  freeSlots,
  MAX_BOOKING_DATES,
  MAX_RANGES,
  minutesOf,
  toBookingDates,
  toWeekHours,
  WEEKDAYS,
} from "@/lib/calendar";
import { loadAgenda, loadAgendaSettings } from "@/lib/calendar-data";
import { addDays, dayKey, dayStart, zonedTimeToIso } from "@/lib/dates";
import { IMPORT_CHUNK, MAX_NOTES, MAX_TITLE, MAX_UID } from "@/lib/ics-import";
import { requireStudio } from "@/lib/studio";
import type { ActionResult } from "./boards";

const firstIssue = (error: z.ZodError) =>
  error.issues[0]?.message ?? "Revisa los datos.";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// --- Blocks and events -----------------------------------------------------------

const eventSchema = z
  .object({
    id: z.number().int().positive().optional(),
    kind: z.enum(["block", "event"]),
    title: z
      .string()
      .trim()
      .min(1, "Escribe un título.")
      .max(120, "Máximo 120 caracteres."),
    allDay: z.boolean(),
    startDay: z.string().regex(DAY, "Elige el día."),
    /** Last day, included (whole days) or the same day (timed). */
    endDay: z.string().regex(DAY, "Elige el día."),
    startTime: z.string().regex(TIME).optional(),
    endTime: z.string().regex(TIME).optional(),
    memberId: z.uuid().nullable(),
    notes: z
      .string()
      .trim()
      .max(1000, "Máximo 1000 caracteres.")
      .transform((value) => value || null),
  })
  .refine((value) => value.endDay >= value.startDay, {
    message: "El último día no puede ser antes del primero.",
  });

const NO_AGENDA = "No tienes permiso para cambiar la agenda.";

/** Whole days: 00:00 of the first to 00:00 after the last; else the hours. */
const eventTimes = (event: z.output<typeof eventSchema>, timeZone: string) => {
  if (event.allDay) {
    return {
      start: new Date(dayStart(event.startDay, timeZone)).toISOString(),
      end: new Date(dayStart(addDays(event.endDay, 1), timeZone)).toISOString(),
    };
  }

  const start =
    event.startTime &&
    zonedTimeToIso(`${event.startDay}T${event.startTime}`, timeZone);
  const end =
    event.endTime &&
    zonedTimeToIso(`${event.endDay}T${event.endTime}`, timeZone);

  return start && end ? { start, end } : null;
};

export const saveCalendarEvent = async (
  input: z.input<typeof eventSchema>
): Promise<ActionResult> => {
  const context = await requireStudio();
  const parsed = eventSchema.safeParse(input);

  if (!parsed.success) {
    return { error: firstIssue(parsed.error) };
  }

  const event = parsed.data;
  const ownEntry = event.memberId === context.userId;

  if (
    !(
      context.can("calendar.manage") ||
      (ownEntry && context.can("calendar.view"))
    )
  ) {
    return { error: NO_AGENDA };
  }

  const times = eventTimes(event, context.studio.timeZone);

  if (!times || Date.parse(times.end) <= Date.parse(times.start)) {
    return { error: "La hora de fin tiene que ser después de la de inicio." };
  }

  const row = {
    kind: event.kind,
    title: event.title,
    all_day: event.allDay,
    starts_at: times.start,
    ends_at: times.end,
    member_id: event.memberId,
    notes: event.notes,
  };
  const supabase = await createClient();
  const { error } = event.id
    ? await supabase
        .from("calendar_events")
        .update(row, { count: "exact" })
        .eq("id", event.id)
    : await supabase
        .from("calendar_events")
        .insert({ ...row, studio_id: context.studio.id });

  if (error) {
    return {
      error:
        error.code === "42501"
          ? NO_AGENDA
          : "No se pudo guardar. Revisa las fechas.",
    };
  }

  revalidatePath("/agenda");
  return { ok: true };
};

export const deleteCalendarEvent = async (
  id: number
): Promise<ActionResult> => {
  await requireStudio();
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("calendar_events")
    .delete({ count: "exact" })
    .eq("id", id);

  if (error || !count) {
    return { error: NO_AGENDA };
  }

  revalidatePath("/agenda");
  return { ok: true };
};

// --- Import from another calendar (.ics) ----------------------------------------------

const importSchema = z.object({
  kind: z.enum(["block", "event"]),
  events: z
    .array(
      z.object({
        uid: z.string().trim().min(1).max(MAX_UID),
        title: z.string().trim().min(1).max(MAX_TITLE),
        notes: z.string().trim().max(MAX_NOTES).nullable(),
        allDay: z.boolean(),
        startDay: z.string().regex(DAY),
        endDay: z.string().regex(DAY),
        start: z.number().int(),
        end: z.number().int(),
      })
    )
    .min(1)
    .max(IMPORT_CHUNK),
});

export type ImportResult =
  | { readonly added: number; readonly repeated: number }
  | { readonly error: string };

const MAX_LENGTH_MS = 366 * 86_400_000;

/**
 * Events read from an .ics file (Google Calendar, Apple, Outlook) as blocks
 * of the whole studio (the booking form skips them) or events. Each keeps
 * its UID, so importing the same file again adds only what is new.
 */
export const importCalendarEvents = async (
  input: z.input<typeof importSchema>
): Promise<ImportResult> => {
  const context = await requireStudio();

  if (!context.can("calendar.manage")) {
    return { error: NO_AGENDA };
  }

  const parsed = importSchema.safeParse(input);

  if (!parsed.success) {
    return { error: "El archivo trae datos que no se pueden leer." };
  }

  const { timeZone } = context.studio;
  const rows = parsed.data.events.flatMap((event) => {
    // Whole days are placed again in the studio's zone; times are instants.
    const start = event.allDay
      ? dayStart(event.startDay, timeZone)
      : event.start;
    const end = event.allDay ? dayStart(event.endDay, timeZone) : event.end;

    if (!(end > start && end - start <= MAX_LENGTH_MS)) {
      return [];
    }

    return [
      {
        studio_id: context.studio.id,
        kind: parsed.data.kind,
        title: event.title,
        notes: event.notes || null,
        all_day: event.allDay,
        starts_at: new Date(start).toISOString(),
        ends_at: new Date(end).toISOString(),
        member_id: null,
        import_uid: event.uid,
      },
    ];
  });

  if (rows.length === 0) {
    return { added: 0, repeated: parsed.data.events.length };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("calendar_events")
    .upsert(rows, {
      ignoreDuplicates: true,
      onConflict: "studio_id,import_uid",
    })
    .select("id");

  if (error) {
    return {
      error:
        error.code === "42501"
          ? NO_AGENDA
          : "No se pudo importar. Inténtalo de nuevo.",
    };
  }

  revalidatePath("/agenda");
  const added = data?.length ?? 0;
  return { added, repeated: parsed.data.events.length - added };
};

// --- Private iCal link --------------------------------------------------------------

export type FeedScope = "mine" | "all";

export type FeedResult =
  | { readonly scope: FeedScope; readonly token: string }
  | { readonly error: string };

/** The member's link; created the first time they ask for it. */
export const getCalendarFeed = async (): Promise<FeedResult> => {
  const context = await requireStudio();

  if (!context.can("calendar.view")) {
    return { error: "No tienes acceso a la agenda." };
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("calendar_feeds")
    .select("token, scope")
    .eq("user_id", context.userId)
    .maybeSingle();

  if (data) {
    return { token: data.token, scope: data.scope as FeedScope };
  }

  const { data: created, error } = await supabase
    .from("calendar_feeds")
    .insert({ user_id: context.userId, studio_id: context.studio.id })
    .select("token, scope")
    .single();

  return error || !created
    ? { error: "No se pudo crear tu enlace." }
    : { token: created.token, scope: created.scope as FeedScope };
};

/** «Todo el estudio» or «Mis citas». */
export const setCalendarFeedScope = async (
  scope: FeedScope
): Promise<FeedResult> => {
  const context = await requireStudio();
  const parsed = z.enum(["mine", "all"]).safeParse(scope);

  if (!parsed.success) {
    return { error: "Elige qué citas quieres ver." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("calendar_feeds")
    .update({ scope: parsed.data })
    .eq("user_id", context.userId)
    .select("token, scope")
    .single();

  return error || !data
    ? { error: "No se pudo guardar." }
    : { token: data.token, scope: data.scope as FeedScope };
};

/** A new link; the old one stops working at once. */
export const renewCalendarFeed = async (): Promise<FeedResult> => {
  const context = await requireStudio();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("calendar_feeds")
    .update({ token: crypto.randomUUID() })
    .eq("user_id", context.userId)
    .select("token, scope")
    .single();

  return error || !data
    ? { error: "No se pudo cambiar el enlace." }
    : { token: data.token, scope: data.scope as FeedScope };
};

// --- Studio hours and rules (Ajustes → Agenda) --------------------------------------

const rangeSchema = z.object({
  from: z.string().regex(TIME, "Hora no válida."),
  to: z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/, "Hora no válida."),
});

const settingsSchema = z.object({
  hours: z.array(z.array(rangeSchema).max(MAX_RANGES)).length(7),
  sessionMinutes: z.number().int().min(15).max(600),
  bufferMinutes: z.number().int().min(0).max(240),
  capacity: z.number().int().min(1).max(10),
  minNoticeHours: z.number().int().min(0).max(720),
  maxDays: z.number().int().min(1).max(365),
});

export const saveAgendaSettings = async (
  input: z.input<typeof settingsSchema>
): Promise<ActionResult> => {
  const context = await requireStudio();

  if (!context.can("settings.manage")) {
    return { error: "No tienes permiso para cambiar los ajustes." };
  }

  const parsed = settingsSchema.safeParse(input);

  if (!parsed.success) {
    return { error: firstIssue(parsed.error) };
  }

  const settings = parsed.data;

  for (const [index, ranges] of settings.hours.entries()) {
    for (const range of ranges) {
      if ((minutesOf(range.to) ?? 0) <= (minutesOf(range.from) ?? 0)) {
        return {
          error: `${WEEKDAYS[index]}: la hora de cierre tiene que ser después de la de apertura.`,
        };
      }
    }
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("studios")
    .update({
      calendar_hours: toWeekHours(settings.hours).map((ranges) =>
        ranges.map((range) => ({ from: range.from, to: range.to }))
      ),
      calendar_session_minutes: settings.sessionMinutes,
      calendar_buffer_minutes: settings.bufferMinutes,
      calendar_capacity: settings.capacity,
      calendar_min_notice_hours: settings.minNoticeHours,
      calendar_max_days: settings.maxDays,
    })
    .eq("id", context.studio.id);

  if (error) {
    return { error: "No se pudo guardar el horario." };
  }

  revalidatePath("/ajustes", "layout");
  revalidatePath("/agenda");
  return { ok: true };
};

/** How long one session type takes; null = the studio default. */
export const saveSessionTypeMinutes = async (
  typeId: number,
  minutes: number | null
): Promise<ActionResult> => {
  const context = await requireStudio();

  if (!context.can("settings.manage")) {
    return { error: "No tienes permiso para cambiar los ajustes." };
  }

  const parsed = z
    .number()
    .int()
    .min(15, "Mínimo 15 minutos.")
    .max(600, "Máximo 600 minutos.")
    .nullable()
    .safeParse(minutes);

  if (!parsed.success) {
    return { error: firstIssue(parsed.error) };
  }

  const supabase = await createClient();
  const { error, count } = await supabase
    .from("session_types")
    .update({ duration_minutes: parsed.data }, { count: "exact" })
    .eq("id", typeId);

  if (error || !count) {
    return { error: "No se pudo guardar la duración." };
  }

  revalidatePath("/ajustes", "layout");
  revalidatePath("/agenda");
  return { ok: true };
};

// --- Free slots («Buscar hueco») ---------------------------------------------------------

const slotSchema = z.object({
  from: z.string().regex(DAY),
  days: z.number().int().min(1).max(31),
  minutes: z.number().int().min(5).max(600),
  /** A mini session type: its own dates instead of the studio hours. */
  sessionTypeId: z.number().int().positive().nullable().optional(),
});

export type SlotsResult =
  | {
      readonly days: readonly {
        readonly day: string;
        readonly starts: readonly number[];
      }[];
    }
  | { readonly error: string };

/**
 * Free start times for a session of `minutes`, from the studio hours minus
 * sessions (with their buffer) and the studio's blocks. Members who only see
 * their own cards get no answer: they cannot see what is taken.
 */
export const findFreeSlots = async (
  input: z.input<typeof slotSchema>
): Promise<SlotsResult> => {
  const context = await requireStudio();

  if (!context.can("calendar.view") || context.member.onlyAssigned) {
    return { error: "No tienes acceso a toda la agenda." };
  }

  const parsed = slotSchema.safeParse(input);

  if (!parsed.success) {
    return { error: firstIssue(parsed.error) };
  }

  const { from, days, minutes, sessionTypeId } = parsed.data;
  const { timeZone } = context.studio;
  const supabase = await createClient();
  const { data: type } = sessionTypeId
    ? await supabase
        .from("session_types")
        .select("booking_dates")
        .eq("id", sessionTypeId)
        .maybeSingle()
    : { data: null };
  const settings = await loadAgendaSettings(supabase, context.studio.id);
  const to = addDays(from, days);
  const items = await loadAgenda(supabase, {
    from,
    to,
    timeZone,
    sessionMinutes: settings.sessionMinutes,
  });

  return {
    days: freeSlots({
      busy: busyTimes(items, settings.rules.bufferMinutes),
      dates: toBookingDates(type?.booking_dates),
      from,
      to,
      minutes,
      now: Date.now(),
      rules: settings.rules,
      timeZone,
    }),
  };
};

const clashSchema = z.object({
  minutes: z.number().int().min(5).max(600),
  start: z.iso.datetime({ offset: true }),
});

/**
 * What each person already has at a time, for «¿Quién hace la sesión?».
 * Only for who sees the whole agenda; it warns, it never blocks.
 */
export const teamClashes = async (
  input: z.input<typeof clashSchema>
): Promise<Clash[]> => {
  const context = await requireStudio();
  const parsed = clashSchema.safeParse(input);

  if (
    !(parsed.success && context.can("calendar.view")) ||
    context.member.onlyAssigned
  ) {
    return [];
  }

  const { timeZone } = context.studio;
  const start = Date.parse(parsed.data.start);
  const end = start + parsed.data.minutes * 60_000;
  const supabase = await createClient();
  const settings = await loadAgendaSettings(supabase, context.studio.id);
  const items = await loadAgenda(supabase, {
    from: dayKey(start, timeZone),
    to: addDays(dayKey(end, timeZone), 1),
    timeZone,
    sessionMinutes: settings.sessionMinutes,
  });

  return clashesAt(items, start, end);
};

// --- Mini sessions (Ajustes → Agenda) ---------------------------------------------------

const bookingDateSchema = z.object({
  day: z.string().regex(DAY, "Elige el día."),
  from: z.string().regex(TIME, "Hora no válida."),
  to: z.string().regex(TIME, "Hora no válida."),
});

/**
 * The days and hours a session type is offered (mini sessions: Navidad,
 * Día de las Madres…), or null to go back to the studio hours.
 */
export const saveSessionTypeDates = async (
  typeId: number,
  dates: z.input<typeof bookingDateSchema>[] | null
): Promise<ActionResult> => {
  const context = await requireStudio();

  if (!context.can("settings.manage")) {
    return { error: "No tienes permiso para cambiar los ajustes." };
  }

  const parsed = z
    .array(bookingDateSchema)
    .max(MAX_BOOKING_DATES, `Como mucho ${MAX_BOOKING_DATES} fechas.`)
    .nullable()
    .safeParse(dates);

  if (!parsed.success) {
    return { error: firstIssue(parsed.error) };
  }

  const wrong = parsed.data?.find(
    (date) => (minutesOf(date.to) ?? 0) <= (minutesOf(date.from) ?? 0)
  );

  if (wrong) {
    return {
      error: `${wrong.day}: la hora de fin tiene que ser después de la de inicio.`,
    };
  }

  const clean = parsed.data ? toBookingDates(parsed.data) : null;

  if (parsed.data && !clean) {
    return { error: "Añade al menos una fecha." };
  }

  const supabase = await createClient();
  const { error, count } = await supabase
    .from("session_types")
    .update(
      {
        booking_dates: clean
          ? clean.map(({ day, from, to }) => ({ day, from, to }))
          : null,
      },
      { count: "exact" }
    )
    .eq("id", typeId);

  if (error || !count) {
    return { error: "No se pudieron guardar las fechas." };
  }

  revalidatePath("/ajustes", "layout");
  revalidatePath("/agenda");
  return { ok: true };
};
