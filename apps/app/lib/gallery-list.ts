/**
 * Filters of the Galerías list: what each gallery is waiting for, so the
 * studio can find, for example, the clients who asked for the full unedited
 * gallery and still have to receive it. Pure, tested in
 * __tests__/gallery-list.test.ts.
 */

import type { GalleryState } from "./gallery";

/** Open galleries whose link ends within these days «caducan pronto». */
export const EXPIRING_DAYS = 7;

export type FullGalleryStatus = "none" | "requested" | "delivered";

export interface GalleryListItem {
  /** Open and the link ends within EXPIRING_DAYS. */
  readonly expiringSoon: boolean;
  /** Picked above the package (0 without a package). */
  readonly extras: number;
  readonly fullGallery: FullGalleryStatus;
  readonly hasProducts: boolean;
  /** Client name and session title, for the search. */
  readonly searchText: string;
  readonly state: GalleryState;
}

export const GALLERY_FILTERS = [
  { key: "all", label: "Todas" },
  { key: "draft", label: "Sin enviar" },
  { key: "open", label: "Esperando al cliente" },
  { key: "expiring", label: "Caducan pronto" },
  { key: "expired", label: "Caducadas" },
  { key: "submitted", label: "Selección recibida" },
  { key: "extras", label: "Con extras" },
  { key: "products", label: "Con libro o canvas" },
  { key: "full-requested", label: "Galería completa por entregar" },
  { key: "full-delivered", label: "Galería completa entregada" },
] as const;

export type GalleryFilter = (typeof GALLERY_FILTERS)[number]["key"];

export const isGalleryFilter = (value: unknown): value is GalleryFilter =>
  GALLERY_FILTERS.some((filter) => filter.key === value);

export const fullGalleryStatus = (gallery: {
  readonly deliveredAt: string | null;
  readonly requestedAt: string | null;
}): FullGalleryStatus => {
  if (gallery.deliveredAt) {
    return "delivered";
  }

  return gallery.requestedAt ? "requested" : "none";
};

export const isExpiringSoon = (
  state: GalleryState,
  expiresAt: string | null,
  now: Date = new Date()
) =>
  state === "open" &&
  expiresAt !== null &&
  new Date(expiresAt).getTime() - now.getTime() <= EXPIRING_DAYS * 864e5;

export const matchesFilter = (
  item: GalleryListItem,
  filter: GalleryFilter
): boolean => {
  switch (filter) {
    case "all":
      return true;
    case "expiring":
      return item.expiringSoon;
    case "extras":
      return item.extras > 0;
    case "products":
      return item.hasProducts;
    case "full-requested":
      return item.fullGallery === "requested";
    case "full-delivered":
      return item.fullGallery === "delivered";
    default:
      return item.state === filter;
  }
};

const DIACRITICS = /\p{Diacritic}/gu;
const SPACES = /\s+/;

/** Lowercase, without accents: «Ána» and «ana» match. */
export const searchKey = (value: string) =>
  value.normalize("NFD").replace(DIACRITICS, "").toLowerCase().trim();

/** Every word of the query is somewhere in the text (already a searchKey). */
export const matchesWords = (searchText: string, query: string) => {
  const words = searchKey(query).split(SPACES).filter(Boolean);
  return words.every((word) => searchText.includes(word));
};

export const matchesSearch = (item: GalleryListItem, query: string) =>
  matchesWords(item.searchText, query);
