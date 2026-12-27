// Entregas (docs/plan-entrega.md): the final photos of a card. Pure rules,
// shared by the server, the pages and the tests.

/** Decimal gigabytes, as Cloudflare bills them. */
export const GB = 1_000_000_000;

/** Storage in the $19 plan, and during the free trial. */
export const PLAN_STORAGE_GB = 100;
export const TRIAL_STORAGE_GB = 5;

export const MAX_DELIVERY_PHOTOS = 1000;
export const MAX_DELIVERY_PHOTO_BYTES = 80 * 1024 * 1024;

export const DELIVERY_DAYS = [30, 90, 365] as const;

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
