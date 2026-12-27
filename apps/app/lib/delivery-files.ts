import "server-only";

import { createAdminClient } from "@repo/database/admin";
import { env } from "@/env";
import { MAX_DELIVERY_PHOTOS } from "./delivery";
import { byFileName } from "./delivery-download";
import { isStudioMember } from "./delivery-visitor";

/** The ZIP service (services/entregas) is set up. */
export const isZipConfigured = () =>
  Boolean(env.ENTREGAS_URL && env.ENTREGAS_TOKEN);

/**
 * The delivery's uploaded photos, in the client's order. With the service
 * role: call it only after checking the delivery's token.
 */
export const loadDeliveredFiles = async (
  studioId: number,
  deliveryId: number
) => {
  const { data, error } = await createAdminClient()
    .from("delivery_photos")
    .select("id, file_name, bytes, crc32, width, height")
    .eq("delivery_id", deliveryId)
    .eq("studio_id", studioId)
    .not("uploaded_at", "is", null)
    .limit(MAX_DELIVERY_PHOTOS);

  if (error) {
    throw new Error(`Delivery photos: ${error.message}`);
  }

  return [...data].sort(byFileName);
};

/**
 * Marks the client's first download, once, in the delivery and the card's
 * history. The studio trying its own link does not count.
 */
export const recordDownload = async (delivery: {
  readonly card_id: number;
  readonly downloaded_at: string | null;
  readonly first_viewed_at: string | null;
  readonly id: number;
  readonly studio_id: number;
}) => {
  if (delivery.downloaded_at || (await isStudioMember(delivery.studio_id))) {
    return;
  }

  const admin = createAdminClient();
  const now = new Date().toISOString();
  const { data } = await admin
    .from("deliveries")
    .update({
      downloaded_at: now,
      first_viewed_at: delivery.first_viewed_at ?? now,
    })
    .eq("id", delivery.id)
    .is("downloaded_at", null)
    .select("id");

  if (data?.length) {
    await admin.from("card_events").insert({
      studio_id: delivery.studio_id,
      card_id: delivery.card_id,
      kind: "delivery_downloaded",
    });
  }
};
