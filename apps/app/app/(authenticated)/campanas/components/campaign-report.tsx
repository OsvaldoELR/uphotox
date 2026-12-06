"use client";

import { Panel } from "@repo/design-system/components/hud/panel";
import { cn } from "@repo/design-system/lib/utils";
import Link from "next/link";
import { useTimeZone } from "@/components/time-zone";
import { formatInZone } from "@/lib/dates";

const WHEN: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
};

const STATUS: Record<string, { label: string; tone: string }> = {
  sent: { label: "Enviado", tone: "text-signal-ink" },
  pending: { label: "En cola", tone: "text-muted-foreground" },
  failed: { label: "Falló", tone: "text-destructive" },
  skipped: { label: "Omitido", tone: "text-muted-foreground" },
};

interface CampaignReportProperties {
  readonly campaign: {
    readonly kind: "broadcast" | "automation";
    readonly sentAt: string | null;
    readonly status: string;
    readonly subject: string;
  };
  readonly sends: readonly {
    readonly at: string;
    readonly clientId: number | null;
    readonly email: string;
    readonly error: string | null;
    readonly id: number;
    readonly status: string;
  }[];
  readonly stats: {
    readonly failed: number;
    readonly pending: number;
    readonly sent: number;
    readonly skipped: number;
  };
}

/** What a campaign sent: totals and the latest 100 emails. */
export const CampaignReport = ({
  campaign,
  sends,
  stats,
}: CampaignReportProperties) => {
  const timeZone = useTimeZone();
  const totals = [
    { label: "Enviados", value: stats.sent },
    { label: "En cola", value: stats.pending },
    { label: "Fallidos", value: stats.failed },
    { label: "Omitidos", value: stats.skipped },
  ];

  return (
    <Panel className="grid gap-4 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]">
          {campaign.kind === "broadcast" ? "Envío" : "Lo que ha enviado"}
        </span>
        {campaign.sentAt && (
          <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.12em]">
            Enviada el {formatInZone(campaign.sentAt, timeZone, WHEN)}
          </span>
        )}
      </div>
      {campaign.kind === "broadcast" && (
        <p className="font-medium">«{campaign.subject}»</p>
      )}
      <div className="grid grid-cols-2 gap-px border bg-border sm:grid-cols-4">
        {totals.map((total) => (
          <div className="grid gap-1 bg-card p-3" key={total.label}>
            <span
              className={cn(
                "tabular font-black font-mono text-xl",
                total.value > 0 ? "text-signal-ink" : "text-muted-foreground/50"
              )}
            >
              {total.value}
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.14em]">
              {total.label}
            </span>
          </div>
        ))}
      </div>
      {stats.pending > 0 && (
        <p className="text-muted-foreground text-xs">
          Los que están en cola salen en unos minutos; si se acabó el cupo
          diario de correos, mañana por la mañana.
        </p>
      )}
      {sends.length > 0 && (
        <ul className="grid max-h-72 gap-1 overflow-y-auto text-sm">
          {sends.map((send) => {
            const status = STATUS[send.status] ?? STATUS.pending;
            return (
              <li
                className="flex flex-wrap items-baseline gap-x-3"
                key={send.id}
              >
                {send.clientId ? (
                  <Link
                    className="hover:underline"
                    href={`/clientes/${send.clientId}`}
                  >
                    {send.email}
                  </Link>
                ) : (
                  <span>{send.email}</span>
                )}
                <span
                  className={cn(
                    "font-mono text-[10px] uppercase tracking-[0.12em]",
                    status?.tone
                  )}
                >
                  {status?.label} · {formatInZone(send.at, timeZone, WHEN)}
                </span>
                {send.error && (
                  <span className="text-muted-foreground text-xs">
                    {send.error}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
};
