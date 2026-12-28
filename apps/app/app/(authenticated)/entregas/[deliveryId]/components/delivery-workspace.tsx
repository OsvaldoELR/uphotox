"use client";

import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@repo/design-system/components/ui/alert-dialog";
import { Button } from "@repo/design-system/components/ui/button";
import { XIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { deleteDelivery, deleteDeliveryPhotos } from "@/app/actions/deliveries";
import { DeliveryStateChip } from "@/components/delivery-state-chip";
import { startNavigationProgress } from "@/components/navigation-progress";
import { StorageMeter } from "@/components/storage-meter";
import { type DeliveryState, formatBytes } from "@/lib/delivery";
import { DeliveryLookForm, type DeliveryLookProperties } from "./delivery-look";
import { DeliveryShare, type DeliveryShareProperties } from "./delivery-share";
import { DeliveryUploader } from "./delivery-uploader";

export interface DeliveryPhoto {
  /** Size of the original. */
  readonly bytes: number;
  readonly fileName: string;
  readonly height: number;
  readonly id: number;
  /** Screen copy, for the cover. */
  readonly previewUrl: string | null;
  readonly thumbnailUrl: string | null;
  readonly width: number;
}

interface DeliveryWorkspaceProperties {
  readonly canManage: boolean;
  readonly card: {
    readonly boardId: number;
    readonly clientName: string | null;
    readonly id: number;
    readonly title: string;
  };
  readonly deliveryId: number;
  /** Theme and cover of the client's page. */
  readonly look: Omit<
    DeliveryLookProperties,
    "deliveryId" | "photos" | "title"
  >;
  readonly photos: readonly DeliveryPhoto[];
  /** Sending, sharing and what the client did. */
  readonly share: Omit<
    DeliveryShareProperties,
    "canManage" | "deliveryId" | "hasPhotos" | "state"
  >;
  readonly state: DeliveryState;
  /** Null for members who cannot upload. */
  readonly storage: { readonly limit: number; readonly used: number } | null;
  readonly storageReady: boolean;
}

const sectionLabel = "font-bold font-mono text-sm uppercase tracking-[0.12em]";

const PhotoGrid = ({
  canManage,
  deliveryId,
  photos,
}: Pick<
  DeliveryWorkspaceProperties,
  "canManage" | "deliveryId" | "photos"
>) => {
  const [pending, startTransition] = useTransition();

  const remove = (photo: DeliveryPhoto) => {
    startTransition(async () => {
      const result = await deleteDeliveryPhotos(deliveryId, [photo.id]);

      if ("error" in result) {
        toast.error(result.error);
      }
    });
  };

  if (photos.length === 0) {
    return (
      <p className="border border-dashed px-4 py-10 text-center text-muted-foreground text-sm">
        Todavía no hay fotos en esta entrega.
      </p>
    );
  }

  return (
    <ul
      className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-8"
      data-delivery-photos
    >
      {photos.map((photo) => (
        <li className="group relative grid gap-1" key={photo.id}>
          <div className="relative aspect-square overflow-hidden border bg-secondary">
            {photo.thumbnailUrl ? (
              <Image
                alt={photo.fileName}
                className="size-full object-cover"
                crossOrigin="anonymous"
                draggable={false}
                height={300}
                loading="lazy"
                src={photo.thumbnailUrl}
                unoptimized
                width={300}
              />
            ) : (
              <span className="flex size-full items-center justify-center p-2 text-center font-mono text-[10px] text-muted-foreground uppercase tracking-[0.12em]">
                Sin vista previa
              </span>
            )}
            {canManage && (
              <Button
                aria-label={`Quitar ${photo.fileName}`}
                className="absolute top-1 right-1 size-7 bg-background/85 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                disabled={pending}
                onClick={() => remove(photo)}
                size="icon"
                type="button"
                variant="ghost"
              >
                <XIcon className="size-4" />
              </Button>
            )}
          </div>
          <span className="truncate font-mono text-[10px] text-muted-foreground tracking-[0.04em]">
            {photo.fileName} · {formatBytes(photo.bytes)}
          </span>
        </li>
      ))}
    </ul>
  );
};

const DangerZone = ({
  deliveryId,
  title,
}: {
  readonly deliveryId: number;
  readonly title: string;
}) => {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const remove = () => {
    startTransition(async () => {
      const result = await deleteDelivery(deliveryId);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success("Entrega eliminada");
      startNavigationProgress();
      router.push("/entregas");
    });
  };

  return (
    <section className="flex flex-wrap items-center justify-between gap-3 border-t pt-6">
      <p className="max-w-prose text-muted-foreground text-sm">
        Las fotos ocupan espacio hasta que las quites, elimines la entrega o se
        borren solas al terminar el plazo del cliente.
      </p>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button disabled={pending} variant="ghost">
            Eliminar entrega
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              ¿Eliminar la entrega de «{title}»?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Se borran sus fotos del almacenamiento y el enlace del cliente
              deja de funcionar. La tarjeta se conserva.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={remove}>Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
};

export const DeliveryWorkspace = ({
  canManage,
  card,
  deliveryId,
  look,
  photos,
  share,
  state,
  storage,
  storageReady,
}: DeliveryWorkspaceProperties) => {
  const purged = state === "purged";
  const editable = canManage && !purged;
  const total = photos.reduce((sum, photo) => sum + photo.bytes, 0);

  return (
    <div className="flex flex-1 flex-col gap-10 px-4 pt-4 pb-12 md:px-10">
      <section className="flex flex-col gap-4">
        <HudLabel align="start">Entrega</HudLabel>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="grid gap-1">
            <h1 className="font-black font-mono text-3xl uppercase tracking-[-0.02em] md:text-4xl">
              {card.title}
            </h1>
            <p className="text-muted-foreground text-sm">
              {card.clientName && card.clientName !== card.title
                ? `${card.clientName} · `
                : ""}
              {photos.length} {photos.length === 1 ? "foto" : "fotos"}
              {photos.length > 0 ? ` · ${formatBytes(total)}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <DeliveryStateChip
              downloaded={Boolean(share.downloadedAt)}
              state={state}
            />
            <Button asChild size="sm" variant="outline">
              <Link href={`/tableros/${card.boardId}?tarjeta=${card.id}`}>
                Ver tarjeta
              </Link>
            </Button>
          </div>
        </div>
        {storage ? <StorageMeter className="max-w-md" {...storage} /> : null}
      </section>

      {purged ? null : (
        <DeliveryShare
          {...share}
          canManage={canManage}
          deliveryId={deliveryId}
          hasPhotos={photos.length > 0}
          state={state}
        />
      )}

      {editable && (
        <section className="grid gap-3" data-tour="delivery-upload">
          <h2 className={sectionLabel}>
            <span className="text-signal-ink">01</span> Subir fotos
          </h2>
          {storageReady ? (
            <DeliveryUploader deliveryId={deliveryId} />
          ) : (
            <p className="text-muted-foreground text-sm">
              Falta conectar el almacenamiento de fotos.
            </p>
          )}
        </section>
      )}

      {purged && (
        <p className="border px-4 py-3 text-muted-foreground text-sm">
          Las fotos de esta entrega ya se borraron del almacenamiento. Se
          conservan los nombres de archivo.
        </p>
      )}

      <section className="grid gap-3" data-tour="delivery-photos">
        <h2 className={sectionLabel}>
          <span className="text-signal-ink">{editable ? "02" : "01"}</span>{" "}
          Fotos
        </h2>
        <PhotoGrid
          canManage={editable}
          deliveryId={deliveryId}
          photos={photos}
        />
      </section>

      {editable && (
        <section className="grid gap-4" data-tour="delivery-look">
          <div className="grid gap-1">
            <h2 className={sectionLabel}>
              <span className="text-signal-ink">03</span> Tema y portada
            </h2>
            <p className="max-w-prose text-muted-foreground text-sm">
              Cómo se abre la entrega en la pantalla del cliente.
            </p>
          </div>
          <DeliveryLookForm
            {...look}
            deliveryId={deliveryId}
            photos={photos}
            title={card.title}
          />
        </section>
      )}

      {canManage && <DangerZone deliveryId={deliveryId} title={card.title} />}
    </div>
  );
};
