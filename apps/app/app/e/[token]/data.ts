import "server-only";

import { createAdminClient } from "@repo/database/admin";
import { isStorageConfigured, signedGetUrls } from "@repo/storage";
import { deliveryPhotoKeys } from "@repo/storage/delivery";
import { cache } from "react";
import { type StudioBrand, studioBrand } from "@/lib/brand-assets";
import { safeTimeZone } from "@/lib/dates";
import { type DeliveryState, MAX_DELIVERY_PHOTOS } from "@/lib/delivery";
import { deliveryByToken } from "@/lib/delivery-link";
import { baseName, compareFileNames } from "@/lib/gallery";
import { whatsappUrl } from "@/lib/whatsapp";

export interface DeliveredPhoto {
  readonly bytes: number;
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
  readonly expiresAt: string | null;
  readonly photos: DeliveredPhoto[];
  readonly state: DeliveryState | "paused";
  readonly studioName: string;
  readonly timeZone: string;
  readonly token: string;
  readonly whatsappUrl: string | null;
}

const loadPhotos = async (studioId: number, deliveryId: number) => {
  const { data } = await createAdminClient()
    .from("delivery_photos")
    .select("id, file_name, bytes, width, height")
    .eq("delivery_id", deliveryId)
    .eq("studio_id", studioId)
    .not("uploaded_at", "is", null)
    .limit(MAX_DELIVERY_PHOTOS);
  const rows = [...(data ?? [])].sort((a, b) =>
    compareFileNames(a.file_name, b.file_name)
  );
  const urls = await signedGetUrls(
    rows.flatMap((row) => {
      const keys = deliveryPhotoKeys({ studioId, deliveryId, id: row.id });
      return [keys.thumbnail, keys.preview];
    })
  );

  return rows.map((row, index) => ({
    id: row.id,
    name: baseName(row.file_name),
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

    return {
      token,
      state,
      cardTitle: card.title,
      studioName: studio.name,
      brand: studioBrand(studio),
      expiresAt: delivery.expires_at,
      timeZone: safeTimeZone(studio.timezone),
      photos:
        state === "open" && isStorageConfigured()
          ? await loadPhotos(delivery.studio_id, delivery.id)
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
