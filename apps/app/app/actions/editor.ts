"use server";

import { createAdminClient } from "@repo/database/admin";
import { createClient } from "@repo/database/server";
import { log } from "@repo/observability/log";
import { objectSize, signedGetUrls, signedPutUrl } from "@repo/storage";
import { editPhotoKeys } from "@repo/storage/editor";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import {
  downloadName,
  EDIT_MODELS,
  EDIT_MODES,
  type EditChoice,
  estimatedCost,
  limitReachedMessage,
  limitState,
  MAX_NOTE_LENGTH,
  MAX_ORIGINAL_BYTES,
  MIN_ORIGINAL_BYTES,
  matchOriginals,
  monthStart,
  photosWithinLimit,
  spendingLimit,
  toChoice,
} from "@/lib/editor";
import {
  EditorServiceError,
  isEditorConfigured,
  queueEditPhoto,
} from "@/lib/editor-service";
import { notifyEditorBatchDone, syncEditPhoto } from "@/lib/editor-sync";
import { isJpegName } from "@/lib/gallery";
import { scheduleStorageCleanup } from "@/lib/storage-cleanup";
import { requireStudio } from "@/lib/studio";
import type { ActionResult } from "./boards";

/**
 * Editor module: the studio uploads the full-size exports of the photos the
 * client picked; the Cloudflare service cleans their backdrops. Status and
 * costs come from the service (status.json in R2) and are written with the
 * admin client after the member's access was checked through RLS, so members
 * can never set them.
 */

const NO_ACCESS = "No tienes permiso para usar el editor.";
const NOT_READY =
  "El editor no está configurado todavía (servicio de Cloudflare y R2).";
const NOT_FOUND = "No se encontró la galería.";
const PATH_SEPARATOR = /[\\/]/;
// Upload links last an hour: a 20 MB photo on a slow line takes minutes.
const UPLOAD_URL_SECONDS = 3600;
const STATUS_READS_AT_ONCE = 8;

const id = z.number().int().positive();

const fileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(255)
    .refine((name) => !PATH_SEPARATOR.test(name) && isJpegName(name)),
  bytes: z.number().int().positive().max(MAX_ORIGINAL_BYTES),
});

const batchSchema = z.array(fileSchema).min(1).max(50);

const choiceSchema = z.object({
  mode: z.enum(EDIT_MODES),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  model: z.enum(EDIT_MODELS),
});

/** The columns a choice is stored in (the model only counts with level 1). */
const choiceColumns = (choice: EditChoice) => ({
  mode: choice.mode,
  level: choice.level,
  model: choice.level === 1 ? choice.model : null,
});

/** What the service is told to do with one photo, from its row. */
const jobOptions = (
  policy: { readonly options: { framing: boolean; helpers: boolean } },
  row: { level: number; mode: string; model: string | null }
) => ({
  ...policy.options,
  mode: row.mode,
  level: row.level,
  model: row.model ?? undefined,
});

export type OriginalFile = z.infer<typeof fileSchema>;

export interface PreparedOriginal {
  readonly id: number;
  /** The dropped file's name, to find it again in the browser. */
  readonly name: string;
  readonly uploadUrl: string;
}

const requireEditor = async () => {
  const context = await requireStudio();
  return context.can("editor.access") ? context : null;
};

const revalidateEditor = (galleryId: number) => {
  revalidatePath(`/galerias/${galleryId}/limpieza`);
  revalidatePath(`/galerias/${galleryId}`);
  revalidatePath("/editor");
};

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * How the studio set the editor up (Ajustes → Editor) and where this
 * month's consumption stands against the limit that applies (its own or the
 * platform's cap, the lower one).
 */
