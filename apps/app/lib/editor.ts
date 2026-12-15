/**
 * Pure rules of the Editor module (background clean-up of the photos the
 * client picked), tested in __tests__/editor.test.ts.
 */

import { baseName, isJpegName } from "./gallery";

export type EditStatus =
  | "uploading"
  | "queued"
  | "processing"
  | "done"
  | "failed";

export type ReviewStatus = "pending" | "approved" | "discarded";

/** «fondo»: backdrop and floor (people original); «completa»: all but faces. */
export type EditMode = "fondo" | "completa";
export type EditModel = "gpt" | "nbpro";
/** 1 one model, 2 both and the reviewer keeps the best, 3 plus a second pass. */
export type EditLevel = 1 | 2 | 3;

export interface EditChoice {
  readonly level: EditLevel;
  readonly mode: EditMode;
  /** Used with level 1. */
  readonly model: EditModel;
}

export const EDIT_MODES: readonly EditMode[] = ["fondo", "completa"];
export const EDIT_MODELS: readonly EditModel[] = ["gpt", "nbpro"];
export const EDIT_LEVELS: readonly EditLevel[] = [1, 2, 3];

export const EDIT_MODE_LABELS: Record<EditMode, string> = {
  fondo: "Solo fondo",
  completa: "Edición completa",
};

export const EDIT_MODE_HINTS: Record<EditMode, string> = {
  fondo: "Fondo y suelo. Las personas se quedan tal cual.",
  completa:
    "Todo menos las caras: piel, ropa, pelo, decoración y fondo. Las caras siempre son las originales.",
};

export const EDIT_MODEL_LABELS: Record<EditModel, string> = {
  gpt: "GPT Image 2",
  nbpro: "Nano Banana Pro",
};

export const EDIT_MODEL_HINTS: Record<EditModel, string> = {
  gpt: "Ganó la votación a ciegas del estudio para los fondos.",
  nbpro: "La más nítida para la edición completa (fotos de 17 MP).",
};

export const EDIT_LEVEL_LABELS: Record<EditLevel, string> = {
  1: "Un modelo",
  2: "Los dos modelos: se queda el mejor",
  3: "Perfeccionista: los dos y una segunda pasada",
};

export const DEFAULT_CHOICE: EditChoice = {
  mode: "fondo",
  level: 1,
  model: "gpt",
};

// Measured per photo: the model plus analysis and review. A model that has
// to repeat (it moved the framing) costs that call again.
const MODEL_COST: Record<EditMode, Record<EditModel, number>> = {
  fondo: { gpt: 0.19, nbpro: 0.15 },
  completa: { gpt: 0.5, nbpro: 0.26 },
};

/** About what one photo costs with this choice (level 3: the dearer model's second pass). */
export const estimatedCost = ({ level, mode, model }: EditChoice) => {
  const costs = MODEL_COST[mode];

  if (level === 1) {
    return costs[model];
  }

  const both = costs.gpt + costs.nbpro;
  return level === 2 ? both : both + Math.max(costs.gpt, costs.nbpro);
};

const LEVEL_TAGS: Record<EditLevel, string> = {
  1: "",
  2: "mejor de 2",
  3: "perfeccionista",
};

/**
 * How a photo was edited, for its card: «Edición completa · Nano Banana
 * Pro», «Solo fondo · mejor de 2: GPT Image 2».
 */
export const editLabel = (choice: EditChoice, winner: EditModel | null) => {
  const model = winner ?? (choice.level === 1 ? choice.model : null);
  const tag = LEVEL_TAGS[choice.level];
  const how = [tag, model && EDIT_MODEL_LABELS[model]]
    .filter(Boolean)
    .join(": ");

  return `${EDIT_MODE_LABELS[choice.mode]} · ${how}`;
};

/** A stored choice (database row or settings) made safe. */
export const toChoice = (stored: {
  readonly level?: number | null;
  readonly mode?: string | null;
  readonly model?: string | null;
}): EditChoice => ({
  mode: EDIT_MODES.includes(stored.mode as EditMode)
    ? (stored.mode as EditMode)
    : DEFAULT_CHOICE.mode,
  level: EDIT_LEVELS.includes(stored.level as EditLevel)
    ? (stored.level as EditLevel)
    : DEFAULT_CHOICE.level,
  model: EDIT_MODELS.includes(stored.model as EditModel)
    ? (stored.model as EditModel)
    : DEFAULT_CHOICE.model,
});

export const REVIEW_LABELS: Record<ReviewStatus, string> = {
  pending: "Sin revisar",
  approved: "Aprobada",
  discarded: "Descartada",
};

/** Longest studio note for a redo. */
export const MAX_NOTE_LENGTH = 500;

