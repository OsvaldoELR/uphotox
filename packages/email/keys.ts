import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const keys = () =>
  createEnv({
    skipValidation: process.env.SKIP_ENV_VALIDATION === "true",
    emptyStringAsUndefined: true,
    server: {
      RESEND_FROM: z.string().email().optional(),
      // Sender of the studios' campaigns. A separate subdomain keeps a
      // badly received campaign from hurting the service emails; without
      // it campaigns use RESEND_FROM.
      RESEND_MARKETING_FROM: z.string().email().optional(),
      RESEND_TOKEN: z.string().startsWith("re_").optional(),
    },
    runtimeEnv: {
      RESEND_FROM: process.env.RESEND_FROM,
      RESEND_MARKETING_FROM: process.env.RESEND_MARKETING_FROM,
      RESEND_TOKEN: process.env.RESEND_TOKEN,
    },
  });
