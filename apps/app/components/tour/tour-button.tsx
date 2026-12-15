"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { SignpostIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { findTour, type TourId } from "@/lib/tours";
import { runTour } from "./run-tour";
import { useTours } from "./tour-provider";

// Wait for the screen to settle (data, fonts, sheet animation) first.
const START_DELAY_MS = 900;

const autoStartOff = () => {
  if (navigator.webdriver) {
    return true;
  }
  try {
    return window.localStorage.getItem("uphotox:guias") === "off";
  } catch {
    return false;
  }
};

/**
 * The «Guía» button of a screen's guide: replays it on demand and starts it by
 * itself the first time this person opens the screen. A screen guide waits
 * if a sheet or dialog is already open (it starts next time); the card's
 * guide (`inDialog`) runs inside its sheet. It never starts by itself in
 * an automated browser, nor where localStorage «uphotox:guias» is «off»
 * (the browser tests set it, so guides do not cover what they click).
 */
export const TourButton = ({
  className,
  inDialog = false,
  tour,
}: {
  readonly className?: string;
  readonly inDialog?: boolean;
  readonly tour: TourId;
}) => {
  const { seen, markSeen } = useTours();
  const { button, label } = findTour(tour);
  const tried = useRef(false);
  const fresh = !(seen.has(tour) || seen.has("*"));

  useEffect(() => {
    if (!fresh || tried.current || autoStartOff()) {
      return;
    }
    const timer = window.setTimeout(() => {
      tried.current = true;
      // driver.js's own popover is a dialog too: only the app's count.
      const blocked =
        !inDialog &&
        document.querySelector('[role="dialog"]:not(.driver-popover)') !== null;
      if (!blocked) {
        runTour(tour, () => markSeen(tour));
      }
    }, START_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [fresh, inDialog, markSeen, tour]);

  return (
    <Button
      aria-label={`Ver la guía: ${label}`}
      className={className}
      data-tour={button}
      onClick={() => runTour(tour, () => markSeen(tour))}
      size="sm"
      title="Ver la guía de esta pantalla"
      type="button"
      variant="ghost"
    >
      <SignpostIcon />
      <span className="hidden sm:inline">Guía</span>
    </Button>
  );
};
