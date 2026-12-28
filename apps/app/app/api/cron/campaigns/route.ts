import { createAdminClient } from "@repo/database/admin";
import { log } from "@repo/observability/log";
import { env } from "@/env";
import { hasBearer } from "@/lib/bearer";
import {
  campaignsCanSend,
  processPending,
  queueAutomations,
} from "@/lib/campaign-send";
import { dailyReaches } from "@/lib/daily-reach";
import { dayKey, safeTimeZone } from "@/lib/dates";
import { sendDeliveryReminders } from "@/lib/delivery-notify";
import { sendDepositReminders } from "@/lib/payment-notify";
import { moduleAvailable } from "@/lib/permissions";
import { sendDueTips } from "@/lib/tips-data";

export const maxDuration = 300;

/**
 * Daily (vercel.json): for each studio with Marketing on, queues what its
 * automations pick today (birthdays, due dates, days after a stage): emails
 * while its email channel is on, and tasks. Then sends everything queued,
 * including one-off emails that hit the Resend limit yesterday. Then the
 * reminders of final photos not downloaded whose link closes soon
 * (lib/delivery-notify.tsx) and of booking deposits not paid while their
 * time is held (lib/payment-notify.tsx). Last, Uphotox's own onboarding tip of the day to each new studio (lib/tips-data.tsx; at
 * 14:00 UTC they arrive in the morning in the Americas). Public route
 * (proxy.ts): Vercel sends CRON_SECRET as a Bearer token.
 */
export const GET = async (request: Request) => {
  if (!hasBearer(request, env.CRON_SECRET)) {
    return new Response("No autorizado", { status: 401 });
  }

  const canSend = campaignsCanSend();
  const admin = createAdminClient();
  const { data: studios, error } = await admin
    .from("studios")
    .select(
      "id, name, owner_id, timezone, modules, suspended_at, billing_status, trial_ends_at, current_period_end, email_campaigns_enabled, postal_address, owner:profiles!studios_owner_id_fkey(email)"
    )
    .contains("modules", ["campaigns"])
    .is("suspended_at", null);

  if (error) {
    log.error("Campaigns: could not read studios", { error: error.message });
    return new Response(error.message, { status: 500 });
  }

  // Every studio, except in the browser tests (lib/daily-reach.ts).
  const reached = studios.filter((studio) => dailyReaches(studio.owner?.email));
  const now = new Date();
  let emails = 0;
  let tasks = 0;

  for (const studio of reached) {
    if (!moduleAvailable(studio, "campaigns")) {
      continue;
    }

    const timeZone = safeTimeZone(studio.timezone);

    try {
      const queued = await queueAutomations(
        admin,
        {
          id: studio.id,
          name: studio.name,
          ownerId: studio.owner_id,
          timeZone,
          emailOn:
            canSend &&
            studio.email_campaigns_enabled &&
            Boolean(studio.postal_address),
        },
        dayKey(now, timeZone)
      );
      emails += queued.emails;
      tasks += queued.tasks;
    } catch (queueError) {
      log.error("Campaigns: could not queue automations", {
        studioId: studio.id,
        error: String(queueError),
      });
    }
  }

  const result = canSend
    ? await processPending(admin, {
        limit: 5000,
        studioIds: env.RESEND_BASE_URL
          ? reached.map((studio) => studio.id)
          : undefined,
      })
    : { skipped: "email not configured" };
  const deliveryReminders = await sendDeliveryReminders(admin, now).catch(
    (reminderError) => {
      log.error("Deliveries: reminders failed", {
        error: String(reminderError),
      });
      return "failed";
    }
  );
  const depositReminders = await sendDepositReminders(admin, now).catch(
    (reminderError) => {
      log.error("Payments: deposit reminders failed", {
        error: String(reminderError),
      });
      return "failed";
    }
  );
  const tips = await sendDueTips(admin, { now: now.getTime() }).catch(
    (tipsError) => {
      log.error("Tips: daily run failed", { error: String(tipsError) });
      return "failed";
    }
  );
  log.info("Campaigns: daily run", {
    emails,
    tasks,
    deliveryReminders,
    depositReminders,
    tips,
    ...result,
  });
  return Response.json({
    emails,
    tasks,
    deliveryReminders,
    depositReminders,
    tips,
    ...result,
  });
};
