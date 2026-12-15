"use server";

import { createAdminClient } from "@repo/database/admin";
import { createClient } from "@repo/database/server";
import { revalidatePath } from "next/cache";
import { MAX_QUESTIONS_PER_LIST } from "@/lib/booking";
import {
  currentForm,
  insertBookingForm,
  questionRows,
} from "@/lib/booking-form-setup";
import { normalizeText } from "@/lib/catalog";
import {
  type CatalogProposal,
  type CatalogReview,
  catalogPrompt,
  cleanProposal,
  type ExistingCatalog,
  initialSelection,
  MAX_AI_IMAGES,
  MAX_AI_RUNS_PER_DAY,
  MAX_AI_TEXT,
  PROPOSAL_SCHEMA,
  type ProposedPackage,
  proposalSummary,
  reviewProposal,
  selectedProposal,
} from "@/lib/catalog-ai";
import {
  CATALOG_MODEL,
  type GeminiPart,
  geminiAvailable,
  geminiJson,
} from "@/lib/gemini";
import { requireStudio } from "@/lib/studio";

/**
 * «Crear con IA» (Ajustes → Catálogo): the studio's price list → a proposal
 * the studio reviews → what it ticks is added to the catalog and the booking
 * form (created off if missing). Needs settings.manage; every write goes
 * through the member's client, so RLS checks it too.
 */

const NO_ACCESS = "No tienes permiso para cambiar las ofertas.";
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_IMAGE_BYTES = 1024 * 1024;

type Supabase = Awaited<ReturnType<typeof createClient>>;

// Ofertas (module «catalog») must be on: with it off the AI would still
// spend Gemini tokens for a catalog the studio can't use.
const requireSettings = async () => {
  const context = await requireStudio();
  return context.can("settings.manage") &&
    context.studio.modules.includes("catalog")
    ? context
    : null;
};

const startOfUtcDay = () => {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  ).toISOString();
};

/** What the studio already has (RLS: its own), to mark repeats. */
const existingCatalog = async (
  supabase: Supabase
): Promise<ExistingCatalog> => {
  const [types, packages, extras, questions] = await Promise.all([
    supabase.from("session_types").select("id, name").order("position"),
    supabase.from("packages").select("name, session_type_id"),
    supabase.from("extras").select("name"),
    supabase.from("booking_questions").select("label, session_type_id"),
  ]);

  return {
    sessionTypes: types.data ?? [],
    packages: (packages.data ?? []).map((row) => ({
      name: row.name,
      sessionTypeId: row.session_type_id,
    })),
    extras: extras.data ?? [],
    questions: (questions.data ?? []).map((row) => ({
      label: row.label,
      sessionTypeId: row.session_type_id,
    })),
  };
};

const imageParts = async (
  files: readonly FormDataEntryValue[]
): Promise<GeminiPart[] | string> => {
  const images = files.filter(
    (file): file is File => file instanceof File && file.size > 0
  );

  if (images.length > MAX_AI_IMAGES) {
    return `Como máximo ${MAX_AI_IMAGES} imágenes.`;
  }

  if (
    images.some(
      (image) => !IMAGE_TYPES.has(image.type) || image.size > MAX_IMAGE_BYTES
    )
  ) {
    return "Las imágenes tienen que ser JPG, PNG o WebP.";
  }

  const parts: GeminiPart[] = [];

  for (const image of images) {
    parts.push({
      inlineData: {
        mimeType: image.type,
        data: Buffer.from(await image.arrayBuffer()).toString("base64"),
      },
    });
  }

  return parts;
};

export type ProposeResult =
  | { readonly review: CatalogReview }
  | { readonly error: string };

/**
 * Reads the studio's text and screenshots with the AI model and returns the
 * proposal compared with what the studio already has. Saves nothing but
 * the run (daily cap, tokens).
 */
