import { createAdminClient } from "@repo/database/admin";
import { createClient } from "@repo/database/server";
import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import { Panel } from "@repo/design-system/components/hud/panel";
import { cn } from "@repo/design-system/lib/utils";
import { MegaphoneIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { loadSendStats } from "@/lib/campaign-data";
import { CAMPAIGN_PRESETS } from "@/lib/campaign-presets";
import { formatInZone } from "@/lib/dates";
import { requireModule } from "@/lib/studio";
import { Header } from "../../components/header";
import {
  ChannelNotice,
  PresetGrid,
  sectionLabel,
} from "../components/campaign-blocks";
import { MarketingTabs } from "../components/marketing-tabs";

export const metadata: Metadata = {
  title: "Envíos · Marketing · Uphotox",
  description: "Correos a los clientes que elijas.",
};

const DATE: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
};

const STATUS_LABEL: Record<string, string> = {
  draft: "Borrador",
  sending: "Enviando",
  sent: "Enviado",
};

/** Marketing → Envíos: one-off emails to a filtered list. */
const BroadcastsPage = async () => {
  const context = await requireModule("campaigns", "campaigns.manage");
  const supabase = await createClient();
  const admin = createAdminClient();
  const [{ data: campaigns }, { data: studio }] = await Promise.all([
    supabase
      .from("email_campaigns")
      .select("id, name, subject, status, sent_at")
      .eq("kind", "broadcast")
      .order("created_at", { ascending: false }),
    supabase
      .from("studios")
      .select("email_campaigns_enabled")
      .eq("id", context.studio.id)
      .single(),
  ]);
  const broadcasts = campaigns ?? [];
  const stats = await loadSendStats(
    admin,
    broadcasts.map((campaign) => campaign.id)
  );

  return (
    <>
      <Header
        page="Envíos"
        tour="envios"
        trail={[
          { label: "Panel", href: "/" },
          { label: "Marketing", href: "/campanas" },
        ]}
      />
      <MarketingTabs canManage />
      <div className="flex flex-1 flex-col gap-8 px-4 pt-6 pb-12 md:px-10">
        <div className="flex flex-col gap-2">
          <HudLabel align="start">Envíos</HudLabel>
          <p className="max-w-prose text-muted-foreground text-sm">
            Un correo con la marca de tu estudio a quien elijas: por etapa,
            etiqueta, estado, tipo de sesión o fechas importantes. Nunca a quien
            se dio de baja.
          </p>
        </div>

        {!studio?.email_campaigns_enabled && (
          <ChannelNotice canSettings={context.can("settings.manage")} />
        )}

        <PresetGrid
          label="Nuevo envío"
          presets={CAMPAIGN_PRESETS.filter(
            (preset) => preset.kind === "broadcast"
          )}
        />

        <section className="grid gap-3" data-tour="broadcasts-list">
          <span className={sectionLabel}>
            Tus envíos · {String(broadcasts.length).padStart(2, "0")}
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

export default BroadcastsPage;
