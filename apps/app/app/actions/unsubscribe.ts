"use server";

import { createAdminClient } from "@repo/database/admin";
import { revalidatePath } from "next/cache";
import { z } from "zod";

// The client's own link at the foot of every campaign (/baja/<token>): no
// account, the token is the credential. Service role, scoped to the client
// the token names.

const token = z.uuid();

export const setUnsubscribed = async (
  value: string,
  unsubscribed: boolean
): Promise<{ ok: true } | { error: string }> => {
  const parsed = token.safeParse(value);

  if (!parsed.success) {
    return { error: "Este enlace no es válido." };
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("clients")
    .update({ unsubscribed_at: unsubscribed ? new Date().toISOString() : null })
    .eq("email_token", parsed.data)
    .select("id");

  if (error || !data?.length) {
    return { error: "Este enlace no es válido." };
  }

  revalidatePath(`/baja/${parsed.data}`);
  return { ok: true };
};
