"use server";

import { createClient } from "@repo/database/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  COMMON_TEMPLATE,
  isQuestionKind,
  MAX_FORM_TEXT,
  MAX_FORM_TITLE,
  MAX_QUESTION_HELP,
  MAX_QUESTIONS_PER_LIST,
  packageCondition,
  type QuestionDraft,
  questionProblem,
  slugify,
  slugProblem,
  templateQuestions,
} from "@/lib/booking";
import { removeBrandFile, storeBrandFile } from "@/lib/brand-files";
import { normalizeText } from "@/lib/catalog";
import { requireStudio } from "@/lib/studio";
import type { ActionResult } from "./boards";

/**
 * Ajustes → Formulario de reserva: the studio's public booking form and its
 * questions. Needs settings.manage (RLS checks it too).
 */

const NO_ACCESS = "No tienes permiso para cambiar el formulario de reserva.";
const NO_FORM = "Primero crea el formulario.";
const FAILED = "No se pudo guardar. Inténtalo de nuevo.";
const PAGE = "/ajustes/formulario";
const TAKEN = "23505";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const requireSettings = async () => {
  const context = await requireStudio();
  return context.can("settings.manage") ? context : null;
};

const revalidate = () => {
  revalidatePath(PAGE);
  revalidatePath("/ajustes", "layout");
};

const currentForm = async (supabase: Supabase) => {
  const { data } = await supabase
    .from("booking_forms")
    .select("id, studio_id")
    .maybeSingle();
  return data;
};

/** Where bookings land by default: the webhook's board/stage, else the first board. */
const defaultDestination = async (supabase: Supabase) => {
  const { data: webhook } = await supabase
    .from("studio_integrations")
    .select("board_id, stage_id")
    .eq("provider", "webhook")
    .not("board_id", "is", null)
    .maybeSingle();

  if (webhook?.board_id) {
    return { board_id: webhook.board_id, stage_id: webhook.stage_id };
  }

  const { data: board } = await supabase
    .from("boards")
    .select("id")
    .order("created_at")
    .limit(1)
    .maybeSingle();

  return { board_id: board?.id ?? null, stage_id: null };
};

const TRAILING_HYPHENS = /-+$/;

/**
 * Addresses to try: the studio's name, then with -2, -3… after it. Other
 * studios' forms are invisible to RLS, so the database is asked by trying.
 */
const slugCandidates = (studioName: string) => {
  const base = slugify(studioName).slice(0, 36).replace(TRAILING_HYPHENS, "");
  return [base, ...[2, 3, 4, 5, 6, 7, 8, 9].map((n) => `${base}-${n}`)];
};

const questionRows = (
  drafts: readonly QuestionDraft[],
  ids: {
    readonly formId: number;
    readonly sessionTypeId: number | null;
    readonly studioId: number;
  },
  firstPosition: number
) =>
  drafts.map((draft, index) => ({
    studio_id: ids.studioId,
    form_id: ids.formId,
    session_type_id: ids.sessionTypeId,
    label: draft.label,
    help: draft.help,
    kind: draft.kind,
    options: draft.options ? [...draft.options] : null,
    required: draft.required,
    role: draft.role,
    position: firstPosition + index,
  }));

// --- The form -----------------------------------------------------------------------

/**
 * Creates the studio's form, off, with suggested questions for each active
 * session type (by its name) and the common ones.
 */
export const createBookingForm = async (): Promise<ActionResult> => {
  const context = await requireSettings();

  if (!context) {
    return { error: NO_ACCESS };
  }

  const supabase = await createClient();

  if (await currentForm(supabase)) {
    return { ok: true };
  }

  const destination = await defaultDestination(supabase);
  let form: { id: number } | null = null;

  for (const slug of slugCandidates(context.studio.name)) {
    const { data, error } = await supabase
      .from("booking_forms")
      .insert({ studio_id: context.studio.id, slug, ...destination })
      .select("id")
      .single();

    if (data) {
      form = data;
      break;
    }

    // Address taken by another studio: try the next one.
    if (!(error?.code === TAKEN && error.message.includes("slug"))) {
      return { error: FAILED };
    }
  }

  if (!form) {
    return { error: "No se encontró una dirección libre. Inténtalo de nuevo." };
  }

  const { data: types } = await supabase
    .from("session_types")
    .select("id, name")
    .is("archived_at", null)
    .order("position")
    .order("id");
  const ids = { formId: form.id, studioId: context.studio.id };
  const rows = [
    ...(types ?? []).flatMap((type) =>
      questionRows(
        templateQuestions(type.name),
        { ...ids, sessionTypeId: type.id },
        1
      )
    ),
    ...questionRows(COMMON_TEMPLATE, { ...ids, sessionTypeId: null }, 1),
  ];

  if (rows.length > 0) {
    await supabase.from("booking_questions").insert(rows);
  }

  revalidate();
  return { ok: true };
};

