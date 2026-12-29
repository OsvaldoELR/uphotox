import { Panel } from "@repo/design-system/components/hud/panel";
import type { Metadata } from "next";
import { requirePermission } from "@/lib/studio";
import { formatWhatsapp } from "@/lib/whatsapp";
import { SectionShell } from "../section-shell";
import { SettingsForm } from "../settings-form";

export const metadata: Metadata = {
  title: "Estudio · Ajustes · Uphotox",
  description: "Nombre, WhatsApp y zona horaria del estudio.",
};

const StudioSettingsPage = async () => {
  const context = await requirePermission("settings.manage");

  return (
    <SectionShell
      intro="Cómo se presenta tu estudio en los avisos que reciben tus clientes, y la hora con la que se muestran todas las fechas."
      title="Estudio"
      tour="ajustes-estudio"
    >
      <Panel className="max-w-xl p-6">
        <SettingsForm
          name={context.studio.name}
          timeZone={context.studio.timeZone}
          whatsapp={
            context.studio.whatsapp
              ? formatWhatsapp(context.studio.whatsapp)
              : ""
          }
        />
      </Panel>
    </SectionShell>
  );
};

export default StudioSettingsPage;
