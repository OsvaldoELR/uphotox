"use server";

import { createAdminClient } from "@repo/database/admin";
import { log } from "@repo/observability/log";
import { headers } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { type Answer, type Answers, checkBooking } from "@/lib/booking";
import { loadPublicBookingForm } from "@/lib/booking-data";
import { bookingDepositCents } from "@/lib/booking-deposit";
import { notifyBookingReceived } from "@/lib/booking-notify";
import { saveBookingPeople } from "@/lib/booking-people";
import { bookingSlots, checkSlot, SLOT_PAGE_DAYS } from "@/lib/booking-slots";
import { dayKey } from "@/lib/dates";
import { emailPaymentLink } from "@/lib/payment-notify";
import { newPaymentToken, paymentUrl } from "@/lib/payment-requests";
import { paymentDescription } from "@/lib/payments";
import { passesTurnstile } from "@/lib/turnstile";

/**
 * Action of the public booking page (/reservar/<slug>). There is no
 * session: the form is found by its public address and every write goes
 * through the service role, scoped to that form's studio (public.submit_booking).
 */

/** The second step: the booking is saved, and this deposit makes it firm. */
export interface DepositOffer {
  readonly amountCents: number;
  /** Until when its time is held (ISO). */
  readonly heldUntil: string;
  /** /pagar/<token>. */
  readonly url: string;
}

export type SubmitBookingResult =
  | { readonly ok: true; readonly deposit?: DepositOffer }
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
const DAY = /^\d{4}-\d{2}-\d{2}$/;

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
  /** The time picked in «Fecha y hora» (ms), when the form asks for one. */
  sessionAt: z.number().int().positive().nullable().optional(),
});

export type SubmitBookingInput = z.input<typeof inputSchema>;

const SLOT_TAKEN = "Esa hora se acaba de ocupar. Elige otra, por favor.";

type PublicForm = NonNullable<
  Awaited<ReturnType<typeof loadPublicBookingForm>>
>;

/**
 * The time of a form that asks for one: still free right now (the RPC
 * checks again under a lock), and where its booked time ends. Null when the
 * form has no «Fecha y hora».
 */
const bookedSlot = async (
  admin: ReturnType<typeof createAdminClient>,
  form: PublicForm,
  input: z.output<typeof inputSchema>
) => {
  if (form.schedule === "off") {
    return null;
  }

  if (!(input.sessionAt && input.sessionTypeId)) {
    return "missing" as const;
  }

  const free = await checkSlot(admin, {
    day: dayKey(input.sessionAt, form.timeZone),
    sessionTypeId: input.sessionTypeId,
    start: input.sessionAt,
    studioId: form.studioId,
    timeZone: form.timeZone,
  });

  return free ? { start: input.sessionAt, end: free.end } : ("taken" as const);
};

/** The client must pick a time, or pick another one. */
const slotRefusal = (slot: "missing" | "taken"): SubmitBookingResult => ({
  ok: false,
  error: slot === "taken" ? SLOT_TAKEN : "Elige el día y la hora de tu sesión.",
  problems: {
    slot: slot === "taken" ? SLOT_TAKEN : "Elige el día y la hora.",
  },
});

