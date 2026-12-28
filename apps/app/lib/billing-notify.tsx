import "server-only";

import type { createAdminClient } from "@repo/database/admin";
import { TrialNoticeTemplate } from "@repo/email/templates/trial-notice";
import { log } from "@repo/observability/log";
import { env } from "@/env";
import { priceText, trialNoticeDue } from "./billing";
import { dailyReaches } from "./daily-reach";
import { formatInZone, safeTimeZone } from "./dates";
import { sendEmail } from "./email";

type Admin = ReturnType<typeof createAdminClient>;

const DAY: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" };

/**
 * Daily: the trial emails to each owner, «termina el …» two days before and
 * «terminó» after (each once: studios.billing_notice remembers it).
 */
export const sendTrialNotices = async (admin: Admin, now = Date.now()) => {
  const { data, error } = await admin
    .from("studios")
    .select(
      "id, name, timezone, billing_status, trial_ends_at, current_period_end, billing_notice, owner:profiles!studios_owner_id_fkey(email)"
    )
    .eq("billing_status", "trialing")
    .is("suspended_at", null);

  if (error) {
    log.error("Billing: could not read trials", { error: error.message });
    return 0;
  }

  let sent = 0;

  for (const studio of data) {
    const due = trialNoticeDue(studio, now);
    const email = studio.owner?.email;

    if (!(due && email && studio.trial_ends_at && dailyReaches(email))) {
      continue;
    }

    const result = await sendEmail({
      to: email,
      fromName: "Uphotox",
      subject:
        due === "ending"
          ? "Tu prueba gratis de Uphotox está por terminar"
          : "Tu prueba gratis de Uphotox terminó",
      idempotencyKey: `trial-${due}/${studio.id}/${studio.trial_ends_at}`,
      react: (
        <TrialNoticeTemplate
          endsOn={formatInZone(
            studio.trial_ends_at,
            safeTimeZone(studio.timezone),
            DAY
          )}
          kind={due}
          planUrl={`${env.NEXT_PUBLIC_APP_URL}/plan`}
          price={priceText("month")}
          studioName={studio.name}
        />
      ),
    });

    if (result.status === "failed") {
      log.warn("Billing: trial email failed", {
        studioId: studio.id,
        message: result.message,
      });
      continue;
    }

    if (result.status === "sent") {
      sent += 1;
    }

    await admin
      .from("studios")
      .update({ billing_notice: due })
      .eq("id", studio.id);
  }

  return sent;
};