const editorPolicy = async (supabase: ServerClient, studioId: number) => {
  const [{ data: studio }, { data: usage }, { data: pending }] =
    await Promise.all([
      supabase
        .from("studios")
        .select(
          "editor_helpers, editor_framing, editor_monthly_limit, editor_platform_limit, editor_mode, editor_level, editor_model"
        )
        .eq("id", studioId)
        .maybeSingle(),
      supabase
        .from("edit_usage")
        .select("cost")
        .gte("created_at", monthStart()),
      // Not charged yet (edit_usage is written when they finish), but they
      // will be: their estimate counts against the limit too.
      supabase
        .from("edit_photos")
        .select("mode, level, model")
        .eq("studio_id", studioId)
        .in("status", ["queued", "processing"]),
    ]);
  const used = (usage ?? []).reduce((sum, row) => sum + Number(row.cost), 0);
  const committed = (pending ?? []).reduce(
    (sum, row) => sum + estimatedCost(toChoice(row)),
    used
  );
  const { limit, byPlatform } = spendingLimit(
    studio?.editor_monthly_limit,
    studio?.editor_platform_limit
  );

  return {
    choice: toChoice({
      mode: studio?.editor_mode,
      level: studio?.editor_level,
      model: studio?.editor_model,
    }),
    framing: studio?.editor_framing ?? false,
    options: {
      helpers: studio?.editor_helpers ?? true,
      framing: studio?.editor_framing ?? false,
    },
    limit,
    byPlatform,
    committed,
    state: limitState(committed, limit),
  };
};

const limitReached = (policy: {
  readonly byPlatform: boolean;
  readonly limit: number | null;
}) => limitReachedMessage(policy.limit ?? 0, policy.byPlatform);

/** In batches, so a long list does not open dozens of requests at once. */
const inBatches = async <T, R>(
  items: readonly T[],
  size: number,
  task: (item: T) => Promise<R>
) => {
  const results: R[] = [];

  for (let index = 0; index < items.length; index += size) {
    results.push(
      ...(await Promise.all(items.slice(index, index + size).map(task)))
    );
  }

  return results;
};

/**
 * Registers full-size exports and returns presigned URLs, so the browser
 * uploads them straight to R2. Files are paired with the client's picks by
 * name; picks already sent to the service are skipped (a redo is a separate
 * action). A pick whose upload finished but was never queued (the service
 * was down) is «ready»: it goes straight to confirm, without uploading it
 * again; one whose upload never finished gets a new URL. Each photo keeps
 * the choice it was dropped with (mode, level, model) until it is queued.
 */
export const prepareEditUploads = async (
  galleryId: number,
  files: OriginalFile[],
  choice: EditChoice
): Promise<
  | {
      readonly ready: { readonly id: number; readonly name: string }[];
      readonly rejected: string[];
      readonly skipped: string[];
      readonly uploads: PreparedOriginal[];
    }
  | { readonly error: string }
