import "server-only";

import type { createClient } from "@repo/database/server";
import type { Catalog } from "./catalog";
import type { ProductKind, ProductSpec } from "./gallery-products";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const toProducts = (
  rows: readonly { kind: string; size_short: number; size_long: number }[]
): ProductSpec[] =>
  rows.map((row) => ({
    kind: row.kind as ProductKind,
    short: row.size_short,
    long: row.size_long,
  }));

/** The studio's whole catalog (RLS scopes it to the caller's studio). */
export const loadCatalog = async (supabase: Supabase): Promise<Catalog> => {
  const [types, packages, extras] = await Promise.all([
    supabase
      .from("session_types")
      .select("id, name, archived_at")
      .order("position")
      .order("id"),
    supabase
      .from("packages")
      .select(
        "id, session_type_id, name, price, photo_count, description, archived_at, products:package_products(kind, size_short, size_long)"
      )
      .order("price")
      .order("id"),
    supabase
      .from("extras")
      .select("id, session_type_id, name, price, archived_at")
      .order("position")
      .order("id"),
  ]);

  return {
    sessionTypes: (types.data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      archived: row.archived_at !== null,
    })),
    packages: (packages.data ?? []).map((row) => ({
      id: row.id,
      sessionTypeId: row.session_type_id,
      name: row.name,
      price: row.price,
      photoCount: row.photo_count,
      description: row.description,
      products: toProducts(row.products ?? []),
      archived: row.archived_at !== null,
    })),
    extras: (extras.data ?? []).map((row) => ({
      id: row.id,
      sessionTypeId: row.session_type_id,
      name: row.name,
      price: row.price,
      archived: row.archived_at !== null,
    })),
  };
};

/**
 * The package of a card, for its gallery: photos included and books /
 * canvases. Null when the card has no package (the gallery then reads the
 * notes, as before the catalog existed).
 */
export const loadCardPackage = async (supabase: Supabase, cardId: number) => {
  const { data } = await supabase
    .from("cards")
    .select(
      "package:packages!cards_package_fkey(photo_count, products:package_products(kind, size_short, size_long))"
    )
    .eq("id", cardId)
    .maybeSingle();

  return data?.package
    ? {
        photoCount: data.package.photo_count,
        products: toProducts(data.package.products ?? []),
      }
    : null;
};
