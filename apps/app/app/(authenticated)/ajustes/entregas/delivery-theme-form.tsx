"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { updateDeliveryTheme } from "@/app/actions/deliveries";
import { DeliveryThemePicker } from "@/components/delivery-theme-picker";
import {
  DELIVERY_THEMES,
  type DeliveryThemeFonts,
  type DeliveryThemeKey,
} from "@/lib/delivery-themes";

/** Theme of the studio's deliveries; saved at once. */
export const DeliveryThemeForm = ({
  fonts,
  logoUrl,
  studioName,
  theme,
}: {
  readonly fonts: Record<DeliveryThemeKey, DeliveryThemeFonts>;
  readonly logoUrl: string | null;
  readonly studioName: string;
  readonly theme: DeliveryThemeKey;
}) => {
  const [pending, startTransition] = useTransition();
  const [current, setCurrent] = useOptimistic(theme);

  const choose = (value: DeliveryThemeKey) => {
    if (value === current) {
      return;
    }

    startTransition(async () => {
      setCurrent(value);
      const result = await updateDeliveryTheme(value);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(`Tus entregas usan el tema ${DELIVERY_THEMES[value].name}`);
    });
  };

  return (
    <fieldset className="grid gap-4" disabled={pending}>
      <legend className="mb-1 font-bold font-mono text-sm uppercase tracking-[0.12em]">
        Tema de tus entregas
      </legend>
      <p className="max-w-prose text-muted-foreground text-sm">
        El aspecto de la página donde el cliente ve y descarga sus fotos, con tu
        logo. En cada entrega puedes elegir otro, y su foto de portada.
      </p>
      <DeliveryThemePicker
        cover={{ date: "14 de noviembre de 2026", logoUrl, studioName }}
        fonts={fonts}
        onChoose={choose}
        value={current}
      />
    </fieldset>
  );
};
