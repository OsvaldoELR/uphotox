/**
 * The studio's catalog (session types, packages, extras) and how a card uses
 * it. Pure, tested in __tests__/catalog.test.ts.
 *
 * Cards that come from a booking form (Typeform via Make) or a CSV carry the
 * offer as text in the notes («Sesión: Smash Cake», «Oferta: $485- 12 FOTOS
 * … + libro 6x6», «Extras: Maquillage - $180»). `recognizeFromNotes` finds
 * the catalog entries that text describes so the studio applies them with
 * one click instead of choosing by hand.
 */

import { formatMoney } from "./gallery";
import { type ProductSpec, productName } from "./gallery-products";

export interface CatalogSessionType {
  readonly archived: boolean;
  /** What the client reads on choosing it (what it includes, a promo…). */
  readonly description: string | null;
  readonly id: number;
  readonly name: string;
  /** Photo shown in the booking form (public URL), or null. */
  readonly photoUrl: string | null;
}

export interface CatalogPackage {
  readonly archived: boolean;
  readonly description: string | null;
  readonly id: number;
  readonly name: string;
  /** Photos included in the gallery selection; null = no limit. */
  readonly photoCount: number | null;
  readonly price: number;
  readonly products: readonly ProductSpec[];
  readonly sessionTypeId: number;
}

export interface CatalogExtra {
  readonly archived: boolean;
  readonly id: number;
  readonly name: string;
  readonly price: number;
  /** Null = offered with every session type. */
  readonly sessionTypeId: number | null;
}

export interface Catalog {
  readonly extras: readonly CatalogExtra[];
  readonly packages: readonly CatalogPackage[];
  readonly sessionTypes: readonly CatalogSessionType[];
}

/** What a card has chosen from the catalog. */
export interface CardCatalogChoice {
  readonly extraIds: readonly number[];
  readonly packageId: number | null;
  readonly sessionTypeId: number | null;
}

export const MAX_CATALOG_NAME = 80;
export const MAX_SESSION_TYPE_NAME = 60;
export const MAX_SESSION_TYPE_DESCRIPTION = 1000;
export const MAX_PACKAGE_DESCRIPTION = 1000;
export const MAX_PRICE = 99_999;
export const MAX_PACKAGE_PRODUCTS = 6;

