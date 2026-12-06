"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { ImagePlusIcon } from "lucide-react";
import Image from "next/image";
import { type ChangeEvent, useRef, useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/app/actions/boards";
import { compressImage } from "@/lib/compress-image";

/**
 * Studio logo (Ajustes → Marca), a booking form's cover photo or a session
 * type's photo (Ajustes → Catálogo).
 */
export type BrandImageKind = "logo" | "cover" | "session";

const NOUNS: Record<BrandImageKind, string> = {
  logo: "logo",
  cover: "portada",
  session: "foto",
};

const SAVED: Record<BrandImageKind, string> = {
  logo: "Logo guardado",
  cover: "Portada guardada",
  session: "Foto guardada",
};

/** Frame of the preview and of the empty «Añadir…» button. */
const FRAMES: Record<BrandImageKind, string> = {
  logo: "h-28",
  cover: "aspect-[2/1]",
  session: "aspect-[3/2]",
};

/** Under the server action's 1 MB body limit, with room to spare. */
const MAX_UPLOAD = 950 * 1024;

const sectionLabel =
  "font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]";

const kilobytes = (bytes: number) =>
  `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** The server's cap for a logo (lib/brand-files.ts). */
const MAX_LOGO = 500 * 1024;

/**
 * Logo: PNG with its transparency (every email program shows it; WebP breaks
 * in Outlook and Gmail). The cover is a JPEG (link previews read it).
 */
const shrink = async (kind: BrandImageKind, file: File) => {
  if (kind === "logo") {
    const logo = await compressImage(file, {
      maxSide: 600,
      name: "logo",
      png: true,
    });

    return logo.size <= MAX_LOGO
      ? logo
      : compressImage(file, { maxSide: 400, name: "logo", png: true });
  }

  // The session photo shows smaller than the cover: 1200 px is plenty.
  const big = kind === "cover" ? 1600 : 1200;
  const cover = await compressImage(file, {
    jpeg: true,
    maxSide: big,
    name: NOUNS[kind],
    quality: 0.8,
  });

  return cover.size <= MAX_UPLOAD
    ? cover
    : compressImage(file, {
        jpeg: true,
        maxSide: 1024,
        name: NOUNS[kind],
        quality: 0.7,
      });
};

/**
 * Pick, compress in the browser, upload, change or remove one brand image.
 * The actions receive the compressed file as «image».
 */
export const BrandImageField = ({
  hint,
  kind,
  label,
  onRemove,
  onUpload,
  url,
}: {
  readonly hint: string;
  readonly kind: BrandImageKind;
  readonly label: string;
  readonly onRemove: () => Promise<ActionResult>;
  readonly onUpload: (data: FormData) => Promise<ActionResult>;
  readonly url: string | null;
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const choose = () => inputRef.current?.click();
  const noun = NOUNS[kind];

  const upload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) {
      return;
    }

    startTransition(async () => {
      let image: File;

      try {
        image = await shrink(kind, file);
      } catch {
        toast.error("No se pudo leer esa imagen. Prueba con un JPG o PNG.");
        return;
      }

      const data = new FormData();
      data.set("image", image);
      const result = await onUpload(data);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(SAVED[kind], {
        description: `${kilobytes(file.size)} → ${kilobytes(image.size)}`,
      });
    });
  };

  const remove = () =>
    startTransition(async () => {
      const result = await onRemove();

      if ("error" in result) {
        toast.error(result.error);
      }
    });

  return (
    <section className="grid gap-3">
      <span className={sectionLabel}>{label}</span>
      <input
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        data-brand-input={kind}
        onChange={upload}
        ref={inputRef}
        type="file"
      />
      {url ? (
        <div
          className={cn(
            "flex items-center justify-center border bg-background",
            FRAMES[kind],
            kind === "logo" ? "p-4" : "overflow-hidden"
          )}
        >
          <Image
            alt={label}
            className={
              kind === "logo"
                ? "h-full w-auto max-w-full object-contain"
                : "size-full object-cover"
            }
            crossOrigin="anonymous"
            height={{ logo: 160, cover: 400, session: 533 }[kind]}
            src={url}
            unoptimized
            width={kind === "logo" ? 480 : 800}
          />
        </div>
      ) : (
        <button
          className={cn(
            "flex w-full flex-col items-center justify-center gap-2 border border-dashed text-muted-foreground transition-colors hover:border-signal-ink/40 hover:text-signal-ink disabled:opacity-60",
            FRAMES[kind]
          )}
          disabled={pending}
          onClick={choose}
          type="button"
        >
          <ImagePlusIcon className="size-6" />
          <span className="font-mono text-[11px] uppercase tracking-[0.14em]">
            {pending ? "Comprimiendo y subiendo..." : `Añadir ${noun}`}
          </span>
        </button>
      )}
      <p className="text-muted-foreground text-xs">{hint}</p>
      {url ? (
        <div className="flex gap-2">
          <Button
            disabled={pending}
            onClick={choose}
            size="sm"
            type="button"
            variant="outline"
          >
            {pending ? "Subiendo..." : "Cambiar"}
          </Button>
          <Button
            disabled={pending}
            onClick={remove}
            size="sm"
            type="button"
            variant="ghost"
          >
            Quitar
          </Button>
        </div>
      ) : null}
    </section>
  );
};
