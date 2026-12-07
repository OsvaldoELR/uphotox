"use client";

import { cn } from "@repo/design-system/lib/utils";
import { XIcon } from "lucide-react";
import { type CSSProperties, Fragment, useEffect, useState } from "react";
import { marqueeSeconds, type ShownAnnouncement } from "@/lib/announcements";

const HIDDEN_KEY = "uphotox:anuncios-ocultos";

const readHidden = (): number[] => {
  try {
    return JSON.parse(sessionStorage.getItem(HIDDEN_KEY) ?? "[]");
  } catch {
    return [];
  }
};

const Items = ({
  copy,
  items,
}: {
  readonly copy: boolean;
  readonly items: readonly ShownAnnouncement[];
}) => (
  <span
    aria-hidden={copy || undefined}
    className={cn(
      "flex min-w-[100vw] shrink-0 items-center",
      copy && "motion-reduce:hidden"
    )}
  >
    {items.map((item) => (
      <Fragment key={item.id}>
        <span className="flex items-center gap-3 whitespace-nowrap px-6 text-[13px]">
          <span>{item.message}</span>
          {item.href && (
            <a
              className="font-semibold text-amber-200 underline underline-offset-2 hover:text-white"
              href={item.href}
              rel="noopener"
              tabIndex={copy ? -1 : undefined}
              target="_blank"
            >
              {item.linkLabel} →
            </a>
          )}
        </span>
        <span aria-hidden="true" className="text-white/30">
          ✦
        </span>
      </Fragment>
    ))}
  </span>
);

/**
 * The thin scrolling bar Uphotox puts on top of the client pages (gallery
 * and booking form) while an announcement is live. Neutral dark, so it sits
 * well over any studio's colour; it pauses under the pointer, stands still
 * with reduced motion, and the visitor can hide it for the visit.
 */
export const AnnouncementBar = ({
  items,
  preview = false,
}: {
  readonly items: readonly ShownAnnouncement[];
  /** In the platform panel: no «hide» button. */
  readonly preview?: boolean;
}) => {
  const [hidden, setHidden] = useState<number[]>([]);

  useEffect(() => {
    setHidden(readHidden());
  }, []);

  const visible = items.filter((item) => !hidden.includes(item.id));

  if (visible.length === 0) {
    return null;
  }

  const hide = () => {
    const next = [...hidden, ...visible.map((item) => item.id)];
    setHidden(next);
    try {
      sessionStorage.setItem(HIDDEN_KEY, JSON.stringify(next));
    } catch {
      // Private mode: it hides until the page reloads.
    }
  };
  const seconds = marqueeSeconds(
    visible.map((item) => `${item.message} ${item.linkLabel}`).join(" ")
  );

  return (
    <section
      aria-label="Anuncio"
      className="announcement-bar relative flex h-9 items-center overflow-hidden bg-[#0b1220] text-white"
      data-announcement-bar
    >
      <span className="relative z-10 flex h-full shrink-0 items-center gap-2 bg-[#0b1220] px-3 font-mono text-[10px] text-white/60 uppercase tracking-[0.2em]">
        <span className="size-1.5 animate-pulse rounded-full bg-amber-300 motion-reduce:animate-none" />
        Anuncio
      </span>
      <div className="min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_24px,black_calc(100%-24px),transparent)]">
        <div
          className="announcement-track flex w-max"
          style={{ "--marquee-duration": `${seconds}s` } as CSSProperties}
        >
          <Items copy={false} items={visible} />
          <Items copy items={visible} />
        </div>
      </div>
      {!preview && (
        <button
          aria-label="Ocultar anuncio"
          className="relative z-10 flex h-full shrink-0 items-center bg-[#0b1220] px-3 text-white/60 hover:text-white"
          onClick={hide}
          type="button"
        >
          <XIcon className="size-4" />
        </button>
      )}
    </section>
  );
};
