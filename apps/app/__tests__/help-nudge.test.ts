import { describe, expect, test } from "vitest";
import { NUDGE_EVERY_DAYS, nudgeLine, shouldNudge } from "@/lib/help-nudge";

const DAY = 86_400_000;
const now = Date.parse("2026-12-27T15:00:00Z");

describe("help bubble reminder", () => {
  test("the first time, then only every few days", () => {
    expect(shouldNudge({ now, lastNudged: null, lastOpened: null })).toBe(true);
    expect(shouldNudge({ now, lastNudged: now - DAY, lastOpened: null })).toBe(
      false
    );
    expect(
      shouldNudge({
        now,
        lastNudged: now - NUDGE_EVERY_DAYS * DAY,
        lastOpened: null,
      })
    ).toBe(true);
  });

  test("not right after the person used «Ayuda»", () => {
    expect(
      shouldNudge({ now, lastNudged: null, lastOpened: now - 3_600_000 })
    ).toBe(false);
    expect(shouldNudge({ now, lastNudged: null, lastOpened: Number.NaN })).toBe(
      true
    );
  });

  test("a line for the screen, else a general one", () => {
    expect(nudgeLine("/ajustes/formulario", now)).toContain("formulario");
    expect(nudgeLine("/agenda", now)).toContain("hora");
    expect(nudgeLine("/galerias/12", now)).toContain("galerías");
    const general = nudgeLine("/tableros", now);
    expect(general.length).toBeGreaterThan(10);
    expect(nudgeLine("/tableros", now + DAY)).not.toBe(general);
    expect(nudgeLine(null, now)).toBe(general);
  });
});
