import "server-only";

import { createAdminClient } from "@repo/database/admin";
import { env } from "@/env";
import { deliveryState } from "./delivery";
import { moduleAvailable } from "./permissions";

/**
 * The client's side of a delivery. There is no session: the secret token is
 * the only credential, so everything is read with the service role and
 * scoped to the delivery that token opens.
 */

const TOKEN = /^[\w-]{32,64}$/;

/** Public link the client opens (no account needed). */
export const clientDeliveryUrl = (token: string) =>
  `${env.NEXT_PUBLIC_APP_URL}/e/${token}`;

/** The delivery behind the token with its state, or null. */
export const deliveryByToken = async (token: string) => {
  if (!TOKEN.test(token)) {
    return null;
  }

  const { data } = await createAdminClient()
    .from("deliveries")
    .select(
      "id, studio_id, card_id, status, sent_at, expires_at, first_viewed_at, downloaded_at, purged_at, theme, cover_photo_id, cover_x, cover_y, studio:studios(name, whatsapp, timezone, modules, suspended_at, billing_status, trial_ends_at, current_period_end, brand_color, brand_logo_path, delivery_theme), card:cards!deliveries_card_id_studio_id_fkey(title, session_at, session_pending, hold_until, client:clients(full_name))"
    )
    .eq("token", token)
    .maybeSingle();

  if (!(data?.studio && data.card)) {
    return null;
  }

  // «paused»: the studio has no Entregas now (switched off, or closed by
  // Uphotox).
  const state = moduleAvailable(data.studio, "deliveries", "public")
    ? deliveryState({
        status: data.status,
        expiresAt: data.expires_at,
        purgedAt: data.purged_at,
      })
    : "paused";

  return { ...data, studio: data.studio, card: data.card, state } as const;
};

/**
 * Client link of the card's delivery while it can be downloaded, for the
 * stage emails. Read with the service role: the member moving the card may
 * not have the deliveries permission.
 */
export const openDeliveryUrlForCard = async (cardId: number) => {
  const { data } = await createAdminClient()
    .from("deliveries")
    .select(
      "token, status, expires_at, purged_at, studio:studios(modules, suspended_at, billing_status, trial_ends_at, current_period_end)"
    )
    .eq("card_id", cardId)
    .maybeSingle();

  return data &&
    moduleAvailable(data.studio, "deliveries", "public") &&
    deliveryState({
      status: data.status,
      expiresAt: data.expires_at,
      purgedAt: data.purged_at,
    }) === "open"
    ? clientDeliveryUrl(data.token)
    : null;
};
