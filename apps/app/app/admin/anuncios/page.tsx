import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { PlusIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ANNOUNCEMENT_PLACEMENTS,
  ANNOUNCEMENT_STATE_LABELS,
  type AnnouncementState,
  announcementState,
} from "@/lib/announcements";
import { requirePlatformAdmin } from "@/lib/platform";
import { countOf, formatDay } from "@/lib/platform-format";
import { Header } from "../../(authenticated)/components/header";
import { AnnouncementToggle } from "./components/announcement-toggle";

export const metadata: Metadata = {
  title: "Anuncios · Superadmin · Uphotox",
  description: "La barra de anuncios de las galerías y formularios.",
};

const TONES: Record<AnnouncementState, string> = {
  live: "border-signal-ink/60 bg-signal/15 text-signal-ink",
  scheduled: "border-flare/40 text-flare",
  ended: "text-muted-foreground",
  off: "text-muted-foreground",
};

const DAY_MS = 86_400_000;

const dates = (startsAt: string | null, endsAt: string | null) => {
  // ends_at is the start of the day after the last one.
  const last = endsAt
    ? formatDay(new Date(Date.parse(endsAt) - DAY_MS).toISOString())
    : null;

  if (startsAt && last) {
    return `${formatDay(startsAt)} – ${last}`;
  }

  if (startsAt) {
    return `Desde el ${formatDay(startsAt)}`;
  }

  return last ? `Hasta el ${last}` : "Sin fechas";
};

const AnnouncementsPage = async () => {
  const { admin } = await requirePlatformAdmin();
  const [{ data: rows }, { data: studios }] = await Promise.all([
    admin
      .from("platform_announcements")
      .select(
        "id, message, link_url, enabled, placements, studio_ids, starts_at, ends_at, clicks"
      )
      .order("id", { ascending: false }),
    admin.from("studios").select("id, name"),
  ]);
  const studioNames = new Map(
    (studios ?? []).map((studio) => [studio.id, studio.name])
  );
  const now = new Date();
  const announcements = (rows ?? []).map((row) => ({
    ...row,
    state: announcementState(row, now),
  }));
  const live = announcements.filter((row) => row.state === "live").length;

  return (
    <>
      <Header page="Anuncios" trail={[{ label: "Estudios", href: "/admin" }]} />
      <div className="flex flex-1 flex-col gap-8 px-4 pt-4 pb-12 md:px-10">
        <section className="flex flex-col gap-4">
          <HudLabel align="start">Superadmin</HudLabel>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="grid gap-1">
              <h1 className="font-black font-mono text-3xl uppercase tracking-[-0.02em] md:text-4xl">
                Anuncios
              </h1>
              <p className="max-w-prose text-muted-foreground text-sm">
                Una barra fina que pasa arriba de las galerías y los formularios
                de reserva que los estudios mandan a sus clientes. Si hay varios
                activos, pasan seguidos (hasta 3).
              </p>
            </div>
            <Button asChild>
              <Link href="/admin/anuncios/nuevo">
                <PlusIcon />
                Nuevo anuncio
              </Link>
            </Button>
          </div>
          <p className="font-mono text-[11px] text-muted-foreground uppercase tracking-[0.16em]">
            {countOf(live, "activo")} ahora mismo
          </p>
        </section>

        {announcements.length === 0 ? (
          <p className="border border-dashed px-4 py-10 text-center text-muted-foreground text-sm">
            Todavía no hay anuncios. Crea el primero para que salga en las
            galerías de todos los estudios.
          </p>
        ) : (
          <ul className="divide-y border bg-card">
            {announcements.map((row) => (
              <li
                className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3"
                key={row.id}
              >
                <div className="grid min-w-0 flex-1 gap-1">
                  <Link
                    className="truncate font-medium hover:text-signal-ink hover:underline"
                    href={`/admin/anuncios/${row.id}`}
                  >
                    {row.message}
                  </Link>
                  <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.14em]">
                    {[
                      ANNOUNCEMENT_PLACEMENTS.filter((placement) =>
                        row.placements.includes(placement.key)
                      )
                        .map((placement) => placement.label)
                        .join(" y "),
                      row.studio_ids
                        ? row.studio_ids
                            .map((id) => studioNames.get(id) ?? `#${id}`)
                            .join(", ")
                        : "Todos los estudios",
                      dates(row.starts_at, row.ends_at),
                      row.link_url
                        ? countOf(Number(row.clicks), "clic")
                        : "Sin enlace",
                    ].join(" · ")}
                  </p>
                </div>
                <span
                  className={cn(
                    "whitespace-nowrap border px-2 py-1 font-mono text-[10px] uppercase tracking-[0.16em]",
                    TONES[row.state]
                  )}
                >
                  {ANNOUNCEMENT_STATE_LABELS[row.state]}
                </span>
                <AnnouncementToggle enabled={row.enabled} id={row.id} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
};

export default AnnouncementsPage;
