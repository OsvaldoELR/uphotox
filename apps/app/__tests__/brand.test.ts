import { describe, expect, test } from "vitest";
import {
  BRAND_COLOR_PATTERN,
  BRAND_SWATCHES,
  brandPalette,
  brandStylesheet,
  brandVariables,
  contrast,
  DARK_BACKGROUND,
  LIGHT_BACKGROUND,
  normalizeBrandColor,
  readableOn,
} from "../lib/brand";

const UNSAFE_CSS = /[<>"'&]/;

describe("normalizeBrandColor", () => {
  test("accepts long and short hex, with or without #, any case", () => {
    expect(normalizeBrandColor("#A1B2C3")).toBe("#a1b2c3");
    expect(normalizeBrandColor(" a1b2c3 ")).toBe("#a1b2c3");
    expect(normalizeBrandColor("#abc")).toBe("#aabbcc");
    expect(normalizeBrandColor("F0A")).toBe("#ff00aa");
  });

  test("refuses anything else", () => {
    for (const value of [
      "",
      null,
      undefined,
      "#12345",
      "#1234567",
      "red",
      "#ggg",
      "#abc;}body{",
      "rgb(1,2,3)",
    ]) {
      expect(normalizeBrandColor(value)).toBeNull();
    }
  });

  test("swatches are stored-form colours", () => {
    for (const swatch of BRAND_SWATCHES) {
      expect(swatch.color).toMatch(BRAND_COLOR_PATTERN);
    }
  });
});

describe("contrast", () => {
  test("black on white is 21, a colour on itself is 1", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrast("#7c9a7e", "#7c9a7e")).toBeCloseTo(1, 5);
  });
});

describe("readableOn", () => {
  test("keeps a colour that already reads", () => {
    expect(readableOn("#2f4a6d", LIGHT_BACKGROUND)).toBe("#2f4a6d");
  });

  test("darkens a light colour on the light background until it reads", () => {
    const shade = readableOn("#d4899a", LIGHT_BACKGROUND);
    expect(shade).not.toBe("#d4899a");
    expect(contrast(shade, LIGHT_BACKGROUND)).toBeGreaterThanOrEqual(4.5);
  });

  test("lightens a dark colour for dark mode", () => {
    const shade = readableOn("#1f1f1f", DARK_BACKGROUND);
    expect(contrast(shade, DARK_BACKGROUND)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("brandPalette", () => {
  test("every swatch gives readable text and button labels", () => {
    for (const { color } of BRAND_SWATCHES) {
      const palette = brandPalette(color);
      expect(palette.accent).toBe(color);
      expect(contrast(palette.ink, LIGHT_BACKGROUND)).toBeGreaterThanOrEqual(
        4.5
      );
      expect(contrast(palette.darkInk, DARK_BACKGROUND)).toBeGreaterThanOrEqual(
        4.5
      );
      expect(contrast(palette.onAccent, color)).toBeGreaterThanOrEqual(3);
    }
  });

  test("white text on dark fills, dark text on light ones", () => {
    expect(brandPalette("#1f1f1f").onAccent).toBe("#ffffff");
    expect(brandPalette("#f5d76e").onAccent).toBe("#141c2e");
  });

  test("flags colours too pale to show on white", () => {
    expect(brandPalette("#fbf3e4").faint).toBe(true);
    expect(brandPalette("#b08d57").faint).toBe(false);
  });
});

describe("brandVariables / brandStylesheet", () => {
  test("repaints the accent tokens", () => {
    const palette = brandPalette("#c0603f");
    const light = brandVariables(palette);
    expect(light["--signal"]).toBe("#c0603f");
    expect(light["--primary"]).toBe("#c0603f");
    expect(light["--signal-ink"]).toBe(palette.ink);
    expect(brandVariables(palette, true)["--signal-ink"]).toBe(palette.darkInk);
  });

  test("no colour (or a bad one) keeps the Uphotox colours", () => {
    expect(brandStylesheet(null)).toBeNull();
    expect(brandStylesheet("")).toBeNull();
    expect(brandStylesheet("#abc;}body{display:none")).toBeNull();
  });

  test("covers light and dark mode with only safe characters", () => {
    const css = brandStylesheet("#8C7BB8") ?? "";
    expect(css.startsWith(":root{--signal:#8c7bb8;")).toBe(true);
    expect(css).toContain(":root.dark{");
    expect(css).not.toMatch(UNSAFE_CSS);
  });
});
