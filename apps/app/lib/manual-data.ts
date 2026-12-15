import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { MANUAL, type ManualEntry } from "./manual";

// The files ship with the server code: next.config.ts traces content/manual
// into the routes that read it (/ayuda and /api/assistant).
const MANUAL_DIR = join(process.cwd(), "content", "manual");

export interface ManualTopic extends ManualEntry {
  readonly body: string;
}

let loaded: Promise<ManualTopic[]> | null = null;

/** Every topic with its text, in the manual's order (read once). */
export const loadManual = () => {
  loaded ??= Promise.all(
    MANUAL.map(async (entry) => ({
      ...entry,
      body: await readFile(join(MANUAL_DIR, `${entry.slug}.md`), "utf8"),
    }))
  ).catch((error: unknown) => {
    loaded = null;
    throw error;
  });

  return loaded;
};
