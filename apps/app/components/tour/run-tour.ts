import { type Driver, type DriveStep, driver } from "driver.js";
import "driver.js/dist/driver.css";
import "./tour.css";
import { type TourId, type TourStep, tourSteps } from "@/lib/tours";

// Runs one of the app's first-visit guides (lib/tours.ts) with driver.js,
// in the same style as the client gallery's guide.

let running: Driver | null = null;

/** A guide is on screen (a sheet keeps itself open while it runs). */
export const tourRunning = () => running?.isActive() ?? false;

const shown = (element: Element) => {
  const box = element.getBoundingClientRect();
  if (box.width === 0 || box.height === 0) {
    return false;
  }
  const style = getComputedStyle(element);
  return style.visibility !== "hidden" && Number(style.opacity) > 0;
};

/** The first visible element among the step's targets, in order. */
const findTarget = (target: TourStep["target"]) => {
  const keys = typeof target === "string" ? [target] : (target ?? []);
  for (const key of keys) {
    const found = [
      ...document.querySelectorAll(`[data-tour="${CSS.escape(key)}"]`),
    ].find(shown);
    if (found) {
      return found;
    }
  }
  return null;
};

/** The steps this person can see right now: missing or hidden ones go. */
const visibleSteps = (id: TourId): DriveStep[] =>
  tourSteps(id).flatMap((step): DriveStep[] => {
    const popover = {
      title: step.title,
      description: step.text,
      ...(step.side ? { side: step.side } : {}),
    };
    if (step.target === undefined) {
      return [{ popover }];
    }
    const element = findTarget(step.target);
    return element ? [{ element, popover }] : [];
  });

/**
 * Starts a guide; `onDone` runs when it ends (finished or closed). Does
 * nothing while another guide is on screen.
 */
export const runTour = (id: TourId, onDone?: () => void) => {
  if (tourRunning()) {
    return false;
  }

  const steps = visibleSteps(id);
  // Only the closing «Guía» step left: nothing on this screen to show.
  if (steps.length < 2) {
    return false;
  }

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  running = driver({
    steps,
    animate: !reduced,
    popoverClass: "uphotox-tour",
    showProgress: true,
    progressText: "{{current}} de {{total}}",
    nextBtnText: "Siguiente",
    prevBtnText: "Atrás",
    doneBtnText: "Entendido",
    overlayColor: "#0b1220",
    overlayOpacity: 0.55,
    stagePadding: 6,
    stageRadius: 6,
    smoothScroll: !reduced,
    // A tap outside the card moves on instead of losing a long guide.
    overlayClickBehavior: "nextStep",
    disableActiveInteraction: true,
    onDestroyed: () => {
      running = null;
      onDone?.();
    },
  });
  running.drive();
  return true;
};