const formSchema = z.object({
  slug: z.string().trim().toLowerCase(),
  enabled: z.boolean(),
  boardId: z.number().int().positive().nullable(),
  stageId: z.number().int().positive().nullable(),
  title: z
    .string()
    .trim()
    .min(1, "Escribe el título.")
    .max(
      MAX_FORM_TITLE,
      `El título admite hasta ${MAX_FORM_TITLE} caracteres.`
    ),
  intro: z
    .string()
    .trim()
    .max(MAX_FORM_TEXT, `El texto admite hasta ${MAX_FORM_TEXT} caracteres.`),
  thanks: z
    .string()
    .trim()
    .max(MAX_FORM_TEXT, `El mensaje admite hasta ${MAX_FORM_TEXT} caracteres.`),
  emailRequired: z.boolean(),
});

export const updateBookingForm = async (
  input: z.input<typeof formSchema>
): Promise<ActionResult> => {
  const context = await requireSettings();

  if (!context) {
    return { error: NO_ACCESS };
  }

  const parsed = formSchema.safeParse(input);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los datos." };
  }

  const values = parsed.data;
  const slugIssue = slugProblem(values.slug);

  if (slugIssue) {
    return { error: `Dirección: ${slugIssue}` };
  }

  const supabase = await createClient();
  const form = await currentForm(supabase);

  if (!form) {
    return { error: NO_FORM };
  }

  if (values.enabled) {
    if (!values.boardId) {
      return { error: "Elige el tablero donde entran las reservas." };
    }

    const { count } = await supabase
      .from("session_types")
      .select("id", { count: "exact", head: true })
      .is("archived_at", null);

    if (!count) {
      return {
        error:
          "Añade al menos un tipo de sesión en Ajustes → Catálogo antes de encender el formulario.",
      };
    }
  }

  const { error } = await supabase
    .from("booking_forms")
    .update({
      slug: values.slug,
      enabled: values.enabled,
      board_id: values.boardId,
      stage_id: values.boardId ? values.stageId : null,
      title: values.title,
      intro: values.intro || null,
      thanks: values.thanks || null,
      email_required: values.emailRequired,
    })
    .eq("id", form.id);

  if (error) {
    if (error.code === TAKEN) {
      return { error: "Esa dirección ya la usa otro estudio. Elige otra." };
    }

    // The stage is not on that board.
    if (error.code === "23503") {
      return { error: "Elige una etapa de ese tablero." };
    }

    return { error: FAILED };
  }

  revalidate();
  return { ok: true };
};

// --- Questions ------------------------------------------------------------------------

const questionSchema = z.object({
  id: z.number().int().positive().optional(),
  sessionTypeId: z.number().int().positive().nullable(),
  label: z.string().trim(),
  help: z
    .string()
    .trim()
    .max(
      MAX_QUESTION_HELP,
      `El texto admite hasta ${MAX_QUESTION_HELP} caracteres.`
    ),
  kind: z.string().refine(isQuestionKind, "Elige el tipo de respuesta."),
  options: z.array(z.string().trim().max(200)).max(50),
  required: z.boolean(),
  title: z.boolean(),
  // Only with these packages of its type; empty = with every package.
  packageIds: z.array(z.number().int().positive()).max(50).default([]),
});

const listQuery = (
  supabase: Supabase,
  formId: number,
  sessionTypeId: number | null
) => {
  const query = supabase
    .from("booking_questions")
    .select("id, label, role, position")
    .eq("form_id", formId);

  return sessionTypeId === null
    ? query.is("session_type_id", null)
    : query.eq("session_type_id", sessionTypeId);
};