export const proposeCatalog = async (
  formData: FormData
): Promise<ProposeResult> => {
  const context = await requireSettings();

  if (!context) {
    return { error: NO_ACCESS };
  }

  if (!geminiAvailable()) {
    return { error: "La IA no está disponible todavía en Uphotox." };
  }

  const text = String(formData.get("text") ?? "").trim();

  if (text.length > MAX_AI_TEXT) {
    return { error: `El texto admite hasta ${MAX_AI_TEXT} caracteres.` };
  }

  const images = await imageParts(formData.getAll("images"));

  if (typeof images === "string") {
    return { error: images };
  }

  if (text === "" && images.length === 0) {
    return { error: "Pega tu lista de precios o sube una captura." };
  }

  const admin = createAdminClient();
  const { count } = await admin
    .from("catalog_ai_runs")
    .select("id", { count: "exact", head: true })
    .eq("studio_id", context.studio.id)
    .gte("created_at", startOfUtcDay());

  if ((count ?? 0) >= MAX_AI_RUNS_PER_DAY) {
    return {
      error: `Hoy ya usaste la IA ${MAX_AI_RUNS_PER_DAY} veces. Vuelve a probar mañana.`,
    };
  }

  const supabase = await createClient();
  const existing = await existingCatalog(supabase);
  const log = (succeeded: boolean, inputTokens = 0, outputTokens = 0) =>
    admin.from("catalog_ai_runs").insert({
      studio_id: context.studio.id,
      model: CATALOG_MODEL,
      images: images.length,
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      succeeded,
    });

  let answer: Awaited<ReturnType<typeof geminiJson>>;

  try {
    answer = await geminiJson({
      instructions: catalogPrompt(existing.sessionTypes.map((t) => t.name)),
      parts: [
        {
          text: text
            ? `Material del estudio «${context.studio.name}»:\n\n${text}`
            : `Capturas de los precios del estudio «${context.studio.name}».`,
        },
        ...images,
      ],
      schema: PROPOSAL_SCHEMA,
    });
  } catch {
    await log(false);
    return { error: "La IA no respondió. Inténtalo de nuevo en un momento." };
  }

  const proposal = cleanProposal(answer.json);
  await log(proposal !== null, answer.inputTokens, answer.outputTokens);

  if (!proposal) {
    return {
      error:
        "No encontré sesiones ni precios en lo que enviaste. Prueba con la lista de precios completa o una captura más nítida.",
    };
  }

  return { review: reviewProposal(proposal, existing) };
};

// --- Apply ---------------------------------------------------------------------------

/** Next position at the end of a catalog list. */
const lastPosition = async (
  supabase: Supabase,
  table: "session_types" | "packages" | "extras"
) => {
  const { data } = await supabase
    .from(table)
    .select("position")
    .order("position", { ascending: false })
    .limit(1);
  return data?.[0]?.position ?? 0;
};

const addQuestions = async (
  supabase: Supabase,
  studioId: number,
  formId: number,
  sessionTypeId: number | null,
  drafts: CatalogReview["commonQuestions"][number]["item"][]
) => {
  if (drafts.length === 0) {
    return 0;
  }

  const query = supabase
    .from("booking_questions")
    .select("position, role")
    .eq("form_id", formId);
  const { data: list } = await (sessionTypeId === null
    ? query.is("session_type_id", null)
    : query.eq("session_type_id", sessionTypeId));
  const rows = list ?? [];
  const hasTitle = rows.some((row) => row.role === "title");
  const room = Math.max(0, MAX_QUESTIONS_PER_LIST - rows.length);
  const kept = drafts.slice(0, room).map((draft) => ({
    ...draft,
    // The list's title question stays the studio's.
    role: hasTitle ? null : draft.role,
  }));

  if (kept.length === 0) {
    return 0;
  }

  const { error } = await supabase
    .from("booking_questions")
    .insert(
      questionRows(
        kept,
        { formId, sessionTypeId, studioId },
        Math.max(0, ...rows.map((row) => row.position)) + 1
      )
    );
  return error ? -1 : kept.length;
};

/** The form to add questions to (created off when missing), or null. */
const formFor = async (
  supabase: Supabase,
  studio: { readonly id: number; readonly name: string },
  proposal: CatalogProposal
): Promise<{ id: number } | { error: string } | null> => {
  const needsForm =
    proposal.commonQuestions.length > 0 ||
    proposal.sessionTypes.some((type) => type.questions.length > 0);

  if (!needsForm) {
    return null;
  }

  return (await currentForm(supabase)) ?? insertBookingForm(supabase, studio);
};

