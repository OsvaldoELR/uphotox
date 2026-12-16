import "server-only";

import type { createAdminClient } from "@repo/database/admin";
import { log } from "@repo/observability/log";
import { GALLERY_RETENTION_DAYS, isPurgeDue } from "./gallery";

/**
 * Daily part of /api/cron/purge for the galleries module. Galleries whose
 * retention is over (GALLERY_RETENTION_DAYS after the client confirmed or
 * the link expired, `isPurgeDue`) go through the `purge_gallery_photos` RPC,
 * which marks them `purged_at` and queues their R2 files in
 * storage_deletions in one transaction (it re-checks the dates under the row
 * lock, so a gallery reopened meanwhile is left alone). The rows are kept:
 * file names, picks and book/canvas choices stay as history, and the pages
 * already show «fotos borradas». It also deletes photo rows whose upload
 * never finished (no `uploaded_at` after a day); their trigger queues the
 * files too. The caller empties the queue (flushStorageDeletions), which is
 * retry-safe.
 */

type Admin = ReturnType<typeof createAdminClient>;

const DAY_MS = 86_400_000;
const ID_CHUNK = 200;
/** Galleries per run, so one run stays well inside the function's time. */
const MAX_GALLERIES = 100;

const dueGalleries = async (admin: Admin, now: Date) => {
  const cutoff = new Date(
    now.getTime() - GALLERY_RETENTION_DAYS * DAY_MS
  ).toISOString();
  const { data, error } = await admin
    .from("galleries")
    .select("id, studio_id, status, submitted_at, expires_at, purged_at")
    .is("purged_at", null)
    .or(
      `and(status.eq.submitted,submitted_at.lte.${cutoff}),and(status.eq.open,expires_at.lte.${cutoff})`
    )
    .order("id")
    .limit(MAX_GALLERIES);

  if (error) {
    throw new Error(`Could not read galleries to purge: ${error.message}`);
  }

  // The same rule as the pages, so the query can never purge early.
  return data.filter((gallery) =>
    isPurgeDue(
      {
        status: gallery.status,
        submittedAt: gallery.submitted_at,
        expiresAt: gallery.expires_at,
        purgedAt: gallery.purged_at,
      },
      now
    )
  );
};

const dropUnfinishedUploads = async (admin: Admin, now: Date) => {
  const before = new Date(now.getTime() - DAY_MS).toISOString();
  let dropped = 0;

  for (;;) {
    const { data, error } = await admin
      .from("gallery_photos")
      .select("id")
      .is("uploaded_at", null)
      .lt("created_at", before)
      .order("id")
      .limit(ID_CHUNK);

    if (error) {
      throw new Error(`Could not read unfinished uploads: ${error.message}`);
    }

    if (data.length === 0) {
      return dropped;
    }

    const { error: deleteError } = await admin
      .from("gallery_photos")
      .delete()
      .in(
        "id",
        data.map((row) => row.id)
      );

    if (deleteError) {
      throw new Error(
        `Could not delete unfinished uploads: ${deleteError.message}`
      );
    }

    dropped += data.length;

    if (data.length < ID_CHUNK) {
      return dropped;
    }
  }
};

export const purgeGalleries = async (admin: Admin, now = new Date()) => {
  const galleries = await dueGalleries(admin, now);
  let purged = 0;
  let objects = 0;

  for (const gallery of galleries) {
    const { data, error } = await admin.rpc("purge_gallery_photos", {
      target: gallery.id,
      keep_days: GALLERY_RETENTION_DAYS,
    });

    if (error) {
      throw new Error(`Could not purge gallery: ${error.message}`);
    }

    if (data !== null) {
      purged += 1;
      objects += data;
    }
  }

  const unfinished = await dropUnfinishedUploads(admin, now);

  if (purged > 0 || unfinished > 0) {
    log.info("Galleries purged", { galleries: purged, objects, unfinished });
  }

  return { galleries: purged, objects, unfinished };
};
