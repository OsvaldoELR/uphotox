// The service on this computer, with its own empty bucket in memory: for its
// test and for the browser tests (tools/pruebas-navegador).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { Miniflare } from "miniflare";

// The same runtime behaviour as the deployed one.
const compatibilityDate = /"compatibility_date": "([\d-]+)"/.exec(
  readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8")
)[1];

/** `objects`: R2 key → bytes. Returns the address and how to stop it. */
export const startLocal = async ({ appUrl, objects, port = 0, token }) => {
  const { outputFiles } = await build({
    entryPoints: [fileURLToPath(new URL("../src/index.ts", import.meta.url))],
    bundle: true,
    format: "esm",
    write: false,
  });
  const worker = new Miniflare({
    modules: true,
    script: outputFiles[0].text,
    compatibilityDate,
    host: "127.0.0.1",
    port,
    r2Buckets: ["BUCKET"],
    bindings: { APP_URL: appUrl, ENTREGAS_TOKEN: token },
  });
  // Otherwise a failed start leaves the process waiting for ever.
  const bucket = await worker.getR2Bucket("BUCKET").catch(async (error) => {
    await worker.dispose().catch(() => undefined);
    throw error;
  });

  for (const [key, bytes] of Object.entries(objects)) {
    await bucket.put(key, bytes);
  }

  return {
    bucket,
    url: (await worker.ready).origin,
    stop: () => worker.dispose(),
  };
};
