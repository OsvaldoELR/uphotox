"use server";

import { createAdminClient } from "@repo/database/admin";
import { log } from "@repo/observability/log";
import { env } from "@/env";
import type { BillingInterval } from "@/lib/billing";
import { createPlanCheckout, createPortalSession } from "@/lib/stripe";
import { getStudioContext } from "@/lib/studio";

// Uphotox's subscription (/plan). Only the studio's owner pays; these work
// while the studio is closed too (getStudioContext, not requireStudio).

const NOT_OWNER = "Solo la dueña del estudio puede gestionar el plan.";

const appUrl = () => env.NEXT_PUBLIC_APP_URL;

export const startPlanCheckout = async (
  interval: BillingInterval
): Promise<{ url: string } | { error: string }> => {
  const context = await getStudioContext();

  if (!context || context.member.role !== "owner") {
    return { error: NOT_OWNER };
  }

  if (interval !== "month" && interval !== "year") {
    return { error: "Elige mensual o anual." };
  }

  try {
    return await createPlanCheckout(createAdminClient(), {
      appUrl: appUrl(),
      email: context.member.email,
      interval,
      studioId: context.studio.id,
    });
  } catch (error) {
    log.error("Stripe: checkout failed", {
      studioId: context.studio.id,
      error: String(error),
    });
    return { error: "No se pudo abrir el pago. Inténtalo de nuevo." };
  }
};

export const openPlanPortal = async (): Promise<
  { url: string } | { error: string }
> => {
  const context = await getStudioContext();

  if (!context || context.member.role !== "owner") {
    return { error: NOT_OWNER };
  }

  const { data: studio } = await createAdminClient()
    .from("studios")
    .select("stripe_customer_id")
    .eq("id", context.studio.id)
    .single();

  if (!studio?.stripe_customer_id) {
    return { error: "Todavía no tienes un plan." };
  }

  try {
    const url = await createPortalSession(
      studio.stripe_customer_id,
      `${appUrl()}/plan`
    );
    return url ? { url } : { error: "Los pagos todavía no están listos." };
  } catch (error) {
    log.error("Stripe: portal failed", {
      studioId: context.studio.id,
      error: String(error),
    });
    return { error: "No se pudo abrir. Inténtalo de nuevo." };
  }
};
