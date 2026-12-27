"use server";

import { createAdminClient } from "@repo/database/admin";
import { log } from "@repo/observability/log";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { daysLeft } from "@/lib/billing";
import { notifyFeedback } from "@/lib/feedback-notify";
import { isFreeSlot, MAX_CALL_NOTE } from "@/lib/setup-call";
import {
  loadCallBusy,
  loadCallSettings,
  notifyCall,
} from "@/lib/setup-call-data";
import { requireStudio } from "@/lib/studio";
import { firstName, progressItems } from "@/lib/tips";
import { loadNewStudios } from "@/lib/tips-data";
import { normalizeWhatsapp } from "@/lib/whatsapp";

type Result = { ok: true } | { error: string };

const PHONE = /^\d{8,15}$/;

/** The owner (or whoever sets the studio up) books it: settings.manage. */
const requireSetter = async () => {
  const context = await requireStudio();
  return context.can("settings.manage") ? context : null;
};

/** «Día 3 de la prueba · falta: Ofertas, Formulario» for the team's email. */
const summaryOf = async (
  admin: ReturnType<typeof createAdminClient>,
  studioId: number,
  now: number
) => {
  const [studio] = await loadNewStudios(admin, now, { studioId });

  if (!studio) {
    return "—";
  }

  const pending = progressItems(studio.progress)
    .filter((item) => !item.done)
    .map((item) => item.label);
  const left = daysLeft(studio.billing, now);

  return [
    `Día ${studio.day}${left === null ? "" : ` (le quedan ${left} de prueba)`}`,
    pending.length > 0 ? `falta: ${pending.join(", ")}` : "todo montado",
  ].join(" · ");
};

const bookSchema = z.object({
  start: z.number().int().positive(),
  phone: z.string().max(40).optional(),
  note: z.string().trim().max(MAX_CALL_NOTE).optional(),
});

/**
 * /llamada: books a free start time (re-checked here; the unique index on
 * booked start times stops two owners taking the same one) and emails the
 * Uphotox team and the owner after the response.
 */
export const bookSetupCall = async (
  input: z.input<typeof bookSchema>
): Promise<Result> => {
  const context = await requireSetter();

  if (!context) {
    return {
      error: "Solo quien configura el estudio puede agendar la llamada.",
    };
  }

  const parsed = bookSchema.safeParse(input);

  if (!parsed.success) {
    return { error: "Revisa los datos." };
  }

  const admin = createAdminClient();
  const now = Date.now();
  const settings = await loadCallSettings(admin);

  if (!settings.enabled) {
    return { error: "Ahora mismo no hay llamadas disponibles." };
  }

  const phone = parsed.data.phone ? normalizeWhatsapp(parsed.data.phone) : "";

  if (phone && !PHONE.test(phone)) {
    return { error: "Escribe tu WhatsApp con el código de país." };
  }

  const { data: booked } = await admin
    .from("platform_calls")
    .select("id")
    .eq("studio_id", context.studio.id)
    .eq("status", "booked")
    .gte("starts_at", new Date(now).toISOString())
    .maybeSingle();

  if (booked) {
    return { error: "Ya tienes una llamada agendada." };
  }

  const busy = await loadCallBusy(admin, settings, now);

  if (!isFreeSlot(settings, busy, now, parsed.data.start)) {
    return { error: "Esa hora ya no está libre. Elige otra." };
  }

  const startsAt = new Date(parsed.data.start).toISOString();
  const endsAt = new Date(
    parsed.data.start + settings.minutes * 60_000
  ).toISOString();
  const { data: call, error } = await admin
    .from("platform_calls")
    .insert({
      studio_id: context.studio.id,
      booked_by: context.userId,
      starts_at: startsAt,
      ends_at: endsAt,
      phone: phone || null,
      note: parsed.data.note || null,
    })
    .select("id")
    .single();

  if (error?.code === "23505") {
    return { error: "Esa hora ya no está libre. Elige otra." };
  }

  if (error) {
    log.error("Setup call: could not book", { error: error.message });
    return { error: "No se pudo agendar. Inténtalo de nuevo." };
  }

  after(async () => {
    await notifyCall(
      settings,
      {
        call: {
          id: call.id,
          startsAt,
          endsAt,
          phone: phone || null,
          note: parsed.data.note || null,
        },
        owner: {
          email: context.member.email,
          name: firstName(context.member.fullName),
        },
        studio: {
          id: context.studio.id,
          name: context.studio.name,
          timeZone: context.studio.timeZone,
          summary: await summaryOf(admin, context.studio.id, now),
        },
      },
      "booked"
    );
  });

  revalidatePath("/llamada");
  return { ok: true };
};

/** /llamada: cancels the studio's booked call (and tells both sides). */
export const cancelSetupCall = async (callId: number): Promise<Result> => {
  const context = await requireSetter();

  if (!(context && Number.isInteger(callId))) {
    return { error: "No se pudo cancelar." };
  }

  const admin = createAdminClient();
  const { data: call, error } = await admin
    .from("platform_calls")
    .update({ status: "canceled", canceled_at: new Date().toISOString() })
    .eq("id", callId)
    .eq("studio_id", context.studio.id)
    .eq("status", "booked")
    .select("id, starts_at, ends_at, phone, note")
    .maybeSingle();

  if (error || !call) {
    return { error: "No se pudo cancelar. Inténtalo de nuevo." };
  }

  after(async () => {
    const settings = await loadCallSettings(admin);
    await notifyCall(
      settings,
      {
        call: {
          id: call.id,
          startsAt: call.starts_at,
          endsAt: call.ends_at,
          phone: call.phone,
          note: call.note,
        },
        owner: {
          email: context.member.email,
          name: firstName(context.member.fullName),
        },
        studio: {
          id: context.studio.id,
          name: context.studio.name,
          timeZone: context.studio.timeZone,
          summary: await summaryOf(admin, context.studio.id, Date.now()),
        },
      },
      "canceled"
    );
  });

  revalidatePath("/llamada");
  return { ok: true };
};

const feedbackSchema = z.object({
  score: z.number().int().min(1).max(5),
  liked: z.string().trim().max(2000).optional(),
  missing: z.string().trim().max(2000).optional(),
  source: z
    .string()
    .regex(/^[a-z0-9-]{1,40}$/)
    .nullable()
    .optional(),
});

/**
 * /opinion: stores what the member thinks of Uphotox and emails it to the
 * Uphotox team (the call settings' addresses).
 */
export const sendFeedback = async (
  input: z.input<typeof feedbackSchema>
): Promise<Result> => {
  const context = await requireStudio();
  const parsed = feedbackSchema.safeParse(input);

  if (!parsed.success) {
    return { error: "Elige una nota del 1 al 5." };
  }

  const admin = createAdminClient();
  const { error } = await admin.from("platform_feedback").insert({
    studio_id: context.studio.id,
    user_id: context.userId,
    score: parsed.data.score,
    liked: parsed.data.liked || null,
    missing: parsed.data.missing || null,
    source: parsed.data.source ?? null,
  });

  if (error) {
    log.error("Feedback: could not save", { error: error.message });
    return { error: "No se pudo enviar. Inténtalo de nuevo." };
  }

  after(async () => {
    await notifyFeedback(admin, {
      studioId: context.studio.id,
      studioName: context.studio.name,
      email: context.member.email,
      name: context.member.fullName,
      ...parsed.data,
    });
  });

  return { ok: true };
};
