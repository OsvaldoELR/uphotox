import { createClient } from "@repo/database/server";
import type { Metadata } from "next";
import { studioBrand } from "@/lib/brand-assets";
import { requirePermission } from "@/lib/studio";
import { SectionShell } from "../section-shell";
import { BrandEditor } from "./brand-editor";

export const metadata: Metadata = {
  title: "Marca · Ajustes · Uphotox",
  description: "Logo, color y foto de portada que ven tus clientes.",
};

const BrandSettingsPage = async () => {
  const context = await requirePermission("settings.manage");
  const supabase = await createClient();
  const [{ data: studio }, { data: form }] = await Promise.all([
    supabase
      .from("studios")
      .select("brand_color, brand_logo_path, brand_cover_path")
      .eq("id", context.studio.id)
      .maybeSingle(),
    supabase.from("booking_forms").select("title").maybeSingle(),
  ]);

  return (
    <SectionShell
      intro="Cómo ven tu estudio tus clientes: el logo, el color y la foto de portada salen en tu formulario de reserva y en la galería donde eligen sus fotos, y el logo también en los correos que les llegan."
      title="Marca"
    >
      <BrandEditor
        brand={studioBrand(studio)}
        formTitle={form?.title ?? "Reserva tu sesión"}
        studioName={context.studio.name}
      />
    </SectionShell>
  );
};

export default BrandSettingsPage;
