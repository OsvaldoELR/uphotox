import { createAdminClient } from "@repo/database/admin";
import { createClient } from "@repo/database/server";
import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { loadCampaignOptions, loadSendStats } from "@/lib/campaign-data";
import { CAMPAIGN_PRESETS } from "@/lib/campaign-presets";
import { describeTrigger, toTrigger } from "@/lib/campaigns";
import { requireModule } from "@/lib/studio";
import { Header } from "../components/header";
import { AutomationToggle } from "./components/automation-toggle";
import {
  ChannelNotice,
  PresetGrid,
  sectionLabel,
} from "./components/campaign-blocks";
import { MarketingTabs } from "./components/marketing-tabs";

export const metadata: Metadata = {
  title: "Marketing · Uphotox",
  description: "Automatizaciones: correos y tareas que salen solos.",
};

/** «Correo», «Correo + tarea» or «Tarea». */
const actionText = (sendEmail: boolean, taskTitle: string | null) => {
  if (sendEmail && taskTitle) {
    return "Correo + tarea";
  }

  return sendEmail ? "Correo" : "Tarea";
};

/** Marketing → Automatizaciones (members without campaigns.manage: Tareas). */
const AutomationsPage = async () => {
  const context = await requireModule("campaigns");

  if (!context.can("campaigns.manage")) {
    redirect("/campanas/tareas");
  }

  const supabase = await createClient();
  const admin = createAdminClient();
  const [{ data: campaigns }, { data: studio }, options] = await Promise.all([
    supabase
      .from("email_campaigns")
      .select("id, name, trigger, enabled, send_email, task_title")
      .eq("kind", "automation")
      .order("created_at", { ascending: false }),
    supabase
      .from("studios")
      .select("email_campaigns_enabled")
      .eq("id", context.studio.id)
      .single(),
    loadCampaignOptions(admin, context.studio.id),
  ]);
  const automations = campaigns ?? [];
  const [stats, { data: taskRows }] = await Promise.all([
    loadSendStats(
      admin,
      automations.map((campaign) => campaign.id)
    ),
    admin
      .from("tasks")
      .select("campaign_id")
      .in(
        "campaign_id",
        automations.map((campaign) => campaign.id)
      ),
  ]);
  const taskCount = new Map<number, number>();

  for (const row of taskRows ?? []) {
    if (row.campaign_id !== null) {
      taskCount.set(row.campaign_id, (taskCount.get(row.campaign_id) ?? 0) + 1);
    }
  }

  const stageName = (id: number) =>
    options.stages.find((stage) => stage.id === id)?.label ?? "una etapa";

  return (
    <>
      <Header
        page="Marketing"
        tour="marketing"
        trail={[{ label: "Panel", href: "/" }]}
      />
      <MarketingTabs canManage />
      <div className="flex flex-1 flex-col gap-8 px-4 pt-6 pb-12 md:px-10">
        <div className="flex flex-col gap-2">
          <HudLabel align="start">Automatizaciones</HudLabel>
          <p className="max-w-prose text-muted-foreground text-sm">
            Salen solas cada mañana para cada cliente al que le toca: meses y
            cumpleaños de los niños, fecha de parto o días después de una etapa.
            Cada una manda un correo con la marca de tu estudio, crea una tarea
            para alguien del equipo, o las dos cosas. Una sola vez por fecha.
          </p>
        </div>

        {!studio?.email_campaigns_enabled && (
          <ChannelNotice
            canSettings={context.can("settings.manage")}
            tasksStillGo
          />
        )}

        <PresetGrid
          label="Nueva automatización"
          presets={CAMPAIGN_PRESETS.filter(
            (preset) =>
              preset.kind === "automation" &&
              (!preset.module || context.studio.modules.includes(preset.module))
          )}
        />

        <section className="grid gap-3" data-tour="marketing-list">
          <span className={sectionLabel}>
            Tus automatizaciones · {String(automations.length).padStart(2, "0")}
          </span>
          {automations.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Ninguna todavía. Empieza por «Meses y cumpleaños».
            </p>
          ) : (
            <ul className="divide-y border bg-card">
              {automations.map((campaign) => {
                const trigger = toTrigger(campaign.trigger);
                const sent = stats.get(campaign.id)?.sent ?? 0;
                const tasks = taskCount.get(campaign.id) ?? 0;
                return (
                  <li
                    className="flex items-center gap-4 px-4 py-3"
                    key={campaign.id}
                  >
                    <Link
                      className="flex min-w-0 flex-1 flex-col gap-0.5"
                      href={`/campanas/${campaign.id}`}
                    >
                      <span className="truncate font-medium text-sm hover:underline">
                        {campaign.name}
                      </span>
                      <span className="truncate font-mono text-[10px] text-muted-foreground uppercase tracking-[0.12em]">
                        {actionText(campaign.send_email, campaign.task_title)} ·{" "}
                        {trigger
                          ? describeTrigger(trigger, stageName)
                          : "Sin disparador"}{" "}
                        ·{" "}
                        <span className="text-signal-ink">
                          {campaign.send_email ? `${sent} enviados` : ""}
                          {campaign.send_email && campaign.task_title
                            ? " · "
                            : ""}
                          {campaign.task_title ? `${tasks} tareas` : ""}
                        </span>
                      </span>
                    </Link>
                    <AutomationToggle
                      enabled={campaign.enabled}
                      id={campaign.id}
                      name={campaign.name}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
};

export default AutomationsPage;
