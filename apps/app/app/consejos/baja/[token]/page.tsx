import { createAdminClient } from "@repo/database/admin";
import { Panel } from "@repo/design-system/components/hud/panel";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { BrandLogo } from "@/components/brand-logo";
import { publicPageMetadata } from "@/lib/metadata";
import { StopTipsForm } from "./stop-tips-form";

export const metadata: Metadata = {
  ...publicPageMetadata({
    title: "Consejos de Uphotox",
    description: "Elige si quieres seguir recibiendo los consejos de Uphotox.",
  }),
  robots: { index: false, follow: false },
};

interface StopTipsPageProperties {
  readonly params: Promise<{ token: string }>;
}

/**
 * «No quiero más consejos» at the foot of every onboarding tip. No session
 * needed: the token names the studio (service role, scoped to it).
 */
const StopTipsPage = async ({ params }: StopTipsPageProperties) => {
  const parsed = z.uuid().safeParse((await params).token);

  if (!parsed.success) {
    notFound();
  }

  const { data: studio } = await createAdminClient()
    .from("studios")
    .select("name, tips_stopped_at")
    .eq("tips_token", parsed.data)
    .maybeSingle();

  if (!studio) {
    notFound();
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-12">
      <Panel className="grid w-full max-w-md gap-5 p-8">
        <BrandLogo />
        <StopTipsForm
          stopped={Boolean(studio.tips_stopped_at)}
          studioName={studio.name}
          token={parsed.data}
        />
      </Panel>
    </main>
  );
};

export default StopTipsPage;
