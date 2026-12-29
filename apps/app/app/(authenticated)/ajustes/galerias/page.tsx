import { createClient } from "@repo/database/server";
import { Panel } from "@repo/design-system/components/hud/panel";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/studio";
import { BookFormatsEditor, GallerySettingsForm } from "../gallery-settings";
import { SectionShell } from "../section-shell";

export const metadata: Metadata = {
  title: "Galerías · Ajustes · Uphotox",
  description: "Lo que ve el cliente al elegir sus fotos.",
};

const GallerySettingsPage = async () => {
  const context = await requirePermission("settings.manage");

  if (!context.studio.modules.includes("galleries")) {
    notFound();
  }

  const supabase = await createClient();
  const [{ data: studio }, { data: formatRows }] = await Promise.all([
    supabase
      .from("studios")
      .select("extra_photo_price, full_gallery_price, full_gallery_note")
      .eq("id", context.studio.id)
      .maybeSingle(),
    supabase
      .from("book_formats")
      .select("id, size_short, size_long, back_cover")
      .order("size_short")
      .order("size_long"),
  ]);

  return (
    <SectionShell
      intro="Lo que ve el cliente al elegir sus fotos: el precio de las extras, la galería completa sin editar y qué libros llevan contraportada."
      title="Galerías"
      tour="ajustes-galerias"
    >
      <div className="grid max-w-5xl gap-4 lg:grid-cols-2">
        <Panel className="p-6">
          <GallerySettingsForm
            extraPhotoPrice={Number(studio?.extra_photo_price ?? 20)}
            fullGalleryNote={studio?.full_gallery_note ?? null}
            fullGalleryPrice={
              studio?.full_gallery_price == null
                ? null
                : Number(studio.full_gallery_price)
            }
          />
        </Panel>
        <Panel className="p-6">
          <h3 className="mb-3 font-bold font-mono text-sm uppercase tracking-[0.12em]">
            Libros
          </h3>
          <BookFormatsEditor
            formats={(formatRows ?? []).map((row) => ({
              id: row.id,
              short: row.size_short,
              long: row.size_long,
              backCover: row.back_cover,
            }))}
          />
        </Panel>
      </div>
    </SectionShell>
  );
};

export default GallerySettingsPage;
