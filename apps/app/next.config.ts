import { config, withAnalyzer } from "@repo/next-config";
import { withLogging, withSentry } from "@repo/observability/next-config";
import type { NextConfig } from "next";
import { env } from "@/env";

let nextConfig: NextConfig = withLogging({
  ...config,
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
