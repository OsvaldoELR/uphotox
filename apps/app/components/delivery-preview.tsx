"use client";

import { cn } from "@repo/design-system/lib/utils";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import {
  type DeliveryThemeFonts,
  deliveryThemeVariables,
} from "@/lib/delivery-themes";
import { DeliveryCover, type DeliveryCoverProperties } from "./delivery-cover";

/** Window each preview pretends to be. */
const SCREENS = {
  computer: { width: 1280, height: 900 },
  phone: { width: 390, height: 800 },
} as const;

/**
 * The client's cover, small: drawn at its real size and scaled down to the
 * width it is given, so it is exactly what the client gets.
 */
export const DeliveryPreview = ({
  className,
  fonts,
  screen,
  ...cover
}: Omit<DeliveryCoverProperties, "action" | "titleAs"> & {
  readonly className?: string;
  readonly fonts: DeliveryThemeFonts;
  readonly screen: keyof typeof SCREENS;
}) => {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const { height, width } = SCREENS[screen];

  useEffect(() => {
    const element = box.current;

    if (!element) {
      return;
    }

    const observer = new ResizeObserver(([entry]) => {
      setScale((entry?.contentRect.width ?? 0) / width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [width]);

  return (
    <div
      aria-hidden="true"
      className={cn("entrega-preview w-full", className)}
      ref={box}
      style={
        {
          ...deliveryThemeVariables(cover.theme, fonts),
          aspectRatio: `${width} / ${height}`,
        } as CSSProperties
      }
    >
      <div
        className="entrega"
        data-theme={cover.theme}
        style={{
          width,
          minHeight: height,
          transform: `scale(${scale})`,
          visibility: scale ? "visible" : "hidden",
        }}
      >
        <DeliveryCover
          {...cover}
          action={
            <span className="entrega-button" data-solid>
              Ver mis fotos
            </span>
          }
          titleAs="p"
        />
      </div>
    </div>
  );
};
