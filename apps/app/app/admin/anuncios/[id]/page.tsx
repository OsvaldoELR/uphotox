import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isPlacement } from "@/lib/announcements";
import { requirePlatformAdmin } from "@/lib/platform";
import { countOf } from "@/lib/platform-format";
import { Header } from "../../../(authenticated)/components/header";
import { AnnouncementEditor } from "../components/announcement-editor";

export const metadata: Metadata = {
  title: "Anuncio · Superadmin · Uphotox",
  description: "Editar un anuncio de las galerías y formularios.",
};

const DAY_MS = 86_400_000;

/** A stored timestamp as the editor's UTC day ("" when there is none). */
const day = (iso: string | null, minusOneDay = false) =>
  iso
    ? new Date(Date.parse(iso) - (minusOneDay ? DAY_MS : 0))
        .toISOString()
        .slice(0, 10)
    : "";

interface AnnouncementPageProperties {
  readonly params: Promise<{ id: string }>;
}

const AnnouncementPage = async ({ params }: AnnouncementPageProperties) => {
  const { admin } = await requirePlatformAdmin();
  const id = Number((await params).id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    notFound();
  }

  const [{ data: row }, { data: studios }] = await Promise.all([
    admin
      .from("platform_announcements")
      .select(
        "id, message, link_url, link_label, enabled, placements, studio_ids, starts_at, ends_at, clicks"
      )
      .eq("id", id)
      .maybeSingle(),
    admin.from("studios").select("id, name").order("name"),
  ]);

  if (!row) {
    notFound();
  }

  return (
    <>
      <Header
        page="Editar anuncio"
        trail={[
          { label: "Estudios", href: "/admin" },
          { label: "Anuncios", href: "/admin/anuncios" },
        ]}
      />
      <div className="flex flex-1 flex-col gap-6 px-4 pt-4 pb-12 md:px-10">
        <div className="grid gap-1">
          <h1 className="font-black font-mono text-3xl uppercase tracking-[-0.02em]">
            Editar anuncio
          </h1>
          {row.link_url && (
            <p className="font-mono text-[11px] text-muted-foreground uppercase tracking-[0.16em]">
              {countOf(Number(row.clicks), "clic")} hasta ahora
            </p>
          )}
        </div>
        <AnnouncementEditor
          initial={{
            id: row.id,
            message: row.message,
            linkUrl: row.link_url ?? "",
            linkLabel: row.link_label ?? "",
            placements: row.placements.filter(isPlacement),
            studioIds: row.studio_ids,
            // ends_at is the start of the day after the last one.
            startsOn: day(row.starts_at),
            endsOn: day(row.ends_at, true),
            enabled: row.enabled,
          }}
          studios={studios ?? []}
        />
      </div>
    </>
  );
};

export default AnnouncementPage;
