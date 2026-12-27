"use server";

import { createAdminClient } from "@repo/database/admin";
import { deliveryByToken } from "@/lib/delivery-link";
import { isStudioMember } from "@/lib/delivery-visitor";

/**
 * The client opened their delivery. Called by the page once it runs in a
 * browser, so the previews WhatsApp and mail apps fetch do not count; nor
 * does the studio looking at its own page.
 */
export const markDeliveryViewed = async (token: string) => {
  const delivery = await deliveryByToken(token);

  if (
    !delivery ||
    delivery.state !== "open" ||
    delivery.first_viewed_at ||
    (await isStudioMember(delivery.studio_id))
  ) {
    return;
  }

  await createAdminClient()
    .from("deliveries")
    .update({ first_viewed_at: new Date().toISOString() })
    .eq("id", delivery.id)
    .is("first_viewed_at", null);
};
