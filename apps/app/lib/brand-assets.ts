import "server-only";
import { env } from "@/env";
import { normalizeBrandColor } from "./brand";

/**
 * Public Supabase Storage bucket with each studio's logo and cover photo, at
 * <studio_id>/<file>. Public on purpose: the booking form, the client
 * gallery and the client emails show them, and emails need links that never
 * expire.
 */
export const BRAND_BUCKET = "studio-brand";

/** What a studio's clients see of its brand (Ajustes → Marca). */
export interface StudioBrand {
  /** #rrggbb, or null for the Uphotox colours. */
  readonly color: string | null;
  readonly coverUrl: string | null;
  readonly logoUrl: string | null;
}

export const NO_BRAND: StudioBrand = {
  color: null,
  coverUrl: null,
  logoUrl: null,
};

/** Public URL of a file in the brand bucket (no request involved). */
export const brandAssetUrl = (path: string | null | undefined) =>
  path
    ? `${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BRAND_BUCKET}/${path}`
    : null;

/** From a studios row selected with brand_color, brand_logo_path, brand_cover_path. */
export const studioBrand = (
  row:
    | {
        readonly brand_color?: string | null;
        readonly brand_cover_path?: string | null;
        readonly brand_logo_path?: string | null;
      }
    | null
    | undefined
): StudioBrand =>
  row
    ? {
        color: normalizeBrandColor(row.brand_color),
        coverUrl: brandAssetUrl(row.brand_cover_path),
        logoUrl: brandAssetUrl(row.brand_logo_path),
      }
    : NO_BRAND;
