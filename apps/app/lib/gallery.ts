/**
 * Pure rules of the galleries module, shared by the studio pages and the
 * client page (and tested in __tests__/gallery.test.ts).
 */

export type GalleryStatus = "draft" | "open" | "submitted";
export type GalleryState = GalleryStatus | "expired";

/** Days the client has to pick, and days photos stay after that. */
export const GALLERY_LINK_DAYS = 60;
export const GALLERY_RETENTION_DAYS = 60;

/** Most photos one gallery may hold. */
export const MAX_GALLERY_PHOTOS = 1000;

/** Largest preview accepted (they arrive at ~200 KB from Lightroom). */
export const MAX_PREVIEW_BYTES = 10 * 1024 * 1024;

export const GALLERY_STATE_LABELS: Record<GalleryState, string> = {
  draft: "Sin enviar",
  open: "Esperando al cliente",
  expired: "Enlace caducado",
  submitted: "Selección recibida",
};

export const galleryState = (
  gallery: { readonly expiresAt: string | null; readonly status: string },
  now: Date = new Date()
): GalleryState => {
  if (gallery.status === "submitted") {
    return "submitted";
  }

  if (gallery.status === "open") {
    return gallery.expiresAt && new Date(gallery.expiresAt) <= now
      ? "expired"
      : "open";
  }

  return "draft";
};

const DAY_MS = 86_400_000;

/**
 * When the gallery's photos leave the storage: GALLERY_RETENTION_DAYS after
 * the client confirms, or after an unanswered link expires. Null while a
 * draft (never sent) or an open link is still running; reopening a gallery
 * moves the date. The rows (file names and picks) are kept.
 */
export const photosDeleteDate = (gallery: {
  readonly expiresAt: string | null;
  readonly status: string;
  readonly submittedAt: string | null;
}) => {
  let from: string | null = null;

  if (gallery.status === "submitted") {
    from = gallery.submittedAt;
  } else if (gallery.status === "open") {
    from = gallery.expiresAt;
  }

  const time = from ? new Date(from).getTime() : Number.NaN;

  return Number.isNaN(time)
    ? null
    : new Date(time + GALLERY_RETENTION_DAYS * DAY_MS);
};

/** True when the daily job should remove the gallery's photos now. */
export const isPurgeDue = (
  gallery: Parameters<typeof photosDeleteDate>[0] & {
    readonly purgedAt: string | null;
  },
  now: Date = new Date()
) => {
  const date = photosDeleteDate(gallery);

  return !gallery.purgedAt && date !== null && date <= now;
};

const DIACRITICS = /\p{Diacritic}/gu;
const JPEG_NAME = /\.jpe?g$/i;
const EXTENSION = /\.[^./\\]+$/;

const stripAccents = (value: string) =>
  value.normalize("NFD").replace(DIACRITICS, "");

const PACKAGE_COUNT =
  /(?<!\$)\b(\d{1,4})\s*(?:fotos?|fotografias?|imagenes)\b/i;

/**
 * Photos included in the package, read from the card notes (the booking form
 * answer looks like «$345 - 12 FOTOS DIGITALES…»). Null when not found.
 */
export const packageCountFromNotes = (notes: string | null) => {
  const match = stripAccents(notes ?? "").match(PACKAGE_COUNT);
  const count = match ? Number(match[1]) : Number.NaN;

  return Number.isInteger(count) && count > 0 ? count : null;
};

export const isJpegName = (name: string) => JPEG_NAME.test(name);

/** IMG_1234.jpg → IMG_1234 (the name of the original in the catalogue). */
export const baseName = (fileName: string) => fileName.replace(EXTENSION, "");

/** File-name order that puts IMG_2 before IMG_10. */
export const compareFileNames = (a: string, b: string) =>
  a.localeCompare(b, "es", { numeric: true, sensitivity: "base" });

/**
 * Text to paste into Lightroom Classic: Library → Text filter → Filename →
 * Contains. Names without extension (so the RAW/DNG matches), separated by
 * commas, in file order, without repeats.
 */
export const lightroomFilter = (fileNames: readonly string[]) =>
  [...new Set(fileNames.map(baseName))].sort(compareFileNames).join(", ");

export const selectionTotals = ({
  extraPrice,
  includedCount,
  picked,
}: {
  readonly extraPrice: number;
  readonly includedCount: number | null;
  readonly picked: number;
}) => {
  const extras =
    includedCount === null ? 0 : Math.max(0, picked - includedCount);

  return { picked, extras, extraTotal: extras * extraPrice };
};

export const formatMoney = (amount: number) =>
  Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;

/** Default description of the full unedited gallery a studio can offer. */
export const FULL_GALLERY_NOTE =
  "Todas las fotos de tu sesión sin editar, solo con un retoque de color básico.";

export interface FullGalleryOffer {
  readonly note: string;
  readonly price: number;
}

/**
 * The whole session unedited, offered to the client once they confirm their
 * selection (studio setting). Null when the studio does not offer it.
 */
export const fullGalleryOffer = ({
  note,
  price,
}: {
  readonly note: string | null;
  readonly price: number | null;
}): FullGalleryOffer | null =>
  price === null ? null : { price, note: note?.trim() || FULL_GALLERY_NOTE };
