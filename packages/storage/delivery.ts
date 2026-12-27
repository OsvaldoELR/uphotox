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