/** What the studio sees: a finished photo the reviewer flagged reads «Revisar». */
export type EditState = EditStatus | "review";

/** Largest full-size export accepted (40 MP at quality 95 is ~20 MB). */
export const MAX_ORIGINAL_BYTES = 80 * 1024 * 1024;
/** Smaller files are web copies, not full-size exports. */
export const MIN_ORIGINAL_BYTES = 512 * 1024;
/** A long edge below this is a small copy (e.g. the gallery's watermarked one). */
export const MIN_ORIGINAL_EDGE = 3000;
/** Bytes read from the start of a JPEG to find its size (EXIF can be long). */
export const JPEG_HEADER_BYTES = 512 * 1024;

export const EDIT_STATE_LABELS: Record<EditState, string> = {
  uploading: "Sin subir",
  queued: "En cola",
  processing: "Limpiando",
  done: "Lista",
  review: "Revisar",
  failed: "Falló",
};

const LONG_TEXT = 2000;

export const editState = (photo: {
  readonly needsReview: boolean;
  readonly status: EditStatus;
}): EditState =>
  photo.status === "done" && photo.needsReview ? "review" : photo.status;

/** Sent to the service and not finished yet. */
export const isInProgress = (status: EditStatus) =>
  status === "queued" || status === "processing";

const matchKey = (fileName: string) => baseName(fileName).toLowerCase();

/**
 * Pairs the dropped full-size exports with the photos the client picked, by
 * name without extension and ignoring case (DSCF7325.jpg ↔ DSCF7325.JPG).
 * Returns the pairs, the picks without a file, and the files left out: not
 * a JPG, not a pick, or a second file for the same pick.
 */
export const matchOriginals = <
  P extends { readonly fileName: string },
  F extends { readonly name: string },
>(
  picked: readonly P[],
  files: readonly F[]
) => {
  const picks = new Map(
    picked.map((photo) => [matchKey(photo.fileName), photo])
  );
  const used = new Set<string>();
  const pairs: { file: F; photo: P }[] = [];
  const notPicked: F[] = [];
  const notJpeg: F[] = [];

  for (const file of files) {
    const key = matchKey(file.name);
    const photo = picks.get(key);

    if (!isJpegName(file.name)) {
      notJpeg.push(file);
    } else if (!photo || used.has(key)) {
      notPicked.push(file);
    } else {
      used.add(key);
      pairs.push({ file, photo });
    }
  }

  return {
    pairs,
    missing: picked.filter((photo) => !used.has(matchKey(photo.fileName))),
    notPicked,
    notJpeg,
  };
};

/** status.json written by the Cloudflare service next to each photo. */
export interface EngineStatus {
  readonly at?: string;
  readonly cost?: number;
  readonly error?: string;
  readonly info?: {
    readonly chosen?: string;
    readonly costs?: { readonly total?: number };
    readonly needsReview?: boolean;
    readonly review?: { readonly comment?: string; readonly score?: number };
  };
  readonly state?: string;
}

export type EditUpdate =
  | { readonly status: "queued" }
  | { readonly status: "processing" }
  | {
      readonly comment: string | null;
      readonly cost: number;
      readonly finishedAt: string;
      readonly needsReview: boolean;
      readonly score: number | null;
      readonly status: "done";
      /** Model whose result was kept. */
      readonly winner: EditModel | null;
    }
  | {
      readonly cost: number;
      readonly error: string;
      readonly finishedAt: string;
      readonly status: "failed";
    };

const money = (value: unknown) => {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0
    ? Math.round(amount * 10_000) / 10_000
    : 0;
};

const score = (value: unknown) => {
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 && number <= 10
    ? number
    : null;
};

const text = (value: unknown) =>
  typeof value === "string" && value.trim()
    ? value.trim().slice(0, LONG_TEXT)
    : null;

/** The service's status as a row update, or null when it says nothing new. */
export const statusUpdate = (
  status: EngineStatus,
  now: Date = new Date()
): EditUpdate | null => {
  const finishedAt = status.at ?? now.toISOString();

  switch (status.state) {
    case "queued":
    case "processing":
      return { status: status.state };
    case "done":
      return {
        status: "done",
        score: score(status.info?.review?.score),
        needsReview: Boolean(status.info?.needsReview),
        comment: text(status.info?.review?.comment),
        cost: money(status.info?.costs?.total),
        finishedAt,
        winner: EDIT_MODELS.includes(status.info?.chosen as EditModel)
          ? (status.info?.chosen as EditModel)
          : null,
      };
    case "failed":
      return {
        status: "failed",
        error: text(status.error) ?? "El servicio no pudo limpiar la foto.",
        cost: money(status.cost),
        finishedAt,
      };
    default:
      return null;
  }
};

/** Start of the current month (UTC), for the month's consumption. */
export const monthStart = (now: Date = new Date()) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();

