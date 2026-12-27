import "server-only";

import { createAdminClient } from "@repo/database/admin";
import { log } from "@repo/observability/log";
import { storageLimit } from "./delivery";

type Admin = ReturnType<typeof createAdminClient>;

export interface StudioStorage {
  readonly limit: number;
  readonly used: number;
}

/**
 * What a studio keeps in its deliveries and how much it may. Read with the
 * service role (a member limited to assigned cards would only add up their
 * own): call it after checking the member's permission, with their studio.
 */
export const loadStudioStorage = async (
  studioId: number
): Promise<StudioStorage | null> => {
  const admin = createAdminClient();
  const [{ data: studio }, { data: used, error }] = await Promise.all([
    admin
      .from("studios")
      .select("billing_status, storage_extra_gb")
      .eq("id", studioId)
      .maybeSingle(),
    admin.rpc("delivery_storage_used", { target_studio: studioId }),
  ]);

  if (!studio || error) {
    log.error("Could not read the studio's storage", {
      error: error?.message ?? "studio not found",
    });
    return null;
  }

  return { limit: storageLimit(studio), used: Number(used) };
};

const DAY_MS = 86_400_000;
const CHUNK = 200;

/**
 * Daily (/api/cron/purge): drops photos whose upload never finished after a
 * day, so they stop counting as storage. Their trigger queues the files;
 * the caller empties the queue.
 */
export const dropUnfinishedDeliveryUploads = async (
  admin: Admin,
  now = new Date()
) => {
  const before = new Date(now.getTime() - DAY_MS).toISOString();
  let dropped = 0;

  for (;;) {
    const { data, error } = await admin
      .from("delivery_photos")
      .select("id")
      .is("uploaded_at", null)
      .lt("created_at", before)
      .order("id")
      .limit(CHUNK);

    if (error) {
      throw new Error(`Could not read unfinished uploads: ${error.message}`);
    }

    if (data.length === 0) {
      return dropped;
    }

    const { error: deleteError } = await admin
      .from("delivery_photos")
      .delete()
      .in(
        "id",
        data.map((row) => row.id)
      )
      .is("uploaded_at", null);

    if (deleteError) {
      throw new Error(
        `Could not delete unfinished uploads: ${deleteError.message}`
      );
    }

    dropped += data.length;

    if (data.length < CHUNK) {
      return dropped;
    }
  }
};
