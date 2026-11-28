"use server";

import { createClient } from "@repo/database/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  MAX_CATALOG_NAME,
  MAX_PACKAGE_DESCRIPTION,
  MAX_PACKAGE_PRODUCTS,
  MAX_PRICE,
  MAX_SESSION_TYPE_NAME,
  normalizeText,
} from "@/lib/catalog";
import { parseProductSize } from "@/lib/gallery-products";
import { requireStudio } from "@/lib/studio";
import type { ActionResult } from "./boards";

/**
 * The studio's catalog (Ajustes → Catálogo): session types, their packages
 * (with books / canvases) and extras. Needs settings.manage (RLS checks it
 * too). Something cards use is never deleted: removing it archives it.
 */

const NO_ACCESS = "No tienes permiso para cambiar el catálogo.";
// Postgres: a row another row still references (a card, a package…).
const IN_USE = "23503";

const requireSettings = async () => {
  const context = await requireStudio();
  return context.can("settings.manage") ? context : null;
};

const revalidateCatalog = () => {
  revalidatePath("/ajustes", "layout");
  revalidatePath("/tableros", "layout");
};

const firstIssue = (error: z.ZodError) =>
  error.issues[0]?.message ?? "Revisa los datos.";

const id = z.number().int().positive();

const name = (max: number) =>
  z
    .string()
    .trim()
    .min(1, "Escribe un nombre.")
    .max(max, `El nombre admite hasta ${max} caracteres.`);

const price = z
  .number({ error: "Escribe un precio." })
  .min(0, "El precio no puede ser negativo.")
  .max(MAX_PRICE, "Como máximo 99.999.");

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Table = "session_types" | "packages" | "extras";

/** Next position at the end of a list. */
const nextPosition = async (supabase: Supabase, table: Table) => {
  const { data } = await supabase
    .from(table)
    .select("position")
    .order("position", { ascending: false })
    .limit(1);
  return (data?.[0]?.position ?? 0) + 1;
};

// --- Session types --------------------------------------------------------------

const sessionTypeSchema = z.object({
  id: id.optional(),
  name: name(MAX_SESSION_TYPE_NAME),
});

