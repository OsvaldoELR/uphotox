"use client";

import { Panel } from "@repo/design-system/components/hud/panel";
import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { cn } from "@repo/design-system/lib/utils";
import { CheckIcon, ImagePlusIcon } from "lucide-react";
import Image from "next/image";
import {
  type ChangeEvent,
  type CSSProperties,
  useRef,
  useState,
  useTransition,
} from "react";
import { toast } from "sonner";
import {
  type BrandImage,
  removeBrandImage,
  updateBrandColor,
  uploadBrandImage,
} from "@/app/actions/brand";
import { StudioMark } from "@/components/studio-brand";
import {
  BRAND_SWATCHES,
  brandPalette,
  brandVariables,
  normalizeBrandColor,
} from "@/lib/brand";
import type { StudioBrand } from "@/lib/brand-assets";
import { compressImage } from "@/lib/compress-image";

/** The Uphotox cyan, shown for «sin color propio». */
const UPHOTOX_SWATCH = "#22d3ee";
/** Under the server action's 1 MB body limit, with room to spare. */
const MAX_UPLOAD = 950 * 1024;

const sectionLabel =
  "font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]";

const kilobytes = (bytes: number) =>
  `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** Logo keeps transparency; the cover is a JPEG (link previews read it). */
const shrink = async (kind: BrandImage, file: File) => {
  if (kind === "logo") {
    return compressImage(file, {
      alpha: true,
      maxSide: 600,
      name: "logo",
      quality: 0.9,
    });
  }

  const cover = await compressImage(file, {
    jpeg: true,
    maxSide: 1600,
    name: "portada",
    quality: 0.8,
  });

  return cover.size <= MAX_UPLOAD
    ? cover
    : compressImage(file, {
        jpeg: true,
        maxSide: 1280,
        name: "portada",
        quality: 0.7,
      });
};

const ImageField = ({
  hint,
  kind,
  label,
  url,
}: {
  readonly hint: string;
  readonly kind: BrandImage;
  readonly label: string;
  readonly url: string | null;
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const choose = () => inputRef.current?.click();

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
      const result = await uploadBrandImage(kind, data);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(kind === "logo" ? "Logo guardado" : "Portada guardada", {
        description: `${kilobytes(file.size)} → ${kilobytes(image.size)}`,
      });
    });
  };

  const remove = () =>
    startTransition(async () => {
      const result = await removeBrandImage(kind);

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
            kind === "logo" ? "h-28 p-4" : "aspect-[2/1] overflow-hidden"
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
            height={kind === "logo" ? 160 : 400}
            src={url}
            unoptimized
            width={kind === "logo" ? 480 : 800}
          />
        </div>
      ) : (
        <button
          className={cn(
            "flex w-full flex-col items-center justify-center gap-2 border border-dashed text-muted-foreground transition-colors hover:border-signal-ink/40 hover:text-signal-ink disabled:opacity-60",
            kind === "logo" ? "h-28" : "aspect-[2/1]"
          )}
          disabled={pending}
          onClick={choose}
          type="button"
        >
          <ImagePlusIcon className="size-6" />
          <span className="font-mono text-[11px] uppercase tracking-[0.14em]">
            {pending
              ? "Comprimiendo y subiendo..."
              : `Añadir ${kind === "logo" ? "logo" : "portada"}`}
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

const Swatch = ({
  color,
  name,
  onPick,
  selected,
}: {
  readonly color: string;
  readonly name: string;
  readonly onPick: () => void;
  readonly selected: boolean;
}) => (
  <button
    aria-label={name}
    aria-pressed={selected}
    className={cn(
      "grid size-9 place-content-center border transition-transform hover:scale-105",
      selected ? "border-foreground ring-2 ring-foreground/20" : "border-border"
    )}
    onClick={onPick}
    style={{ backgroundColor: color }}
    title={name}
    type="button"
  >
    {selected ? (
      <CheckIcon
        className="size-4"
        style={{ color: brandPalette(color).onAccent }}
      />
    ) : null}
  </button>
);

const ColorField = ({
  onChange,
  saved,
  value,
}: {
  readonly onChange: (color: string | null) => void;
  readonly saved: string | null;
  readonly value: string | null;
}) => {
  const [pending, startTransition] = useTransition();
  const [typed, setTyped] = useState(value ?? "");
  const changed = value !== saved;
  const faint = value ? brandPalette(value).faint : false;

  const pick = (color: string | null) => {
    onChange(color);
    setTyped(color ?? "");
  };

  const save = () =>
    startTransition(async () => {
      const result = await updateBrandColor(value);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(
        value ? "Color guardado" : "Vuelves a los colores de Uphotox"
      );
    });

  return (
    <section className="grid gap-3">
      <span className={sectionLabel}>Color</span>
      <div className="flex flex-wrap gap-2">
        <Swatch
          color={UPHOTOX_SWATCH}
          name="Sin color propio (cian de Uphotox)"
          onPick={() => pick(null)}
          selected={value === null}
        />
        {BRAND_SWATCHES.map((swatch) => (
          <Swatch
            color={swatch.color}
            key={swatch.color}
            name={swatch.name}
            onPick={() => pick(swatch.color)}
            selected={value === swatch.color}
          />
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid gap-2">
          <Label htmlFor="brand-color">Otro color</Label>
          <div className="flex items-center gap-2">
            <input
              aria-label="Elegir color"
              className="h-9 w-12 cursor-pointer border bg-transparent p-0.5"
              onChange={(event) => pick(event.target.value)}
              type="color"
              value={value ?? UPHOTOX_SWATCH}
            />
            <Input
              className="w-32 font-mono"
              id="brand-color"
              maxLength={7}
              onChange={(event) => {
                setTyped(event.target.value);
                const color = normalizeBrandColor(event.target.value);

                if (color) {
                  onChange(color);
                }
              }}
              placeholder="#b08d57"
              value={typed}
            />
          </div>
        </div>
        <Button
          disabled={pending || !changed}
          onClick={save}
          size="sm"
          type="button"
        >
          {pending ? "Guardando..." : "Guardar color"}
        </Button>
      </div>
      <p className="text-muted-foreground text-xs">
        Se usa en los botones, la barra de pasos y lo que el cliente marca. Los
        textos usan una versión más oscura cuando hace falta para que se lean
        bien.
      </p>
      {faint ? (
        <p className="text-flare text-xs">
          Es un color muy claro: los botones casi no se distinguirán del fondo
          blanco. Prueba con un tono algo más intenso.
        </p>
      ) : null}
      {changed ? (
        <p className="text-muted-foreground text-xs">
          La vista previa ya lo muestra; pulsa «Guardar color» para que lo vean
          tus clientes.
        </p>
      ) : null}
    </section>
  );
};

/** What the client sees: a phone-sized sketch of the booking form. */
const Preview = ({
  brand,
  color,
  formTitle,
  studioName,
}: {
  readonly brand: StudioBrand;
  readonly color: string | null;
  readonly formTitle: string;
  readonly studioName: string;
}) => {
  const style = (
    color ? brandVariables(brandPalette(color)) : {}
  ) as CSSProperties;

  return (
    <div className="grid gap-3 lg:sticky lg:top-4">
      <span className={sectionLabel}>Así lo verán tus clientes</span>
      <div
        className="mx-auto w-full max-w-[320px] overflow-hidden border bg-background shadow-sm"
        data-brand-preview
        style={style}
      >
        {brand.coverUrl ? (
          <Image
            alt=""
            className="aspect-[2/1] w-full object-cover"
            crossOrigin="anonymous"
            height={400}
            src={brand.coverUrl}
            unoptimized
            width={800}
          />
        ) : null}
        <div className="flex flex-col gap-3 p-4">
          <StudioMark
            logoUrl={brand.logoUrl}
            size="sm"
            studioName={studioName}
          />
          <p className="font-black font-mono text-lg uppercase leading-tight">
            {formTitle}
          </p>
          <div aria-hidden className="flex gap-1">
            {[0, 1, 2, 3].map((step) => (
              <span
                className={cn(
                  "h-1 flex-1",
                  step === 0 ? "bg-signal" : "bg-border"
                )}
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
          <p className="font-mono text-[10px] text-signal-ink uppercase tracking-[0.12em]">
            12 fotos · Libro 8×11
          </p>
          <div className="flex justify-end pt-1">
            <Button size="sm" tabIndex={-1} type="button">
              Continuar
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const BrandEditor = ({
  brand,
  formTitle,
  studioName,
}: {
  readonly brand: StudioBrand;
  readonly formTitle: string;
  readonly studioName: string;
}) => {
  const [color, setColor] = useState(brand.color);

  return (
    <div className="grid max-w-5xl gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Panel className="flex flex-col gap-8 p-6">
        <ImageField
          hint="Mejor un PNG con fondo transparente. Sale arriba del formulario de reserva, en la galería y en los correos a tus clientes; sin logo se muestra el nombre del estudio."
          kind="logo"
          label="Logo"
          url={brand.logoUrl}
        />
        <ColorField onChange={setColor} saved={brand.color} value={color} />
        <ImageField
          hint="Una foto horizontal de tu trabajo. Sale arriba del formulario de reserva y como imagen al compartir el enlace por WhatsApp o Instagram."
          kind="cover"
          label="Foto de portada"
          url={brand.coverUrl}
        />
      </Panel>
      <Preview
        brand={brand}
        color={color}
        formTitle={formTitle}
        studioName={studioName}
      />
    </div>
  );
};
