"use client";

import { Turnstile } from "@repo/design-system/components/turnstile";
import { useEffect, useState } from "react";

/**
 * Cloudflare Turnstile on the sign-in, sign-up and password-reset forms.
 * Supabase Auth checks the token (CAPTCHA protection on), so a bot calling
 * the Auth API directly gets nothing either. The widget writes the token
 * into the form as `cf-turnstile-response`; the actions pass it on.
 *
 * Without a site key it renders nothing and the form is ready at once.
 * A token works once, so every answer from the server (`state`) gets a
 * fresh widget.
 */
export const useCaptcha = (siteKey: string | undefined, state: unknown) => {
  const [attempt, setAttempt] = useState(0);
  const [token, setToken] = useState<string | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new answer from the server is what consumes the token
  useEffect(() => {
    setToken(null);
    setAttempt((value) => value + 1);
  }, [state]);

  return {
    ready: !siteKey || Boolean(token),
    widget: siteKey ? (
      <Turnstile key={attempt} onToken={setToken} siteKey={siteKey} />
    ) : null,
  };
};
