"use server";

import { createClient } from "@repo/database/server";
import { revalidatePath } from "next/cache";
import { normalizeBrandColor } from "@/lib/brand";
import { removeBrandFile, storeBrandFile } from "@/lib/brand-files";
import { requireStudio } from "@/lib/studio";
import type { ActionResult } from "./boards";

const NO_ACCESS = "No tienes permiso para cambiar la marca del estudio.";

// The form editor shows the logo and colour in its preview too.
const revalidate = () => {
  revalidatePath("/ajustes/marca");
  revalidatePath("/ajustes/formulario");
  revalidatePath("/ajustes", "layout");
};

/** Stores the studio logo under <studio_id>/ and links it; the old file goes. */
export const uploadStudioLogo = async (
  formData: FormData
): Promise<ActionResult> => {
  const context = await requireStudio();

  if (!context.can("settings.manage")) {
    return { error: NO_ACCESS };
  }

  const supabase = await createClient();
  const { data: studio } = await supabase
    .from("studios")
    .select("brand_logo_path")
    .eq("id", context.studio.id)
    .maybeSingle();
  const stored = await storeBrandFile(
    supabase,
    context.studio.id,
    "logo",
    formData.get("image")
  );

  if ("error" in stored) {
    return stored;
  }

  const { data, error } = await supabase
    .from("studios")
    .update({ brand_logo_path: stored.path })
    .eq("id", context.studio.id)
    .select("id");

  if (error || !data?.length) {
    await removeBrandFile(supabase, stored.path);
    return { error: "No se pudo guardar el logo." };
  }

  await removeBrandFile(supabase, studio?.brand_logo_path);
  revalidate();
  return { ok: true };
};

export const removeStudioLogo = async (): Promise<ActionResult> => {
  const context = await requireStudio();

  if (!context.can("settings.manage")) {
    return { error: NO_ACCESS };
  }

  const supabase = await createClient();
  const { data: studio } = await supabase
    .from("studios")
    .select("brand_logo_path")
    .eq("id", context.studio.id)
    .maybeSingle();

  if (!studio?.brand_logo_path) {
    return { ok: true };
  }

  const { data, error } = await supabase
    .from("studios")
    .update({ brand_logo_path: null })
    .eq("id", context.studio.id)
    .select("id");

  if (error || !data?.length) {
    return { error: "No se pudo quitar el logo." };
  }

  await removeBrandFile(supabase, studio.brand_logo_path);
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