export const saveSessionType = async (
  input: z.input<typeof sessionTypeSchema>
): Promise<ActionResult> => {
  const context = await requireSettings();

  if (!context) {
    return { error: NO_ACCESS };
  }

  const parsed = sessionTypeSchema.safeParse(input);

  if (!parsed.success) {
    return { error: firstIssue(parsed.error) };
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("session_types")
    .select("id, name")
    .is("archived_at", null);
  const wanted = normalizeText(parsed.data.name);

  if (
    (existing ?? []).some(
      (row) => row.id !== parsed.data.id && normalizeText(row.name) === wanted
    )
  ) {
    return { error: `Ya tienes «${parsed.data.name}».` };
  }

  const { data, error } = parsed.data.id
    ? await supabase
        .from("session_types")
        .update({ name: parsed.data.name })
        .eq("id", parsed.data.id)
        .select("id")
    : await supabase
        .from("session_types")
        .insert({
          studio_id: context.studio.id,
          name: parsed.data.name,
          position: await nextPosition(supabase, "session_types"),
        })
        .select("id");

  if (error || !data?.length) {
    return { error: "No se pudo guardar el tipo de sesión." };
  }

  revalidateCatalog();
  return { ok: true };
};

// --- Packages ----------------------------------------------------------------------

const packageSchema = z.object({
  id: id.optional(),
  sessionTypeId: id,
  name: name(MAX_CATALOG_NAME),
  price,
  photoCount: z
    .number()
    .int("Las fotos incluidas van en número entero.")
    .min(1, "Al menos 1 foto (vacío = sin límite).")
    .max(2000, "Como máximo 2000 fotos.")
    .nullable(),
  description: z
    .string()
    .trim()
    .max(
      MAX_PACKAGE_DESCRIPTION,
      `La descripción admite hasta ${MAX_PACKAGE_DESCRIPTION} caracteres.`
    )
    .transform((value) => value || null),
  products: z
    .array(
      z.object({
        kind: z.enum(["book", "canvas"]),
        size: z.string().trim().max(20),
      })
    )
    .max(
      MAX_PACKAGE_PRODUCTS,
      `Como máximo ${MAX_PACKAGE_PRODUCTS} libros o canvas.`
    ),
});

export type PackageInput = z.input<typeof packageSchema>;

export const savePackage = async (
  input: PackageInput
): Promise<ActionResult> => {
  const context = await requireSettings();

  if (!context) {
    return { error: NO_ACCESS };
  }

  const parsed = packageSchema.safeParse(input);

  if (!parsed.success) {
    return { error: firstIssue(parsed.error) };
  }

  const products = parsed.data.products.map((product) => ({
    kind: product.kind,
    size: parseProductSize(product.size),
  }));

  if (products.some((product) => product.size === null)) {
    return { error: "Escribe cada medida así: 8x11." };
  }

  const supabase = await createClient();
  const values = {
    name: parsed.data.name,
    price: parsed.data.price,
    photo_count: parsed.data.photoCount,
    description: parsed.data.description,
  };
  const { data, error } = parsed.data.id
    ? await supabase
        .from("packages")
        .update(values)
        .eq("id", parsed.data.id)
        .eq("session_type_id", parsed.data.sessionTypeId)
        .select("id")
    : await supabase
        .from("packages")
        .insert({
          ...values,
          studio_id: context.studio.id,
          session_type_id: parsed.data.sessionTypeId,
          position: await nextPosition(supabase, "packages"),
        })
        .select("id");
  const packageId = data?.[0]?.id;

  if (error || !packageId) {
    return { error: "No se pudo guardar el paquete." };
  }

  // Books and canvases: replaced as a whole (galleries already created keep
  // their own copy in gallery_products).
  const { error: clearError } = await supabase
    .from("package_products")
    .delete()
    .eq("package_id", packageId);
  const { error: productsError } = products.length
    ? await supabase.from("package_products").insert(
        products.map((product) => ({
          studio_id: context.studio.id,
          package_id: packageId,
          kind: product.kind,
          size_short: product.size?.short ?? 0,
          size_long: product.size?.long ?? 0,
        }))
      )
    : { error: null };

  revalidateCatalog();

  if (clearError || productsError) {
    return {
      error: "Se guardó el paquete, pero no su libro o canvas. Revísalo.",
    };
  }

  return { ok: true };
};

// --- Extras ------------------------------------------------------------------------

const extraSchema = z.object({
  id: id.optional(),
  sessionTypeId: id.nullable(),
  name: name(MAX_CATALOG_NAME),
  price,
});

export const saveExtra = async (
  input: z.input<typeof extraSchema>
): Promise<ActionResult> => {
  const context = await requireSettings();

  if (!context) {
    return { error: NO_ACCESS };
  }

  const parsed = extraSchema.safeParse(input);

  if (!parsed.success) {
    return { error: firstIssue(parsed.error) };
  }

  const supabase = await createClient();
  const values = {
    session_type_id: parsed.data.sessionTypeId,
    name: parsed.data.name,
    price: parsed.data.price,
  };
  const { data, error } = parsed.data.id
    ? await supabase
        .from("extras")
        .update(values)
        .eq("id", parsed.data.id)
        .select("id")
    : await supabase
        .from("extras")
        .insert({
          ...values,
          studio_id: context.studio.id,
          position: await nextPosition(supabase, "extras"),
        })
        .select("id");

  if (error || !data?.length) {
    return { error: "No se pudo guardar el extra." };
  }

  revalidateCatalog();
  return { ok: true };
};

// --- Remove, archive, restore ------------------------------------------------------

const TABLES: Record<CatalogKind, Table> = {
  type: "session_types",
  package: "packages",
  extra: "extras",
};

export type CatalogKind = "type" | "package" | "extra";

const kindSchema = z.enum(["type", "package", "extra"]);

/**
 * Deletes an entry nobody uses; one that cards (or, for a session type, its
 * packages and extras) still use is archived instead: it stops being
 * offered and the cards keep it.
 */
export const removeCatalogEntry = async (
  kind: CatalogKind,
  entryId: number
): Promise<{ ok: true; archived: boolean } | { error: string }> => {
  const context = await requireSettings();

  if (!(context && kindSchema.safeParse(kind).success)) {
    return { error: NO_ACCESS };
  }

  if (!id.safeParse(entryId).success) {
    return { error: "No se encontró." };
  }

  const supabase = await createClient();
  const table = TABLES[kind];
  const { data, error } = await supabase
    .from(table)
    .delete()
    .eq("id", entryId)
    .select("id");

  if (!error && data?.length) {
    revalidateCatalog();
    return { ok: true, archived: false };
  }

  if (error?.code !== IN_USE) {
    return { error: "No se pudo quitar." };
  }

  const { data: archived } = await supabase
    .from(table)
    .update({ archived_at: new Date().toISOString() })
    .eq("id", entryId)
    .select("id");

  if (!archived?.length) {
    return { error: "No se pudo archivar." };
  }

  revalidateCatalog();
  return { ok: true, archived: true };
};

/** Offers an archived entry again. */
export const restoreCatalogEntry = async (
  kind: CatalogKind,
  entryId: number
): Promise<ActionResult> => {
  const context = await requireSettings();

  if (
    !(
      context &&
      kindSchema.safeParse(kind).success &&
      id.safeParse(entryId).success
    )
  ) {
    return { error: NO_ACCESS };
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from(TABLES[kind])
    .update({ archived_at: null })
    .eq("id", entryId)
    .select("id");

  if (!data?.length) {
    return { error: "No se pudo recuperar." };
  }

  revalidateCatalog();
  return { ok: true };
};
