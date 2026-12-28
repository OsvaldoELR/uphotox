"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import Image from "next/image";
import {
  type KeyboardEvent,
  type MouseEvent,
  useState,
  useTransition,
} from "react";
import { toast } from "sonner";
import {
  type DeliveryLook,
  updateDeliveryLook,
} from "@/app/actions/deliveries";
import { DeliveryPreview } from "@/components/delivery-preview";
import { DeliveryThemePicker } from "@/components/delivery-theme-picker";
import {
  type CoverChoice,
  type CoverFocus,
  coverFocus,
  coverPhoto,
  DELIVERY_THEMES,
  type DeliveryThemeFonts,
  type DeliveryThemeKey,
  focusPosition,
} from "@/lib/delivery-themes";
import type { DeliveryPhoto } from "./delivery-workspace";

const NO_CHOICE: CoverChoice = { photoId: null, x: null, y: null };
/** One arrow key moves the point this much, in %. */
const KEY_STEP = 5;

const KEY_MOVES: Record<string, CoverFocus> = {
  ArrowDown: { x: 0, y: KEY_STEP },
  ArrowLeft: { x: -KEY_STEP, y: 0 },
  ArrowRight: { x: KEY_STEP, y: 0 },
  ArrowUp: { x: 0, y: -KEY_STEP },
};

const percent = (value: number) =>
  Math.round(Math.min(100, Math.max(0, value)));

const label = "font-bold font-mono text-xs uppercase tracking-[0.12em]";

export interface DeliveryLookProperties {
  readonly choice: CoverChoice;
  readonly date: string | null;
  readonly deliveryId: number;
  readonly fonts: Record<DeliveryThemeKey, DeliveryThemeFonts>;
  readonly logoUrl: string | null;
  readonly photos: readonly DeliveryPhoto[];
  readonly studioName: string;
  readonly studioTheme: DeliveryThemeKey;
  /** The delivery's own theme; null = the studio's. */
  readonly theme: DeliveryThemeKey | null;
  readonly title: string;
}

/** The whole photo, to mark the part every screen has to show. */
const FocusPicker = ({
  focus,
  onChange,
  photo,
}: {
  readonly focus: CoverFocus;
  readonly onChange: (focus: CoverFocus) => void;
  readonly photo: DeliveryPhoto;
}) => {
  const click = (event: MouseEvent<HTMLButtonElement>) => {
    // Enter and Space also «click», with no point.
    if (event.detail === 0) {
      return;
    }

    const box = event.currentTarget.getBoundingClientRect();
    onChange({
      x: percent(((event.clientX - box.left) / box.width) * 100),
      y: percent(((event.clientY - box.top) / box.height) * 100),
    });
  };

  const press = (event: KeyboardEvent) => {
    const move = KEY_MOVES[event.key];

    if (move) {
      event.preventDefault();
      onChange({
        x: percent(focus.x + move.x),
        y: percent(focus.y + move.y),
      });
    }
  };

  return (
    <button
      aria-label="Parte de la foto que siempre se ve. Muévela con las flechas."
      className="relative block w-fit cursor-crosshair overflow-hidden border focus-visible:outline-2 focus-visible:outline-signal-ink focus-visible:outline-offset-2"
      data-cover-focus={focusPosition(focus)}
      onClick={click}
      onKeyDown={press}
      type="button"
    >
      <Image
        alt=""
        className="max-h-72 w-auto max-w-full"
        crossOrigin="anonymous"
        draggable={false}
        height={photo.height}
        src={photo.previewUrl ?? ""}
        unoptimized
        width={photo.width}
      />
      <span
        className="pointer-events-none absolute size-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/45%),inset_0_0_0_1px_rgb(0_0_0/45%)]"
        style={{ left: `${focus.x}%`, top: `${focus.y}%` }}
      />
    </button>
  );
};

const CoverStrip = ({
  chosenId,
  onChoose,
  photos,
}: {
  readonly chosenId: number;
  readonly onChoose: (photo: DeliveryPhoto) => void;
  readonly photos: readonly DeliveryPhoto[];
}) => (
  <ul
    className="flex max-h-72 flex-wrap content-start gap-2 overflow-y-auto p-1"
    data-cover-photos
  >
    {photos.map((photo) => (
      <li key={photo.id}>
        <button
          aria-label={`Portada: ${photo.fileName}`}
          aria-pressed={photo.id === chosenId}
          className={cn(
            "block size-16 overflow-hidden border bg-secondary focus-visible:outline-2 focus-visible:outline-signal-ink",
            photo.id === chosenId && "ring-2 ring-signal-ink"
          )}
          onClick={() => onChoose(photo)}
          type="button"
        >
          {photo.thumbnailUrl ? (
            <Image
              alt=""
              className="size-full object-cover"
              crossOrigin="anonymous"
              draggable={false}
              height={64}
              loading="lazy"
              src={photo.thumbnailUrl}
              unoptimized
              width={64}
            />
          ) : null}
        </button>
      </li>
    ))}
  </ul>
);

