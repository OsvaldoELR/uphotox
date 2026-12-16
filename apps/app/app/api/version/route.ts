import { currentBuild, LATEST_NEWS } from "@/lib/app-version";

/**
 * Which build this deployment runs, and its news (lib/app-version.ts). Open
 * pages ask it to find out they are an older version
 * (components/update-notice.tsx). Public (proxy.ts): the client gallery asks
 * too, and the answer holds nothing private.
 */
export const dynamic = "force-dynamic";

export const GET = () =>
  Response.json(
    { build: currentBuild(), news: LATEST_NEWS },
    { headers: { "cache-control": "no-store" } }
  );