/** A package and its books / canvases; false if anything failed. */
const addPackage = async (
  supabase: Supabase,
  studioId: number,
  typeId: number,
  pkg: ProposedPackage,
  position: number
) => {
  const { data } = await supabase
    .from("packages")
    .insert({
      studio_id: studioId,
      session_type_id: typeId,
      name: pkg.name,
      price: pkg.price,
      photo_count: pkg.photoCount,
      description: pkg.description,
      position,
    })
    .select("id")
    .single();

  if (!data) {
    return false;
  }

  if (pkg.products.length === 0) {
    return true;
  }

  const { error } = await supabase.from("package_products").insert(
    pkg.products.map((product) => ({
      studio_id: studioId,
      package_id: data.id,
      kind: product.kind,
      size_short: product.short,
      size_long: product.long,
    }))
  );
  return !error;
};

/**
 * Creates the session types (or uses the studio's own), their packages and
 * questions, the extras and the common questions. `typeIds` maps the
 * studio's type names (normalised) to ids and gains the new ones. False if
 * anything failed (the rest is still added).
 */
const addToCatalog = async (
  supabase: Supabase,
  studioId: number,
  formId: number | null,
  proposal: CatalogProposal,
  typeIds: Map<string, number>
) => {
  let typePosition = await lastPosition(supabase, "session_types");
  let packagePosition = await lastPosition(supabase, "packages");
  let extraPosition = await lastPosition(supabase, "extras");
  let ok = true;

  for (const type of proposal.sessionTypes) {
    let typeId = typeIds.get(normalizeText(type.name));

    if (typeId === undefined) {
      typePosition += 1;
      const { data } = await supabase
        .from("session_types")
        .insert({
          studio_id: studioId,
          name: type.name,
          description: type.description,
          position: typePosition,
        })
        .select("id")
        .single();

      if (!data) {
        ok = false;
        continue;
      }

      typeId = data.id;
      typeIds.set(normalizeText(type.name), data.id);
    }

    for (const pkg of type.packages) {
      packagePosition += 1;
      ok =
        (await addPackage(supabase, studioId, typeId, pkg, packagePosition)) &&
        ok;
    }

    if (formId !== null) {
      ok =
        (await addQuestions(supabase, studioId, formId, typeId, [
          ...type.questions,
        ])) >= 0 && ok;
    }
  }

  for (const extra of proposal.extras) {
    extraPosition += 1;
    const { error } = await supabase.from("extras").insert({
      studio_id: studioId,
      name: extra.name,
      price: extra.price,
      session_type_id: extra.sessionType
        ? (typeIds.get(normalizeText(extra.sessionType)) ?? null)
        : null,
      position: extraPosition,
    });
    ok = !error && ok;
  }

  if (formId !== null) {
    ok =
      (await addQuestions(supabase, studioId, formId, null, [
        ...proposal.commonQuestions,
      ])) >= 0 && ok;
  }

  return ok;
};

/**
 * Adds what the studio ticked. The browser's copy is cleaned again and
 * compared with the catalog as it is now, so nothing is added twice.
 */
export const applyCatalogProposal = async (
  input: unknown
): Promise<{ ok: true; summary: string } | { error: string }> => {
  const context = await requireSettings();

  if (!context) {
    return { error: NO_ACCESS };
  }

  const cleaned = cleanProposal(input);

  if (!cleaned) {
    return { error: "No hay nada que añadir." };
  }

  const supabase = await createClient();
  const existing = await existingCatalog(supabase);
  const review = reviewProposal(cleaned, existing);
  const proposal = selectedProposal(review, initialSelection(review));
  const form = await formFor(supabase, context.studio, proposal);

  if (form && "error" in form) {
    return form;
  }

  const added = await addToCatalog(
    supabase,
    context.studio.id,
    form?.id ?? null,
    proposal,
    new Map(
      existing.sessionTypes.map((type) => [normalizeText(type.name), type.id])
    )
  );
  const failed = !added;

  revalidatePath("/ajustes", "layout");
  revalidatePath("/tableros", "layout");

  const summary = proposalSummary(
    proposal,
    existing.sessionTypes.map((type) => type.name)
  );

  return failed
    ? {
        error: `Se añadió una parte (${summary}), pero algo no se pudo guardar. Revisa Ofertas.`,
      }
    : { ok: true, summary };
};
