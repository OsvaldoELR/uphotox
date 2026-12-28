"use client";

import { DownloadIcon, MessageCircleIcon } from "lucide-react";
import Image from "next/image";
import { type CSSProperties, useCallback, useEffect, useState } from "react";
import { markDeliveryViewed } from "@/app/actions/client-delivery";
import { PhotoViewer } from "@/app/g/[token]/components/photo-viewer";
import { DeliveryCover, DeliveryStudio } from "@/components/delivery-cover";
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
      className="entrega-tile"
      // Grow well above 1 in all: below it, flex leaves part of the row empty.
      style={{
        flexGrow: ratio * 100,
        flexBasis: `calc(${ratio} * var(--row-height))`,
      }}
    >
      <button
        aria-label={`Ver ${photo.name}`}
        className="entrega-photo"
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
        className="entrega-chip"
        data-download={photo.id}
        href={downloadUrl(token, photo)}
      >
        <span>
          <DownloadIcon />
        </span>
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
  const { brand, cover, photos, studioName, theme, token } = delivery;
  const [open, setOpen] = useState<number | null>(null);
  const close = useCallback(() => setOpen(null), []);

  useEffect(() => {
    markDeliveryViewed(token).catch(() => {
      // Only a mark for the studio: the client's page works without it.
    });
  }, [token]);

  const write = (className: string) =>
    delivery.whatsappUrl ? (
      <a
        className={`entrega-button ${className}`}
        href={delivery.whatsappUrl}
        rel="noopener"
        target="_blank"
      >
        <MessageCircleIcon />
        Escribir al estudio
      </a>
    ) : null;

  return (
    <main
      className="entrega min-h-dvh"
      data-theme={theme}
      style={{ "--cover-screen": "100svh" } as CSSProperties}
    >
      {cover ? (
        <DeliveryCover
          action={
            <a className="entrega-button" data-solid href="#fotos">
              {photos.length === 1 ? "Ver mi foto" : "Ver mis fotos"}
            </a>
          }
          date={delivery.sessionDate}
          logoUrl={brand.logoUrl}
          photo={{
            alt: `Portada de ${delivery.cardTitle}`,
            height: cover.photo.height,
            position: cover.position,
            url: cover.photo.previewUrl,
            width: cover.photo.width,
          }}
          studioName={studioName}
          theme={theme}
          title={delivery.cardTitle}
        />
      ) : null}

      <div className="entrega-body">
        <section className="entrega-bar" id="fotos">
          <div>
            <h2>
              {photos.length === 1
                ? "Tu foto está lista"
                : `Tus ${photos.length} fotos están listas`}
            </h2>
            {deadline ? (
              <p data-deadline>
                {photos.length === 1 ? "Disponible" : "Disponibles"} hasta el{" "}
                {deadline}
              </p>
            ) : null}
          </div>
          <div className="entrega-actions">
            {write("entrega-only-wide")}
            <DownloadAll photos={photos} token={token} zips={delivery.zips} />
          </div>
        </section>

        {/* Rows aim at --row-height; each photo keeps its own proportions. */}
        <ul className="entrega-photos" data-delivered-photos>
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
            className="hidden h-0 grow-[99999] basis-0 md:block"
          />
        </ul>
      </div>

      <footer className="entrega-foot">
        <DeliveryStudio logoUrl={brand.logoUrl} name={studioName} />
        <p>Gracias por confiar en nosotros</p>
        {write("entrega-only-phone")}
      </footer>

      {open === null ? null : (
        <PhotoViewer
          footer={(photo) => {
            const current = photos.find((item) => item.id === photo.id);

            return current ? (
              <a
                className="entrega-button"
                data-solid
                href={downloadUrl(token, current)}
              >
                <DownloadIcon />
                Descargar ({formatBytes(current.bytes)})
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
