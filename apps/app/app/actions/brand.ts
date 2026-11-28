"use server";

import { createClient } from "@repo/database/server";
import { revalidatePath } from "next/cache";
import { normalizeBrandColor } from "@/lib/brand";
import { BRAND_BUCKET } from "@/lib/brand-assets";
import { requireStudio } from "@/lib/studio";
import type { ActionResult } from "./boards";

/** Logo or cover photo of the studio (Ajustes → Marca). */
export type BrandImage = "logo" | "cover";

const COLUMNS = {
  logo: "brand_logo_path",
  cover: "brand_cover_path",
} as const;

const TYPES: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
};

// The browser compresses first (logo ~600px, cover ~1600px); these are
// safety caps under the bucket's 1 MB limit.
const MAX_BYTES: Record<BrandImage, number> = {
  logo: 512 * 1024,
  cover: 1000 * 1024,
};

const NO_ACCESS = "No tienes permiso para cambiar la marca del estudio.";

const revalidate = () => {
  revalidatePath("/ajustes/marca");
  revalidatePath("/ajustes", "layout");
};

const isBrandImage = (value: unknown): value is BrandImage =>
  value === "logo" || value === "cover";

/** Stores the image under <studio_id>/ and links it; the old file goes. */
export const uploadBrandImage = async (
  kind: BrandImage,
  formData: FormData
): Promise<ActionResult> => {
  if (!isBrandImage(kind)) {
    return { error: "Imagen desconocida." };
  }

  const context = await requireStudio();

  if (!context.can("settings.manage")) {
    return { error: NO_ACCESS };
  }

  const file = formData.get("image");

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

  const supabase = await createClient();
  const column = COLUMNS[kind];
  const { data: studio } = await supabase
    .from("studios")
    .select("brand_logo_path, brand_cover_path")
    .eq("id", context.studio.id)
    .maybeSingle();
  const previous = studio?.[column] ?? null;

  const path = `${context.studio.id}/${kind}-${crypto.randomUUID()}.${extension}`;
  const storage = supabase.storage.from(BRAND_BUCKET);
  const { error: uploadError } = await storage.upload(path, file, {
    contentType: file.type,
    cacheControl: "31536000",
    upsert: false,
  });

  if (uploadError) {
    return { error: "No se pudo subir la imagen." };
  }

  const { data, error } = await supabase
    .from("studios")
    .update(
      kind === "logo" ? { brand_logo_path: path } : { brand_cover_path: path }
    )
    .eq("id", context.studio.id)
    .select("id");

  if (error || !data?.length) {
    await storage.remove([path]);
    return { error: "No se pudo guardar la imagen." };
  }

  if (previous) {
    await storage.remove([previous]);
  }

  revalidate();
  return { ok: true };
};

export const removeBrandImage = async (
  kind: BrandImage
): Promise<ActionResult> => {
  if (!isBrandImage(kind)) {
    return { error: "Imagen desconocida." };
  }

  const context = await requireStudio();

  if (!context.can("settings.manage")) {
    return { error: NO_ACCESS };
  }

  const supabase = await createClient();
  const column = COLUMNS[kind];
  const { data: studio } = await supabase
    .from("studios")
    .select("brand_logo_path, brand_cover_path")
    .eq("id", context.studio.id)
    .maybeSingle();
  const previous = studio?.[column] ?? null;

  if (!previous) {
    return { ok: true };
  }

  const { data, error } = await supabase
    .from("studios")
    .update(
      kind === "logo" ? { brand_logo_path: null } : { brand_cover_path: null }
    )
    .eq("id", context.studio.id)
    .select("id");

  if (error || !data?.length) {
    return { error: "No se pudo quitar la imagen." };
  }

  await supabase.storage.from(BRAND_BUCKET).remove([previous]);
  revalidate();
  return { ok: true };
};

/** null (or "") goes back to the Uphotox colours. */
export const updateBrandColor = async (
  color: string | null
): Promise<ActionResult> => {
  const context = await requireStudio();

  if (!context.can("settings.manage")) {
    return { error: NO_ACCESS };
  }

  const value = color ? normalizeBrandColor(color) : null;

  if (color && !value) {
    return { error: "Ese color no es válido. Usa el formato #a1b2c3." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("studios")
    .update({ brand_color: value })
    .eq("id", context.studio.id)
    .select("id");

  if (error || !data?.length) {
    return { error: "No se pudo guardar el color." };
  }

  revalidate();
  return { ok: true };
};
