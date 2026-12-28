// Who the daily jobs (app/api/cron/*) may write to. Pure, so it is tested.

import { env } from "@/env";
import { isTestAddress } from "./tips";

/**
 * The browser tests run the daily jobs against the one real database, with a
 * fake Resend (tools/pruebas-navegador/servidor.mjs sets RESEND_BASE_URL): a
 * real studio's email would be recorded as sent without ever leaving. So
 * there the jobs reach only the tests' own studios (owner …@resend.dev).
 * With the real Resend, every studio.
 */
export const dailyReaches = (
  ownerEmail: string | null | undefined,
  fakeMail = Boolean(env.RESEND_BASE_URL)
) => !fakeMail || isTestAddress(ownerEmail ?? "");
