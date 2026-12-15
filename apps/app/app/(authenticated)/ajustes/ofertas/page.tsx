import { createClient } from "@repo/database/server";
import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import type { Metadata } from "next";
import { loadCatalog } from "@/lib/catalog-data";
import { geminiAvailable } from "@/lib/gemini";
import { requireModule } from "@/lib/studio";
import { Header } from "../../components/header";
import { CatalogAi } from "./catalog-ai";
import { CatalogEditor } from "./catalog-editor";

export const metadata: Metadata = {
  title: "Ofertas · Uphotox",
  description: "Tipos de sesión, paquetes y extras del estudio.",
};

const CatalogPage = async () => {
  await requireModule("catalog", "settings.manage");
  const supabase = await createClient();
  const catalog = await loadCatalog(supabase);

  return (
    <>
      <Header
        page="Ofertas"
        tour="ofertas"
        trail={[
          { label: "Panel", href: "/" },
          { label: "Ajustes", href: "/ajustes" },
        ]}
      />
      <div className="flex flex-1 flex-col gap-8 px-4 pt-4 pb-12 md:px-10">
        <div className="flex flex-col gap-2">
          <HudLabel align="start">Ofertas</HudLabel>
          <p className="max-w-prose text-muted-foreground text-sm">
            Lo que vende tu estudio: cada tipo de sesión con sus paquetes
            (precio, fotos incluidas, libro o canvas) y los extras. En cada
            tarjeta se elige el paquete, y la galería toma de ahí cuántas fotos
            incluye y qué libro o canvas lleva.
          </p>
          <CatalogAi
            available={geminiAvailable()}
            existingTypes={catalog.sessionTypes.map((type) => type.name)}
            prominent={catalog.sessionTypes.length === 0}
          />
        </div>
        <CatalogEditor catalog={catalog} />
      </div>
    </>
  );
};

export default CatalogPage;
