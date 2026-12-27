import { createClient } from "@repo/database/server";
import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import { Panel } from "@repo/design-system/components/hud/panel";
import { isStorageConfigured } from "@repo/storage";
import { ChevronRightIcon, PackageOpenIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StorageMeter } from "@/components/storage-meter";
import { formatInZone } from "@/lib/dates";
import { loadStudioStorage } from "@/lib/delivery-data";
import { requireStudio } from "@/lib/studio";
import { Header } from "../components/header";
import { StorageNotice } from "../galerias/components/storage-notice";

export const metadata: Metadata = {
  title: "Entregas · Uphotox",
  description: "Las fotos finales de cada sesión.",
};

const DeliveriesPage = async () => {
  const context = await requireStudio();
  const canManage = context.can("deliveries.manage");

  if (!(canManage || context.can("deliveries.view"))) {
    notFound();
  }

  const supabase = await createClient();
  const [{ data }, storage] = await Promise.all([
    supabase
      .from("deliveries")
      .select(
        "id, created_at, photos:delivery_photos(count), card:cards!deliveries_card_id_studio_id_fkey(title, client:clients(full_name))"
      )
      .not("photos.uploaded_at", "is", null)
      .order("created_at", { ascending: false })
      .limit(500),
    canManage ? loadStudioStorage(context.studio.id) : null,
  ]);
  const deliveries = data ?? [];

  return (
    <>
      <Header page="Entregas" trail={[{ label: "Panel", href: "/" }]} />
      <div className="flex flex-1 flex-col gap-6 px-4 pt-4 pb-12 md:px-10">
        <div className="flex flex-col gap-2">
          <HudLabel align="start">
            Entregas · {String(deliveries.length).padStart(2, "0")}
          </HudLabel>
          <p className="max-w-prose text-muted-foreground text-sm">
            Las fotos finales de cada sesión, en alta. Se crean desde la tarjeta
            del cliente en el tablero.
          </p>
        </div>

        {!isStorageConfigured() && <StorageNotice />}

        {storage ? <StorageMeter className="max-w-md" {...storage} /> : null}

        {deliveries.length > 0 ? (
          <ul className="grid gap-px border bg-border">
            {deliveries.map((delivery) => {
              const title = delivery.card?.title ?? "Sin tarjeta";
              const client = delivery.card?.client?.full_name;
              const photos = delivery.photos[0]?.count ?? 0;

              return (
                <li key={delivery.id}>
                  <Link
                    className="flex items-center justify-between gap-4 bg-card px-4 py-3 transition-colors hover:bg-accent"
                    href={`/entregas/${delivery.id}`}
                  >
                    <span className="grid min-w-0 gap-1">
                      <span className="truncate font-semibold text-sm">
                        {title}
                      </span>
                      <span className="truncate text-muted-foreground text-xs">
                        {client && client !== title ? `${client} · ` : ""}
                        Creada el{" "}
                        {formatInZone(
                          delivery.created_at,
                          context.studio.timeZone,
                          { day: "numeric", month: "short" }
                        )}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3 font-mono text-[10px] text-muted-foreground uppercase tabular-nums tracking-[0.12em]">
                      {photos} {photos === 1 ? "foto" : "fotos"}
                      <ChevronRightIcon className="size-4 text-signal-ink" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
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
