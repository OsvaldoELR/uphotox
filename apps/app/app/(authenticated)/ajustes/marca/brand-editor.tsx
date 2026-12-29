"use client";

import { Panel } from "@repo/design-system/components/hud/panel";
import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { cn } from "@repo/design-system/lib/utils";
import { CheckIcon } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  removeStudioLogo,
  updateBrandColor,
  uploadStudioLogo,
} from "@/app/actions/brand";
import { BrandImageField } from "@/components/brand-image-field";
import {
  EmailPreview,
  FormPreview,
  GalleryPreview,
} from "@/components/brand-previews";
import { BRAND_SWATCHES, brandPalette, normalizeBrandColor } from "@/lib/brand";
import type { StudioBrand } from "@/lib/brand-assets";

/** The Uphotox cyan, shown for «sin color propio». */
const UPHOTOX_SWATCH = "#22d3ee";

const sectionLabel =
  "font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]";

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
    <section className="grid gap-3" data-tour="brand-color">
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

/**
 * Ajustes → Marca: the studio's logo and colour, with sketches of the three
 * places its clients see them. The booking form's cover photo is set in the
 * form's own page (each form has its own).
 */
export const BrandEditor = ({
  brand,
  form,
  studioName,
}: {
  readonly brand: StudioBrand;
  /** The studio's booking form, if it has one (its title and cover). */
  readonly form: {
    readonly coverUrl: string | null;
    readonly title: string;
  } | null;
  readonly studioName: string;
}) => {
  const [color, setColor] = useState(brand.color);
  const preview = { color, logoUrl: brand.logoUrl, studioName };

  return (
    <div className="grid max-w-5xl gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Panel className="flex flex-col gap-8 p-6">
        <div data-tour="brand-logo">
          <BrandImageField
            hint="Mejor un PNG con fondo transparente. Sin logo se muestra el nombre del estudio."
            kind="logo"
            label="Logo"
            onRemove={removeStudioLogo}
            onUpload={uploadStudioLogo}
            url={brand.logoUrl}
          />
        </div>
        <ColorField onChange={setColor} saved={brand.color} value={color} />
        <p className="border-t pt-5 text-muted-foreground text-sm">
          La foto de portada es de cada formulario: se pone en{" "}
          <Link
            className="text-signal-ink underline underline-offset-2"
            href="/ajustes/formulario"
          >
            Ajustes → Formulario de reserva
          </Link>
          .
        </p>
      </Panel>
      <div
        className="grid content-start gap-5 lg:sticky lg:top-4"
        data-tour="brand-preview"
      >
        <span className={sectionLabel}>Así lo verán tus clientes</span>
        <FormPreview
          brand={preview}
          coverUrl={form?.coverUrl ?? null}
          title={form?.title ?? "Reserva tu sesión"}
        />
        <GalleryPreview brand={preview} />
        <EmailPreview brand={preview} />
      </div>
    </div>
  );
};
