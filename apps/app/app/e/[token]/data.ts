import "server-only";

import { isStorageConfigured, signedGetUrls } from "@repo/storage";
import { deliveryPhotoKeys } from "@repo/storage/delivery";
import { cache } from "react";
import { type StudioBrand, studioBrand } from "@/lib/brand-assets";
import { safeTimeZone } from "@/lib/dates";
import { type DeliveryState, sessionDateLabel } from "@/lib/delivery";
import { zipParts } from "@/lib/delivery-download";
import { isZipConfigured, loadDeliveredFiles } from "@/lib/delivery-files";
import { deliveryByToken } from "@/lib/delivery-link";
import {
  coverFocus,
  coverPhoto,
  type DeliveryThemeKey,
  deliveryTheme,
  focusPosition,
} from "@/lib/delivery-themes";
import { baseName } from "@/lib/gallery";
import { whatsappUrl } from "@/lib/whatsapp";

export interface DeliveredPhoto {
  readonly bytes: number;
  /** Its name with extension, for the file saved. */
  readonly fileName: string;
  readonly height: number;
  readonly id: number;
  readonly name: string;
  readonly previewUrl: string;
  readonly thumbnailUrl: string;
  readonly width: number;
}

export interface ClientDelivery {
  readonly brand: StudioBrand;
  readonly cardTitle: string;
  readonly cover: {
    readonly photo: DeliveredPhoto;
    /** CSS object-position. */
    readonly position: string;
  } | null;
  readonly expiresAt: string | null;
  readonly photos: DeliveredPhoto[];
  /** «14 de noviembre de 2026», or null when the card has no firm date. */
  readonly sessionDate: string | null;
  readonly state: DeliveryState | "paused";
  readonly studioName: string;
  readonly theme: DeliveryThemeKey;
  readonly timeZone: string;
  readonly token: string;
  readonly whatsappUrl: string | null;
  /** «Descargar todas»: one ZIP, or several parts. Empty = not offered. */
  readonly zips: readonly {
    readonly bytes: number;
    readonly firstPhotoId: number;
  }[];
}

const loadPhotos = async (studioId: number, deliveryId: number) => {
  const rows = await loadDeliveredFiles(studioId, deliveryId);
  const urls = await signedGetUrls(
    rows.flatMap((row) => {
      const keys = deliveryPhotoKeys({ studioId, deliveryId, id: row.id });
      return [keys.thumbnail, keys.preview];
    })
  );

  return rows.map((row, index) => ({
    id: row.id,
    name: baseName(row.file_name),
    fileName: row.file_name,
    bytes: row.bytes,
    width: row.width,
    height: row.height,
    thumbnailUrl: urls[index * 2] ?? "",
    previewUrl: urls[index * 2 + 1] ?? "",
  }));
};

/**
 * Everything the client's page needs. Photos are signed only while the link
 * is open. Cached per request (page and metadata).
 */
export const loadClientDelivery = cache(
  async (token: string): Promise<ClientDelivery | null> => {
    const delivery = await deliveryByToken(token);

    if (!delivery) {
      return null;
    }

    const { card, state, studio } = delivery;
    const clientName = card.client?.full_name;
    const photos =
      state === "open" && isStorageConfigured()
        ? await loadPhotos(delivery.studio_id, delivery.id)
        : [];
    const timeZone = safeTimeZone(studio.timezone);
    const choice = {
      photoId: delivery.cover_photo_id,
      x: delivery.cover_x,
      y: delivery.cover_y,
    };
    const cover = coverPhoto(photos, choice.photoId);

    return {
      token,
      state,
      cardTitle: card.title,
      studioName: studio.name,
      brand: studioBrand(studio),
      expiresAt: delivery.expires_at,
      timeZone,
      theme: deliveryTheme(delivery.theme, studio.delivery_theme),
      cover: cover
        ? { photo: cover, position: focusPosition(coverFocus(cover, choice)) }
        : null,
      sessionDate: sessionDateLabel(card, timeZone),
      photos,
      // One photo needs no ZIP: it has its own button.
      zips:
        isZipConfigured() && photos.length > 1
          ? zipParts(photos).map((part) => ({
              bytes: part.reduce((sum, photo) => sum + photo.bytes, 0),
              firstPhotoId: part[0]?.id ?? 0,
            }))
          : [],
      whatsappUrl: studio.whatsapp
        ? whatsappUrl(
            studio.whatsapp,
            `Hola ${studio.name}${clientName ? `, soy ${clientName}` : ""}. Te escribo por mis fotos de «${card.title}».`
          )
        : null,
    };
  }
);
