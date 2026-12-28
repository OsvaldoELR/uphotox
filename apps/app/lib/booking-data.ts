import "server-only";

import { createAdminClient } from "@repo/database/admin";
import type { createClient } from "@repo/database/server";
import { cache } from "react";
import {
  type BookingQuestion,
  countryCodeOf,
  isQuestionFill,
  isQuestionKind,
  slugProblem,
} from "./booking";
import { type FormDeposit, toHoldHours } from "./booking-deposit";
import { brandAssetUrl, type StudioBrand, studioBrand } from "./brand-assets";
import type { Catalog } from "./catalog";
import { loadCatalog } from "./catalog-data";
import { safeTimeZone } from "./dates";
import { depositSettingFor, toDepositMode } from "./payments";
import { moduleAvailable } from "./permissions";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type AdminClient = ReturnType<typeof createAdminClient>;

const QUESTION_COLUMNS =
  "id, session_type_id, label, help, kind, options, package_ids, required, role, fills, position";

interface QuestionRow {
  readonly fills: string | null;
  readonly help: string | null;
  readonly id: number;
  readonly kind: string;
  readonly label: string;
  readonly options: string[] | null;
  readonly package_ids: number[] | null;
  readonly position: number;
  readonly required: boolean;
  readonly role: string | null;
  readonly session_type_id: number | null;
}

export const toQuestion = (row: QuestionRow): BookingQuestion => ({
  id: row.id,
  sessionTypeId: row.session_type_id,
  label: row.label,
  help: row.help,
  kind: isQuestionKind(row.kind) ? row.kind : "text",
  options: row.options,
  packageIds: row.package_ids,
  required: row.required,
  role: row.role === "title" ? "title" : null,
  fills: isQuestionFill(row.fills) ? row.fills : null,
  position: row.position,
});

const loadQuestions = async (
  supabase: Supabase | AdminClient,
  formId: number
) => {
  const { data } = await supabase
    .from("booking_questions")
    .select(QUESTION_COLUMNS)
    .eq("form_id", formId)
    .order("position")
    .order("id");

  return (data ?? []).map(toQuestion);
};

// --- Ajustes → Formulario de reserva ------------------------------------------------

/** Date and time in the form (booking_forms.schedule_mode). */
export type ScheduleMode = "off" | "direct" | "request";

export const toScheduleMode = (
  value: string | null | undefined
): ScheduleMode => (value === "direct" || value === "request" ? value : "off");

export interface StudioBookingForm {
  readonly boardId: number | null;
  /** Cover photo (public URL), or null. */
  readonly coverUrl: string | null;
  /** «Depósito al reservar» (module Pagos; off by default). */
  readonly deposit: {
    readonly enabled: boolean;
    readonly holdHours: number;
    readonly policy: string | null;
    readonly reminder: boolean;
  };
  readonly emailRequired: boolean;
  readonly enabled: boolean;
  readonly id: number;
  readonly intro: string | null;
  readonly lastReceivedAt: string | null;
  readonly questions: readonly BookingQuestion[];
  readonly scheduleMode: ScheduleMode;
  readonly slug: string;
  readonly stageId: number | null;
  readonly thanks: string | null;
  readonly title: string;
}

/** The caller's studio form (RLS), or null if it was never created. */
export const loadStudioBookingForm = async (
  supabase: Supabase
): Promise<StudioBookingForm | null> => {
  const { data } = await supabase
    .from("booking_forms")
    .select(
      "id, slug, enabled, board_id, stage_id, title, intro, thanks, email_required, last_received_at, cover_path, schedule_mode, deposit_enabled, deposit_hold_hours, deposit_reminder, deposit_policy"
    )
    .maybeSingle();

  if (!data) {
    return null;
  }

  return {
    id: data.id,
    slug: data.slug,
    enabled: data.enabled,
    boardId: data.board_id,
    stageId: data.stage_id,
    title: data.title,
    intro: data.intro,
    thanks: data.thanks,
    emailRequired: data.email_required,
    scheduleMode: toScheduleMode(data.schedule_mode),
    deposit: {
      enabled: data.deposit_enabled,
      holdHours: toHoldHours(data.deposit_hold_hours),
      policy: data.deposit_policy,
      reminder: data.deposit_reminder,
    },
    lastReceivedAt: data.last_received_at,
    coverUrl: brandAssetUrl(data.cover_path),
    questions: await loadQuestions(supabase, data.id),
  };
};

// --- The public page --------------------------------------------------------------------

