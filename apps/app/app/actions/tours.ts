"use server";

import { currentUser } from "@repo/auth/server";
import { createClient } from "@repo/database/server";
import { isTourId } from "@/lib/tours";

/**
 * Remembers that the signed-in person saw a first-visit guide, so it does
 * not start again on any device (public.tours_seen, own rows through RLS).
 * Seeing it twice is harmless: a repeat is ignored.
 */
export const markTourSeen = async (tour: string): Promise<void> => {
  if (!isTourId(tour)) {
    return;
  }

  const user = await currentUser();

  if (!user) {
    return;
  }

  const supabase = await createClient();
  await supabase
    .from("tours_seen")
    .upsert(
      { user_id: user.id, tour },
      { ignoreDuplicates: true, onConflict: "user_id,tour" }
    );
};
