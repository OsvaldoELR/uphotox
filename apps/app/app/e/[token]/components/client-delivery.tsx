"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { DownloadIcon, MessageCircleIcon } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { markDeliveryViewed } from "@/app/actions/client-delivery";
import { PhotoViewer } from "@/app/g/[token]/components/photo-viewer";
import { StudioMark } from "@/components/studio-brand";
import { formatBytes } from "@/lib/delivery";
import type { ClientDelivery, DeliveredPhoto } from "../data";
import { DownloadAll } from "./download-all";

const NO_PICKS: ReadonlySet<number> = new Set();

const downloadUrl = (token: string, photo: DeliveredPhoto) =>
  `/e/${token}/foto/${photo.id}`;

const PhotoTile = ({
  onOpen,
  photo,
  token,
}: {
  readonly onOpen: () => void;
  readonly photo: DeliveredPhoto;
  readonly token: string;
}) => {
  const ratio = photo.width / photo.height;

  return (
    <li
      className="relative overflow-hidden bg-secondary"
      // Grow well above 1 in all: below it, flex leaves part of the row empty.
      style={{
        flexGrow: ratio * 100,
        flexBasis: `calc(${ratio} * var(--row-height))`,
      }}
    >
      <button
        aria-label={`Ver ${photo.name}`}
        className="block w-full focus-visible:outline-2 focus-visible:outline-signal-ink focus-visible:-outline-offset-2"
        onClick={onOpen}
        style={{ aspectRatio: ratio }}
        type="button"
      >
        <Image
          alt={`Foto ${photo.name}`}
          className="size-full object-cover"
          crossOrigin="anonymous"
          draggable={false}
          height={photo.height}
          loading="lazy"
          src={photo.thumbnailUrl}
          unoptimized
          width={photo.width}
        />
      </button>
      {/* A plain link: the server answers with the file as an attachment. */}
      <a
        aria-label={`Descargar ${photo.name}`}
        className="absolute right-2 bottom-2 flex size-11 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75"
        data-download={photo.id}
        href={downloadUrl(token, photo)}
      >
        <DownloadIcon className="size-5" />
      </a>
    </li>
  );
};

/** The client's final photos: see them large and download each original. */
export const ClientDeliveryView = ({
  deadline,
  delivery,
}: {
  /** «12 de diciembre», in the studio's zone. */
  readonly deadline: string | null;
  readonly delivery: ClientDelivery;
}) => {
  const { photos, token } = delivery;
  const [open, setOpen] = useState<number | null>(null);
  const close = useCallback(() => setOpen(null), []);

  useEffect(() => {
    markDeliveryViewed(token).catch(() => {
      // Only a mark for the studio: the client's page works without it.
    });
  }, [token]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-7xl flex-col gap-6 px-3 pt-6 pb-16 sm:px-6 sm:pt-10">
      <header className="grid gap-4 px-1">
        <StudioMark
          logoUrl={delivery.brand.logoUrl}
          studioName={delivery.studioName}
        />
        <div className="grid gap-2">
          <h1 className="font-black font-mono text-2xl uppercase tracking-[-0.02em] sm:text-4xl">
            {delivery.cardTitle}
          </h1>
          <p className="max-w-prose text-muted-foreground text-sm">
            {photos.length === 1
              ? "Tu foto está lista"
              : `Tus ${photos.length} fotos están listas`}
            . Toca una para verla en grande, o descárgala en alta resolución con
            su flecha.
          </p>
        </div>
        <DownloadAll photos={photos} token={token} zips={delivery.zips} />
        <div className="flex flex-wrap items-center gap-3">
          {deadline ? (
            <p
              className="border border-signal-ink/30 px-3 py-1.5 font-mono text-[11px] text-signal-ink uppercase tracking-[0.12em]"
              data-deadline
            >
              Disponibles hasta el {deadline}
            </p>
          ) : null}
          {delivery.whatsappUrl ? (
            <Button asChild size="sm" variant="outline">
              <a href={delivery.whatsappUrl} rel="noopener" target="_blank">
                <MessageCircleIcon className="size-4" />
                Escribir al estudio
              </a>
            </Button>
          ) : null}
        </div>
      </header>

      {/* Rows aim at this height; each photo keeps its own proportions. */}
      <ul
        className="flex flex-wrap gap-1.5 [--row-height:150px] sm:gap-2 sm:[--row-height:200px]"
        data-delivered-photos
      >
        {photos.map((photo, index) => (
          <PhotoTile
            key={photo.id}
            onOpen={() => setOpen(index)}
            photo={photo}
            token={token}
          />
        ))}
        {/* Takes the rest of the last row, so its photos are not stretched
            (on a phone they fill it). */}
        <li
          aria-hidden="true"
          className="hidden h-0 grow-[99999] basis-0 sm:block"
        />
      </ul>

      {open === null ? null : (
        <PhotoViewer
          footer={(photo) => {
            const current = photos.find((item) => item.id === photo.id);

            return current ? (
              <a
                className="flex h-12 items-center gap-2 rounded-full bg-signal px-6 font-bold font-mono text-primary-foreground text-xs uppercase tracking-[0.14em]"
                href={downloadUrl(token, current)}
              >
                <DownloadIcon className="size-5" />
                Descargar · {formatBytes(current.bytes)}
              </a>
            ) : null;
          }}
          index={open}
          onClose={close}
          onIndexChange={setOpen}
          photos={photos}
          picked={NO_PICKS}
        />
      )}
    </main>
  );
};