> => {
  if (!(await requireEditor())) {
    return { error: NO_ACCESS };
  }

  if (!isEditorConfigured()) {
    return { error: NOT_READY };
  }

  const parsed = batchSchema.safeParse(files);
  const parsedChoice = choiceSchema.safeParse(choice);

  if (!parsedChoice.success) {
    return { error: "Elige cómo se edita: modo, exigencia y modelo." };
  }

  if (!(parsed.success && id.safeParse(galleryId).success)) {
    return { error: "Revisa los archivos: fotos JPG de hasta 80 MB." };
  }

  const columns = choiceColumns(parsedChoice.data);

  const supabase = await createClient();
  const { data: gallery } = await supabase
    .from("galleries")
    .select("id, studio_id, purged_at")
    .eq("id", galleryId)
    .maybeSingle();

  if (!gallery) {
    return { error: NOT_FOUND };
  }

  if (gallery.purged_at) {
    return { error: "Las fotos de esta galería ya se borraron." };
  }

  const { data: picks } = await supabase
    .from("gallery_photos")
    .select("id, file_name")
    .eq("gallery_id", galleryId)
    .not("picked_at", "is", null);
  const { pairs, notPicked, notJpeg } = matchOriginals(
    (picks ?? []).map((pick) => ({ id: pick.id, fileName: pick.file_name })),
    parsed.data
  );
  const rejected = [...notPicked, ...notJpeg].map((file) => file.name);

  if (pairs.length === 0) {
    return { ready: [], rejected, skipped: [], uploads: [] };
  }

  const { data: existing } = await supabase
    .from("edit_photos")
    .select("id, gallery_photo_id, status")
    .eq("gallery_id", galleryId)
    .in(
      "gallery_photo_id",
      pairs.map((pair) => pair.photo.id)
    );
  const known = new Map(
    (existing ?? []).map((row) => [row.gallery_photo_id, row])
  );
  const fresh = pairs.filter((pair) => !known.has(pair.photo.id));
  let inserted: { gallery_photo_id: number; id: number }[] = [];

  if (fresh.length) {
    const { data, error } = await supabase
      .from("edit_photos")
      .insert(
        fresh.map((pair) => ({
          studio_id: gallery.studio_id,
          gallery_id: galleryId,
          gallery_photo_id: pair.photo.id,
          file_name: pair.file.name,
          bytes: pair.file.bytes,
          ...columns,
        }))
      )
      .select("id, gallery_photo_id");

    if (error) {
      return { error: "No se pudieron registrar las fotos. Reintenta." };
    }

    inserted = data;
  }

  const rowIds = new Map([
    ...inserted.map((row) => [row.gallery_photo_id, row.id] as const),
    ...(existing ?? [])
      .filter((row) => row.status === "uploading")
      .map((row) => [row.gallery_photo_id, row.id] as const),
  ]);
  const resumed = new Set(
    (existing ?? [])
      .filter((row) => row.status === "uploading")
      .map((row) => row.id)
  );

  // Dropped again, maybe with another choice (members can't update these
  // columns; RLS already showed these rows to this member).
  if (resumed.size) {
    await createAdminClient()
      .from("edit_photos")
      .update(columns)
      .eq("studio_id", gallery.studio_id)
      .eq("status", "uploading")
      .in("id", [...resumed]);
  }
  const targets = await Promise.all(
    pairs
      .filter((pair) => rowIds.has(pair.photo.id))
      .map(async (pair) => {
        const rowId = rowIds.get(pair.photo.id) as number;
        const keys = editPhotoKeys({
          studioId: gallery.studio_id,
          galleryId,
          id: rowId,
        });
        // Same file already in R2 (only the queueing failed): no re-upload.
        const stored = resumed.has(rowId)
          ? await objectSize(keys.original)
          : null;

        return stored === pair.file.bytes
          ? { id: rowId, name: pair.file.name, uploadUrl: null }
          : {
              id: rowId,
              name: pair.file.name,
              uploadUrl: await signedPutUrl(keys.original, UPLOAD_URL_SECONDS),
            };
      })
  );

  return {
    uploads: targets.filter(
      (target): target is PreparedOriginal => target.uploadUrl !== null
    ),
    ready: targets
      .filter((target) => target.uploadUrl === null)
      .map((target) => ({ id: target.id, name: target.name })),
    rejected,
    skipped: pairs
      .filter((pair) => !rowIds.has(pair.photo.id))
      .map((pair) => pair.file.name),
  };
};

export interface UnsentPhoto {
  readonly id: number;
  readonly reason: string;
}

const SERVICE_DOWN = "El servicio de limpieza no respondió. Reintenta.";
const BAD_KEY =
  "El servicio de limpieza rechazó la clave (EDITOR_TOKEN en Cloudflare y Vercel).";

/** Why a stored original cannot be queued, or null when it can. */
const originalProblem = (size: number | null) => {
  if (!size) {
    return "No llegó completa";
  }

  if (size < MIN_ORIGINAL_BYTES) {
    return "Es una copia pequeña: expórtala a tamaño completo";
  }

  return size > MAX_ORIGINAL_BYTES ? "Pesa más de 80 MB" : null;
};

/**
 * Checks that the originals really are in R2 and queues them in the
 * Cloudflare service. Returns the photos that could not be sent and why
 * (they stay «sin subir» and can be dropped again).
 */
