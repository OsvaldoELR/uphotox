import { env } from "@/env";
import { PLAN } from "./billing";

/**
 * Uphotox's public website (uphotox.com: landing, terms, privacy). Who
 * offers it and how to reach us, decided by the user on 14 dec 2026.
 */
export const SITE = {
  url: "https://uphotox.com",
  company: "Upgradix LLC",
  state: "Florida",
  /** Public contact and support address (the user's choice). */
  email: "osvaldo@upgradixagency.com",
  trialDays: PLAN.trialDays,
} as const;

/** Where «Probar gratis» and «Entrar» go (the app, on its own domain). */
export const appLink = (path: "/sign-up" | "/sign-in") =>
  `${env.NEXT_PUBLIC_APP_URL}${path}`;
