import "server-only";

import { createAdminClient } from "@repo/database/admin";
import { log } from "@repo/observability/log";
import { cache } from "react";
import {
  type AnnouncementPlacement,
  visibleAnnouncements,
} from "./announcements";

/**
 * The platform announcements for one client page (gallery or booking form)
 * of one studio. Service role: the table is invisible to everyone else, and
 * it only holds what Uphotox wrote. A failure shows no bar, never an error.
 */
export const loadAnnouncements = cache(
  async (placement: AnnouncementPlacement, studioId: number) => {
    const { data, error } = await createAdminClient()
      .from("platform_announcements")
      .select(
        "id, enabled, message, link_url, link_label, placements, studio_ids, starts_at, ends_at"
      )
      .eq("enabled", true)
      .contains("placements", [placement]);

    if (error) {
      log.error("Announcements: could not load", { placement, error });
      return [];
    }

    return visibleAnnouncements(data ?? [], { placement, studioId });
  }
);
