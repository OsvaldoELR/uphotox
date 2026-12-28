"use client";

import { cn } from "@repo/design-system/lib/utils";
import { CheckIcon } from "lucide-react";
import {
  DELIVERY_THEME_KEYS,
  DELIVERY_THEMES,
  type DeliveryThemeFonts,
  type DeliveryThemeKey,
} from "@/lib/delivery-themes";
import type { DeliveryCoverProperties } from "./delivery-cover";
import { DeliveryPreview } from "./delivery-preview";

/** Names and photos of the examples (AI-made, no real clients). */
const EXAMPLE: Record<
  DeliveryThemeKey,
  { readonly position: string; readonly title: string }
> = {
  marfil: { title: "Valeria y Andrés", position: "50% 50%" },
  rosa: { title: "Isabella", position: "36% 50%" },
  salvia: { title: "Mateo", position: "62% 50%" },
  cielo: { title: "Leo cumple seis meses", position: "50% 50%" },
  noche: { title: "Esperando a Emma", position: "50% 50%" },
};

/** The five themes, each shown as its own cover. */
export const DeliveryThemePicker = ({
  className,
  cover,
  fonts,
  onChoose,
  photo,
  title,
  value,
}: {
  readonly className?: string;
  readonly cover: Pick<
    DeliveryCoverProperties,
    "date" | "logoUrl" | "studioName"
  >;
  readonly fonts: Record<DeliveryThemeKey, DeliveryThemeFonts>;
  readonly onChoose: (theme: DeliveryThemeKey) => void;
  /** The delivery's own cover and name; without them, examples. */
  readonly photo?: DeliveryCoverProperties["photo"];
  readonly title?: string;
  readonly value: DeliveryThemeKey;
}) => (
  <div
    className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-3", className)}
    data-theme-picker
  >
    {DELIVERY_THEME_KEYS.map((key) => {
      const theme = DELIVERY_THEMES[key];
      const chosen = key === value;

      return (
        <button
          aria-pressed={chosen}
          className={cn(
            "grid content-start gap-3 border bg-card p-2 pb-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-signal-ink focus-visible:outline-offset-2",
            chosen ? "border-signal-ink" : "hover:bg-accent"
          )}
          data-choose-theme={key}
          key={key}
          onClick={() => onChoose(key)}
          type="button"
        >
          <DeliveryPreview
            {...cover}
            fonts={fonts[key]}
            photo={
              photo ?? {
                alt: "",
                height: 563,
                position: EXAMPLE[key].position,
                url: `/entregas/${key}.jpg`,
                width: 1000,
              }
            }
            screen="computer"
            theme={key}
            title={title ?? EXAMPLE[key].title}
          />
          <span className="grid gap-1 px-1">
            <span className="flex items-center gap-2 font-bold text-sm">
              {theme.name}
              {chosen ? <CheckIcon className="size-4 text-signal-ink" /> : null}
            </span>
            <span className="text-muted-foreground text-xs">{theme.hint}</span>
          </span>
        </button>
      );
    })}
  </div>
);
