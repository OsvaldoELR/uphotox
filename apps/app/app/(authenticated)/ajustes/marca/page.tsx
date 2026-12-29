import { createClient } from "@repo/database/server";
import type { Metadata } from "next";
import { brandAssetUrl, studioBrand } from "@/lib/brand-assets";
import { requirePermission } from "@/lib/studio";
import { SectionShell } from "../section-shell";
import { BrandEditor } from "./brand-editor";

export const metadata: Metadata = {
  title: "Marca · Ajustes · Uphotox",
  description: "Logo y color que ven tus clientes.",
};

const BrandSettingsPage = async () => {
  const context = await requirePermission("settings.manage");
  const supabase = await createClient();
  const [{ data: studio }, { data: form }] = await Promise.all([
    supabase
      .from("studios")
      .select("brand_color, brand_logo_path")
      .eq("id", context.studio.id)
      .maybeSingle(),
    supabase.from("booking_forms").select("title, cover_path").maybeSingle(),
  ]);

  return (
    <SectionShell
      intro="Cómo ven tu estudio tus clientes: el logo sale en tu formulario de reserva, en la galería donde eligen sus fotos y en los correos que les llegan; el color, en el formulario y la galería."
      title="Marca"
      tour="ajustes-marca"
    >
      <BrandEditor
        brand={studioBrand(studio)}
        form={
          form
            ? { title: form.title, coverUrl: brandAssetUrl(form.cover_path) }
            : null
        }
        studioName={context.studio.name}
      />
    </SectionShell>
  );
};

export default BrandSettingsPage;
