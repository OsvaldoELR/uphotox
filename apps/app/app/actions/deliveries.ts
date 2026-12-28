"use server";

import { randomBytes } from "node:crypto";
import { createAdminClient } from "@repo/database/admin";
import { createClient } from "@repo/database/server";
import { log } from "@repo/observability/log";
import { isStorageConfigured, objectSize, signedPutUrl } from "@repo/storage";
import { deliveryPhotoKeys } from "@repo/storage/delivery";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { moveCardToGalleryStage } from "@/lib/card-stage";
import {
  DELIVERY_DAYS,
  type DeliveryState,
  deliveryExpiry,
  deliveryState,
  formatBytes,
  MAX_DELIVERY_PHOTO_BYTES,
  MAX_DELIVERY_PHOTOS,
} from "@/lib/delivery";
import { loadStudioStorage } from "@/lib/delivery-data";
import { emailDeliveryReady } from "@/lib/delivery-notify";
import { DELIVERY_THEME_KEYS } from "@/lib/delivery-themes";
import { isEmailEnabled } from "@/lib/email";
import { isJpegName, MAX_PREVIEW_BYTES } from "@/lib/gallery";
import { scheduleStorageCleanup } from "@/lib/storage-cleanup";
import { requireStudio } from "@/lib/studio";
import type { ActionResult } from "./boards";

/**
 * Entregas (docs/plan-entrega.md): the final photos of a card. Photo rows
 * are written with the service role, always after checking the member's
 * permission and that RLS lets them see the delivery: their size counts
 * against the studio's storage.
 */

const NO_ACCESS = "No tienes permiso para gestionar entregas.";
const NO_STORAGE =
  "Falta configurar el almacenamiento de fotos (Cloudflare R2).";
const NOT_FOUND = "No se encontró la entrega.";
const PURGED = "Las fotos de esta entrega ya se borraron.";

/** Big originals on a slow connection need more than the usual 15 min. */
const UPLOAD_SECONDS = 3600;
const MAX_BATCH = 24;

const id = z.number().int().positive();
const PATH_SEPARATOR = /[\\/]/;

const requireManager = async () => {
  const context = await requireStudio();
  return context.can("deliveries.manage") ? context : null;
};

const revalidateDelivery = (deliveryId: number) => {
  revalidatePath("/entregas");
  revalidatePath(`/entregas/${deliveryId}`);
};