/**
 * The packages a question is asked with: only packages of its own type count
 * (RLS: of this studio); none = every package. Common questions have none.
 */
const questionPackages = async (
  supabase: Supabase,
  sessionTypeId: number | null,
  picked: readonly number[]
) => {
  if (sessionTypeId === null || picked.length === 0) {
    return null;
  }

  const { data } = await supabase
    .from("packages")
    .select("id")
    .eq("session_type_id", sessionTypeId);

  return packageCondition(
    picked,
    (data ?? []).map((row) => row.id)
  );
};

export const saveBookingQuestion = async (
  input: z.input<typeof questionSchema>
): Promise<ActionResult> => {
  const context = await requireSettings();

  if (!context) {
    return { error: NO_ACCESS };
  }

  const parsed = questionSchema.safeParse(input);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los datos." };
  }

  const values = parsed.data;
  const kind = values.kind as QuestionDraft["kind"];
  const draft: QuestionDraft = {
    label: values.label,
    help: values.help || null,
    kind,
    options: kind === "choice" || kind === "multi" ? values.options : null,
    required: kind === "consent" ? true : values.required,
    role: values.title && kind === "text" ? "title" : null,
  };
  const problem = questionProblem(draft);

  if (problem) {
    return { error: problem };
  }

  const supabase = await createClient();
  const form = await currentForm(supabase);

  if (!form) {
    return { error: NO_FORM };
  }

  const { data: list } = await listQuery(
    supabase,
    form.id,
    values.sessionTypeId
  );
  const others = (list ?? []).filter((row) => row.id !== values.id);

  if (!values.id && others.length >= MAX_QUESTIONS_PER_LIST) {
    return {
      error: `Como máximo ${MAX_QUESTIONS_PER_LIST} preguntas por lista.`,
    };
  }

  // Only one question names the card: this one takes over.
  if (draft.role === "title") {
    const previous = others.filter((row) => row.role === "title");

    for (const row of previous) {
      await supabase
        .from("booking_questions")
        .update({ role: null })
        .eq("id", row.id);
    }
  }

  const fields = {
    label: draft.label,
    help: draft.help,
    kind: draft.kind,
    options: draft.options ? [...draft.options] : null,
    required: draft.required,
    role: draft.role,
    package_ids: await questionPackages(
      supabase,
      values.sessionTypeId,
      values.packageIds
    ),
  };
  const { error } = values.id
    ? await supabase
        .from("booking_questions")
        .update(fields)
        .eq("id", values.id)
        .eq("form_id", form.id)
    : await supabase.from("booking_questions").insert({
        ...fields,
        studio_id: form.studio_id,
        form_id: form.id,
        session_type_id: values.sessionTypeId,
        position: Math.max(0, ...others.map((row) => row.position)) + 1,
      });

  if (error) {
    return { error: FAILED };
  }

  revalidate();
  return { ok: true };
};

