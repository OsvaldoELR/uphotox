import { createAdminClient } from "@repo/database/admin";
import { createClient } from "@repo/database/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadCampaignOptions, loadSendStats } from "@/lib/campaign-data";
import { toAudience, toTrigger } from "@/lib/campaigns";
import { loadTeam } from "@/lib/crm-data";
import { requireModule } from "@/lib/studio";
import { Header } from "../../components/header";
import { CampaignEditor } from "../components/campaign-editor";
import { CampaignReport } from "../components/campaign-report";

export const metadata: Metadata = {
  title: "Marketing · Uphotox",
  description: "Una automatización o un envío del estudio.",
};

interface CampaignPageProperties {
  readonly params: Promise<{ campaignId: string }>;
}

const CampaignPage = async ({ params }: CampaignPageProperties) => {
  const context = await requireModule("campaigns", "campaigns.manage");
  const id = Number((await params).campaignId);

  if (!Number.isInteger(id) || id <= 0) {
    notFound();
  }

  const supabase = await createClient();
  const admin = createAdminClient();
  const [{ data: campaign }, { data: studio }, options, team] =
    await Promise.all([
      supabase
        .from("email_campaigns")
        .select(
          "id, kind, name, subject, heading, body, button_label, button_url, audience, trigger, enabled, status, sent_at, send_email, task_title, task_assignee"
        )
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("studios")
        .select("email_campaigns_enabled")
        .eq("id", context.studio.id)
        .single(),
      loadCampaignOptions(admin, context.studio.id),
      loadTeam(supabase),
    ]);

  if (!campaign) {
    notFound();
  }

  const stats = (await loadSendStats(admin, [campaign.id])).get(campaign.id);
  const sentOnce = campaign.kind === "broadcast" && campaign.status !== "draft";
  const { data: recent } = await admin
    .from("email_campaign_sends")
    .select("id, email, status, error, sent_at, created_at, client_id")
    .eq("campaign_id", campaign.id)
    .order("id", { ascending: false })
    .limit(100);

  return (
    <>
      <Header
        page={campaign.name}
        // Once sent there is nothing to edit: only its report.
        tour={sentOnce ? undefined : "campana"}
        trail={[
          { label: "Panel", href: "/" },
          {
            label: "Marketing",
            href:
              campaign.kind === "automation" ? "/campanas" : "/campanas/envios",
          },
        ]}
      />
      <div className="flex flex-1 flex-col gap-6 px-4 pt-4 pb-12 md:px-10">
        {(sentOnce || (recent?.length ?? 0) > 0) && (
          <CampaignReport
            campaign={{
              kind: campaign.kind as "broadcast" | "automation",
              status: campaign.status,
              subject: campaign.subject ?? "",
              sentAt: campaign.sent_at,
            }}
            sends={(recent ?? []).map((send) => ({
              id: send.id,
              email: send.email,
              status: send.status,
              error: send.error,
              at: send.sent_at ?? send.created_at,
              clientId: send.client_id,
            }))}
            stats={stats ?? { sent: 0, failed: 0, pending: 0, skipped: 0 }}
          />
        )}
        {!sentOnce && (
          <CampaignEditor
            channelOn={Boolean(studio?.email_campaigns_enabled)}
            draft={{
              id: campaign.id,
              kind: campaign.kind as "broadcast" | "automation",
              name: campaign.name,
              subject: campaign.subject ?? "",
              heading: campaign.heading ?? "",
              body: campaign.body ?? "",
              buttonLabel: campaign.button_label ?? "",
              buttonUrl: campaign.button_url ?? "",
              audience: toAudience(campaign.audience),
              trigger: toTrigger(campaign.trigger),
              enabled: campaign.enabled,
              sendEmail: campaign.send_email,
              taskTitle: campaign.task_title,
              taskAssignee: campaign.task_assignee,
            }}
            memberEmail={context.member.email}
            options={{
              ...options,
              payments: context.studio.modules.includes("payments"),
              team,
            }}
          />
        )}
      </div>
    </>
  );
};

export default CampaignPage;
