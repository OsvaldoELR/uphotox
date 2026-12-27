import type { Metadata } from "next";
import { requirePlatformAdmin } from "@/lib/platform";
import { Header } from "../../../(authenticated)/components/header";
import { EMPTY_NOTICE, NoticeEditor } from "../components/notice-editor";

export const metadata: Metadata = {
  title: "Nuevo cartel · Superadmin · Uphotox",
  description: "Una tarjeta nueva para el Panel de los estudios.",
};

const NewNoticePage = async () => {
  const { admin } = await requirePlatformAdmin();
  const { data: studios } = await admin
    .from("studios")
    .select("id, name")
    .order("name");

  return (
    <>
      <Header
        page="Nuevo cartel"
        trail={[{ label: "Carteles", href: "/admin/carteles" }]}
      />
      <div className="flex flex-1 flex-col gap-6 px-4 pt-4 pb-12 md:px-10">
        <NoticeEditor initial={EMPTY_NOTICE} studios={studios ?? []} />
      </div>
    </>
  );
};

export default NewNoticePage;