export const confirmEditUploads = async (
  galleryId: number,
  photoIds: number[]
): Promise<{ readonly failed: UnsentPhoto[] } | { readonly error: string }> => {
  if (!(await requireEditor())) {
    return { error: NO_ACCESS };
  }

  const ids = z.array(id).min(1).max(50).safeParse(photoIds);

  if (!(ids.success && isEditorConfigured())) {
    return { error: ids.success ? NOT_READY : "Revisa las fotos." };
  }

  // RLS: only photos of galleries this member can see.
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("edit_photos")
    .select("id, studio_id, gallery_id, status, runs, mode, level, model")
    .eq("gallery_id", galleryId)
    .eq("status", "uploading")
    .in("id", ids.data);
  const studioId = rows?.[0]?.studio_id;
  const policy = studioId ? await editorPolicy(supabase, studioId) : null;

  if (policy?.state.reached) {
    return { error: limitReached(policy) };
  }

  // Only as many as fit in what is left of the month (estimated costs).
  const fitting = policy
    ? photosWithinLimit(
        policy.limit,
        policy.committed,
        (rows ?? []).map((row) => estimatedCost(toChoice(row)))
      )
    : (rows ?? []).length;
  const toSend = (rows ?? []).slice(0, fitting);
  const overLimit = (rows ?? []).slice(fitting).map((row) => ({
    id: row.id,
    reason: "No cabe en el límite de gasto de este mes",
  }));

  const admin = createAdminClient();

  const sent = await inBatches(toSend, 5, async (row) => {
    const keys = editPhotoKeys({
      studioId: row.studio_id,
      galleryId: row.gallery_id,
      id: row.id,
    });

    try {
      const problem = originalProblem(await objectSize(keys.original));

      if (problem) {
        return { id: row.id, reason: problem };
      }

      await queueEditPhoto({
        key: keys.original,
        prefix: keys.prefix,
        options: policy ? jobOptions(policy, row) : undefined,
      });
      const { error } = await admin
        .from("edit_photos")
        .update({
          status: "queued",
          runs: row.runs + 1,
          queued_at: new Date().toISOString(),
          finished_at: null,
          error: null,
        })
        .eq("id", row.id)
        .eq("studio_id", row.studio_id);

      return error ? { id: row.id, reason: SERVICE_DOWN } : null;
    } catch (error) {
      log.error("Editor: could not queue a photo", {
        photo: row.id,
        error: String(error),
      });
      const refused =
        error instanceof EditorServiceError &&
        (error.status === 401 || error.status === 403);
      return { id: row.id, reason: refused ? BAD_KEY : SERVICE_DOWN };
    }
  });

  revalidateEditor(galleryId);
  const known = new Set((rows ?? []).map((row) => row.id));

  return {
    failed: [
      ...sent.filter((value): value is UnsentPhoto => value !== null),
      ...overLimit,
      // Not «sin subir» any more (or not this member's): nothing to send.
      ...ids.data
        .filter((photoId) => !known.has(photoId))
        .map((photoId) => ({ id: photoId, reason: "Ya estaba enviada" })),
    ],
  };
};

/**
 * Brings the gallery's photos in progress up to date with the service.
 * Called by the clean-up page while it is open; returns how many are still
 * in progress.
 */
export const refreshEditPhotos = async (
  galleryId: number
): Promise<
  | { readonly active: number; readonly changed: number }
  | { readonly error: string }
> => {
  if (!(await requireEditor())) {
    return { error: NO_ACCESS };
  }

  if (!(id.safeParse(galleryId).success && isEditorConfigured())) {
    return { error: NOT_READY };
  }

  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("edit_photos")
    .select("id, studio_id, gallery_id, status, runs")
    .eq("gallery_id", galleryId)
    .in("status", ["queued", "processing"]);
  const active = rows ?? [];

  if (active.length === 0) {
    return { active: 0, changed: 0 };
  }

  const admin = createAdminClient();
  const changes = await inBatches(active, STATUS_READS_AT_ONCE, (row) =>
    syncEditPhoto(admin, row).catch((error) => {
      log.error("Editor: could not read a photo status", {
        photo: row.id,
        error: String(error),
      });
      return false;
    })
  );
  const changed = changes.filter(Boolean).length;

  if (changed) {
    revalidateEditor(galleryId);
    // Normally the service's notice sends it; this covers a missed notice.
    after(() =>
      notifyEditorBatchDone(admin, galleryId).catch((error) =>
        log.error("Editor: batch email failed", {
          gallery: galleryId,
          error: String(error),
        })
      )
    );
  }

  const { count } = await supabase
    .from("edit_photos")
    .select("id", { count: "exact", head: true })
    .eq("gallery_id", galleryId)
    .in("status", ["queued", "processing"]);

  return { active: count ?? 0, changed };
};

/**
 * Takes photos out of the editor (rows and their files in R2). Photos the
 * service is working on stay: it would write their results afterwards.
 */
