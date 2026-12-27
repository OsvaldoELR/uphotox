import "server-only";

import { auth } from "@repo/auth/server";
import { createClient } from "@repo/database/server";

/** True when whoever opens a client page is signed in as that studio. */
export const isStudioMember = async (studioId: number) => {
  const { userId } = await auth();

  if (!userId) {
    return false;
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("studio_members")
    .select("studio_id")
    .eq("user_id", userId)
    .maybeSingle();

  return data?.studio_id === studioId;
};
