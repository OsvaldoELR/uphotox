import { keys as analytics } from "@repo/analytics/keys";
import { keys as database } from "@repo/database/keys";
import { keys as email } from "@repo/email/keys";
import { keys as core } from "@repo/next-config/keys";
import { keys as observability } from "@repo/observability/keys";
import { keys as security } from "@repo/security/keys";
import { keys as storage } from "@repo/storage/keys";
import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
  skipValidation: process.env.SKIP_ENV_VALIDATION === "true",
  emptyStringAsUndefined: true,
  extends: [
    analytics(),
    core(),
    database(),
    email(),
    observability(),
    security(),
    storage(),
  ],
  server: {
    // Editor service on Cloudflare (services/editor). Without them the
    // background clean-up is off.
    EDITOR_URL: z.url().optional(),
    EDITOR_TOKEN: z.string().min(32).optional(),
    // Entregas service on Cloudflare (services/entregas): «Descargar todas»
    // in a ZIP. Without both, clients download photo by photo.
    ENTREGAS_URL: z.url().optional(),
    ENTREGAS_TOKEN: z.string().min(32).optional(),
    // Vercel sends it to the daily clean-up (vercel.json crons).
    CRON_SECRET: z.string().min(16).optional(),
    // Cloudflare Turnstile on the public booking form (/reservar). Without
    // both keys the form relies on its honeypot and rate limit only.
    TURNSTILE_SECRET_KEY: z.string().min(1).optional(),
    // Google Gemini for «Crear con IA» in Ajustes → Catálogo. Without it the
    // button says it is not available.
    GEMINI_API_KEY: z.string().min(1).optional(),
    // Only for the browser tests: where the help assistant asks Gemini (a
    // fake one in tools/pruebas-navegador/servidor.mjs, so tests spend no
    // AI). Unset = Google's API.
    GEMINI_ASSISTANT_URL: z.url().optional(),
    // Only the browser tests' server sets it (a fake Resend): the daily jobs
    // then leave the real studios alone (lib/daily-reach.ts).
    RESEND_BASE_URL: z.url().optional(),
    // Uphotox's subscription, in Upgradix's Stripe account (a restricted
    // key, rk_…; a sandbox one while developing). Without them «Elegir
    // plan» says payments are not ready.
    STRIPE_SECRET_KEY: z
      .string()
      .regex(/^(rk|sk)_(test|live)_/, "Clave de Stripe no válida")
      .optional(),
    STRIPE_WEBHOOK_SECRET: z.string().startsWith("whsec_").optional(),
    // The Connect webhook (/api/stripe/connect-webhook: payments of the
    // studios' clients, on their own accounts), its own endpoint and secret.
    STRIPE_CONNECT_WEBHOOK_SECRET: z.string().startsWith("whsec_").optional(),
    // Only for the browser tests: where the Stripe SDK sends its requests (a
    // fake one in tools/pruebas-navegador/servidor.mjs that answers for the
    // test accounts and passes the rest to Stripe). Unset = api.stripe.com.
    STRIPE_API_URL: z.url().optional(),
    // Osvaldo's Google Calendar «secret address in iCal format»: his busy
    // times are left out of the set-up calls new studios book (/llamada).
    // Unset = only the hours of the platform panel and the calls booked.
    PLATFORM_CALENDAR_ICS_URL: z.url().optional(),
  },
  client: {
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1).optional(),
    // Stripe's embedded components (Pagos, docs/plan-pagos.md): the
    // publishable key of the same account or sandbox as STRIPE_SECRET_KEY.
    // Without it Pagos says payments are not ready.
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z
      .string()
      .regex(/^pk_(test|live)_/, "Clave publicable de Stripe no válida")
      .optional(),
  },
  runtimeEnv: {
    EDITOR_URL: process.env.EDITOR_URL,
    EDITOR_TOKEN: process.env.EDITOR_TOKEN,
    ENTREGAS_URL: process.env.ENTREGAS_URL,
    ENTREGAS_TOKEN: process.env.ENTREGAS_TOKEN,
    CRON_SECRET: process.env.CRON_SECRET,
    TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_ASSISTANT_URL: process.env.GEMINI_ASSISTANT_URL,
    RESEND_BASE_URL: process.env.RESEND_BASE_URL,
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
    STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
    STRIPE_CONNECT_WEBHOOK_SECRET: process.env.STRIPE_CONNECT_WEBHOOK_SECRET,
    STRIPE_API_URL: process.env.STRIPE_API_URL,
    PLATFORM_CALENDAR_ICS_URL: process.env.PLATFORM_CALENDAR_ICS_URL,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
  },
});