/** Theme and cover of the client's page, seen as they change. */
export const DeliveryLookForm = ({
  choice,
  date,
  deliveryId,
  fonts,
  logoUrl,
  photos,
  studioName,
  studioTheme,
  theme: savedTheme,
  title,
}: DeliveryLookProperties) => {
  const [pending, startTransition] = useTransition();
  // Null = nothing changed since the last save.
  const [draft, setDraft] = useState<{
    readonly choice: CoverChoice;
    readonly theme: DeliveryThemeKey | null;
  } | null>(null);
  const look = draft ?? { choice, theme: savedTheme };
  const theme = look.theme ?? studioTheme;
  const photo = coverPhoto(photos, look.choice.photoId);
  const focus = photo ? coverFocus(photo, look.choice) : null;
  const cover = { date, logoUrl, studioName };
  const image = (url: string | null | undefined) =>
    photo && focus && url
      ? {
          alt: "",
          height: photo.height,
          position: focusPosition(focus),
          url,
          width: photo.width,
        }
      : null;
  const large = image(photo?.previewUrl);

  const setFocus = (photoId: number, { x, y }: CoverFocus) =>
    setDraft({ ...look, choice: { photoId, x, y } });

  const save = () => {
    const values: DeliveryLook = {
      theme: look.theme,
      cover:
        photo && focus && look.choice.photoId === photo.id
          ? { photoId: photo.id, ...focus }
          : null,
    };

    startTransition(async () => {
      const result = await updateDeliveryLook(deliveryId, values);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      setDraft(null);
      toast.success("Tema y portada guardados");
    });
  };

  return (
    <div className="grid gap-6" data-delivery-look>
      {large && photo && focus ? (
        <>
          <div className="grid max-w-5xl items-start gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,26%)]">
            <DeliveryPreview
              {...cover}
              className="border"
              fonts={fonts[theme]}
              photo={large}
              screen="computer"
              theme={theme}
              title={title}
            />
            <DeliveryPreview
              {...cover}
              className="hidden border sm:block"
              fonts={fonts[theme]}
              photo={large}
              screen="phone"
              theme={theme}
              title={title}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="grid content-start gap-2">
              <h3 className={label}>Foto de portada</h3>
              <CoverStrip
                chosenId={photo.id}
                onChoose={(next) =>
                  setFocus(next.id, coverFocus(next, NO_CHOICE))
                }
                photos={photos}
              />
            </div>
            <div className="grid content-start gap-2">
              <h3 className={label}>Parte que siempre se ve</h3>
              <p className="text-muted-foreground text-xs">
                Toca lo más importante de la foto, por ejemplo la cara: cada
                pantalla la recorta alrededor de ese punto.
              </p>
              <FocusPicker
                focus={focus}
                onChange={(next) => setFocus(photo.id, next)}
                photo={photo}
              />
            </div>
          </div>
        </>
      ) : (
        <p className="border border-dashed px-4 py-6 text-center text-muted-foreground text-sm">
          Sube las fotos y elige aquí la de portada.
        </p>
      )}

      <div className="grid gap-2">
        <h3 className={label}>Tema</h3>
        <p className="text-muted-foreground text-xs">
          El de tu estudio es {DELIVERY_THEMES[studioTheme].name}. Aquí lo
          cambias solo para esta entrega.
        </p>
        <DeliveryThemePicker
          className="max-w-5xl sm:grid-cols-3 lg:grid-cols-5"
          cover={cover}
          fonts={fonts}
          onChoose={(next) =>
            // The studio's own is not a choice: it follows Ajustes.
            setDraft({ ...look, theme: next === studioTheme ? null : next })
          }
          photo={image(photo?.thumbnailUrl) ?? undefined}
          title={photo ? title : undefined}
          value={theme}
        />
      </div>

      {/* Fixed: the app's frame clips its overflow, so «sticky» would not
          stick. It leaves the help bubble's corner free. */}
      {draft ? (
        <div
          className="fixed right-20 bottom-4 left-4 z-40 flex flex-wrap items-center gap-x-3 gap-y-2 border border-signal-ink bg-background p-3 shadow-lg sm:right-auto sm:left-1/2 sm:-translate-x-1/2"
          data-look-unsaved
        >
          <Button disabled={pending} onClick={save}>
            {pending ? "Guardando…" : "Guardar tema y portada"}
          </Button>
          <Button
            disabled={pending}
            onClick={() => setDraft(null)}
            variant="ghost"
          >
            Descartar
          </Button>
        </div>
      ) : null}
    </div>
  );
};