/** What the client reads when submit_booking refuses. */
const rpcFailure = (
  error: { readonly code: string; readonly message: string },
  formId: number
): SubmitBookingResult => {
  // The same response sent twice at the same time: the other one won.
  if (error.code === "23505") {
    return { ok: true };
  }

  if (error.code === "P0002") {
    return { ok: false, error: CLOSED };
  }

  // Someone booked that time a moment before (submit_booking's lock).
  if (error.code === "P0003") {
    return { ok: false, error: SLOT_TAKEN, problems: { slot: SLOT_TAKEN } };
  }

  log.error("Booking could not be saved", {
    formId,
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
};

type Admin = ReturnType<typeof createAdminClient>;

/** The deposit submit_booking asks for with the booking, or null. */
const depositEntry = (
  form: PublicForm,
  booking: {
    readonly extraIds: readonly number[];
    readonly packageId: number | null;
    readonly sessionTypeId: number;
  }
) => {
  const amount = bookingDepositCents(form.deposit, form.catalog, booking);
  const type = form.catalog.sessionTypes.find(
    (entry) => entry.id === booking.sessionTypeId
  );

  return form.deposit && amount
    ? {
        amount_cents: amount,
        description: paymentDescription("deposit", type?.name ?? null),
        hold_hours: form.deposit.holdHours,
        token: newPaymentToken(),
      }
    : null;
};

/** The deposit a booking waits for (also when it was sent twice). */
const pendingDeposit = async (admin: Admin, cardId: number) => {
  const { data } = await admin
    .from("payments")
    .select(
      "id, amount_cents, token, card:cards!payments_card_id_studio_id_fkey(hold_until)"
    )
    .eq("card_id", cardId)
    .eq("kind", "deposit")
    .eq("status", "pending")
    .limit(1)
    .maybeSingle();

  return data?.token && data.card?.hold_until
    ? {
        id: data.id,
        offer: {
          amountCents: data.amount_cents,
          heldUntil: data.card.hold_until,
          url: paymentUrl(data.token),
        },
      }
    : null;
};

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
  const slot = await bookedSlot(admin, form, input);

  if (slot === "missing" || slot === "taken") {
    return slotRefusal(slot);
  }

  const deposit = depositEntry(form, booking);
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
      ...(deposit ? { deposit } : {}),
      ...(slot
        ? {
            session_at: new Date(slot.start).toISOString(),
            session_end: new Date(slot.end).toISOString(),
            session_pending: form.schedule === "request",
          }
        : {}),
    },
  });

  if (error) {
    return rpcFailure(error, form.formId);
  }

  const result = data as { card_id: number; duplicate: boolean } | null;
  const asked =
    deposit && result ? await pendingDeposit(admin, result.card_id) : null;

  if (result && !result.duplicate) {
    const cardId = result.card_id;
    after(async () => {
      // «Fechas importantes» from the questions marked to fill them.
      await saveBookingPeople(admin, {
        cardId,
        people: booking.people,
        studioId: form.studioId,
      });
      await Promise.all([
        notifyBookingReceived({ answers: booking.answers, cardId }),
        asked ? emailPaymentLink(asked.id, "booking") : null,
      ]);
    });
  }

  return asked ? { ok: true, deposit: asked.offer } : { ok: true };
};

// --- «Fecha y hora» ------------------------------------------------------------------

const slotsSchema = z.object({
  slug: z.string().max(40),
  sessionTypeId: z.number().int().positive(),
  from: z.string().regex(DAY),
});

export type BookingSlotsResult =
  | {
      readonly days: readonly {
        readonly day: string;
        readonly starts: readonly number[];
      }[];
      /** Mini sessions: all their dates at once (no «Ver más»). */
      readonly mini: boolean;
    }
  | { readonly error: string };

/** Free times for the client to pick, SLOT_PAGE_DAYS days at a time. */
export const loadBookingSlots = async (
  raw: z.input<typeof slotsSchema>
): Promise<BookingSlotsResult> => {
  const parsed = slotsSchema.safeParse(raw);

  if (!parsed.success) {
    return { error: OFFLINE };
  }

  const form = await loadPublicBookingForm(parsed.data.slug);

  if (!form?.open || form.schedule === "off") {
    return { error: CLOSED };
  }

  const found = await bookingSlots(createAdminClient(), {
    days: SLOT_PAGE_DAYS,
    from: parsed.data.from,
    sessionTypeId: parsed.data.sessionTypeId,
    studioId: form.studioId,
    timeZone: form.timeZone,
  });

  return found
    ? { days: found.days, mini: Boolean(found.timing.dates) }
    : { error: "Esa sesión ya no está disponible. Recarga la página." };
};
