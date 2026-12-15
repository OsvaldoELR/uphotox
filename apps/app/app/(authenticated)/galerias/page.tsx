import { createClient } from "@repo/database/server";
import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import { Panel } from "@repo/design-system/components/hud/panel";
import { isStorageConfigured } from "@repo/storage";
import { ImagesIcon } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatInZone } from "@/lib/dates";
import { type GalleryState, galleryState } from "@/lib/gallery";
import {
  fullGalleryStatus,
  isExpiringSoon,
  isGalleryFilter,
  searchKey,
} from "@/lib/gallery-list";
import { requireStudio } from "@/lib/studio";
import { Header } from "../components/header";
import { GalleryList, type GalleryRow } from "./components/gallery-list";
import { StorageNotice } from "./components/storage-notice";

export const metadata: Metadata = {
  title: "Galerías · Uphotox",
  description: "Galerías de selección de los clientes.",
};

const SHORT_DATE: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
};

/** In the studio's time zone (the server runs in UTC). */
const dateLine = (
  state: GalleryState,
  gallery: {
    readonly created_at: string;
    readonly expires_at: string | null;
    readonly submitted_at: string | null;
  },
  timeZone: string
) => {
  const day = (iso: string) => formatInZone(iso, timeZone, SHORT_DATE);

  if (state === "submitted" && gallery.submitted_at) {
    return `Elegida el ${day(gallery.submitted_at)}`;
  }

  if (state === "open" && gallery.expires_at) {
    return `Caduca el ${day(gallery.expires_at)}`;
  }

  if (state === "expired" && gallery.expires_at) {
    return `Caducó el ${day(gallery.expires_at)}`;
  }

  return `Creada el ${day(gallery.created_at)}`;
};

const countOf = (value: { count: number }[] | null) => value?.[0]?.count ?? 0;

interface GalleriesPageProperties {
  readonly searchParams: Promise<{ filtro?: string }>;
}

const GalleriesPage = async ({ searchParams }: GalleriesPageProperties) => {
  const context = await requireStudio();

  if (!(context.can("galleries.view") || context.can("galleries.manage"))) {
    notFound();
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("galleries")
    .select(
      "id, status, created_at, expires_at, submitted_at, included_count, full_gallery_requested_at, full_gallery_delivered_at, photos:gallery_photos(count), picked:gallery_photos(count), products:gallery_products(count), card:cards!galleries_card_id_studio_id_fkey(title, client:clients(full_name))"
    )
    .not("photos.uploaded_at", "is", null)
    .not("picked.picked_at", "is", null)
    .order("created_at", { ascending: false })
    .limit(500);

  const galleries = data ?? [];
  const { filtro } = await searchParams;
  const now = new Date();
  const rows: GalleryRow[] = galleries.map((gallery) => {
    const state = galleryState(
      { status: gallery.status, expiresAt: gallery.expires_at },
      now
    );
    const picked = countOf(gallery.picked);
    const title = gallery.card?.title ?? "Sin tarjeta";
    const clientName = gallery.card?.client?.full_name ?? "Sin cliente";

    return {
      id: gallery.id,
      title,
      clientName,
      state,
      photos: countOf(gallery.photos),
      picked,
      dateLine: dateLine(state, gallery, context.studio.timeZone),
      expiringSoon: isExpiringSoon(state, gallery.expires_at, now),
      extras:
        gallery.included_count === null
          ? 0
          : Math.max(0, picked - gallery.included_count),
      hasProducts: countOf(gallery.products) > 0,
      fullGallery: fullGalleryStatus({
        requestedAt: gallery.full_gallery_requested_at,
        deliveredAt: gallery.full_gallery_delivered_at,
      }),
      searchText: searchKey(`${title} ${clientName}`),
    };
  });

  return (
    <>
      <Header
        page="Galerías"
        tour="galerias"
        trail={[{ label: "Panel", href: "/" }]}
      />
      <div className="flex flex-1 flex-col gap-6 px-4 pt-4 pb-12 md:px-10">
        <div className="flex flex-col gap-2">
          <HudLabel align="start">
            Galerías · {String(galleries.length).padStart(2, "0")}
          </HudLabel>
          <p className="max-w-prose text-muted-foreground text-sm">
            Fotos para que cada cliente elija sus favoritas. Se crean desde la
            tarjeta del cliente en el tablero.
          </p>
        </div>

        {!isStorageConfigured() && <StorageNotice />}

        {galleries.length > 0 ? (
          <GalleryList
            initialFilter={isGalleryFilter(filtro) ? filtro : "all"}
            rows={rows}
          />
        ) : (
          <Panel className="flex flex-col items-center gap-3 border-dashed px-6 py-16 text-center">
            <ImagesIcon className="size-8 text-signal-ink/60" />
            <p className="font-bold font-mono text-xs uppercase tracking-[0.25em]">
              Sin galerías
            </p>
            <p className="max-w-sm text-muted-foreground text-sm">
              Abre la tarjeta de un cliente en el tablero y pulsa «Crear
              galería» para subir las fotos de su sesión.
            </p>
          </Panel>
        )}
      </div>
    </>
  );
};

export default GalleriesPage;
