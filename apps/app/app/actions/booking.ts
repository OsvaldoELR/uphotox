"use server";

import { createAdminClient } from "@repo/database/admin";
import { log } from "@repo/observability/log";
import { headers } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { type Answer, type Answers, checkBooking } from "@/lib/booking";
import { loadPublicBookingForm } from "@/lib/booking-data";
import { notifyBookingReceived } from "@/lib/booking-notify";
import { saveBookingPeople } from "@/lib/booking-people";
import { passesTurnstile } from "@/lib/turnstile";

/**
 * Action of the public booking page (/reservar/<slug>). There is no
 * session: the form is found by its public address and every write goes
 * through the service role, scoped to that form's studio (public.submit_booking).
 */

export type SubmitBookingResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly error: string;
      readonly problems?: Record<string, string>;
    };

const CLOSED = "Este formulario no está recibiendo reservas ahora mismo.";
const OFFLINE =
  "No se pudo enviar. Revisa tu conexión e inténtalo de nuevo en un momento.";
// Bookings a form accepts in WINDOW_MINUTES before asking to wait.
const MAX_PER_WINDOW = 20;
const WINDOW_MINUTES = 10;
// Nobody fills the whole form in less than this: a bot did.
const MIN_FILL_MS = 3000;
const QUESTION_ID = /^\d{1,18}$/;

const answerSchema = z.union([
  z.string().max(2000),
  z.array(z.string().max(80)).max(20),
  z.boolean(),
]);

const inputSchema = z.object({
  slug: z.string().max(40),
  submissionId: z.uuid(),
  startedAt: z.number().int(),
  // Honeypot: hidden from people, filled in by bots.
  website: z.string().max(200),
  turnstileToken: z.string().max(4096).nullable(),
  sessionTypeId: z.number().int().positive().nullable(),
  packageId: z.number().int().positive().nullable(),
  extraIds: z.array(z.number().int().positive()).max(30),
  answers: z.record(z.string().regex(QUESTION_ID), answerSchema),
  contact: z.object({
    name: z.string().max(200),
    phone: z.string().max(40),
    email: z.string().max(254),
  }),
});

export type SubmitBookingInput = z.input<typeof inputSchema>;

const toAnswers = (record: Record<string, Answer>): Answers =>
  Object.fromEntries(
    Object.entries(record).map(([key, value]) => [Number(key), value])
  );

const tooMany = async (
  admin: ReturnType<typeof createAdminClient>,
  formId: number
) => {
  const since = new Date(Date.now() - WINDOW_MINUTES * 60_000).toISOString();
  const { count } = await admin
    .from("booking_submissions")
    .select("id", { count: "exact", head: true })
    .eq("form_id", formId)
    .gte("created_at", since);

  return (count ?? 0) >= MAX_PER_WINDOW;
};

const clientIp = async () => {
  const list = await headers();
  return (
    list.get("x-real-ip") ??
    list.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    null
  );
};

/** The host this request came to, without port (as Turnstile reports it). */
const requestHost = async () =>
  (await headers()).get("host")?.split(":")[0]?.toLowerCase() ?? null;

export const submitBooking = async (
  raw: SubmitBookingInput
): Promise<SubmitBookingResult> => {
  const parsed = inputSchema.safeParse(raw);

  if (!parsed.success) {
    return { ok: false, error: "Revisa tus respuestas e inténtalo de nuevo." };
  }

  const input = parsed.data;

  // A bot: answer as if it worked, so it does not try again.
  if (input.website.trim() || Date.now() - input.startedAt < MIN_FILL_MS) {
    return { ok: true };
  }

  const form = await loadPublicBookingForm(input.slug);

  if (!form?.open) {
    return { ok: false, error: CLOSED };
  }

  if (
    !(await passesTurnstile(
      input.turnstileToken,
      await clientIp(),
      await requestHost()
    ))
  ) {
    return {
      ok: false,
      error:
        "No pudimos comprobar que no eres un robot. Recarga la página e inténtalo de nuevo.",
    };
  }

  const admin = createAdminClient();

  if (await tooMany(admin, form.formId)) {
    return {
      ok: false,
      error:
        "Hemos recibido muchas reservas en pocos minutos. Inténtalo de nuevo en un rato o escríbenos por WhatsApp.",
    };
  }

  const check = checkBooking(
    {
      catalog: form.catalog,
      countryCode: form.countryCode,
      emailRequired: form.emailRequired,
      questions: form.questions,
      receivedAt: new Date(),
      timeZone: form.timeZone,
    },
    {
      sessionTypeId: input.sessionTypeId,
      packageId: input.packageId,
      extraIds: input.extraIds,
      answers: toAnswers(input.answers),
      contact: input.contact,
    }
  );

  if (!check.ok) {
    return {
      ok: false,
      error: "Falta algo por responder. Revisa los campos marcados.",
      problems: check.problems,
    };
  }

  const { booking } = check;
  const { data, error } = await admin.rpc("submit_booking", {
    target_form_id: form.formId,
    entry: {
      submission_id: input.submissionId,
      client_name: booking.clientName,
      email: booking.email,
      phone: booking.phone,
      title: booking.title,
      notes: booking.notes,
      session_type_id: booking.sessionTypeId,
      package_id: booking.packageId,
      extra_ids: [...booking.extraIds],
      answers: booking.answers.map((answer) => ({ ...answer })),
    },
  });

  if (error) {
    // The same response sent twice at the same time: the other one won.
    if (error.code === "23505") {
      return { ok: true };
    }

    if (error.code === "P0002") {
      return { ok: false, error: CLOSED };
    }

    log.error("Booking could not be saved", {
      formId: form.formId,
      code: error.code,
      message: error.message,
    });

    return {
      ok: false,
      error:
        error.code === "23503"
          ? "Algo de lo que elegiste ya no está disponible. Recarga la página y elige de nuevo."
          : OFFLINE,
    };
  }

  const result = data as { card_id: number; duplicate: boolean } | null;

  if (result && !result.duplicate) {
    const cardId = result.card_id;
    after(async () => {
      // «Fechas importantes» from the questions marked to fill them.
      await saveBookingPeople(admin, {
        cardId,
        people: booking.people,
        studioId: form.studioId,
      });
      await notifyBookingReceived({ answers: booking.answers, cardId });
    });
  }

  return { ok: true };
};
