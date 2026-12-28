// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { contrast } from "@/lib/brand";
import {
  coverFocus,
  coverPhoto,
  coverTitleScale,
  DEFAULT_DELIVERY_THEME,
  DELIVERY_THEME_KEYS,
  DELIVERY_THEMES,
  deliveryTheme,
  deliveryThemeStylesheet,
  focusPosition,
  isDeliveryTheme,
  longestWord,
} from "@/lib/delivery-themes";

const READABLE = 4.5;
const fonts = { display: "'Una', serif", text: "'Otra', sans-serif" };

describe("themes", () => {
  for (const { colors, name } of Object.values(DELIVERY_THEMES)) {
    test(`«${name}» reads well everywhere it puts text`, () => {
      for (const ground of [colors.background, colors.paper]) {
        for (const text of [
          colors.ink,
          colors.soft,
          colors.accent,
          colors.warning,
        ]) {
          expect(contrast(text, ground)).toBeGreaterThanOrEqual(READABLE);
        }
      }
      expect(contrast(colors.onAccent, colors.accent)).toBeGreaterThanOrEqual(
        READABLE
      );
    });
  }

  test("the database takes the same ones", () => {
    const folder = join(
      import.meta.dirname,
      "../../../packages/database/supabase/migrations"
    );
    const file = readdirSync(folder).find((name) =>
      name.endsWith("_delivery_themes.sql")
    ) as string;
    const list = DELIVERY_THEME_KEYS.map((key) => `'${key}'`).join(", ");
    const sql = readFileSync(join(folder, file), "utf8");

    expect(sql.split(`theme in (${list})`)).toHaveLength(3);
    expect(sql).toContain(`default '${DEFAULT_DELIVERY_THEME}'`);
  });

  test("the delivery's own, then the studio's, then the default", () => {
    expect(deliveryTheme("noche", "rosa")).toBe("noche");
    expect(deliveryTheme(null, "rosa")).toBe("rosa");
    expect(deliveryTheme("otro", "rosa")).toBe("rosa");
    expect(deliveryTheme(null, undefined)).toBe("marfil");
    expect(isDeliveryTheme("Marfil")).toBe(false);
  });

  test("the stylesheet repaints the page, whatever the visitor uses", () => {
    const css = deliveryThemeStylesheet("noche", fonts);

    expect(css.startsWith("html:root{--background:#231d26;")).toBe(true);
    expect(css).toContain("--entrega-display:'Una', serif;");
    expect(css).toContain("--font-geist-mono:'Otra', sans-serif;");
    expect(css).toContain("color-scheme:dark;");
    expect(css).not.toContain("<");
    expect(deliveryThemeStylesheet("cielo", fonts)).toContain(
      "color-scheme:light;"
    );
  });
});

describe("cover", () => {
  const wide = { id: 1, width: 3000, height: 2000 };
  const tall = { id: 2, width: 2000, height: 3000 };
  const none = { photoId: null, x: null, y: null };

  test("the chosen photo, or the first when it is gone", () => {
    expect(coverPhoto([wide, tall], 2)).toBe(tall);
    expect(coverPhoto([wide, tall], 9)).toBe(wide);
    expect(coverPhoto([wide, tall], null)).toBe(wide);
    expect(coverPhoto([], 1)).toBeNull();
  });

  test("the point chosen only counts for its own photo", () => {
    const choice = { photoId: 2, x: 20, y: 0 };

    expect(focusPosition(coverFocus(tall, choice))).toBe("20% 0%");
    expect(coverFocus(wide, choice)).toEqual({ x: 50, y: 50 });
    expect(coverFocus(tall, none)).toEqual({ x: 50, y: 35 });
  });

  test("long titles go smaller, never bigger", () => {
    const titles = [
      "Mateo",
      "Valeria y Andrés",
      "Recién nacido Mateo en casa",
      "Laura Gómez · Recién nacido y sesión de familia en el parque",
      `${"palabra ".repeat(12)}`,
    ];
    const scales = titles.map(coverTitleScale);

    expect(scales[0]).toBe(1);
    expect(scales).toEqual([...scales].sort((a, b) => b - a));
    expect(coverTitleScale("")).toBe(1);
    expect(longestWord("Ana y Maximiliano")).toBe(11);
    expect(longestWord("")).toBe(1);
  });
});
