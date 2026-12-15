import "server-only";

import type { createAdminClient } from "@repo/database/admin";
import type { createClient } from "@repo/database/server";
import {
  type AssistantStudio,
  DEFAULT_MONTHLY_QUESTIONS,
  monthStartUtc,
} from "./assistant";
import { daysLeft } from "./billing";
import { loadFirstSteps } from "./first-steps-data";
import type { StudioContext } from "./studio";

type Admin = ReturnType<typeof createAdminClient>;
type Supabase = Awaited<ReturnType<typeof createClient>>;

export interface AssistantUsage {
  readonly limit: number;
  /** The person's questions in the last minute (sent or failed). */
  readonly minuteUsed: number;
  /** The studio's answered questions this UTC month. */
  readonly monthUsed: number;
}

/**
 * How much of its caps the studio has used. Service role (assistant_runs
 * has no member grants), scoped to this studio and person.
 */
export const loadAssistantUsage = async (
  admin: Admin,
  studioId: number,
  userId: string,
  now: Date = new Date()
): Promise<AssistantUsage> => {
  const [studio, month, minute] = await Promise.all([
    admin
      .from("studios")
      .select("assistant_monthly_limit")
      .eq("id", studioId)
      .single(),
    admin
      .from("assistant_runs")
      .select("id", { count: "exact", head: true })
      .eq("studio_id", studioId)
      .eq("succeeded", true)
      .gte("created_at", monthStartUtc(now).toISOString()),
    admin
      .from("assistant_runs")
      .select("id", { count: "exact", head: true })
      .eq("studio_id", studioId)
      .eq("user_id", userId)
      .gte("created_at", new Date(now.getTime() - 60_000).toISOString()),
  ]);

  if (studio.error || month.error || minute.error) {
    throw new Error(
      `assistant usage: ${studio.error?.message ?? month.error?.message ?? minute.error?.message}`
    );
  }

  return {
    limit: studio.data.assistant_monthly_limit ?? DEFAULT_MONTHLY_QUESTIONS,
    monthUsed: month.count ?? 0,
    minuteUsed: minute.count ?? 0,
  };
};

/**
 * The studio's situation for the prompt: set-up and modules, never client
 * data. Through the member's own client (RLS).
 */
export const loadAssistantStudio = async (
  supabase: Supabase,
  context: StudioContext,
  {
    questionsLeft,
    screen,
  }: {
    readonly questionsLeft: number;
    readonly screen: string | null;
  }
): Promise<AssistantStudio> => {
  const { studio } = context;
  const [steps, form] = await Promise.all([
    context.member.role === "owner"
      ? loadFirstSteps(supabase, context)
      : Promise.resolve([]),
    studio.modules.includes("booking")
      ? supabase
          .from("booking_forms")
          .select("enabled, schedule_mode")
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  return {
    studioName: studio.name,
    role: context.member.role,
    permissions: context.permissions,
    onlyAssigned: context.member.onlyAssigned,
    modules: studio.modules,
    billing: {
      status: studio.billing.status,
      trialDaysLeft: daysLeft({
        billing_status: studio.billing.status,
        trial_ends_at: studio.billing.trialEndsAt,
        current_period_end: studio.billing.currentPeriodEnd,
      }),
    },
    booking: form.data
      ? { enabled: form.data.enabled, scheduleMode: form.data.schedule_mode }
      : null,
    firstSteps: steps,
    screen,
    questionsLeft,
  };
};
