import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePlatformAdmin } from "@/lib/platform";
import { countOf } from "@/lib/platform-format";
import { TIP_COLUMNS, type TipRow } from "@/lib/tips-data";
import { Header } from "../../../(authenticated)/components/header";
import { TipEditor } from "../components/tip-editor";

export const metadata: Metadata = {
  title: "Consejo · Superadmin · Uphotox",
  description: "Editar un consejo para los estudios que empiezan.",
};

interface TipPageProperties {
  readonly params: Promise<{ id: string }>;
}

const TipPage = async ({ params }: TipPageProperties) => {
  const { admin } = await requirePlatformAdmin();
  const id = Number((await params).id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    notFound();
  }

  const [{ data }, { count: sent }, { count: clicks }] = await Promise.all([
    admin.from("platform_tips").select(TIP_COLUMNS).eq("id", id).maybeSingle(),
    admin
      .from("platform_tip_sends")
      .select("id", { count: "exact", head: true })
      .eq("tip_id", id),
    admin
      .from("platform_tip_sends")
      .select("id", { count: "exact", head: true })
      .eq("tip_id", id)
      .not("clicked_at", "is", null),
  ]);

  if (!data) {
    notFound();
  }

  const tip = data as TipRow;

  return (
    <>
      <Header
        page={`Día ${tip.day}`}
        trail={[{ label: "Acompañamiento", href: "/admin/acompanamiento" }]}
      />
      <div className="flex flex-1 flex-col gap-6 px-4 pt-4 pb-12 md:px-10">
        <p className="text-muted-foreground text-sm">
          Enviado a {countOf(sent ?? 0, "estudio")} ·{" "}
          {countOf(clicks ?? 0, "clic")} en el botón.
        </p>
        <TipEditor
          initial={{
            id: tip.id,
            day: tip.day,
            condition: tip.condition,
            subject: tip.subject,
            heading: tip.heading ?? "",
            body: tip.body,
            buttonLabel: tip.button_label ?? "",
            buttonPath: tip.button_path ?? "",
            enabled: tip.enabled,
          }}
        />
      </div>
    </>
  );
};

export default TipPage;
