import { currentUser } from "@repo/auth/server";
import { createClient } from "@repo/database/server";
import { SidebarProvider } from "@repo/design-system/components/ui/sidebar";
import { secure } from "@repo/security";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { TimeZoneProvider } from "@/components/time-zone";
import { TourProvider } from "@/components/tour/tour-provider";
import { UpdateNotice } from "@/components/update-notice";
import { env } from "@/env";
import { countDueTasks } from "@/lib/crm-data";
import { studioStorage } from "@/lib/delivery-data";
import { SITE } from "@/lib/site";
import { requireStudio } from "@/lib/studio";
import { BillingBanner } from "./components/billing-banner";
import { GlobalSidebar } from "./components/sidebar";

interface AppLayoutProperties {
  readonly children: ReactNode;
}

const AppLayout = async ({ children }: AppLayoutProperties) => {
  if (env.ARCJET_KEY) {
    await secure(["CATEGORY:PREVIEW"]);
  }

  const user = await currentUser();

  if (!user) {
    redirect("/sign-in");
  }

  // No studio yet (first sign-in) → onboarding.
  const context = await requireStudio();
  // Tasks live in Marketing (module «campaigns»).
  const supabase = await createClient();
  const [dueTasks, toursSeen, storage] = await Promise.all([
    context.studio.modules.includes("campaigns")
      ? countDueTasks(supabase, context.userId, context.studio.timeZone)
      : 0,
    // First-visit guides this person already saw (components/tour).
    supabase
      .from("tours_seen")
      .select("tour")
      .then(({ data }) => (data ?? []).map((row) => row.tour)),
    // «Espacio» in the menu, for who fills it (the permission already needs
    // the module on).
    context.can("deliveries.manage") ? studioStorage(context.studio.id) : null,
  ]);

  return (
    <SidebarProvider>
      <GlobalSidebar
        assistant={
          context.studio.modules.includes("assistant")
            ? {
                storageKey: `uphotox:ayuda:${context.userId}`,
                supportEmail: SITE.email,
              }
            : null
        }
        dueTasks={dueTasks}
        modules={context.studio.modules}
        permissions={context.permissions}
        storage={storage}
        studioName={context.studio.name}
        user={{
          name: context.member.fullName,
          email: user.email ?? null,
          avatarUrl: user.user_metadata.avatar_url ?? null,
        }}
      >
        <BillingBanner
          notice={context.studio.billing.notice}
          owner={context.member.role === "owner"}
        />
        <TimeZoneProvider timeZone={context.studio.timeZone}>
          <TourProvider seen={toursSeen}>{children}</TourProvider>
        </TimeZoneProvider>
        <UpdateNotice />
      </GlobalSidebar>
    </SidebarProvider>
  );
};

export default AppLayout;
