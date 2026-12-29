import "server-only";

import { createAdminClient } from "@repo/database/admin";
import { log } from "@repo/observability/log";
import { cache } from "react";
import { DELIVERY_GRACE_DAYS, storageLimit } from "./delivery";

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

/** The same for screens: read once, for the menu and the page. */
export const studioStorage = cache(loadStudioStorage);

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

/** Deliveries per run, so one run stays well inside the function's time. */
const MAX_DELIVERIES = 100;

/**
 * Daily (/api/cron/purge): removes the files of deliveries whose link closed
 * DELIVERY_GRACE_DAYS ago. `purge_delivery_photos` marks each one and queues
 * its files in one transaction, checking the date again, so a delivery sent
 * or extended meanwhile is left alone. The rows stay as history.
 */
export const purgeDeliveries = async (admin: Admin, now = new Date()) => {
  const cutoff = new Date(now.getTime() - DELIVERY_GRACE_DAYS * DAY_MS);
  const { data, error } = await admin
    .from("deliveries")
    .select("id")
    .eq("status", "sent")
    .is("purged_at", null)
    .lte("expires_at", cutoff.toISOString())
    .order("id")
    .limit(MAX_DELIVERIES);

  if (error) {
    throw new Error(`Could not read deliveries to purge: ${error.message}`);
  }

  let purged = 0;

  for (const delivery of data) {
    const { data: queued, error: purgeError } = await admin.rpc(
      "purge_delivery_photos",
      { target: delivery.id, keep_days: DELIVERY_GRACE_DAYS }
    );

    if (purgeError) {
      throw new Error(`Could not purge delivery: ${purgeError.message}`);
    }

    if (queued !== null) {
      purged += 1;
    }
  }

  return purged;
};