export interface PublicBookingForm {
  /** Studio logo and colour (Ajustes → Marca). */
  readonly brand: StudioBrand;
  /** What the client can pick: active types, packages and extras only. */
  readonly catalog: Catalog;
  readonly countryCode: string;
  /** The form's cover photo (public URL), or null. */
  readonly coverUrl: string | null;
  /** The deposit asked after booking, or null (off, or it can't be charged). */
  readonly deposit: FormDeposit | null;
  readonly emailRequired: boolean;
  readonly formId: number;
  readonly intro: string | null;
  /** On, studio not paused and with somewhere to put the bookings. */
  readonly open: boolean;
  readonly questions: readonly BookingQuestion[];
  /** «Fecha y hora» step: off while the studio has no Agenda. */
  readonly schedule: ScheduleMode;
  readonly slug: string;
  readonly studioId: number;
  readonly studioName: string;
  /** Studio's WhatsApp digits (public: the studio shows it to its clients). */
  readonly studioWhatsapp: string | null;
  readonly thanks: string | null;
  readonly timeZone: string;
  readonly title: string;
}

/** Each type's deposit: its own or the studio's. */
const loadDepositSettings = async (
  admin: AdminClient,
  studioId: number,
  studio: {
    readonly deposit_amount: number | null;
    readonly deposit_mode: string;
  }
): Promise<FormDeposit["settings"]> => {
  const { data } = await admin
    .from("session_types")
    .select("id, deposit_mode, deposit_amount")
    .eq("studio_id", studioId);
  const base = {
    mode: toDepositMode(studio.deposit_mode),
    amount: studio.deposit_amount,
  };

  return Object.fromEntries(
    (data ?? []).map((type) => [
      type.id,
      depositSettingFor(base, {
        mode: type.deposit_mode,
        amount: type.deposit_amount,
      }),
    ])
  );
};

const activeOnly = (catalog: Catalog): Catalog => {
  const types = catalog.sessionTypes.filter((type) => !type.archived);
  const typeIds = new Set(types.map((type) => type.id));

  return {
    sessionTypes: types,
    packages: catalog.packages.filter(
      (pkg) => !pkg.archived && typeIds.has(pkg.sessionTypeId)
    ),
    extras: catalog.extras.filter(
      (extra) =>
        !extra.archived &&
        (extra.sessionTypeId === null || typeIds.has(extra.sessionTypeId))
    ),
  };
};

/**
 * The form behind a public address, read with the service role and scoped
 * to that form's studio. Null when no form has that address. Cached per
 * request (the page and its metadata both read it).
 */
export const loadPublicBookingForm = cache(
  async (slug: string): Promise<PublicBookingForm | null> => {
    if (slugProblem(slug)) {
      return null;
    }

    const admin = createAdminClient();
    const { data: form } = await admin
      .from("booking_forms")
      .select(
        "id, studio_id, slug, enabled, board_id, title, intro, thanks, email_required, cover_path, schedule_mode, deposit_enabled, deposit_hold_hours, deposit_policy, studio:studios(name, whatsapp, timezone, modules, suspended_at, billing_status, trial_ends_at, current_period_end, brand_color, brand_logo_path, stripe_account_id, payments_status, deposit_mode, deposit_amount)"
      )
      .eq("slug", slug)
      .maybeSingle();

    if (!form?.studio) {
      return null;
    }

    const schedule = moduleAvailable(form.studio, "calendar", "public")
      ? toScheduleMode(form.schedule_mode)
      : "off";
    // Only while it can really be paid. With «Solicitud» the studio agrees
    // the date first, and then asks for the deposit from the card.
    const asksDeposit =
      form.deposit_enabled &&
      schedule !== "request" &&
      moduleAvailable(form.studio, "payments", "public") &&
      Boolean(form.studio.stripe_account_id) &&
      form.studio.payments_status === "active";
    const [catalog, questions, depositSettings] = await Promise.all([
      loadCatalog(admin, form.studio_id),
      loadQuestions(admin, form.id),
      asksDeposit
        ? loadDepositSettings(admin, form.studio_id, form.studio)
        : null,
    ]);

    return {
      formId: form.id,
      studioId: form.studio_id,
      slug: form.slug,
      // Off while the platform has the booking form (or Ofertas) off.
      open:
        form.enabled &&
        form.board_id !== null &&
        moduleAvailable(form.studio, "booking", "public") &&
        moduleAvailable(form.studio, "catalog", "public"),
      title: form.title,
      intro: form.intro,
      thanks: form.thanks,
      emailRequired: form.email_required,
      schedule,
      deposit: depositSettings && {
        holdHours: toHoldHours(form.deposit_hold_hours),
        policy: form.deposit_policy,
        settings: depositSettings,
      },
      studioName: form.studio.name,
      brand: studioBrand(form.studio),
      coverUrl: brandAssetUrl(form.cover_path),
      studioWhatsapp: form.studio.whatsapp,
      countryCode: countryCodeOf(form.studio.whatsapp),
      timeZone: safeTimeZone(form.studio.timezone),
      catalog: activeOnly(catalog),
      questions,
    };
  }
);