/** The delivery as RLS shows it to the member, or null. */
const readDelivery = async (deliveryId: number) => {
  if (!id.safeParse(deliveryId).success) {
    return null;
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("deliveries")
    .select("id, studio_id, purged_at")
    .eq("id", deliveryId)
    .maybeSingle();
  return data;
};

// --- Card summary --------------------------------------------------------------

export interface CardDeliverySummary {
  readonly downloaded: boolean;
  readonly expiresAt: string | null;
  readonly id: number;
  readonly photos: number;
  readonly state: DeliveryState;
  readonly viewed: boolean;
}

/** The card's delivery for the card panel, or null (none, or no access). */
export const getCardDelivery = async (
  cardId: number
): Promise<CardDeliverySummary | null> => {
  const context = await requireStudio();

  if (!(context.can("deliveries.view") || context.can("deliveries.manage"))) {
    return null;
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("deliveries")
    .select(
      "id, status, expires_at, purged_at, first_viewed_at, downloaded_at, photos:delivery_photos(count)"
    )
    .eq("card_id", cardId)
    .not("photos.uploaded_at", "is", null)
    .maybeSingle();

  return data
    ? {
        id: data.id,
        photos: data.photos[0]?.count ?? 0,
        state: deliveryState({
          status: data.status,
          expiresAt: data.expires_at,
          purgedAt: data.purged_at,
        }),
        expiresAt: data.expires_at,
        viewed: Boolean(data.first_viewed_at),
        downloaded: Boolean(data.downloaded_at),
      }
    : null;
};

export const createDelivery = async (
  cardId: number
): Promise<{ deliveryId: number } | { error: string }> => {
  const context = await requireManager();

  if (!context) {
    return { error: NO_ACCESS };
  }

  if (!isStorageConfigured()) {
    return { error: NO_STORAGE };
  }

  if (!id.safeParse(cardId).success) {
    return { error: "No se encontró la tarjeta." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("deliveries")
    .insert({
      studio_id: context.studio.id,
      card_id: cardId,
      token: randomBytes(32).toString("base64url"),
    })
    .select("id")
    .single();

  if (error) {
    // Someone created it a moment ago: open that one.
    const { data: existing } = await supabase
      .from("deliveries")
      .select("id")
      .eq("card_id", cardId)
      .maybeSingle();

    return existing
      ? { deliveryId: existing.id }
      : { error: "No se pudo crear la entrega." };
  }

  revalidatePath("/entregas");
  return { deliveryId: data.id };
};

// --- Uploads -------------------------------------------------------------------

const pixels = z.number().int().min(1).max(100_000);
const copyBytes = z.number().int().min(1).max(MAX_PREVIEW_BYTES);

const uploadFileSchema = z.object({
  name: z
    .string()
    .min(1)
    .max(255)
    .refine((name) => isJpegName(name) && !PATH_SEPARATOR.test(name)),
  bytes: z.number().int().min(1).max(MAX_DELIVERY_PHOTO_BYTES),
  previewBytes: copyBytes,
  thumbnailBytes: copyBytes,
  crc32: z.number().int().min(0).max(4_294_967_295),
  width: pixels,
  height: pixels,
});

const uploadBatchSchema = z.array(uploadFileSchema).min(1).max(MAX_BATCH);

export type DeliveryUploadFile = z.infer<typeof uploadFileSchema>;

export interface PreparedDeliveryUpload {
  readonly id: number;
  readonly name: string;
  readonly originalUrl: string;
  readonly previewUrl: string;
  readonly thumbnailUrl: string;
}

/** Why the database refused a batch, in the studio's words. */
const registerError = async (code: string, studioId: number) => {
  if (code === "P0002") {
    return NOT_FOUND;
  }

  if (code === "P0005") {
    return `Una entrega admite hasta ${MAX_DELIVERY_PHOTOS} fotos.`;
  }

  if (code === "P0004") {
    const storage = await loadStudioStorage(studioId);
    const free = storage ? Math.max(0, storage.limit - storage.used) : 0;
    return `No queda espacio: tienes ${formatBytes(free)} libres${storage ? ` de ${formatBytes(storage.limit)}` : ""}.`;
  }

  return "No se pudieron registrar las fotos. Reintenta.";
};

/**
 * Registers a batch within the studio's storage and returns presigned URLs
 * so the browser uploads it straight to R2. The same photo already uploaded
 * is skipped; another version with the same name replaces it, but only once
 * it has arrived (confirmDeliveryUploads).
 */
export const prepareDeliveryUploads = async (
  deliveryId: number,
  files: DeliveryUploadFile[]
): Promise<
  | {
      readonly replaces: string[];
      readonly skipped: string[];
      readonly uploads: PreparedDeliveryUpload[];
    }
  | { readonly error: string }
> => {
  const context = await requireManager();

  if (!context) {
    return { error: NO_ACCESS };
  }

  if (!isStorageConfigured()) {
    return { error: NO_STORAGE };
  }

  const parsed = uploadBatchSchema.safeParse(files);

  if (!parsed.success) {
    return { error: "Revisa los archivos: solo fotos JPG de hasta 80 MB." };
  }

  const delivery = await readDelivery(deliveryId);

  if (!delivery) {
    return { error: NOT_FOUND };
  }

  if (delivery.purged_at) {
    return { error: PURGED };
  }

  const batch = [
    ...new Map(parsed.data.map((file) => [file.name, file])).values(),
  ];
  const admin = createAdminClient();
  const { data: existing, error: readError } = await admin
    .from("delivery_photos")
    .select("file_name, bytes, crc32")
    .eq("delivery_id", delivery.id)
    .eq("studio_id", context.studio.id)
    .not("uploaded_at", "is", null)
    .in(
      "file_name",
      batch.map((file) => file.name)
    );

  if (readError) {
    return { error: "No se pudieron registrar las fotos. Reintenta." };
  }

  const known = new Map(existing.map((row) => [row.file_name, row]));
  const isSame = (file: DeliveryUploadFile) => {
    const row = known.get(file.name);
    return row?.bytes === file.bytes && row.crc32 === file.crc32;
  };
  const fresh = batch.filter((file) => !isSame(file));
  const skipped = batch.filter(isSame).map((file) => file.name);

  if (fresh.length === 0) {
    return { replaces: [], skipped, uploads: [] };
  }

  const storage = await loadStudioStorage(context.studio.id);

  if (!storage) {
    return { error: "No se pudo comprobar el espacio. Reintenta." };
  }

  const { data: rows, error } = await admin.rpc("register_delivery_photos", {
    target_delivery: delivery.id,
    target_studio: context.studio.id,
    files: fresh,
    limit_bytes: storage.limit,
    max_photos: MAX_DELIVERY_PHOTOS,
  });

  if (error) {
    log.warn("Delivery photos not registered", { code: error.code });
    return { error: await registerError(error.code, context.studio.id) };
  }

  const uploads = await Promise.all(
    rows.map(async (row) => {
      const keys = deliveryPhotoKeys({
        studioId: context.studio.id,
        deliveryId: delivery.id,
        id: row.photo_id,
      });
      const [originalUrl, previewUrl, thumbnailUrl] = await Promise.all([
        signedPutUrl(keys.original, UPLOAD_SECONDS),
        signedPutUrl(keys.preview, UPLOAD_SECONDS),
        signedPutUrl(keys.thumbnail, UPLOAD_SECONDS),
      ]);

      return {
        id: row.photo_id,
        name: row.photo_name,
        originalUrl,
        previewUrl,
        thumbnailUrl,
      };
    })
  );

  return {
    uploads,
    skipped,
    replaces: fresh
      .filter((file) => known.has(file.name))
      .map((file) => file.name),
  };
};

/**
 * Marks photos as uploaded once their three files are in R2 with exactly
 * the registered size (that size is what counts as storage). Returns the ids
 * that could not be confirmed.
 */
export const confirmDeliveryUploads = async (
  deliveryId: number,
  photoIds: number[]
): Promise<{ readonly failed: number[] } | { readonly error: string }> => {
  const context = await requireManager();

  if (!context) {
    return { error: NO_ACCESS };
  }

  const ids = z.array(id).min(1).max(MAX_BATCH).safeParse(photoIds);

  if (!ids.success) {
    return { error: "Revisa las fotos." };
  }

  const delivery = await readDelivery(deliveryId);

  if (!delivery) {
    return { error: NOT_FOUND };
  }

  const admin = createAdminClient();
  const { data: rows, error: readError } = await admin
    .from("delivery_photos")
    .select("id, bytes, preview_bytes, thumbnail_bytes")
    .eq("delivery_id", delivery.id)
    .eq("studio_id", context.studio.id)
    .in("id", ids.data);

  if (readError) {
    return { error: "No se pudieron confirmar las fotos." };
  }

  const checked = await Promise.all(
    rows.map(async (row) => {
      const keys = deliveryPhotoKeys({
        studioId: context.studio.id,
        deliveryId: delivery.id,
        id: row.id,
      });
      const [original, preview, thumbnail] = await Promise.all([
        objectSize(keys.original),
        objectSize(keys.preview),
        objectSize(keys.thumbnail),
      ]);

      return {
        id: row.id,
        ok:
          original === row.bytes &&
          preview === row.preview_bytes &&
          thumbnail === row.thumbnail_bytes,
      };
    })
  );
  const confirmed = checked.filter((row) => row.ok).map((row) => row.id);

  if (confirmed.length) {
    const { error } = await admin.rpc("confirm_delivery_photos", {
      target_delivery: delivery.id,
      target_studio: context.studio.id,
      photo_ids: confirmed,
    });

    if (error) {
      return { error: "No se pudieron confirmar las fotos." };
    }

    // Older versions just replaced.
    scheduleStorageCleanup();
    revalidateDelivery(delivery.id);
  }

  return { failed: ids.data.filter((photoId) => !confirmed.includes(photoId)) };
};

// --- Send and extend -----------------------------------------------------------

/**
 * Opens the link (or renews it) for the studio's days. The dates are written
 * with the service role: members have no update grant on deliveries. The
 * caller already read the delivery through RLS.
 */
const openLink = async (
  studioId: number,
  deliveryId: number,
  now: Date,
  sentAt: string
) => {
  const admin = createAdminClient();
  const { data: studio } = await admin
    .from("studios")
    .select("delivery_days")
    .eq("id", studioId)
    .single();

  if (!studio) {
    return false;
  }

  const { data } = await admin
    .from("deliveries")
    .update({
      status: "sent",
      sent_at: sentAt,
      expires_at: deliveryExpiry(studio.delivery_days, now),
      reminded_at: null,
    })
    .eq("id", deliveryId)
    .eq("studio_id", studioId)
    .is("purged_at", null)
    .select("id");

  return Boolean(data?.length);
};

/**
 * Sends the final photos to the client (or sends them again, renewing the
 * link): the card moves to the «delivered» stage and the client gets an
 * email with the link. Returns whether that email goes out.
 */
export const sendDelivery = async (
  deliveryId: number
): Promise<{ readonly emailed: boolean } | { readonly error: string }> => {
  const context = await requireManager();

  if (!context) {
    return { error: NO_ACCESS };
  }

  if (!id.safeParse(deliveryId).success) {
    return { error: NOT_FOUND };
  }

  const supabase = await createClient();
  const { data: delivery } = await supabase
    .from("deliveries")
    .select(
      "id, card_id, sent_at, purged_at, photos:delivery_photos(count), card:cards!deliveries_card_id_studio_id_fkey(client:clients(email))"
    )
    .eq("id", deliveryId)
    .not("photos.uploaded_at", "is", null)
    .maybeSingle();

  if (!delivery) {
    return { error: NOT_FOUND };
  }

  if (delivery.purged_at) {
    return { error: PURGED };
  }

  if (!delivery.photos[0]?.count) {
    return { error: "Sube al menos una foto antes de enviarla." };
  }

  const now = new Date();
  const opened = await openLink(
    context.studio.id,
    delivery.id,
    now,
    delivery.sent_at ?? now.toISOString()
  );

  if (!opened) {
    return { error: "No se pudo enviar la entrega." };
  }

  const moved = await moveCardToGalleryStage(
    supabase,
    context,
    delivery.card_id,
    "delivered"
  );
  await supabase.from("card_events").insert({
    studio_id: context.studio.id,
    card_id: delivery.card_id,
    kind: "delivery_sent",
  });

  const emailed = isEmailEnabled() && Boolean(delivery.card?.client?.email);

  if (emailed) {
    after(() => emailDeliveryReady(delivery.id, now.toISOString()));
  }

  revalidateDelivery(delivery.id);
  revalidatePath("/");

  if (moved) {
    revalidatePath(`/tableros/${moved.boardId}`);
  }

  return { emailed };
};

/** Same link, more days from today. The client gets no email. */
export const extendDelivery = async (
  deliveryId: number
): Promise<ActionResult> => {
  const context = await requireManager();

  if (!context) {
    return { error: NO_ACCESS };
  }

  if (!id.safeParse(deliveryId).success) {
    return { error: NOT_FOUND };
  }

  const supabase = await createClient();
  const { data: delivery } = await supabase
    .from("deliveries")
    .select("id, card_id, sent_at, purged_at")
    .eq("id", deliveryId)
    .maybeSingle();

  if (!delivery?.sent_at) {
    return { error: NOT_FOUND };
  }

  if (
    delivery.purged_at ||
    !(await openLink(
      context.studio.id,
      delivery.id,
      new Date(),
      delivery.sent_at
    ))
  ) {
    return { error: PURGED };
  }

  await supabase.from("card_events").insert({
    studio_id: context.studio.id,
    card_id: delivery.card_id,
    kind: "delivery_extended",
  });
  revalidateDelivery(delivery.id);
  return { ok: true };
};

// --- Look ----------------------------------------------------------------------

const percent = z.number().int().min(0).max(100);

const lookSchema = z.object({
  /** Null = the studio's theme. */
  theme: z.enum(DELIVERY_THEME_KEYS).nullable(),
  /** Null = the first photo, wherever it looks best. */
  cover: z.object({ photoId: id, x: percent, y: percent }).nullable(),
});

export type DeliveryLook = z.infer<typeof lookSchema>;

/**
 * Theme and cover of one delivery. Written with the service role (members
 * have no update grant on deliveries), after reading it through RLS.
 */
export const updateDeliveryLook = async (
  deliveryId: number,
  look: DeliveryLook
): Promise<ActionResult> => {
  const context = await requireManager();

  if (!context) {
    return { error: NO_ACCESS };
  }

  const parsed = lookSchema.safeParse(look);

  if (!parsed.success) {
    return { error: "Revisa el tema y la portada." };
  }

  const delivery = await readDelivery(deliveryId);

  if (!delivery) {
    return { error: NOT_FOUND };
  }

  const admin = createAdminClient();
  const { cover, theme } = parsed.data;

  if (cover) {
    const { data: photo } = await admin
      .from("delivery_photos")
      .select("id")
      .eq("id", cover.photoId)
      .eq("delivery_id", delivery.id)
      .eq("studio_id", context.studio.id)
      .not("uploaded_at", "is", null)
      .maybeSingle();

    if (!photo) {
      return { error: "Esa foto ya no está en la entrega. Elige otra." };
    }
  }

  const { data, error } = await admin
    .from("deliveries")
    .update({
      theme,
      cover_photo_id: cover?.photoId ?? null,
      cover_x: cover?.x ?? null,
      cover_y: cover?.y ?? null,
    })
    .eq("id", delivery.id)
    .eq("studio_id", context.studio.id)
    .select("id");

  if (error || !data.length) {
    return { error: "No se pudo guardar el aspecto de la entrega." };
  }

  revalidateDelivery(delivery.id);
  return { ok: true };
};

// --- Delete --------------------------------------------------------------------

/** Removes some photos, or all of them when photoIds is "all". */
export const deleteDeliveryPhotos = async (
  deliveryId: number,
  photoIds: number[] | "all"
): Promise<ActionResult> => {
  if (!(await requireManager())) {
    return { error: NO_ACCESS };
  }

  const delivery = await readDelivery(deliveryId);

  if (!delivery) {
    return { error: NOT_FOUND };
  }

  const supabase = await createClient();
  let query = supabase
    .from("delivery_photos")
    .delete()
    .eq("delivery_id", delivery.id);

  if (photoIds !== "all") {
    const ids = z.array(id).min(1).max(MAX_DELIVERY_PHOTOS).safeParse(photoIds);

    if (!ids.success) {
      return { error: "Revisa las fotos." };
    }

    query = query.in("id", ids.data);
  }

  const { error } = await query;

  if (error) {
    return { error: "No se pudieron eliminar las fotos." };
  }

  scheduleStorageCleanup();
  revalidateDelivery(delivery.id);
  return { ok: true };
};

export const deleteDelivery = async (
  deliveryId: number
): Promise<ActionResult> => {
  if (!(await requireManager())) {
    return { error: NO_ACCESS };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("deliveries")
    .delete()
    .eq("id", deliveryId)
    .select("id");

  if (error || !data?.length) {
    return { error: "No se pudo eliminar la entrega." };
  }

  scheduleStorageCleanup();
  revalidatePath("/entregas");
  return { ok: true };
};

// --- Settings (Ajustes → Entregas) -----------------------------------------------

/** Saves one of the studio's delivery settings (RLS and column grants). */
const updateStudioDeliveries = async (
  values: { delivery_days: number } | { delivery_theme: string }
): Promise<ActionResult> => {
  const context = await requireStudio();

  if (
    !(
      context.can("settings.manage") &&
      context.studio.modules.includes("deliveries")
    )
  ) {
    return { error: "No tienes permiso para cambiar los ajustes del estudio." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("studios")
    .update(values)
    .eq("id", context.studio.id)
    .select("id");

  if (error || !data?.length) {
    return { error: "No se pudieron guardar los ajustes de entregas." };
  }

  revalidatePath("/ajustes", "layout");
  revalidatePath("/entregas", "layout");
  return { ok: true };
};

export const updateDeliveryDays = async (
  days: number
): Promise<ActionResult> => {
  const parsed = z.literal(DELIVERY_DAYS).safeParse(days);

  return parsed.success
    ? await updateStudioDeliveries({ delivery_days: parsed.data })
    : { error: "Elige 30, 90 o 365 días." };
};

/** Theme of every delivery that has not one of its own. */
export const updateDeliveryTheme = async (
  theme: string
): Promise<ActionResult> => {
  const parsed = z.enum(DELIVERY_THEME_KEYS).safeParse(theme);

  return parsed.success
    ? await updateStudioDeliveries({ delivery_theme: parsed.data })
    : { error: "Elige uno de los temas." };
};
