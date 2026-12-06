import { createAdminClient } from "@repo/database/admin";
import { log } from "@repo/observability/log";
import { env } from "@/env";
import {
  campaignsCanSend,
  processPending,
  queueAutomations,
} from "@/lib/campaign-send";
import { dayKey, safeTimeZone } from "@/lib/dates";
import { moduleAvailable } from "@/lib/permissions";

export const maxDuration = 300;

/**
 * Daily (vercel.json): queues what each studio's automatic campaigns pick
 * today (birthdays, due dates, days after a stage) and sends everything
 * queued, including one-off campaigns that hit the Resend limit yesterday.
 * Public route (proxy.ts): Vercel sends CRON_SECRET as a Bearer token.
 */
export const GET = async (request: Request) => {
  if (
    !env.CRON_SECRET ||
    request.headers.get("authorization") !== `Bearer ${env.CRON_SECRET}`
  ) {
    return new Response("No autorizado", { status: 401 });
  }

  if (!campaignsCanSend()) {
    return Response.json({ skipped: "email not configured" });
  }

  const admin = createAdminClient();
  const { data: studios, error } = await admin
    .from("studios")
    .select("id, timezone, modules, suspended_at")
    .eq("email_campaigns_enabled", true);

  if (error) {
    log.error("Campaigns: could not read studios", { error: error.message });
    return new Response(error.message, { status: 500 });
  }

  const now = new Date();
  let queued = 0;

  for (const studio of studios) {
    if (!moduleAvailable(studio, "campaigns")) {
      continue;
    }

    const timeZone = safeTimeZone(studio.timezone);

    try {
      queued += await queueAutomations(
        admin,
        { id: studio.id, timeZone },
        dayKey(now, timeZone)
      );
    } catch (queueError) {
      log.error("Campaigns: could not queue automations", {
        studioId: studio.id,
        error: String(queueError),
      });
    }
  }

  const result = await processPending(admin, { limit: 5000 });
  log.info("Campaigns: daily run", { queued, ...result });
  return Response.json({ queued, ...result });
};
