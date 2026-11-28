import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { CheckIcon, HeartIcon } from "lucide-react";
import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { StudioMark } from "@/components/studio-brand";
import { brandPalette, brandVariables } from "@/lib/brand";

/**
 * Small sketches of what the studio's clients see (booking form, selection
 * gallery, email), for Ajustes → Marca and Ajustes → Formulario de reserva.
 * The colour is applied with inline variables on the sketch only, so the app
 * around it keeps the Uphotox colours.
 */

const sketchLabel =
  "font-mono text-[10px] text-muted-foreground uppercase tracking-[0.3em]";

const colourStyle = (color: string | null) =>
  (color ? brandVariables(brandPalette(color)) : {}) as CSSProperties;

const Sketch = ({
  children,
  color,
  label,
  name,
}: {
  readonly children: ReactNode;
  readonly color: string | null;
  readonly label: string;
  readonly name: string;
}) => (
  <figure className="grid gap-2">
    <figcaption className={sketchLabel}>{label}</figcaption>
    <div
      className="w-full overflow-hidden border bg-background shadow-sm"
      data-brand-preview={name}
      style={colourStyle(color)}
    >
      {children}
    </div>
  </figure>
);

export interface PreviewBrand {
  readonly color: string | null;
  readonly logoUrl: string | null;
  readonly studioName: string;
}

/** First step of the booking form. */
export const FormPreview = ({
  brand,
  coverUrl,
  label = "Formulario de reserva",
  title,
}: {
  readonly brand: PreviewBrand;
  readonly coverUrl: string | null;
  readonly label?: string;
  readonly title: string;
}) => (
  <Sketch color={brand.color} label={label} name="form">
    {coverUrl ? (
      <Image
        alt=""
        className="aspect-[2/1] w-full object-cover"
        crossOrigin="anonymous"
        height={400}
        src={coverUrl}
        unoptimized
        width={800}
      />
    ) : null}
    <div className="flex flex-col gap-3 p-4">
      <StudioMark
        logoUrl={brand.logoUrl}
        size="sm"
        studioName={brand.studioName}
      />
      <p className="font-black font-mono text-lg uppercase leading-tight">
        {title}
      </p>
      <div aria-hidden className="flex gap-1">
        {[0, 1, 2, 3].map((step) => (
          <span
            className={cn("h-1 flex-1", step === 0 ? "bg-signal" : "bg-border")}
            key={step}
          />
        ))}
      </div>
      <div className="flex items-center gap-2 border border-signal-ink bg-signal/10 p-2.5 text-sm">
        <span className="grid size-4 place-content-center border border-signal-ink bg-signal text-primary-foreground">
          <CheckIcon className="size-3" />
        </span>
        Sesión de niños
      </div>
      <div className="flex items-center gap-2 border border-border p-2.5 text-sm">
        <span className="size-4 border border-border bg-field" />
        Smash Cake
      </div>
      <div className="flex justify-end pt-1">
        <Button size="sm" tabIndex={-1} type="button">
          Continuar
        </Button>
      </div>
    </div>
  </Sketch>
);

/** Header of the client's selection gallery. */
export const GalleryPreview = ({ brand }: { readonly brand: PreviewBrand }) => (
  <Sketch color={brand.color} label="Galería del cliente" name="gallery">
    <div className="flex flex-col gap-2 border-b bg-card p-4">
      <StudioMark
        logoUrl={brand.logoUrl}
        size="sm"
        studioName={brand.studioName}
      />
      <p className="font-black font-mono text-base uppercase leading-tight">
        Mateo
      </p>
      <span className="w-fit border border-signal-ink/40 px-2 py-0.5 font-mono text-[9px] text-signal-ink uppercase tracking-[0.14em]">
        Tu paquete · 12 fotos
      </span>
    </div>
    <div className="grid grid-cols-3 gap-1 p-1">
      {[0, 1, 2].map((photo) => (
        <div
          className={cn(
            "relative aspect-[3/2] bg-muted",
            photo === 0 && "ring-2 ring-signal ring-offset-1"
          )}
          key={photo}
        >
          {photo === 0 ? (
            <HeartIcon className="absolute right-1 bottom-1 size-3.5 fill-signal text-signal" />
          ) : null}
        </div>
      ))}
    </div>
  </Sketch>
);

/**
 * Top of a client email: the logo (or the name). Emails keep the Uphotox
 * colours; only the logo is the studio's.
 */
export const EmailPreview = ({ brand }: { readonly brand: PreviewBrand }) => (
  <Sketch color={null} label="Correo al cliente" name="email">
    <div className="flex flex-col gap-3 bg-lightbox p-4">
      <StudioMark
        logoUrl={brand.logoUrl}
        size="sm"
        studioName={brand.studioName}
      />
      <div className="border bg-white">
        <div className="h-[3px] bg-signal" />
        <div className="flex flex-col gap-1.5 p-3">
          <span className="font-mono text-[8px] text-signal-ink uppercase tracking-[0.25em]">
            Tu galería está lista
          </span>
          <span className="font-black font-mono text-sm uppercase">
            Hola, Ana
          </span>
          <span className="h-1.5 w-4/5 bg-muted" />
          <span className="h-1.5 w-3/5 bg-muted" />
        </div>
      </div>
    </div>
  </Sketch>
);
