import { Panel } from "@repo/design-system/components/hud/panel";
import { CalendarClockIcon, SendIcon } from "lucide-react";
import Link from "next/link";
import type { CampaignPreset } from "@/lib/campaign-presets";

export const sectionLabel =
  "font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]";

/** Email channel off (Ajustes → Canales): nothing is emailed yet. */
export const ChannelNotice = ({
  canSettings,
  tasksStillGo,
}: {
  readonly canSettings: boolean;
  /** Automations still create their tasks. */
  readonly tasksStillGo?: boolean;
}) => (
  <Panel className="border-flare/50 px-5 py-4 text-sm">
    El canal de correo está apagado:{" "}
    {tasksStillGo
      ? "las automatizaciones crean sus tareas, pero no sale ningún correo"
      : "puedes preparar envíos, pero no sale ninguno"}{" "}
    hasta encenderlo en{" "}
    {canSettings ? (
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
);

/** Templates to start from («Nueva automatización» / «Nuevo envío»). */
export const PresetGrid = ({
  label,
  presets,
}: {
  readonly label: string;
  readonly presets: readonly CampaignPreset[];
}) => (
  <section className="grid gap-3" data-tour="marketing-presets">
    <span className={sectionLabel}>{label}</span>
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {presets.map((preset) => (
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
                {preset.kind === "automation" ? "Automatización" : "Envío"}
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
);
