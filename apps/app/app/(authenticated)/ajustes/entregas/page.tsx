import { createClient } from "@repo/database/server";
import { Panel } from "@repo/design-system/components/hud/panel";
import type { Metadata } from "next";
import { DELIVERY_THEME_FONTS } from "@/components/delivery-fonts";
import { StorageMeter } from "@/components/storage-meter";
import { studioBrand } from "@/lib/brand-assets";
import { loadStudioStorage } from "@/lib/delivery-data";
import { deliveryTheme } from "@/lib/delivery-themes";
import { requireModule } from "@/lib/studio";
import { SectionShell } from "../section-shell";
import { DeliveryDaysForm } from "./delivery-days-form";
import { DeliveryThemeForm } from "./delivery-theme-form";

export const metadata: Metadata = {
  title: "Entregas · Ajustes · Uphotox",
  description: "El aspecto de tus entregas, el plazo del cliente y tu espacio.",
};

const DeliverySettingsPage = async () => {
  const context = await requireModule("deliveries", "settings.manage");
  const supabase = await createClient();
  const [{ data: studio }, storage] = await Promise.all([
    supabase
      .from("studios")
      .select("name, delivery_days, delivery_theme, brand_logo_path")
      .eq("id", context.studio.id)
      .maybeSingle(),
    loadStudioStorage(context.studio.id),
  ]);

  return (
    <SectionShell
      intro="Cómo se ve la página donde el cliente recibe sus fotos finales, cuánto tiempo tiene para descargarlas y cuánto espacio llevas usado."
      title="Entregas"
    >
      <div className="grid max-w-5xl gap-4 lg:grid-cols-2">
        <Panel className="p-6 lg:col-span-2" data-tour="delivery-themes">
          <DeliveryThemeForm
            fonts={DELIVERY_THEME_FONTS}
            logoUrl={studioBrand(studio).logoUrl}
            studioName={studio?.name ?? ""}
            theme={deliveryTheme(null, studio?.delivery_theme)}
          />
        </Panel>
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