export const formatCost = (amount: number) => `$${amount.toFixed(2)}`;

const SOI = 0xd8;
const MARKER = 0xff;
const FRAME_MARKERS = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);
const STANDALONE_MARKERS = new Set([
  0x01, 0xd0, 0xd1, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7,
]);

const word = (bytes: Uint8Array, at: number) =>
  (bytes[at] ?? 0) * 256 + (bytes[at + 1] ?? 0);

/**
 * Width and height of a JPEG from its first bytes (the frame header), or
 * null when they are not there. Cheap: no decoding.
 */
export const jpegSize = (bytes: Uint8Array) => {
  if (bytes[0] !== MARKER || bytes[1] !== SOI) {
    return null;
  }

  let offset = 2;

  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== MARKER) {
      return null;
    }

    const marker = bytes[offset + 1] ?? 0;

    if (marker === MARKER) {
      offset += 1;
    } else if (STANDALONE_MARKERS.has(marker)) {
      offset += 2;
    } else if (FRAME_MARKERS.has(marker)) {
      return {
        height: word(bytes, offset + 5),
        width: word(bytes, offset + 7),
      };
    } else {
      offset += 2 + word(bytes, offset + 2);
    }
  }

  return null;
};

/**
 * Name of a cleaned photo when downloaded next to the original in the
 * session folder: DSCF7325.jpg → DSCF7325-fondo.jpg.
 */
export const downloadName = (fileName: string) =>
  `${baseName(fileName)}-fondo.jpg`;

/** Share of the monthly limit at which the studio is warned. */
export const LIMIT_WARNING = 0.8;

const toAmount = (value: number | string | null | undefined) =>
  value === null || value === undefined ? null : Number(value);

/**
 * The monthly limit that applies: the lower of the studio's own
 * (Ajustes → Editor) and the cap the platform set. `byPlatform` says the
 * studio cannot raise it itself.
 */
export const spendingLimit = (
  studioLimit: number | string | null | undefined,
  platformLimit: number | string | null | undefined
) => {
  const own = toAmount(studioLimit);
  const cap = toAmount(platformLimit);

  if (cap === null || (own !== null && own <= cap)) {
    return { limit: own, byPlatform: false };
  }

  return { limit: cap, byPlatform: true };
};

/** Error when a send would pass the limit. */
export const limitReachedMessage = (limit: number, byPlatform: boolean) =>
  byPlatform
    ? `Llegaste al tope de IA de tu plan este mes (${formatCost(limit)}). Habla con Uphotox para ampliarlo.`
    : `Llegaste al límite de gasto de este mes (${formatCost(limit)}). Súbelo en Ajustes → Editor para seguir.`;

/**
 * Where the month's consumption stands against the optional limit: no new
 * photos once it is reached, a warning from 80 %.
 */
export const limitState = (used: number, limit: number | null) => {
  if (limit === null) {
    return { reached: false, warning: false, left: null };
  }

  return {
    reached: used >= limit,
    warning: used >= limit * LIMIT_WARNING,
    left: Math.max(0, limit - used),
  };
};

/**
 * How many photos (their estimated costs, in order) may start against the
 * month's limit, given what is already `committed` (spent plus the estimate
 * of photos still queued or in progress). Like `limitState`, a photo starts
 * while the total so far is below the limit, so the last one may pass it a
 * little; nothing starts once it is reached. No limit = all of them.
 */
export const photosWithinLimit = (
  limit: number | null,
  committed: number,
  costs: readonly number[]
) => {
  if (limit === null) {
    return costs.length;
  }

  let total = committed;
  let count = 0;

  for (const cost of costs) {
    if (total >= limit) {
      break;
    }

    total += cost;
    count += 1;
  }

  return count;
};

const DAY_MS = 86_400_000;
/** Registered photos whose upload never finished are dropped after this. */
export const ABANDONED_UPLOAD_DAYS = 2;

/**
 * Whether the daily clean-up deletes an Editor photo (row and files): its
 * keep days are over since it finished, or its upload was abandoned. Never
 * one the service is working on.
 */
export const isExpiredEditPhoto = (
  photo: {
    readonly createdAt: string;
    readonly finishedAt: string | null;
    readonly keepDays: number;
    readonly status: string;
  },
  now: Date = new Date()
) => {
  if (photo.status === "queued" || photo.status === "processing") {
    return false;
  }

  if (photo.status === "uploading") {
    return (
      now.getTime() - new Date(photo.createdAt).getTime() >
      ABANDONED_UPLOAD_DAYS * DAY_MS
    );
  }

  const since = new Date(photo.finishedAt ?? photo.createdAt).getTime();
  return now.getTime() - since > photo.keepDays * DAY_MS;
};
