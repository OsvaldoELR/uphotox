import { createClient } from "@repo/database/server";
import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import { Panel } from "@repo/design-system/components/hud/panel";
import { isStorageConfigured } from "@repo/storage";
import { PackageOpenIcon } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StorageMeter } from "@/components/storage-meter";
import { formatInZone } from "@/lib/dates";
import {
  deadlineLabel,
  deliveryDeleteDate,
  deliveryState,
  isDeliveryExpiringSoon,
  isDeliveryFilter,
} from "@/lib/delivery";
import { loadStudioStorage } from "@/lib/delivery-data";
import { searchKey } from "@/lib/gallery-list";
import { requireStudio } from "@/lib/studio";
import { Header } from "../components/header";
import { StorageNotice } from "../galerias/components/storage-notice";
import { DeliveryList, type DeliveryRow } from "./components/delivery-list";

export const metadata: Metadata = {
  title: "Entregas · Uphotox",
  description: "Las fotos finales de cada sesión.",
};

interface DeliveriesPageProperties {
  readonly searchParams: Promise<{ filtro?: string }>;
}

const SHORT_DATE: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
};

const DeliveriesPage = async ({ searchParams }: DeliveriesPageProperties) => {
  const context = await requireStudio();
  const canManage = context.can("deliveries.manage");

  if (!(canManage || context.can("deliveries.view"))) {
    notFound();
  }

  const supabase = await createClient();
  const [{ filtro }, { data }, storage] = await Promise.all([
    searchParams,
    supabase
      .from("deliveries")
      .select(
        "id, created_at, status, expires_at, downloaded_at, purged_at, photos:delivery_photos(count), card:cards!deliveries_card_id_studio_id_fkey(title, client:clients(full_name))"
      )
      .not("photos.uploaded_at", "is", null)
      .order("created_at", { ascending: false })
      .limit(500),
    canManage ? loadStudioStorage(context.studio.id) : null,
  ]);
  const date = (value: string | Date) =>
    formatInZone(value, context.studio.timeZone, SHORT_DATE);
  const rows = (data ?? []).map((delivery): DeliveryRow => {
    const dates = {
      status: delivery.status,
      expiresAt: delivery.expires_at,
      purgedAt: delivery.purged_at,
    };
    const state = deliveryState(dates);
    const title = delivery.card?.title ?? "Sin tarjeta";
    const clientName = delivery.card?.client?.full_name ?? "Sin cliente";
    const deleteDate = deliveryDeleteDate(delivery.expires_at);
    const lines = {
      draft: `Creada el ${date(delivery.created_at)}`,
      open: `Hasta el ${deadlineLabel(delivery.expires_at ?? delivery.created_at, context.studio.timeZone, "short")}`,
      expired: `Se borran el ${date(deleteDate ?? delivery.created_at)}`,
      purged: `Borradas el ${date(delivery.purged_at ?? delivery.created_at)}`,
    };

    return {
      id: delivery.id,
      title,
      clientName,
      state,
      photos: delivery.photos[0]?.count ?? 0,
      downloaded: Boolean(delivery.downloaded_at),
      expiringSoon: isDeliveryExpiringSoon(dates),
      searchText: searchKey(`${title} ${clientName}`),
      dateLine: lines[state],
    };
  });

  return (
    <>
      <Header
        page="Entregas"
        tour="entregas"
        trail={[{ label: "Panel", href: "/" }]}
      />
      <div className="flex flex-1 flex-col gap-6 px-4 pt-4 pb-12 md:px-10">
        <div className="flex flex-col gap-2">
          <HudLabel align="start">
            Entregas · {String(rows.length).padStart(2, "0")}
          </HudLabel>
          <p className="max-w-prose text-muted-foreground text-sm">
            Las fotos finales de cada sesión, en alta. Se crean desde la tarjeta
            del cliente en el tablero.
          </p>
        </div>

        {!isStorageConfigured() && <StorageNotice />}

        {storage ? <StorageMeter className="max-w-md" {...storage} /> : null}

        {rows.length > 0 ? (
          <DeliveryList
            initialFilter={isDeliveryFilter(filtro) ? filtro : "all"}
            rows={rows}
          />
        ) : (
          <Panel className="flex flex-col items-center gap-3 border-dashed px-6 py-16 text-center">
            <PackageOpenIcon className="size-8 text-signal-ink/60" />
            <p className="font-bold font-mono text-xs uppercase tracking-[0.25em]">
              Sin entregas
            </p>
            <p className="max-w-sm text-muted-foreground text-sm">
              Abre la tarjeta de un cliente en el tablero y pulsa «Preparar
              entrega» para subir sus fotos finales.
            </p>
          </Panel>
        )}
      </div>
    </>
  );
};

export default DeliveriesPage;
