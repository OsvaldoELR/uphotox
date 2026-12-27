"use server";

import { log } from "@repo/observability/log";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { toWeekHours } from "@/lib/calendar";
import { isTimeZone } from "@/lib/dates";
import { requirePlatformAdmin } from "@/lib/platform";
import { isTipCondition, isTipLink } from "@/lib/tips";
import {
  loadNewStudios,
  loadTips,
  sendTip,
  TIP_COLUMNS,
  type TipRecipient,
  type TipRow,
  tipForToday,
} from "@/lib/tips-data";

type Result =
  | { readonly ok: true; readonly id?: number }
  | { readonly error: string };

const HTTPS = /^https:\/\/\S+$/;

const revalidate = () => revalidatePath("/admin/acompanamiento", "layout");

const tipSchema = z.object({
  id: z.number().int().positive().nullable(),
  day: z.number().int().min(0).max(30),
  condition: z.string(),
  subject: z.string().trim().min(1).max(120),
  heading: z.string().trim().max(120),
  body: z.string().trim().min(1).max(5000),
  buttonLabel: z.string().trim().max(40),
  buttonPath: z.string().trim().max(100),
  enabled: z.boolean(),
});

export type TipInput = z.input<typeof tipSchema>;

/** Create or edit an onboarding tip (platform admins only). */
export const saveTip = async (input: TipInput): Promise<Result> => {
  const { admin, userId } = await requirePlatformAdmin();
  const parsed = tipSchema.safeParse(input);

  if (!parsed.success) {
    return {
      error:
        "Revisa el consejo: el día va de 0 a 30, el asunto hasta 120 caracteres y el texto hasta 5000.",
    };
  }

  const data = parsed.data;

  if (!isTipCondition(data.condition)) {
    return { error: "Elige cuándo se manda." };
  }

  const button = data.buttonLabel && data.buttonPath;

  if (data.buttonPath && !isTipLink(data.buttonPath)) {
    return { error: "El botón tiene que llevar a una pantalla de Uphotox." };
  }

  if (Boolean(data.buttonLabel) !== Boolean(data.buttonPath)) {
    return { error: "El botón necesita su texto y su pantalla (o ninguno)." };
  }

  const row = {
    day: data.day,
    condition: data.condition,
    subject: data.subject,
    heading: data.heading || null,
    body: data.body,
    button_label: button ? data.buttonLabel : null,
    button_path: button ? data.buttonPath : null,
    enabled: data.enabled,
  };

  const { data: saved, error } = data.id
    ? await admin
        .from("platform_tips")
        .update(row)
        .eq("id", data.id)
        .select("id")
        .single()
    : await admin
        .from("platform_tips")
        .insert({ ...row, created_by: userId })
        .select("id")
        .single();

  if (error) {
    log.error("Tips: could not save", { error: error.message });
    return { error: "No se pudo guardar. Inténtalo de nuevo." };
  }

  revalidate();
  return { ok: true, id: saved.id };
};

export const setTipEnabled = async (
  id: number,
  enabled: boolean
): Promise<Result> => {
  const { admin } = await requirePlatformAdmin();
  const { error } = await admin
    .from("platform_tips")
    .update({ enabled })
    .eq("id", id);

  if (error) {
    return { error: "No se pudo guardar." };
  }

  revalidate();
  return { ok: true };
};

/** Deleting a tip also forgets to whom it went (its sends). */
export const deleteTip = async (id: number): Promise<Result> => {
  const { admin } = await requirePlatformAdmin();
  const { error } = await admin.from("platform_tips").delete().eq("id", id);

  if (error) {
    return { error: "No se pudo borrar." };
  }

  revalidate();
  return { ok: true };
};

/**
 * «Enviarme una prueba»: the saved tip, filled with a new studio's data (or
 * a made-up one), to the platform admin's own address. Not counted.
 */
export const sendTipTest = async (id: number): Promise<Result> => {
  const { admin, userId } = await requirePlatformAdmin();
  const now = Date.now();
  const [{ data: tip }, { data: profile }, studios] = await Promise.all([
    admin.from("platform_tips").select(TIP_COLUMNS).eq("id", id).maybeSingle(),
    admin.from("profiles").select("email").eq("id", userId).maybeSingle(),
    loadNewStudios(admin, now),
  ]);

  if (!(tip && profile?.email)) {
    return { error: "Guarda el consejo antes de probarlo." };
  }

  const sample: TipRecipient = studios[0] ?? {
    id: 0,
    name: "Tu Estudio",
    ownerName: "Ana",
    ownerEmail: profile.email,
    tipsToken: "00000000-0000-0000-0000-000000000000",
    billing: {
      billing_status: "trialing",
      trial_ends_at: new Date(now + 4 * 86_400_000).toISOString(),
      current_period_end: null,
    },
    progress: { modules: ["galleries", "catalog", "booking", "campaigns"] },
  };
  const result = await sendTip(admin, sample, tip as TipRow, {
    now,
    test: { to: profile.email },
  });

  if (result === "disabled") {
    return { error: "El correo no está configurado (Resend)." };
  }

  return result === "sent"
    ? { ok: true }
    : { error: "No se pudo enviar la prueba." };
};

