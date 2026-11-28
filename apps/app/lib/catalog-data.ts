import "server-only";

import type { createAdminClient } from "@repo/database/admin";
import type { createClient } from "@repo/database/server";
import { brandAssetUrl } from "./brand-assets";
import type { Catalog } from "./catalog";
import type { ProductKind, ProductSpec } from "./gallery-products";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type AdminClient = ReturnType<typeof createAdminClient>;

const toProducts = (
  rows: readonly { kind: string; size_short: number; size_long: number }[]
): ProductSpec[] =>
  rows.map((row) => ({
    kind: row.kind as ProductKind,
    short: row.size_short,
    long: row.size_long,
  }));

/**
 * The studio's whole catalog. With a member's client RLS scopes it to the
 * caller's studio; the service role (public booking page) must pass the
 * studio's id.
 */
export const loadCatalog = async (
  supabase: Supabase | AdminClient,
  studioId?: number
): Promise<Catalog> => {
  const types = supabase
    .from("session_types")
    .select("id, name, description, photo_path, archived_at");
  const packages = supabase
    .from("packages")
    .select(
      "id, session_type_id, name, price, photo_count, description, archived_at, products:package_products(kind, size_short, size_long)"
    );
  const extras = supabase
    .from("extras")
    .select("id, session_type_id, name, price, archived_at");
  const [typeRows, packageRows, extraRows] = await Promise.all([
    (studioId === undefined ? types : types.eq("studio_id", studioId))
      .order("position")
      .order("id"),
    (studioId === undefined ? packages : packages.eq("studio_id", studioId))
      .order("price")
      .order("id"),
    (studioId === undefined ? extras : extras.eq("studio_id", studioId))
      .order("position")
      .order("id"),
  ]);

  return {
    sessionTypes: (typeRows.data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      photoUrl: brandAssetUrl(row.photo_path),
      archived: row.archived_at !== null,
    })),
    packages: (packageRows.data ?? []).map((row) => ({
      id: row.id,
      sessionTypeId: row.session_type_id,
      name: row.name,
      price: row.price,
      photoCount: row.photo_count,
      description: row.description,
      products: toProducts(row.products ?? []),
      archived: row.archived_at !== null,
    })),
    extras: (extraRows.data ?? []).map((row) => ({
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
