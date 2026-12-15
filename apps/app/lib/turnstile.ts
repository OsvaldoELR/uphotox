import "server-only";

import { log } from "@repo/observability/log";
import { env } from "@/env";

/**
 * Cloudflare Turnstile (free bot check) on the public booking form. On only
 * when both keys are set (NEXT_PUBLIC_TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY);
 * until then the form relies on its honeypot, timing and rate limit.
 */
export const turnstileSiteKey = () =>
  env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY
    ? env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
    : null;

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/**
 * True when Turnstile is off or Cloudflare accepts the token, and it was
 * solved on this site (`host`, the request's own host without port): a token
 * solved on another website with our public site key doesn't count.
 */
export const passesTurnstile = async (
  token: string | null,
  ip: string | null,
  host: string | null
) => {
  if (!(turnstileSiteKey() && env.TURNSTILE_SECRET_KEY)) {
    return true;
  }

  if (!token) {
    return false;
  }

  const body = new URLSearchParams({
    secret: env.TURNSTILE_SECRET_KEY,
    response: token,
  });

  if (ip) {
    body.set("remoteip", ip);
  }

  try {
    const response = await fetch(VERIFY_URL, { method: "POST", body });
    const result = (await response.json()) as {
      hostname?: string;
      success?: boolean;
    };
    return (
      result.success === true &&
      (!(host && result.hostname) || result.hostname === host)
    );
  } catch (error) {
    // Cloudflare down: let the booking through rather than lose a client.
    log.error("Turnstile verification failed", { error: String(error) });
    return true;
  }
};
