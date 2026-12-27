import { createAdminClient } from "@repo/database/admin";
import { isStorageConfigured, signedDownloadUrl } from "@repo/storage";
import { deliveryPhotoKeys } from "@repo/storage/delivery";
import { NextResponse } from "next/server";
import { deliveryByToken } from "@/lib/delivery-link";
import { isStudioMember } from "@/lib/delivery-visitor";

const PHOTO_ID = /^\d{1,15}$/;

interface DownloadContext {
  readonly params: Promise<{ photoId: string; token: string }>;
}

/** Marks the first download, once, in the delivery and the card's history. */
const recordDownload = async (delivery: {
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

/**
 * Downloads one original, under its own file name: checks the token and
 * sends the browser to a short-lived R2 link. A closed or unknown delivery
 * goes to its page, which says what happened.
 */
export const GET = async (request: Request, { params }: DownloadContext) => {
  const { photoId, token } = await params;
  const page = new URL(`/e/${encodeURIComponent(token)}`, request.url);
  const delivery = await deliveryByToken(token);

  if (
    !(
      delivery?.state === "open" &&
      PHOTO_ID.test(photoId) &&
      isStorageConfigured()
    )
  ) {
    return NextResponse.redirect(page);
  }

  const { data: photo } = await createAdminClient()
    .from("delivery_photos")
    .select("id, file_name")
    .eq("id", Number(photoId))
    .eq("delivery_id", delivery.id)
    .eq("studio_id", delivery.studio_id)
    .not("uploaded_at", "is", null)
    .maybeSingle();

  if (!photo) {
    return NextResponse.redirect(page);
  }

  const { original } = deliveryPhotoKeys({
    studioId: delivery.studio_id,
    deliveryId: delivery.id,
    id: photo.id,
  });
  const [url] = await Promise.all([
    signedDownloadUrl(original, photo.file_name),
    recordDownload(delivery),
  ]);

  return NextResponse.redirect(url, {
    headers: { "cache-control": "no-store" },
  });
};
