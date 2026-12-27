"use server";

import { createAdminClient } from "@repo/database/admin";
import { z } from "zod";

/**
 * /consejos/baja/<token>: the owner stops (or brings back) Uphotox's
 * onboarding tips. No session: the token names the studio.
 */
export const setTipsStopped = async (
  token: string,
  stopped: boolean
): Promise<{ ok: true } | { error: string }> => {
  const parsed = z.uuid().safeParse(token);

  if (!parsed.success) {
    return { error: "Este enlace no es válido." };
  }

  const { data, error } = await createAdminClient()
    .from("studios")
    .update({ tips_stopped_at: stopped ? new Date().toISOString() : null })
    .eq("tips_token", parsed.data)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return { error: "No se pudo guardar. Inténtalo de nuevo." };
  }

  return { ok: true };
};