export const removeBookingQuestion = async (
  questionId: number
): Promise<ActionResult> => {
  const context = await requireSettings();

  if (!context) {
    return { error: NO_ACCESS };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("booking_questions")
    .delete()
    .eq("id", questionId);

  if (error) {
    return { error: FAILED };
  }

  revalidate();
  return { ok: true };
};

const reorderSchema = z.object({
  sessionTypeId: z.number().int().positive().nullable(),
  questionIds: z.array(z.number().int().positive()).max(MAX_QUESTIONS_PER_LIST),
});

/** Saves a list's new order after dragging (the whole list, top to bottom). */
export const reorderBookingQuestions = async (
  input: z.input<typeof reorderSchema>
): Promise<ActionResult> => {
  const context = await requireSettings();

  if (!context) {
    return { error: NO_ACCESS };
  }

  const parsed = reorderSchema.safeParse(input);

  if (!parsed.success) {
    return { error: "Orden no válido." };
  }

  const supabase = await createClient();
  const form = await currentForm(supabase);

  if (!form) {
    return { error: NO_FORM };
  }

  const { data: list } = await listQuery(
    supabase,
    form.id,
    parsed.data.sessionTypeId
  );
  const current = new Set((list ?? []).map((row) => row.id));
  const order = parsed.data.questionIds;

  // Someone else added or removed a question meanwhile: reload first.
  if (
    order.length !== current.size ||
    new Set(order).size !== order.length ||
    order.some((id) => !current.has(id))
  ) {
    return {
      error: "Las preguntas cambiaron mientras ordenabas. Recarga la página.",
    };
  }

  const results = await Promise.all(
    order.map((id, index) =>
      supabase
        .from("booking_questions")
        .update({ position: index + 1 })
        .eq("id", id)
    )
  );

  if (results.some((result) => result.error)) {
    return { error: FAILED };
  }

  revalidate();
  return { ok: true };
};

/** Adds the suggested questions a list does not have yet (by their text). */
export const addSuggestedQuestions = async (
  sessionTypeId: number | null
): Promise<ActionResult & { added?: number }> => {
  const context = await requireSettings();

  if (!context) {
    return { error: NO_ACCESS };
  }

  const supabase = await createClient();
  const form = await currentForm(supabase);

  if (!form) {
    return { error: NO_FORM };
  }

  let drafts: readonly QuestionDraft[] = COMMON_TEMPLATE;

  if (sessionTypeId !== null) {
    const { data: type } = await supabase
      .from("session_types")
      .select("name")
      .eq("id", sessionTypeId)
      .maybeSingle();

    if (!type) {
      return { error: "Ese tipo de sesión ya no existe." };
    }

    drafts = templateQuestions(type.name);
  }

  const { data: list } = await listQuery(supabase, form.id, sessionTypeId);
  const rows = list ?? [];
  const known = new Set(rows.map((row) => normalizeText(row.label)));
  const hasTitle = rows.some((row) => row.role === "title");
  const missing = drafts
    .filter((draft) => !known.has(normalizeText(draft.label)))
    .map((draft) =>
      hasTitle && draft.role === "title" ? { ...draft, role: null } : draft
    )
    .slice(0, Math.max(0, MAX_QUESTIONS_PER_LIST - rows.length));

  if (missing.length === 0) {
    return { ok: true, added: 0 };
  }

  const { error } = await supabase
    .from("booking_questions")
    .insert(
      questionRows(
        missing,
        { formId: form.id, studioId: form.studio_id, sessionTypeId },
        Math.max(0, ...rows.map((row) => row.position)) + 1
      )
    );

  if (error) {
    return { error: FAILED };
  }

  revalidate();
  return { ok: true, added: missing.length };
};

// --- Cover photo -------------------------------------------------------------------

/**
 * The form's cover photo (top of the first step and link preview), stored in
 * the studio's brand folder. The old file goes when it is replaced.
 */
export const uploadFormCover = async (
  formId: number,
  formData: FormData
): Promise<ActionResult> => {
  const context = await requireSettings();

  if (!context) {
    return { error: NO_ACCESS };
  }

  const supabase = await createClient();
  const { data: form } = await supabase
    .from("booking_forms")
    .select("id, cover_path")
    .eq("id", formId)
    .maybeSingle();

  if (!form) {
    return { error: NO_FORM };
  }

  const stored = await storeBrandFile(
    supabase,
    context.studio.id,
    "cover",
    formData.get("image")
  );

  if ("error" in stored) {
    return stored;
  }

  const { data, error } = await supabase
    .from("booking_forms")
    .update({ cover_path: stored.path })
    .eq("id", form.id)
    .select("id");

  if (error || !data?.length) {
    await removeBrandFile(supabase, stored.path);
    return { error: "No se pudo guardar la portada." };
  }

  await removeBrandFile(supabase, form.cover_path);
  revalidate();
  revalidatePath("/ajustes/marca");
  return { ok: true };
};

export const removeFormCover = async (
  formId: number
): Promise<ActionResult> => {
  const context = await requireSettings();

  if (!context) {
    return { error: NO_ACCESS };
  }

  const supabase = await createClient();
  const { data: form } = await supabase
    .from("booking_forms")
    .select("id, cover_path")
    .eq("id", formId)
    .maybeSingle();

  if (!form?.cover_path) {
    return { ok: true };
  }

  const { data, error } = await supabase
    .from("booking_forms")
    .update({ cover_path: null })
    .eq("id", form.id)
    .select("id");

  if (error || !data?.length) {
    return { error: "No se pudo quitar la portada." };
  }

  await removeBrandFile(supabase, form.cover_path);
  revalidate();
  revalidatePath("/ajustes/marca");
  return { ok: true };
};
