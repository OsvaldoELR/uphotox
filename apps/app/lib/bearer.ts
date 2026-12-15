import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";

const digest = (value: string) => createHash("sha256").update(value).digest();

/**
 * True when the request's Authorization header is `Bearer <secret>`. An unset
 * secret never matches. Compared in constant time (hashed first, so the
 * length of the secret doesn't show either).
 */
export const hasBearer = (request: Request, secret: string | undefined) => {
  if (!secret) {
    return false;
  }

  const given = request.headers.get("authorization") ?? "";
  return timingSafeEqual(digest(given), digest(`Bearer ${secret}`));
};
