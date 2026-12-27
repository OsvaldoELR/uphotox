import { createClient } from "@repo/database/server";
import { Panel } from "@repo/design-system/components/hud/panel";
import type { Metadata } from "next";
import { StorageMeter } from "@/components/storage-meter";
import { loadStudioStorage } from "@/lib/delivery-data";
import { requireModule } from "@/lib/studio";
import { SectionShell } from "../section-shell";
import { DeliveryDaysForm } from "./delivery-days-form";

export const metadata: Metadata = {
  title: "Entregas · Ajustes · Uphotox",
  description: "Cuánto tiempo guarda el cliente su enlace y tu espacio.",
};

const DeliverySettingsPage = async () => {
  const context = await requireModule("deliveries", "settings.manage");
  const supabase = await createClient();
  const [{ data: studio }, storage] = await Promise.all([
    supabase
      .from("studios")
      .select("delivery_days")
      .eq("id", context.studio.id)
      .maybeSingle(),
    loadStudioStorage(context.studio.id),
  ]);

  return (
    <SectionShell
      intro="Cuánto tiempo tiene el cliente para descargar sus fotos finales y cuánto espacio llevas usado."
      title="Entregas"
    >
      <div className="grid max-w-5xl gap-4 lg:grid-cols-2">
        <Panel className="p-6">
          <DeliveryDaysForm days={studio?.delivery_days ?? 90} />
        </Panel>
        <Panel className="grid content-start gap-3 p-6">
          {storage ? (
            <StorageMeter {...storage} />
          ) : (
            <p className="text-muted-foreground text-sm">
              No se pudo leer el espacio. Vuelve a cargar la página.
            </p>
          )}
          <p className="text-muted-foreground text-xs">
            Cuentan las fotos de tus entregas. Las galerías de selección no
            ocupan de este espacio.
          </p>
        </Panel>
      </div>
    </SectionShell>
  );
};

export default DeliverySettingsPage;
