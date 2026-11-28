import "server-only";
import type { createClient } from "@repo/database/server";
import { BRAND_BUCKET } from "./brand-assets";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const TYPES: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
};

/**
 * Logo (~600 px), form cover (~1600 px JPEG) or a session type's photo
 * (~1200 px JPEG), compressed in the browser.
 */
export type BrandFileKind = "logo" | "cover" | "session";

// Safety caps under the bucket's 1 MB limit (the browser compresses first).
const MAX_BYTES: Record<BrandFileKind, number> = {
  logo: 512 * 1024,
  cover: 1000 * 1024,
  session: 1000 * 1024,
};

/**
 * Checks an uploaded image and stores it at <studio_id>/<kind>-<uuid>.<ext>
 * in the public brand bucket (RLS: the caller's studio folder, with
 * settings.manage). The caller links the path and then removes the old file
 * with removeBrandFile, or removes the new one if linking fails.
 */
export const storeBrandFile = async (
  supabase: Supabase,
  studioId: number,
  kind: BrandFileKind,
  file: FormDataEntryValue | null
): Promise<{ path: string } | { error: string }> => {
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Elige una imagen." };
  }

  const extension = TYPES[file.type];

  if (!extension) {
    return { error: "Formato no admitido. Usa JPG, PNG o WebP." };
  }

  if (file.size > MAX_BYTES[kind]) {
    return { error: "La imagen pesa demasiado incluso comprimida." };
  }

  const path = `${studioId}/${kind}-${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from(BRAND_BUCKET)
    .upload(path, file, {
      contentType: file.type,
      cacheControl: "31536000",
      upsert: false,
    });

  return error ? { error: "No se pudo subir la imagen." } : { path };
};

export const removeBrandFile = async (
  supabase: Supabase,
  path: string | null | undefined
) => {
  if (path) {
    await supabase.storage.from(BRAND_BUCKET).remove([path]);
  }
};
