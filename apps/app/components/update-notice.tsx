"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { RefreshCwIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";
import {
  currentBuild,
  LATEST_NEWS,
  type UpdateNotice as Notice,
  readVersionInfo,
  updateNotice,
} from "@/lib/app-version";

/** How often an open, visible page asks; and never twice within a minute. */
const CHECK_EVERY_MS = 5 * 60_000;
const MIN_GAP_MS = 60_000;

/**
 * «Hay una versión nueva»: an open page asks /api/version every few minutes
 * and whenever it comes back to the front; once a newer deploy is live it
 * offers to reload (never by itself, so nothing typed is lost). For the
 * studio it also lists what is new (lib/app-version.ts); the client gallery
 * gets the plain line («client»), since its picks are already saved.
 */
export const UpdateNotice = ({
  audience = "studio",
}: {
  readonly audience?: "client" | "studio";
}) => {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);

  useEffect(() => {
    let last = 0;
    let stopped = false;
    const page = { build: currentBuild(), news: LATEST_NEWS };

    const check = async () => {
      if (
        document.visibilityState !== "visible" ||
        Date.now() - last < MIN_GAP_MS
      ) {
        return;
      }

      last = Date.now();

      try {
        const response = await fetch("/api/version", { cache: "no-store" });

        if (!response.ok) {
          return;
        }

        const next = updateNotice(page, readVersionInfo(await response.json()));

        if (!stopped && next) {
          setNotice(next);
        }
      } catch {
        // Offline or mid-deploy: the next check tries again.
      }
    };

    const onFront = () => {
      check();
    };
    const timer = window.setInterval(check, CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", onFront);
    window.addEventListener("focus", onFront);
    window.addEventListener("online", onFront);

    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onFront);
      window.removeEventListener("focus", onFront);
      window.removeEventListener("online", onFront);
    };
  }, []);

  if (!notice || dismissed === notice.build) {
    return null;
  }

  const items = audience === "studio" ? notice.items : [];

  return (
    <aside
      aria-label="Versión nueva"
      aria-live="polite"
      className="fixed top-3 right-3 left-3 z-50 border border-signal-ink/40 bg-card p-4 shadow-lg sm:top-auto sm:right-4 sm:bottom-4 sm:left-auto sm:w-96"
      data-update-notice={notice.build}
    >
      <div className="flex items-start gap-3">
        <RefreshCwIcon
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-signal-ink"
        />
        <div className="grid min-w-0 gap-2">
          <p className="font-semibold text-sm">
            {audience === "studio"
              ? "Hay una versión nueva de Uphotox"
              : "Hay una versión nueva de esta página"}
          </p>
          {items.length > 0 ? (
            <ul className="grid list-disc gap-1 pl-4 text-muted-foreground text-sm">
              {items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground text-sm">
              {audience === "studio"
                ? "Actualiza para tener las últimas mejoras. Guarda antes lo que estés escribiendo."
                : "Actualiza para seguir. Tus favoritas ya están guardadas."}
            </p>
          )}
          <div>
            <Button
              data-update-reload
              onClick={() => window.location.reload()}
              size="sm"
            >
              Actualizar
            </Button>
          </div>
        </div>
        <button
          aria-label="Más tarde"
          className="-m-1 shrink-0 p-1 text-muted-foreground hover:text-foreground"
          onClick={() => setDismissed(notice.build)}
          type="button"
        >
          <XIcon className="size-4" />
        </button>
      </div>
    </aside>
  );
};
