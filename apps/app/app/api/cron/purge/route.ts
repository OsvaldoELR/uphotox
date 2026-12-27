import { createAdminClient } from "@repo/database/admin";
import { log } from "@repo/observability/log";
import { isStorageConfigured } from "@repo/storage";
import { flushStorageDeletions } from "@repo/storage/cleanup";
import { env } from "@/env";
import { hasBearer } from "@/lib/bearer";
import { sendTrialNotices } from "@/lib/billing-notify";
import {
  dropUnfinishedDeliveryUploads,
  purgeDeliveries,
} from "@/lib/delivery-data";
import { isExpiredEditPhoto } from "@/lib/editor";
import { purgeGalleries } from "@/lib/gallery-purge";

/**
 * Daily (vercel.json): sends the trial emails of Uphotox's subscription
 * (lib/billing-notify.tsx), removes the photos of galleries whose 60 days
 * are over and abandoned gallery uploads (lib/gallery-purge.ts), the
 * photos of deliveries whose link closed a week ago and their abandoned
 * uploads (lib/delivery-data.ts), then
 * deletes the Editor photos whose keep days are over (Ajustes → Editor) or
 * whose upload was abandoned. All of them queue their R2 files in
 * storage_deletions, which is emptied here too. Public route (proxy.ts): Vercel sends CRON_SECRET as a Bearer
 * token.
 */

const PAGE = 1000;
const DELETE_CHUNK = 200;

export const GET = async (request: Request) => {
  if (!hasBearer(request, env.CRON_SECRET)) {
    return new Response("No autorizado", { status: 401 });
  }

  const admin = createAdminClient();
  const trialEmails = await sendTrialNotices(admin);

  if (!isStorageConfigured()) {
    return Response.json({ trialEmails, skipped: "storage not configured" });
  }

  const now = new Date();
  // A failure here is logged and retried tomorrow; the rest still runs.
  const galleries = await purgeGalleries(admin, now).catch((error) => {
    log.error("Purge: galleries failed", { error: String(error) });
    return null;
  });

  const deliveries = await purgeDeliveries(admin, now).catch((error) => {
    log.error("Purge: expired deliveries failed", { error: String(error) });
    return null;
  });
  const deliveryUploads = await dropUnfinishedDeliveryUploads(admin, now).catch(
    (error) => {
      log.error("Purge: deliveries failed", { error: String(error) });
      return null;
    }
  );

  const expired: number[] = [];

  for (let from = 0; ; from += PAGE) {
    const { data, error } = await admin
      .from("edit_photos")
      .select(
        "id, status, created_at, finished_at, studio:studios(editor_keep_days)"
      )
      .order("id")
      .range(from, from + PAGE - 1);

    if (error) {
      log.error("Purge: could not read edit photos", { error: error.message });
      return new Response(error.message, { status: 500 });
    }

    for (const row of data) {
      const old = isExpiredEditPhoto(
        {
          status: row.status,
          createdAt: row.created_at,
          finishedAt: row.finished_at,
          keepDays: row.studio?.editor_keep_days ?? 30,
        },
        now
      );

      if (old) {
        expired.push(row.id);
      }
    }

    if (data.length < PAGE) {
      break;
    }
  }

  for (let index = 0; index < expired.length; index += DELETE_CHUNK) {
    const { error } = await admin
      .from("edit_photos")
      .delete()
      .in("id", expired.slice(index, index + DELETE_CHUNK));

    if (error) {
      log.error("Purge: could not delete edit photos", {
        error: error.message,
      });
      return new Response(error.message, { status: 500 });
    }
  }

  const flushed = await flushStorageDeletions();
  log.info("Purge done", {
    galleries: galleries?.galleries ?? "failed",
    editPhotos: expired.length,
    objects: flushed,
  });
  return Response.json({
    trialEmails,
    galleries,
    deliveries,
    deliveryUploads,
    editPhotos: expired.length,
    objects: flushed,
  });
};
