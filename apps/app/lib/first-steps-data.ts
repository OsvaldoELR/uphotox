import "server-only";

import type { createClient } from "@repo/database/server";
import { firstSteps } from "./first-steps";
import type { StudioContext } from "./studio";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * What the owner has set up so far (RLS: their own studio). For the Panel's
 * «Primeros pasos» and the help assistant's context.
 */
export const loadFirstSteps = async (
  supabase: Supabase,
  context: StudioContext
) => {
  const [studio, types, form, boardCount, members] = await Promise.all([
    supabase
      .from("studios")
      .select("brand_logo_path")
      .eq("id", context.studio.id)
      .single(),
    supabase
      .from("session_types")
      .select("id", { count: "exact", head: true })
      .is("archived_at", null),
    supabase.from("booking_forms").select("enabled").maybeSingle(),
    supabase.from("boards").select("id", { count: "exact", head: true }),
    supabase
      .from("studio_members")
      .select("user_id", { count: "exact", head: true }),
  ]);

  return firstSteps({
    whatsapp: Boolean(context.studio.whatsapp),
    hasLogo: Boolean(studio.data?.brand_logo_path),
    sessionTypes: types.count ?? 0,
    formEnabled: Boolean(form.data?.enabled),
    boards: boardCount.count ?? 0,
    members: members.count ?? 1,
    modules: context.studio.modules,
    billingStatus: context.studio.billing.status,
  });
};
