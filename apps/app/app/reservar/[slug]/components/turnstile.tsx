"use client";

import { useEffect, useRef } from "react";

/**
 * Cloudflare Turnstile widget (free bot check). Loads Cloudflare's script
 * once and hands the token up; tokens are single-use, so the parent remounts
 * the widget (new key) after a failed send.
 */

interface TurnstileApi {
  readonly remove: (id: string) => void;
  readonly render: (
    element: HTMLElement,
    options: {
      readonly callback: (token: string) => void;
      readonly "error-callback": () => void;
      readonly "expired-callback": () => void;
      readonly language: string;
      readonly sitekey: string;
    }
  ) => string;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_URL =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let loading: Promise<void> | null = null;

const loadScript = () => {
  if (window.turnstile) {
    return Promise.resolve();
  }

  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      reject(new Error("Turnstile script failed to load"));
    };
    document.head.append(script);
  });

  return loading;
};

export const Turnstile = ({
  onToken,
  siteKey,
}: {
  readonly onToken: (token: string | null) => void;
  readonly siteKey: string;
}) => {
  const container = useRef<HTMLDivElement>(null);
  const callback = useRef(onToken);
  callback.current = onToken;

  useEffect(() => {
    let widget: string | null = null;
    let cancelled = false;

    loadScript()
      .then(() => {
        if (cancelled || !container.current || !window.turnstile) {
          return;
        }

        widget = window.turnstile.render(container.current, {
          sitekey: siteKey,
          language: "es",
          callback: (token) => callback.current(token),
          "expired-callback": () => callback.current(null),
          "error-callback": () => callback.current(null),
        });
      })
      .catch(() => callback.current(null));

    return () => {
      cancelled = true;

      if (widget && window.turnstile) {
        window.turnstile.remove(widget);
      }
    };
  }, [siteKey]);

  return <div className="min-h-[65px]" ref={container} />;
};