/**
 * «Enviar el de hoy» on a studio's row: its tip of the day now, instead of
 * waiting for the daily run (same rules: one a day, each once).
 */
export const sendTipNow = async (studioId: number): Promise<Result> => {
  const { admin } = await requirePlatformAdmin();
  const now = Date.now();
  const [tips, [studio]] = await Promise.all([
    loadTips(admin),
    loadNewStudios(admin, now, { studioId }),
  ]);

  if (!studio?.gets) {
    return { error: "Este estudio no recibe consejos." };
  }

  const tip = tipForToday(tips, studio, now);

  if (!tip) {
    return { error: "Hoy no le toca ningún consejo (o ya recibió el de hoy)." };
  }

  const result = await sendTip(admin, studio, tip, { now });
  revalidate();

  if (result === "disabled") {
    return { error: "El correo no está configurado (Resend)." };
  }

  return result === "sent" ? { ok: true } : { error: "No se pudo enviar." };
};

/** Stop or resume a studio's tips (e.g. while talking to it in person). */
export const setStudioTips = async (
  studioId: number,
  stopped: boolean
): Promise<Result> => {
  const { admin } = await requirePlatformAdmin();
  const { error } = await admin
    .from("studios")
    .update({ tips_stopped_at: stopped ? new Date().toISOString() : null })
    .eq("id", studioId);

  if (error) {
    return { error: "No se pudo guardar." };
  }

  revalidate();
  return { ok: true };
};

const HOURS_JSON = z.array(
  z.array(z.object({ from: z.string(), to: z.string() })).max(3)
);

const callSettingsSchema = z.object({
  enabled: z.boolean(),
  hours: HOURS_JSON.length(7),
  timeZone: z.string(),
  minutes: z.number().int().min(10).max(60),
  minNoticeHours: z.number().int().min(0).max(168),
  maxDays: z.number().int().min(1).max(60),
  meetingUrl: z.string().trim().max(300),
  notifyEmails: z.array(z.email()).min(1).max(5),
});

export type CallSettingsInput = z.input<typeof callSettingsSchema>;

/** The set-up calls: hours, length, room and who gets «Llamada agendada». */
export const saveCallSettings = async (
  input: CallSettingsInput
): Promise<Result> => {
  const { admin } = await requirePlatformAdmin();
  const parsed = callSettingsSchema.safeParse(input);

  if (!parsed.success) {
    return {
      error:
        "Revisa los datos: al menos un correo válido, duración de 10 a 60 minutos.",
    };
  }

  const data = parsed.data;

  if (!isTimeZone(data.timeZone)) {
    return { error: "La zona horaria no es válida." };
  }

  if (data.meetingUrl && !HTTPS.test(data.meetingUrl)) {
    return {
      error: "El enlace de la videollamada tiene que empezar por https://.",
    };
  }

  const { error } = await admin
    .from("platform_call_settings")
    .update({
      enabled: data.enabled,
      hours: toWeekHours(data.hours).map((ranges) =>
        ranges.map((range) => ({ from: range.from, to: range.to }))
      ),
      time_zone: data.timeZone,
      minutes: data.minutes,
      min_notice_hours: data.minNoticeHours,
      max_days: data.maxDays,
      meeting_url: data.meetingUrl || null,
      notify_emails: data.notifyEmails.map((email) => email.toLowerCase()),
    })
    .eq("id", true);

  if (error) {
    log.error("Setup call settings: could not save", { error: error.message });
    return { error: "No se pudo guardar." };
  }

  revalidate();
  return { ok: true };
};

/** After the call: «Hecha» (or «Cancelar» it from here, without emails). */
export const setCallStatus = async (
  callId: number,
  status: "done" | "canceled"
): Promise<Result> => {
  const { admin } = await requirePlatformAdmin();
  const { error } = await admin
    .from("platform_calls")
    .update({
      status,
      ...(status === "canceled" && { canceled_at: new Date().toISOString() }),
    })
    .eq("id", callId);

  if (error) {
    return { error: "No se pudo guardar." };
  }

  revalidate();
  return { ok: true };
};
