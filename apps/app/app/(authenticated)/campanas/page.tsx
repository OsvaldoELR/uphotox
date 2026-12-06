import { createAdminClient } from "@repo/database/admin";
import { createClient } from "@repo/database/server";
import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import { Panel } from "@repo/design-system/components/hud/panel";
import { cn } from "@repo/design-system/lib/utils";
import { CalendarClockIcon, MegaphoneIcon, SendIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { loadCampaignOptions, loadSendStats } from "@/lib/campaign-data";
import { CAMPAIGN_PRESETS } from "@/lib/campaign-presets";
import { describeTrigger, toTrigger } from "@/lib/campaigns";
import { formatInZone } from "@/lib/dates";
import { requirePermission } from "@/lib/studio";
import { Header } from "../components/header";
import { AutomationToggle } from "./components/automation-toggle";

export const metadata: Metadata = {
  title: "Campañas · Uphotox",
  description: "Correos a tus clientes: envíos y automáticos.",
};

const DATE: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
};

const STATUS_LABEL: Record<string, string> = {
  draft: "Borrador",
  sending: "Enviando",
  sent: "Enviada",
};

const sectionLabel =
  "font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]";

const CampaignsPage = async () => {
  const context = await requirePermission("campaigns.manage");
  const supabase = await createClient();
  const admin = createAdminClient();
  const [{ data: campaigns }, { data: studio }, options] = await Promise.all([
    supabase
      .from("email_campaigns")
      .select("id, kind, name, subject, trigger, enabled, status, sent_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("studios")
      .select("email_campaigns_enabled")
      .eq("id", context.studio.id)
      .single(),
    loadCampaignOptions(admin, context.studio.id),
  ]);
  const list = campaigns ?? [];
  const stats = await loadSendStats(
    admin,
    list.map((campaign) => campaign.id)
  );
  const stageName = (id: number) =>
    options.stages.find((stage) => stage.id === id)?.label ?? "una etapa";
  const automations = list.filter((campaign) => campaign.kind === "automation");
  const broadcasts = list.filter((campaign) => campaign.kind === "broadcast");
  const channelOn = Boolean(studio?.email_campaigns_enabled);

  return (
    <>
      <Header page="Campañas" trail={[{ label: "Panel", href: "/" }]} />
      <div className="flex flex-1 flex-col gap-8 px-4 pt-4 pb-12 md:px-10">
        <div className="flex flex-col gap-2">
          <HudLabel align="start">Campañas</HudLabel>
          <p className="max-w-prose text-muted-foreground text-sm">
            Correos con la marca de tu estudio: un envío a quien elijas (por
            etapa, etiqueta, tipo de sesión…) o automáticos que salen solos cada
            mañana (meses y cumpleaños de los niños, fecha de parto, días
            después de una etapa). Nunca a quien se dio de baja.
          </p>
        </div>

        {!channelOn && (
          <Panel className="border-flare/50 px-5 py-4 text-sm">
            El canal de correo está apagado: puedes preparar campañas, pero no
            saldrá ninguna hasta encenderlo en{" "}
            {context.can("settings.manage") ? (
              <Link
                className="font-semibold text-signal-ink underline"
                href="/ajustes/canales"
              >
                Ajustes → Canales
              </Link>
            ) : (
              "Ajustes → Canales (pídeselo a quien gestiona los ajustes)"
            )}
            .
          </Panel>
        )}

        <section className="grid gap-3">
          <span className={sectionLabel}>Nueva campaña</span>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {CAMPAIGN_PRESETS.map((preset) => (
              <li key={preset.id}>
                <Link
                  className="block h-full"
                  href={`/campanas/nueva?plantilla=${preset.id}`}
                >
                  <Panel className="grid h-full gap-1.5 p-4" interactive>
                    <span className="flex items-center gap-2 font-mono text-[10px] text-muted-foreground uppercase tracking-[0.14em]">
                      {preset.kind === "automation" ? (
                        <CalendarClockIcon className="size-3.5 text-signal-ink" />
                      ) : (
                        <SendIcon className="size-3.5 text-signal-ink" />
                      )}
                      {preset.kind === "automation" ? "Automática" : "Envío"}
                    </span>
                    <span className="font-bold font-mono text-sm uppercase">
                      {preset.name}
                    </span>
                    <span className="text-muted-foreground text-xs">
                      {preset.description}
                    </span>
                  </Panel>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="grid gap-3">
          <span className={sectionLabel}>
            Automáticas · {String(automations.length).padStart(2, "0")}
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
                        {trigger
                          ? describeTrigger(trigger, stageName)
                          : "Sin disparador"}{" "}
                        ·{" "}
                        <span className="text-signal-ink">{sent} enviados</span>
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

        <section className="grid gap-3">
          <span className={sectionLabel}>
            Envíos · {String(broadcasts.length).padStart(2, "0")}
          </span>
          {broadcasts.length === 0 ? (
            <Panel className="flex flex-col items-center gap-3 border-dashed px-6 py-10 text-center">
              <MegaphoneIcon className="size-8 text-signal-ink/60" />
              <p className="max-w-sm text-muted-foreground text-sm">
                Aún no has mandado ningún envío. Elige una plantilla arriba.
              </p>
            </Panel>
          ) : (
            <ul className="divide-y border bg-card">
              {broadcasts.map((campaign) => {
                const count = stats.get(campaign.id);
                return (
                  <li key={campaign.id}>
                    <Link
                      className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-accent"
                      href={`/campanas/${campaign.id}`}
                    >
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="truncate font-medium text-sm">
                          {campaign.name}
                        </span>
                        <span className="truncate text-muted-foreground text-xs">
                          {campaign.subject}
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-0.5 font-mono text-[10px] uppercase tracking-[0.12em]">
                        <span
                          className={cn(
                            "border px-2 py-0.5",
                            campaign.status === "draft"
                              ? "bg-secondary text-muted-foreground"
                              : "border-signal-ink/50 bg-signal/15"
                          )}
                        >
                          {STATUS_LABEL[campaign.status] ?? campaign.status}
                        </span>
                        {campaign.sent_at && (
                          <span className="text-muted-foreground">
                            {formatInZone(
                              campaign.sent_at,
                              context.studio.timeZone,
                              DATE
                            )}{" "}
                            · {count?.sent ?? 0} enviados
                            {count?.failed ? ` · ${count.failed} fallidos` : ""}
                          </span>
                        )}
                      </span>
                    </Link>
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

export default CampaignsPage;
