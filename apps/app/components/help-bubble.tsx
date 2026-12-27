"use client";

import { cn } from "@repo/design-system/lib/utils";
import { XIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { tourRunning } from "@/components/tour/run-tour";
import {
  NUDGE_DELAY_MS,
  NUDGE_VISIBLE_MS,
  nudgeLine,
  shouldNudge,
} from "@/lib/help-nudge";

/** When the last reminder showed (ms), in this browser. */
const NUDGED_KEY = "uphotox:ayuda-globito";
/** When the person last opened «Ayuda» (ms): no reminder for a while. */
export const OPENED_KEY = "uphotox:ayuda-abierta";
/** Browser tests set it to show the reminder at once. */
const FORCE = "ahora";

const stored = (key: string) => {
  const value = Number(window.localStorage.getItem(key));
  return Number.isFinite(value) && value > 0 ? value : null;
};

/** A speech bubble with a small sparkle: «ask me». */
const BubbleIcon = ({ className }: { readonly className?: string }) => (
  <svg aria-hidden="true" className={className} fill="none" viewBox="0 0 32 32">
    <path
      d="M16 4.5c6.6 0 12 4.6 12 10.4s-5.4 10.4-12 10.4c-1.3 0-2.6-.2-3.8-.5L6 27.5l1.6-5.2C5.4 20.4 4 17.8 4 14.9 4 9.1 9.4 4.5 16 4.5Z"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeWidth="2.2"
    />
    <path
      d="M16 9.2c.4 2.6 1.7 3.9 4.3 4.3-2.6.4-3.9 1.7-4.3 4.3-.4-2.6-1.7-3.9-4.3-4.3 2.6-.4 3.9-1.7 4.3-4.3Z"
      fill="currentColor"
    />
    <circle cx="21.6" cy="9.6" fill="currentColor" r="1.3" />
  </svg>
);

/**
 * The floating «Ayuda» button (bottom right, every screen of the app). Now
 * and then it reminds, in a small bubble, that help is one click away;
 * never during a guide, never more than once every few days, and never in
 * an automated browser unless a test asks for it.
 */
export const HelpBubble = ({
  hidden,
  onOpen,
}: {
  /** While the chat is open. */
  readonly hidden: boolean;
  readonly onOpen: () => void;
}) => {
  const pathname = usePathname();
  const [nudge, setNudge] = useState<string | null>(null);

  useEffect(() => {
    const forced = window.localStorage.getItem(NUDGED_KEY) === FORCE;
    const now = Date.now();

    if (
      !(
        forced ||
        shouldNudge({
          lastNudged: stored(NUDGED_KEY),
          lastOpened: stored(OPENED_KEY),
          now,
        })
      ) ||
      (navigator.webdriver && !forced)
    ) {
      return;
    }

    let hide: ReturnType<typeof setTimeout> | undefined;
    const show = setTimeout(
      () => {
        if (tourRunning() || document.visibilityState !== "visible") {
          return;
        }

        window.localStorage.setItem(NUDGED_KEY, String(Date.now()));
        setNudge(nudgeLine(window.location.pathname, Date.now()));
        hide = setTimeout(() => setNudge(null), NUDGE_VISIBLE_MS);
      },
      forced ? 500 : NUDGE_DELAY_MS
    );

    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, []);

  // A new screen: the reminder belongs to the old one.
  // biome-ignore lint/correctness/useExhaustiveDependencies: on navigation
  useEffect(() => setNudge(null), [pathname]);

  if (hidden) {
    return null;
  }

  const open = () => {
    setNudge(null);
    onOpen();
  };

  return (
    <div
      className="fixed right-4 bottom-4 z-40 flex items-end gap-3 md:right-6 md:bottom-6 print:hidden"
      data-help-bubble
    >
      {nudge && (
        <output
          className="fade-in slide-in-from-bottom-2 relative mb-2 block w-64 animate-in border border-signal-ink/30 bg-card px-4 py-3 text-sm leading-snug shadow-lg duration-300"
          data-help-nudge
        >
          <button
            aria-label="Cerrar"
            className="absolute top-1.5 right-1.5 rounded-sm p-1 text-muted-foreground hover:text-foreground"
            onClick={() => setNudge(null)}
            type="button"
          >
            <XIcon className="size-3.5" />
          </button>
          <p className="pr-5">{nudge}</p>
          <button
            className="mt-2 font-bold font-mono text-[11px] text-signal-ink uppercase tracking-[0.14em] hover:underline"
            onClick={open}
            type="button"
          >
            Preguntar →
          </button>
          <span
            aria-hidden="true"
            className="absolute -right-[7px] bottom-4 size-3 rotate-45 border-signal-ink/30 border-t border-r bg-card"
          />
        </output>
      )}
      <button
        aria-label="Ayuda: pregúntame cómo se hace algo"
        className={cn(
          "group relative grid size-14 shrink-0 place-items-center rounded-full bg-signal text-ink shadow-lg ring-1 ring-signal-ink/40 transition-transform duration-200 hover:scale-105 hover:shadow-[0_0_24px_var(--glow)] active:scale-95 motion-reduce:transition-none"
        )}
        data-help-bubble-open
        onClick={open}
        title="Ayuda"
        type="button"
      >
        <BubbleIcon className="size-7 transition-transform duration-300 group-hover:-rotate-6 motion-reduce:transition-none" />
        {nudge && (
          <span
            aria-hidden="true"
            className="absolute top-0.5 right-0.5 size-3 animate-pulse rounded-full bg-flare ring-2 ring-background motion-reduce:animate-none"
          />
        )}
      </button>
    </div>
  );
};
