import "server-only";

import type { createAdminClient } from "@repo/database/admin";
import { env } from "@/env";
import { bookingFormUrl } from "./booking-share";
import { tagCatalog } from "./crm";

// What the Campañas pages show around a campaign. Read with the admin
// client after the page checked campaigns.manage (a campaign manager picks
// stages and tags even without seeing the boards); scoped to the studio.

type Admin = ReturnType<typeof createAdminClient>;

export interface CampaignOptions {
  readonly bookingUrl: string | null;
  readonly sessionTypes: readonly { id: number; name: string }[];
  /** «Sesiones · Entregado», in board and stage order. */
  readonly stages: readonly { id: number; label: string }[];
  readonly tags: readonly string[];
}

export const loadCampaignOptions = async (
  admin: Admin,
  studioId: number
): Promise<CampaignOptions> => {
  const [boards, types, tags, form] = await Promise.all([
    admin
      .from("boards")
      .select("name, created_at, stages:board_stages(id, name, position)")
      .eq("studio_id", studioId)
      .order("created_at"),
    admin
      .from("session_types")
      .select("id, name")
      .eq("studio_id", studioId)
      .is("archived_at", null)
      .order("position"),
    admin
      .from("client_tags")
      .select("name")
      .eq("studio_id", studioId)
      .limit(5000),
    admin
      .from("booking_forms")
      .select("slug")
      .eq("studio_id", studioId)
      .maybeSingle(),
  ]);

  return {
    stages: (boards.data ?? []).flatMap((board) =>
      [...board.stages]
        .sort((a, b) => a.position - b.position)
        .map((stage) => ({
          id: stage.id,
          label: `${board.name} · ${stage.name}`,
        }))
    ),
    sessionTypes: types.data ?? [],
    tags: tagCatalog((tags.data ?? []).map((row) => row.name)).map(
      (tag) => tag.name
    ),
    bookingUrl:
      form.data?.slug && env.NEXT_PUBLIC_APP_URL
        ? bookingFormUrl(env.NEXT_PUBLIC_APP_URL, form.data.slug)
        : null,
  };
};

export interface SendStats {
  readonly failed: number;
  readonly pending: number;
  readonly sent: number;
  readonly skipped: number;
}

const STATUSES = ["sent", "failed", "pending", "skipped"] as const;

/** How many emails of each campaign went, failed, wait or were skipped. */
export const loadSendStats = async (
  admin: Admin,
  campaignIds: readonly number[]
): Promise<Map<number, SendStats>> => {
  const counts = await Promise.all(
    campaignIds.flatMap((id) =>
      STATUSES.map(async (status) => {
        const { count } = await admin
          .from("email_campaign_sends")
          .select("id", { count: "exact", head: true })
          .eq("campaign_id", id)
          .eq("status", status);
        return { id, status, count: count ?? 0 };
      })
    )
  );
  const stats = new Map<number, SendStats>();

  for (const id of campaignIds) {
    const of = (status: (typeof STATUSES)[number]) =>
      counts.find((entry) => entry.id === id && entry.status === status)
        ?.count ?? 0;
    stats.set(id, {
      sent: of("sent"),
      failed: of("failed"),
      pending: of("pending"),
      skipped: of("skipped"),
    });
  }

  return stats;
};
