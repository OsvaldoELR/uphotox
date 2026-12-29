import { createClient } from "@repo/database/server";
import { Panel } from "@repo/design-system/components/hud/panel";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadAgendaSettings, loadSessionTypes } from "@/lib/calendar-data";
import { requirePermission } from "@/lib/studio";
import { AgendaSettingsForm, SessionLengths } from "../agenda-settings";
import { SectionShell } from "../section-shell";

export const metadata: Metadata = {
  title: "Agenda · Ajustes · Uphotox",
  description: "Horario del estudio y duración de las sesiones.",
};

const AgendaSettingsPage = async () => {
  const context = await requirePermission("settings.manage");

  if (!context.studio.modules.includes("calendar")) {
    notFound();
  }

  const supabase = await createClient();
  const catalog = context.studio.modules.includes("catalog");
  const [settings, types] = await Promise.all([
    loadAgendaSettings(supabase, context.studio.id),
    catalog ? loadSessionTypes(supabase) : [],
  ]);

  return (
    <SectionShell
      intro="Cuándo abre el estudio y cuánto dura cada sesión. La agenda sombrea las horas cerradas y «Buscar hueco» propone solo horas libres."
      title="Agenda"
      tour="ajustes-agenda"
    >
      <div className="grid max-w-5xl gap-4 lg:grid-cols-[3fr_2fr]">
        <Panel className="p-6">
          <AgendaSettingsForm
            rules={settings.rules}
            sessionMinutes={settings.sessionMinutes}
          />
        </Panel>
        {catalog && (
          <Panel className="self-start p-6" data-tour="agenda-lengths">
            <h3 className="mb-1 font-bold font-mono text-sm uppercase tracking-[0.12em]">
              Duración por sesión
            </h3>
            <p className="mb-4 text-muted-foreground text-sm">
              Vacío = la duración por defecto ({settings.sessionMinutes} min).
            </p>
            <SessionLengths
              defaultMinutes={settings.sessionMinutes}
              types={types}
            />
          </Panel>
        )}
      </div>
    </SectionShell>
  );
};

export default AgendaSettingsPage;
