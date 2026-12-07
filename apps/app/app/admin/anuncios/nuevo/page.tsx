import type { Metadata } from "next";
import { requirePlatformAdmin } from "@/lib/platform";
import { Header } from "../../../(authenticated)/components/header";
import {
  AnnouncementEditor,
  EMPTY_ANNOUNCEMENT,
} from "../components/announcement-editor";

export const metadata: Metadata = {
  title: "Nuevo anuncio · Superadmin · Uphotox",
  description: "Crear un anuncio para las galerías y formularios.",
};

const NewAnnouncementPage = async () => {
  const { admin } = await requirePlatformAdmin();
  const { data: studios } = await admin
    .from("studios")
    .select("id, name")
    .order("name");

  return (
    <>
      <Header
        page="Nuevo anuncio"
        trail={[
          { label: "Estudios", href: "/admin" },
          { label: "Anuncios", href: "/admin/anuncios" },
        ]}
      />
      <div className="flex flex-1 flex-col gap-6 px-4 pt-4 pb-12 md:px-10">
        <h1 className="font-black font-mono text-3xl uppercase tracking-[-0.02em]">
          Nuevo anuncio
        </h1>
        <AnnouncementEditor
          initial={EMPTY_ANNOUNCEMENT}
          studios={studios ?? []}
        />
      </div>
    </>
  );
};

export default NewAnnouncementPage;