const DIACRITICS = /[̀-ͯ]/g;
const DECORATION = /[*'´`"]/g;
// Collapses spaces but keeps line breaks: the notes are read line by line.
const SPACES = /[^\S\n]+/g;
const WORD = /[a-z0-9]+/g;
const SESSION_LINE = /\bsesion[ \t]*:[ \t]*([^|\n]+)/;
const OFFER_LINE = /\b(?:oferta|paquete)[ \t]*:[ \t]*([^|\n]+)/;
const EXTRAS_LINE = /\bextras?[ \t]*:[ \t]*([^|\n]+)/;
const DOLLAR_PRICE = /\$\s*(\d{1,5}(?:[.,]\d{1,2})?)/;
const LEADING_PRICE = /^\s*(\d{1,5}(?:[.,]\d{1,2})?)\s*-/;
const LAST_NUMBER = /(\d{1,5}(?:[.,]\d{1,2})?)\s*$/;
const PHOTO_COUNT = /(?<!\$)\b(\d{1,4})\s*(?:fotos?|fotografias?|imagenes)\b/;
const MIN_WORD = 4;

/** Lowercase, no accents, no decoration (*bold*, quotes), single spaces. */
export const normalizeText = (text: string) =>
  text
    .normalize("NFD")
    .replace(DIACRITICS, "")
    .replace(DECORATION, "")
    .toLowerCase()
    .replace(SPACES, " ")
    .trim();

const toAmount = (text: string | undefined) => {
  if (!text) {
    return null;
  }

  const value = Number(text.replace(",", "."));
  return Number.isFinite(value) ? value : null;
};

const samePrice = (a: number, b: number) => Math.abs(a - b) < 0.005;

const words = (text: string) =>
  new Set(
    (normalizeText(text).match(WORD) ?? []).filter((w) => w.length >= MIN_WORD)
  );

const sharedWords = (a: string, b: string) => {
  const other = words(b);
  return [...words(a)].filter((word) => other.has(word)).length;
};

// --- Labels -----------------------------------------------------------------

/** «$485 · 12 fotos · Libro 6×6» — how a package reads in lists. */
export const packageSummary = (
  pkg: Pick<CatalogPackage, "photoCount" | "price" | "products">
) =>
  [
    formatMoney(pkg.price),
    pkg.photoCount === null
      ? "fotos sin límite"
      : `${pkg.photoCount} ${pkg.photoCount === 1 ? "foto" : "fotos"}`,
    ...pkg.products.map(productName),
  ].join(" · ");

/** Package price plus its extras (null without a package or extras). */
export const choiceTotal = (
  pkg: Pick<CatalogPackage, "price"> | null,
  extras: readonly Pick<CatalogExtra, "price">[]
) =>
  pkg === null && extras.length === 0
    ? null
    : (pkg?.price ?? 0) + extras.reduce((sum, extra) => sum + extra.price, 0);

// --- What to offer on a card ---------------------------------------------------

/** Session types to offer: the active ones, plus the card's own if archived. */
export const sessionTypeOptions = (catalog: Catalog, current: number | null) =>
  catalog.sessionTypes.filter((type) => !type.archived || type.id === current);

/** Packages of a session type to offer (archived only if the card has it). */
export const packageOptions = (
  catalog: Catalog,
  sessionTypeId: number | null,
  current: number | null
) =>
  sessionTypeId === null
    ? []
    : catalog.packages.filter(
        (pkg) =>
          pkg.sessionTypeId === sessionTypeId &&
          (!pkg.archived || pkg.id === current)
      );

const offeredWith = (extra: CatalogExtra, sessionTypeId: number | null) =>
  extra.sessionTypeId === null || extra.sessionTypeId === sessionTypeId;

/**
 * Extras to offer: the active ones for every session type or for this one,
 * plus any the card already has (even archived or from another type, so
 * nothing disappears without the studio seeing it).
 */
export const extraOptions = (
  catalog: Catalog,
  sessionTypeId: number | null,
  current: readonly number[]
) =>
  catalog.extras.filter(
    (extra) =>
      current.includes(extra.id) ||
      (!extra.archived && offeredWith(extra, sessionTypeId))
  );

/**
 * Why a choice cannot be saved, or null. The database checks the package
 * against the session type; this also keeps extras of another session type
 * and archived entries from being added.
 */
const typeProblem = (
  catalog: Catalog,
  choice: CardCatalogChoice,
  previous: CardCatalogChoice
) => {
  if (choice.sessionTypeId === null) {
    return null;
  }

  const type = catalog.sessionTypes.find(
    (entry) => entry.id === choice.sessionTypeId
  );

  if (!type) {
    return "Ese tipo de sesión ya no existe.";
  }

  return type.archived && type.id !== previous.sessionTypeId
    ? `«${type.name}» está desactivado.`
    : null;
};

const packageProblem = (
  catalog: Catalog,
  choice: CardCatalogChoice,
  previous: CardCatalogChoice
) => {
  if (choice.packageId === null) {
    return null;
  }

  const pkg = catalog.packages.find((entry) => entry.id === choice.packageId);

  if (!pkg || pkg.sessionTypeId !== choice.sessionTypeId) {
    return "Ese paquete no es de este tipo de sesión.";
  }

  return pkg.archived && pkg.id !== previous.packageId
    ? `El paquete «${pkg.name}» está desactivado.`
    : null;
};

/** Only extras the card did not have yet are checked. */
const extraProblem = (
  catalog: Catalog,
  extraId: number,
  sessionTypeId: number | null
) => {
  const extra = catalog.extras.find((entry) => entry.id === extraId);

  if (!extra) {
    return "Ese extra ya no existe.";
  }

  if (extra.archived) {
    return `El extra «${extra.name}» está desactivado.`;
  }

  return offeredWith(extra, sessionTypeId)
    ? null
    : `El extra «${extra.name}» es de otro tipo de sesión.`;
};

export const choiceProblem = (
  catalog: Catalog,
  choice: CardCatalogChoice,
  previous: CardCatalogChoice
): string | null =>
  typeProblem(catalog, choice, previous) ??
  packageProblem(catalog, choice, previous) ??
  choice.extraIds
    .filter((extraId) => !previous.extraIds.includes(extraId))
    .map((extraId) => extraProblem(catalog, extraId, choice.sessionTypeId))
    .find((problem) => problem !== null) ??
  null;

// --- Reading the offer from the notes -----------------------------------------

const lineValue = (text: string, pattern: RegExp) =>
  text.match(pattern)?.[1]?.trim() || null;

const findSessionType = (
  types: readonly CatalogSessionType[],
  written: string | null
) => {
  if (!written) {
    return null;
  }

  const active = types.filter((type) => !type.archived);
  const exact = active.filter((type) => normalizeText(type.name) === written);

  if (exact.length === 1) {
    return exact[0] ?? null;
  }

  // «Retratos» in the catalog, «Retratos (solo adultos)» in the form.
  const partial = active.filter((type) => {
    const name = normalizeText(type.name);
    return written.includes(name) || name.includes(written);
  });

  return partial.length === 1 ? (partial[0] ?? null) : null;
};

/** Price and photos of an offer line («$485- 12 FOTOS…», «345 - 12 fotos»). */
export const readOffer = (offer: string) => {
  const text = normalizeText(offer);

  return {
    price: toAmount(
      text.match(DOLLAR_PRICE)?.[1] ?? text.match(LEADING_PRICE)?.[1]
    ),
    photoCount: toAmount(text.match(PHOTO_COUNT)?.[1]),
  };
};

const findPackage = (
  packages: readonly CatalogPackage[],
  offer: string | null,
  sessionTypeId: number | null
) => {
  if (!offer) {
    return null;
  }

  const { price, photoCount } = readOffer(offer);

  if (price === null) {
    return null;
  }

  const matches = packages.filter(
    (pkg) =>
      !pkg.archived &&
      samePrice(pkg.price, price) &&
      (photoCount === null || pkg.photoCount === photoCount) &&
      (sessionTypeId === null || pkg.sessionTypeId === sessionTypeId)
  );

  return matches.length === 1 ? (matches[0] ?? null) : null;
};

/** Extras named in «Extras: Maquillage - $180, Decoración … - 200». */
const findExtras = (
  extras: readonly CatalogExtra[],
  line: string | null,
  sessionTypeId: number | null
) => {
  if (!line) {
    return [];
  }

  const found = new Set<number>();

  for (const item of line.split(",")) {
    const price = toAmount(item.trim().match(LAST_NUMBER)?.[1]);

    if (price === null) {
      continue;
    }

    // Without a session type only extras for every type can be saved, so
    // only those are proposed.
    const candidates = extras.filter(
      (extra) =>
        !extra.archived &&
        samePrice(extra.price, price) &&
        offeredWith(extra, sessionTypeId)
    );
    const best =
      candidates.length === 1
        ? candidates
        : candidates
            .map((extra) => ({ extra, score: sharedWords(extra.name, item) }))
            .filter((entry) => entry.score > 0)
            .sort((a, b) => b.score - a.score)
            .filter((entry, _, all) => entry.score === all[0]?.score)
            .map((entry) => entry.extra);

    if (best.length === 1 && best[0]) {
      found.add(best[0].id);
    }
  }

  return [...found];
};

/**
 * The session type, package and extras the card notes describe, or null
 * when nothing matches. A package is only proposed when exactly one active
 * package has that price (and photos, and session type when the notes say
 * it), so an old price or an ambiguous offer proposes nothing.
 */
export const recognizeFromNotes = (
  notes: string | null,
  catalog: Catalog
): CardCatalogChoice | null => {
  const text = normalizeText(notes ?? "");

  if (!text) {
    return null;
  }

  const type = findSessionType(
    catalog.sessionTypes,
    lineValue(text, SESSION_LINE)
  );
  const activeTypes = new Set(
    catalog.sessionTypes
      .filter((entry) => !entry.archived)
      .map((entry) => entry.id)
  );
  const pkg = findPackage(
    catalog.packages.filter((entry) => activeTypes.has(entry.sessionTypeId)),
    lineValue(text, OFFER_LINE),
    type?.id ?? null
  );
  const sessionTypeId = type?.id ?? pkg?.sessionTypeId ?? null;
  const extraIds = findExtras(
    catalog.extras,
    lineValue(text, EXTRAS_LINE),
    sessionTypeId
  );

  if (sessionTypeId === null && extraIds.length === 0) {
    return null;
  }

  return { sessionTypeId, packageId: pkg?.id ?? null, extraIds };
};

/**
 * What the recognised choice adds to the card's current one, or null when
 * it adds nothing (so the suggestion is not shown).
 */
export const suggestionFor = (
  current: CardCatalogChoice,
  recognised: CardCatalogChoice | null
): CardCatalogChoice | null => {
  if (!recognised) {
    return null;
  }

  // A card that already has its own choice is never overwritten.
  if (
    current.sessionTypeId !== null &&
    current.sessionTypeId !== recognised.sessionTypeId
  ) {
    return null;
  }

  const merged: CardCatalogChoice = {
    sessionTypeId: recognised.sessionTypeId,
    packageId: current.packageId ?? recognised.packageId,
    extraIds: [...new Set([...current.extraIds, ...recognised.extraIds])],
  };
  const adds =
    merged.sessionTypeId !== current.sessionTypeId ||
    merged.packageId !== current.packageId ||
    merged.extraIds.length !== current.extraIds.length;

  return adds ? merged : null;
};