export const removeEditPhotos = async (
  galleryId: number,
  photoIds: number[]
): Promise<ActionResult> => {
  if (!(await requireEditor())) {
    return { error: NO_ACCESS };
  }

  const ids = z.array(id).min(1).max(1000).safeParse(photoIds);

  if (!(ids.success && id.safeParse(galleryId).success)) {
    return { error: "Revisa las fotos." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("edit_photos")
    .delete()
    .eq("gallery_id", galleryId)
    .in("id", ids.data)
    .in("status", ["uploading", "failed", "done"]);

  if (error) {
    return { error: "No se pudieron quitar las fotos." };
  }

  scheduleStorageCleanup();
  revalidateEditor(galleryId);
  return { ok: true };
};

const decisionSchema = z.enum(["approved", "discarded", "pending"]);

/**
 * Approves cleaned photos, discards them (the original is kept) or undoes
 * either. Only finished photos; a failed one can only be discarded.
 */
export const reviewEditPhotos = async (
  galleryId: number,
  photoIds: number[],
  decision: z.infer<typeof decisionSchema>
): Promise<ActionResult> => {
  if (!(await requireEditor())) {
    return { error: NO_ACCESS };
  }

  const ids = z.array(id).min(1).max(1000).safeParse(photoIds);

  if (
    !(
      ids.success &&
      id.safeParse(galleryId).success &&
      decisionSchema.safeParse(decision).success
    )
  ) {
    return { error: "Revisa las fotos." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("edit_photos")
    .update({
      review_status: decision,
      reviewed_at: decision === "pending" ? null : new Date().toISOString(),
    })
    .eq("gallery_id", galleryId)
    .in("id", ids.data)
    .in("status", decision === "discarded" ? ["done", "failed"] : ["done"])
    .select("id");

  if (error || !data?.length) {
    return { error: "No se pudo guardar la revisión." };
  }

  revalidateEditor(galleryId);
  return { ok: true };
};

const noteSchema = z.string().trim().max(MAX_NOTE_LENGTH);

/**
 * Sends a finished (or failed) photo to the service again, with the
 * studio's note added to the AI's fixes («quita también el cable») and,
 * maybe, another mode, level or model.
 */
export const redoEditPhoto = async (
  galleryId: number,
  photoId: number,
  note: string,
  choice: EditChoice
): Promise<ActionResult> => {
  if (!(await requireEditor())) {
    return { error: NO_ACCESS };
  }

  const parsedNote = noteSchema.safeParse(note);
  const parsedChoice = choiceSchema.safeParse(choice);

  if (!parsedChoice.success) {
    return { error: "Elige cómo se edita: modo, exigencia y modelo." };
  }

  if (
    !(
      parsedNote.success &&
      id.safeParse(galleryId).success &&
      id.safeParse(photoId).success &&
      isEditorConfigured()
    )
  ) {
    return {
      error: parsedNote.success
        ? NOT_READY
        : `La nota admite hasta ${MAX_NOTE_LENGTH} caracteres.`,
    };
  }

  const supabase = await createClient();
  const { data: row } = await supabase
    .from("edit_photos")
    .select("id, studio_id, gallery_id, runs")
    .eq("gallery_id", galleryId)
    .eq("id", photoId)
    .in("status", ["done", "failed"])
    .maybeSingle();

  if (!row) {
    return { error: "Solo se pueden rehacer fotos que ya terminaron." };
  }

  const policy = await editorPolicy(supabase, row.studio_id);

  if (policy.state.reached) {
    return { error: limitReached(policy) };
  }

  const keys = editPhotoKeys({
    studioId: row.studio_id,
    galleryId,
    id: row.id,
  });

  if (originalProblem(await objectSize(keys.original))) {
    return { error: "El original ya no está: vuelve a subir esta foto." };
  }

  const columns = choiceColumns(parsedChoice.data);

  try {
    await queueEditPhoto({
      key: keys.original,
      prefix: keys.prefix,
      options: {
        ...jobOptions(policy, columns),
        note: parsedNote.data || undefined,
      },
    });
  } catch (error) {
    log.error("Editor: could not queue a redo", {
      photo: row.id,
      error: String(error),
    });
    const refused =
      error instanceof EditorServiceError &&
      (error.status === 401 || error.status === 403);
    return { error: refused ? BAD_KEY : SERVICE_DOWN };
  }

  const { error } = await createAdminClient()
    .from("edit_photos")
    .update({
      status: "queued",
      runs: row.runs + 1,
      note: parsedNote.data || null,
      ...columns,
      winner: null,
      queued_at: new Date().toISOString(),
      finished_at: null,
      error: null,
      score: null,
      needs_review: false,
      review_comment: null,
      review_status: "pending",
      reviewed_at: null,
    })
    .eq("id", row.id)
    .eq("runs", row.runs);

  if (error) {
    return { error: SERVICE_DOWN };
  }

  revalidateEditor(galleryId);
  return { ok: true };
};

export interface EditDownload {
  readonly id: number;
  /** Name to save it with, next to the original: DSCF7325-fondo.jpg. */
  readonly name: string;
  readonly url: string;
}

/**
 * Signed links of the approved photos, to save them in the session folder.
 * With framing on in Ajustes, the straightened and cropped version when the
 * photo has one.
 */
export const editDownloads = async (
  galleryId: number
): Promise<{ readonly files: EditDownload[] } | { readonly error: string }> => {
  if (!(await requireEditor())) {
    return { error: NO_ACCESS };
  }

  if (!(id.safeParse(galleryId).success && isEditorConfigured())) {
    return { error: NOT_READY };
  }

  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("edit_photos")
    .select("id, studio_id, gallery_id, file_name")
    .eq("gallery_id", galleryId)
    .eq("status", "done")
    .eq("review_status", "approved");

  if (!rows?.length) {
    return { files: [] };
  }

  const policy = await editorPolicy(supabase, rows[0]?.studio_id ?? 0);
  const keys = await inBatches(rows, 8, async (row) => {
    const photoKeys = editPhotoKeys({
      studioId: row.studio_id,
      galleryId: row.gallery_id,
      id: row.id,
    });
    const framed =
      policy.framing && (await objectSize(photoKeys.framed)) !== null;
    return framed ? photoKeys.framed : photoKeys.result;
  });
  const urls = await signedGetUrls(keys);

  return {
    files: rows.map((row, index) => ({
      id: row.id,
      name: downloadName(row.file_name),
      url: urls[index] as string,
    })),
  };
};

/** Remembers which approved photos were already saved to the computer. */
export const markEditDownloaded = async (
  galleryId: number,
  photoIds: number[]
): Promise<ActionResult> => {
  if (!(await requireEditor())) {
    return { error: NO_ACCESS };
  }

  const ids = z.array(id).min(1).max(1000).safeParse(photoIds);

  if (!(ids.success && id.safeParse(galleryId).success)) {
    return { error: "Revisa las fotos." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("edit_photos")
    .update({ downloaded_at: new Date().toISOString() })
    .eq("gallery_id", galleryId)
    .in("id", ids.data);

  if (error) {
    return { error: "No se pudo guardar la descarga." };
  }

  revalidateEditor(galleryId);
  return { ok: true };
};

const settingsSchema = z.object({
  choice: choiceSchema,
  helpers: z.boolean(),
  framing: z.boolean(),
  monthlyLimit: z
    .number()
    .min(0, "El límite no puede ser negativo.")
    .max(100_000, "Como máximo $100.000.")
    .nullable(),
  keepDays: z
    .number()
    .int("Escribe un número entero de días.")
    .min(7, "Como mínimo 7 días.")
    .max(365, "Como máximo 365 días."),
});

export type EditorSettings = z.infer<typeof settingsSchema>;

/** Ajustes → Editor (settings.manage). */
export const updateEditorSettings = async (
  settings: EditorSettings
): Promise<ActionResult> => {
  const context = await requireStudio();

  if (!context.can("settings.manage")) {
    return { error: "No tienes permiso para cambiar los ajustes del estudio." };
  }

  const parsed = settingsSchema.safeParse(settings);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los ajustes." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("studios")
    .update({
      editor_helpers: parsed.data.helpers,
      editor_framing: parsed.data.framing,
      editor_monthly_limit: parsed.data.monthlyLimit,
      editor_keep_days: parsed.data.keepDays,
      editor_mode: parsed.data.choice.mode,
      editor_level: parsed.data.choice.level,
      editor_model: parsed.data.choice.model,
    })
    .eq("id", context.studio.id)
    .select("id");

  if (error || !data?.length) {
    return { error: "No se pudieron guardar los ajustes del editor." };
  }

  revalidatePath("/ajustes", "layout");
  revalidatePath("/editor");
  return { ok: true };
};
