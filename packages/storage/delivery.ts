/**
 * Object keys of a delivery photo in R2 (the galleries' bucket): the
 * untouched original, a copy for the screen and a thumbnail. The same layout
 * is built in SQL by private.delivery_photos_queue_deletion(); change both
 * together.
 */
export const deliveryPhotoKeys = (photo: {
  readonly deliveryId: number;
  readonly id: number;
  readonly studioId: number;
}) => {
  const prefix = `entregas/${photo.studioId}/${photo.deliveryId}/${photo.id}`;

  return {
    original: `${prefix}.jpg`,
    preview: `${prefix}_p.jpg`,
    thumbnail: `${prefix}_t.jpg`,
  } as const;
};

const UNSAFE_ASCII = /[^\x20-\x7e]|["\\%]/g;
/** Half of an emoji: encodeURIComponent throws on it. */
const LONE_SURROGATE = /\p{Surrogate}/gu;
const RFC5987_EXTRA = /['()*]/g;

/**
 * Content-Disposition that saves a file under its own name: a plain ASCII
 * name for old browsers and the real one (accents, ñ) for the rest.
 */
export const attachmentDisposition = (fileName: string) => {
  const ascii = fileName
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(UNSAFE_ASCII, "_");
  const encoded = encodeURIComponent(
    fileName.replace(LONE_SURROGATE, "_")
  ).replace(
    RFC5987_EXTRA,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  );

  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
};
