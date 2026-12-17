"use client";

import { cn } from "@repo/design-system/lib/utils";
import { LoaderCircleIcon, type LucideIcon } from "lucide-react";
import { useLinkStatus } from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, useSyncExternalStore } from "react";

/*
 * Feedback while the app goes to another screen. Without it a click on a
 * link left the old screen frozen until the new one arrived whole.
 *
 * Two signals keep the bar at the top running:
 * - a click on an internal link, until the URL changes;
 * - a screen skeleton (loading.tsx, components/page-skeleton.tsx) on screen:
 *   it mounts <PendingMark />, so the bar keeps going until the data is in.
 */

let navigating = false;
let marks = 0;
const listeners = new Set<() => void>();

const emit = () => {
  for (const listener of listeners) {
    listener();
  }
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const isBusy = () => navigating || marks > 0;

/** Starts the bar by hand, for a `router.push` that a click didn't make. */
export const startNavigationProgress = () => {
  if (!navigating) {
    navigating = true;
    emit();
  }
};

const finishNavigation = () => {
  if (navigating) {
    navigating = false;
    emit();
  }
};

/** Keeps the bar running while it is mounted (screen skeletons). */
export const PendingMark = () => {
  useEffect(() => {
    marks += 1;
    emit();
    return () => {
      marks -= 1;
      emit();
    };
  }, []);
  return null;
};

/** The internal link a click starts, or null when it doesn't navigate here. */
const navigationTarget = (event: MouseEvent): URL | null => {
  if (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return null;
  }
  const anchor =
    event.target instanceof Element ? event.target.closest("a") : null;
  if (
    !anchor?.href ||
    anchor.hasAttribute("download") ||
    (anchor.target && anchor.target !== "_self")
  ) {
    return null;
  }
  const url = new URL(anchor.href, window.location.href);
  const here = window.location;
  if (url.origin !== here.origin) {
    return null;
  }
  // Same screen (or only the #anchor changes): nothing will load.
  if (url.pathname === here.pathname && url.search === here.search) {
    return null;
  }
  return url;
};

/** Ends the click signal once the router has moved to the new address. */
const RouteWatcher = () => {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs on each new address
  useEffect(() => {
    finishNavigation();
  }, [pathname, search]);
  return null;
};

// Shown only when loading takes longer than this, so instant moves don't flash.
const SHOW_AFTER_MS = 120;
// A navigation that never lands (an error, a redirect to the same page).
const GIVE_UP_MS = 15_000;
const TRICKLE_MS = 280;

/** The thin signal-coloured bar at the top of the window. */
export const NavigationProgress = () => {
  const busy = useSyncExternalStore(subscribe, isBusy, () => false);
  const [progress, setProgress] = useState<number | null>(null);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (navigationTarget(event)) {
        startNavigationProgress();
      }
    };
    // Capture: Next's <Link> cancels the event's default before it bubbles.
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    if (!busy) {
      // Finish: fill the bar, then fade it out.
      setProgress((current) => (current === null ? null : 1));
      const hide = window.setTimeout(() => setProgress(null), 320);
      return () => window.clearTimeout(hide);
    }
    const show = window.setTimeout(
      () => setProgress((current) => current ?? 0.12),
      SHOW_AFTER_MS
    );
    const trickle = window.setInterval(() => {
      setProgress((current) =>
        current === null ? null : current + (0.9 - current) * 0.12
      );
    }, TRICKLE_MS);
    const giveUp = window.setTimeout(() => {
      navigating = false;
      emit();
    }, GIVE_UP_MS);
    return () => {
      window.clearTimeout(show);
      window.clearInterval(trickle);
      window.clearTimeout(giveUp);
    };
  }, [busy]);

  return (
    <>
      <Suspense fallback={null}>
        <RouteWatcher />
      </Suspense>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 z-[200] h-0.5"
        data-state={progress === null ? "idle" : "loading"}
        data-testid="navigation-progress"
      >
        <div
          className={cn(
            "h-full origin-left bg-signal shadow-[0_0_8px_var(--signal)] transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none",
            progress === null || progress >= 1 ? "opacity-0" : "opacity-100"
          )}
          style={{ transform: `scaleX(${progress ?? 0})` }}
        />
      </div>
    </>
  );
};

/**
 * A menu link's icon that turns into a spinner while its screen loads. Must
 * be rendered inside the <Link> (useLinkStatus reads the nearest one).
 */
export const LinkStatusIcon = ({
  icon: Icon,
}: {
  readonly icon: LucideIcon;
}) => {
  const { pending } = useLinkStatus();
  return pending ? (
    <LoaderCircleIcon
      aria-hidden
      className="animate-spin text-signal-ink motion-reduce:animate-none"
    />
  ) : (
    <Icon />
  );
};
