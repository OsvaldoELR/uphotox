import { config, withAnalyzer } from "@repo/next-config";
import { withLogging, withSentry } from "@repo/observability/next-config";
import type { NextConfig } from "next";
import { env } from "@/env";

let nextConfig: NextConfig = withLogging({
  ...config,
  // The deploy's build, inlined into the pages and the server alike, so an
  // open tab can tell it runs an older version (lib/app-version.ts).
  env: {
    NEXT_PUBLIC_APP_BUILD: process.env.VERCEL_GIT_COMMIT_SHA || "dev",
  },
  // The user manual is read from disk (lib/manual-data.ts) by the help
  // center and the help assistant: ship it with those routes.
  outputFileTracingIncludes: {
    "/ayuda": ["./content/manual/**/*"],
    "/ayuda/**": ["./content/manual/**/*"],
    "/api/assistant": ["./content/manual/**/*"],
  },
});

if (env.VERCEL) {
  nextConfig = withSentry(nextConfig);
}

if (env.ANALYZE === "true") {
  nextConfig = withAnalyzer(nextConfig);
}

export default nextConfig;
