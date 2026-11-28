"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { CopyIcon, DownloadIcon } from "lucide-react";
import Image from "next/image";
import { useMemo } from "react";
import { toast } from "sonner";
import {
  bookingFormUrl,
  bookingQrSvg,
  embedSnippet,
  qrFileName,
} from "@/lib/booking-share";

/** Printed QR: big enough for a poster, still a small file. */
const PNG_SIDE = 1200;

const sectionLabel =
  "font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]";

const svgDataUrl = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

const download = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** Draws the SVG on a canvas: a sharp PNG for printing. */
export const qrPng = (svg: string) =>
  new Promise<Blob>((resolve, reject) => {
    const image = new window.Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = PNG_SIDE;
      canvas.height = PNG_SIDE;
      const context = canvas.getContext("2d");

      if (!context) {
        reject(new Error("Canvas 2D no disponible"));
        return;
      }

      // Crisp modules: no smoothing when scaling the small SVG up.
      context.imageSmoothingEnabled = false;
      context.drawImage(image, 0, 0, PNG_SIDE, PNG_SIDE);
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("PNG"))),
        "image/png"
      );
    };
    image.onerror = () => reject(new Error("QR"));
    image.src = svgDataUrl(svg);
  });

const copyText = async (text: string, done: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    toast.error("No se pudo copiar; selecciónalo y cópialo a mano.");
  }
};

/**
 * Ajustes → Formulario de reserva → «Compartir»: the form's QR code (to
 * print or post) and the code that puts the form inside the studio's own
 * website.
 */
export const ShareForm = ({
  appUrl,
  enabled,
  slug,
  title,
}: {
  readonly appUrl: string;
  readonly enabled: boolean;
  readonly slug: string;
  readonly title: string;
}) => {
  const url = bookingFormUrl(appUrl, slug);
  const svg = useMemo(() => bookingQrSvg(url), [url]);
  const snippet = embedSnippet({ appUrl, slug, title });

  const savePng = async () => {
    try {
      download(await qrPng(svg), qrFileName(slug, "png"));
    } catch {
      toast.error("No se pudo crear la imagen. Prueba con el SVG.");
    }
  };

  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] md:gap-10">
      <section className="grid content-start gap-3">
        <span className={sectionLabel}>Código QR</span>
        <Image
          alt={`Código QR de ${url}`}
          className="aspect-square w-full max-w-56 border bg-white"
          data-booking-qr
          height={224}
          src={svgDataUrl(svg)}
          unoptimized
          width={224}
        />
        <p className="text-muted-foreground text-xs">
          Lleva a tu formulario. Para el mostrador, tarjetas, flyers o una
          historia de Instagram.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={savePng} size="sm" type="button" variant="outline">
            <DownloadIcon />
            PNG
          </Button>
          <Button
            onClick={() =>
              download(
                new Blob([svg], { type: "image/svg+xml" }),
                qrFileName(slug, "svg")
              )
            }
            size="sm"
            type="button"
            variant="ghost"
          >
            <DownloadIcon />
            SVG
          </Button>
        </div>
      </section>
      <section className="grid content-start gap-3">
        <span className={sectionLabel}>Ponerlo en tu web</span>
        <p className="text-muted-foreground text-sm">
          Copia este código y pégalo en un bloque de «HTML», «código» o
          «insertar» de tu web (Pixieset, Wix, Squarespace, WordPress…). El
          formulario sale dentro de tu página y crece con cada paso.
        </p>
        <Textarea
          aria-label="Código para insertar el formulario"
          className="min-h-40 font-mono text-[11px] leading-relaxed"
          data-booking-embed
          onFocus={(event) => event.currentTarget.select()}
          readOnly
          value={snippet}
        />
        <Button
          className="w-fit"
          onClick={() => copyText(snippet, "Código copiado")}
          size="sm"
          type="button"
        >
          <CopyIcon />
          Copiar código
        </Button>
        {enabled ? null : (
          <p className="text-flare text-xs">
            El formulario está apagado: mientras tanto, en tu web y por el QR se
            verá «Reservas cerradas».
          </p>
        )}
      </section>
    </div>
  );
};
