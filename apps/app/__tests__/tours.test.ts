// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import {
  closingStep,
  isTourId,
  TOUR_IDS,
  TOURS,
  tourSteps,
  tourTargets,
} from "@/lib/tours";

// The first-visit guides (lib/tours.ts) point at elements marked
// data-tour="…" in the screens. A renamed or removed mark would silently
// drop its step, so every target must exist somewhere in the app's code;
// and every guide must have a screen that shows its «Guía» button.
const appDir = join(import.meta.dirname, "..");
const SKIP = new Set(["node_modules", ".next", "__tests__", "content"]);
const SOURCE = /\.tsx?$/;
const DATA_TOUR = /data-tour="([a-z0-9-]+)"/g;
const TOUR_PROP = /tour="([a-z0-9-]+)"/g;
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const HTML = /[<>]/;
const TOUR_ID = /^[a-z][a-z0-9-]{0,39}$/;

const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (SKIP.has(entry.name)) {
      return [];
    }
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return sources(path);
    }
    return SOURCE.test(entry.name) ? [readFileSync(path, "utf8")] : [];
  });

/** Screens on purpose without a guide: one box to fill in, or results. */
const NO_GUIDE = ["llamada", "opinion", "search"];
const HAS_HEADER = /<(Header|SectionShell)\b/;
const HAS_TOUR = /\btour=/;

/** page.tsx files under a folder, as paths from it. */
const pages = (dir: string, from = ""): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) {
      return pages(join(dir, entry.name), `${from}${entry.name}/`);
    }
    return entry.name === "page.tsx" ? [from] : [];
  });

const code = sources(appDir).join("\n");
const marks = new Set([...code.matchAll(DATA_TOUR)].map((match) => match[1]));
const tourProps = new Set(
  [...code.matchAll(TOUR_PROP)].map((match) => match[1])
);

describe("first-visit guides", () => {
  test("ids are unique and valid", () => {
    expect(new Set(TOUR_IDS).size).toBe(TOUR_IDS.length);
    for (const id of TOUR_IDS) {
      // The tours_seen.tour check in the database.
      expect(id).toMatch(TOUR_ID);
      expect(isTourId(id)).toBe(true);
    }
    expect(isTourId("nada")).toBe(false);
    expect(isTourId(3)).toBe(false);
  });

  for (const tour of TOURS) {
    test(`«${tour.label}» points at elements that exist`, () => {
      // The «Guía» button carries its own mark (components/tour/tour-button).
      const missing = tourTargets(tour).filter(
        (key) => key !== tour.button && !marks.has(key)
      );
      expect(missing).toEqual([]);
    });

    test(`«${tour.label}» has a screen with its «Guía» button`, () => {
      expect(tourProps.has(tour.id)).toBe(true);
    });

    test(`«${tour.label}» reads well`, () => {
      expect(tour.steps.length).toBeGreaterThanOrEqual(3);
      expect(tour.steps.length).toBeLessThanOrEqual(10);
      for (const step of tour.steps) {
        expect(step.title.length).toBeLessThanOrEqual(40);
        expect(step.text.length).toBeLessThanOrEqual(220);
        // driver.js shows the text as HTML: no markup, no foreign scripts.
        expect(HTML.test(step.title + step.text)).toBe(false);
        expect(CJK.test(step.title + step.text)).toBe(false);
      }
    });
  }

  test("every screen has a guide", () => {
    const root = join(appDir, "app", "(authenticated)");
    const without = pages(root).filter((path) => {
      const source = readFileSync(join(root, path, "page.tsx"), "utf8");
      return HAS_HEADER.test(source) && !HAS_TOUR.test(source);
    });
    expect(without.map((path) => path.slice(0, -1)).sort()).toEqual(NO_GUIDE);
  });

  test("every guide ends on its «Guía» button", () => {
    for (const tour of TOURS) {
      expect(tourSteps(tour.id).at(-1)).toEqual(closingStep(tour.button));
    }
  });
});
