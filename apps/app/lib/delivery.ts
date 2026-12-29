// Entregas (docs/plan-entrega.md): the final photos of a card. Pure rules,
// shared by the server, the pages and the tests.

import { firmSessionAt } from "./booking-deposit";
import { formatInZone } from "./dates";

/** Decimal gigabytes, as Cloudflare bills them. */
export const GB = 1_000_000_000;

/** Storage in the $19 plan, and during the free trial. */
export const PLAN_STORAGE_GB = 100;
export const TRIAL_STORAGE_GB = 5;

export const MAX_DELIVERY_PHOTOS = 1000;
export const MAX_DELIVERY_PHOTO_BYTES = 80 * 1024 * 1024;

export const DELIVERY_DAYS = [30, 90, 365] as const;

/**
 * Days the files stay after the link expires, so the studio can still extend
 * it for a client who forgot. Then the daily job removes them.
 */
export const DELIVERY_GRACE_DAYS = 7;

/** The client is reminded when this many days are left, if they have not downloaded. */
export const DELIVERY_REMINDER_DAYS = 7;

const DAY_MS = 86_400_000;

/** draft: not sent. open: the client can download. expired: link closed. purged: files gone. */
export type DeliveryState = "draft" | "open" | "expired" | "purged";

export const DELIVERY_STATE_LABELS: Record<DeliveryState, string> = {
  draft: "Sin enviar",
  open: "Enviada",
  expired: "Enlace caducado",
  purged: "Fotos borradas",
};

export interface DeliveryDates {
  readonly expiresAt: string | null;
  readonly purgedAt: string | null;
  readonly status: string;
}

export const deliveryState = (
  delivery: DeliveryDates,
  now: Date = new Date()
): DeliveryState => {
  if (delivery.purgedAt) {
    return "purged";
  }

  if (delivery.status !== "sent") {
    return "draft";
  }

  return delivery.expiresAt && new Date(delivery.expiresAt) > now
    ? "open"
    : "expired";
};

/** When a link sent or extended now stops working. */
export const deliveryExpiry = (days: number, now: Date = new Date()) =>
  new Date(now.getTime() + days * DAY_MS).toISOString();

/** From this far, «27 dic» alone could be taken for today: the year is said. */
const FAR_DAYS = 300;

/** «27 de marzo», or «27 de diciembre de 2027» when it is a year away. */
export const deadlineLabel = (
  value: string | Date,
  timeZone: string,
  month: "long" | "short" = "long",
  now: Date = new Date()
) =>
  formatInZone(value, timeZone, {
    day: "numeric",
    month,
    ...(new Date(value).getTime() - now.getTime() > FAR_DAYS * DAY_MS
      ? { year: "numeric" }
      : {}),
  });

/**
 * «14 de noviembre de 2026» for the cover; a date to confirm, or held until
 * its deposit is paid, is no date.
 */
export const sessionDateLabel = (
  card: {
    readonly hold_until: string | null;
    readonly session_at: string | null;
    readonly session_pending: boolean;
  },
  timeZone: string
) => {
  const at = card.session_pending ? null : firmSessionAt(card);

  return at
    ? formatInZone(at, timeZone, {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;
};

/** When the files of a sent delivery leave the storage. */
export const deliveryDeleteDate = (expiresAt: string | null) =>
  expiresAt
    ? new Date(new Date(expiresAt).getTime() + DELIVERY_GRACE_DAYS * DAY_MS)
    : null;

/** Open, and the link closes within DELIVERY_REMINDER_DAYS. */
export const isDeliveryExpiringSoon = (
  delivery: DeliveryDates,
  now: Date = new Date()
) =>
  deliveryState(delivery, now) === "open" &&
  new Date(delivery.expiresAt as string).getTime() - now.getTime() <=
    DELIVERY_REMINDER_DAYS * DAY_MS;

/** True when the client should be told that the link is about to close. */
export const isReminderDue = (
  delivery: DeliveryDates & {
    readonly downloadedAt: string | null;
    readonly remindedAt: string | null;
  },
  now: Date = new Date()
) =>
  isDeliveryExpiringSoon(delivery, now) &&
  !(delivery.downloadedAt || delivery.remindedAt);

// --- Filters of the Entregas list ----------------------------------------------

export interface DeliveryListItem {
  readonly downloaded: boolean;
  /** Open, and the link closes within DELIVERY_REMINDER_DAYS. */
  readonly expiringSoon: boolean;
  /** Client and session, lowercase and without accents (searchKey). */
  readonly searchText: string;
  readonly state: DeliveryState;
}

export const DELIVERY_FILTERS = [
  { key: "all", label: "Todas" },
  { key: "draft", label: "Sin enviar" },
  { key: "open", label: "Enviadas" },
  { key: "waiting", label: "Sin descargar" },
  { key: "expiring", label: "Caducan pronto" },
  { key: "expired", label: "Caducadas" },
] as const;

export type DeliveryFilter = (typeof DELIVERY_FILTERS)[number]["key"];

export const isDeliveryFilter = (value: unknown): value is DeliveryFilter =>
  DELIVERY_FILTERS.some((filter) => filter.key === value);

export const matchesDeliveryFilter = (
  item: DeliveryListItem,
  filter: DeliveryFilter
) => {
  switch (filter) {
    case "all":
      return true;
    case "waiting":
      return item.state === "open" && !item.downloaded;
    case "expiring":
      return item.expiringSoon;
    case "expired":
      return item.state === "expired" || item.state === "purged";
    default:
      return item.state === filter;
  }
};

/** From this share of the limit the studio is warned. */
const WARN_SHARE = 0.8;

/** Bytes a studio may keep in its deliveries. */
export const storageLimit = (studio: {
  readonly billing_status: string;
  readonly storage_extra_gb: number;
}) =>
  ((studio.billing_status === "trialing" ? TRIAL_STORAGE_GB : PLAN_STORAGE_GB) +
    studio.storage_extra_gb) *
  GB;

export type StorageLevel = "ok" | "warning" | "full";

export const storageLevel = (used: number, limit: number): StorageLevel => {
  if (used >= limit) {
    return "full";
  }

  return used >= limit * WARN_SHARE ? "warning" : "ok";
};

const number = (value: number, digits: number) =>
  new Intl.NumberFormat("es-US", { maximumFractionDigits: digits }).format(
    value
  );

/** Size for people: «340 MB», «12.4 GB». */
export const formatBytes = (bytes: number) => {
  if (bytes >= GB) {
    return `${number(bytes / GB, 1)} GB`;
  }

  return `${number(Math.ceil(bytes / 1_000_000), 0)} MB`;
};

const TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;

  for (let bit = 0; bit < 8; bit += 1) {
    // biome-ignore lint/suspicious/noBitwiseOperators: CRC-32 is bitwise.
    value = value & 1 ? (value >>> 1) ^ 0xed_b8_83_20 : value >>> 1;
  }

  return value;
});

/** CRC-32 (the ZIP one) of a file's bytes. */
export const crc32 = (bytes: Uint8Array) => {
  let value = 0xff_ff_ff_ff;

  for (const byte of bytes) {
    // biome-ignore lint/suspicious/noBitwiseOperators: CRC-32 is bitwise.
    value = (value >>> 8) ^ (TABLE[(value ^ byte) & 0xff] as number);
  }

  // biome-ignore lint/suspicious/noBitwiseOperators: CRC-32 is bitwise.
  return (value ^ 0xff_ff_ff_ff) >>> 0;
};
