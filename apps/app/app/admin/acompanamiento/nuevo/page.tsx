import type { Metadata } from "next";
import { requirePlatformAdmin } from "@/lib/platform";
import { Header } from "../../../(authenticated)/components/header";
import { EMPTY_TIP, TipEditor } from "../components/tip-editor";

export const metadata: Metadata = {
  title: "Nuevo consejo · Superadmin · Uphotox",
  description: "Un consejo nuevo para los estudios que empiezan.",
};

const NewTipPage = async () => {
  await requirePlatformAdmin();

  return (
    <>
      <Header
        page="Nuevo consejo"
        trail={[{ label: "Acompañamiento", href: "/admin/acompanamiento" }]}
      />
      <div className="flex flex-1 flex-col gap-6 px-4 pt-4 pb-12 md:px-10">
        <TipEditor initial={EMPTY_TIP} />
      </div>
    </>
  );
};

export default NewTipPage;
