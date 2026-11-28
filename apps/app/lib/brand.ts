/**
 * Studio brand (Ajustes → Marca): colour rules for the pages and emails the
 * studio's clients see. Pure code, tested in __tests__/brand.test.ts.
 *
 * The studio picks one colour. From it come a fill colour for buttons and
 * marks (the colour itself, with black or white text on it, whichever reads
 * better) and a text colour that stays readable on the light background (the
 * colour darkened just enough), plus a lighter one for dark mode.
 */

const HEX_6 = /^#?([0-9a-f]{6})$/i;
const HEX_3 = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i;

/** Stored form: #rrggbb, lowercase (the database checks the same). */
export const BRAND_COLOR_PATTERN = /^#[0-9a-f]{6}$/;

/** Colours offered in Ajustes (any other can be typed in). */
export const BRAND_SWATCHES: readonly { name: string; color: string }[] = [
  { name: "Negro", color: "#1f1f1f" },
  { name: "Arena", color: "#b08d57" },
  { name: "Terracota", color: "#c0603f" },
  { name: "Rosa palo", color: "#d4899a" },
  { name: "Vino", color: "#8a2e4a" },
  { name: "Salvia", color: "#7c9a7e" },
  { name: "Verde bosque", color: "#2f5d45" },
  { name: "Azul noche", color: "#2f4a6d" },
  { name: "Lavanda", color: "#8c7bb8" },
];

/** «#ABC», «abc123», « #A1B2C3 » → «#a1b2c3»; anything else → null. */
export const normalizeBrandColor = (
  value: string | null | undefined
): string | null => {
  const text = (value ?? "").trim();
  const long = HEX_6.exec(text);

  if (long?.[1]) {
    return `#${long[1].toLowerCase()}`;
  }

  const short = HEX_3.exec(text);

  if (short) {
    const [, r, g, b] = short;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }

  return null;
};

type Rgb = readonly [number, number, number];

const toRgb = (hex: string): Rgb => {
  const value = Number.parseInt(hex.slice(1), 16);
  // biome-ignore lint/suspicious/noBitwiseOperators: unpacking #rrggbb
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

const toHex = ([r, g, b]: Rgb) =>
  `#${[r, g, b]
    .map((channel) =>
      Math.round(Math.min(255, Math.max(0, channel)))
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;

const linear = (channel: number) => {
  const c = channel / 255;
  return c <= 0.040_45 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** WCAG relative luminance, 0 (black) to 1 (white). */
export const luminance = (hex: string) => {
  const [r, g, b] = toRgb(hex);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
};

/** WCAG contrast ratio between two colours, 1 to 21. */
export const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
};

/** Moves `hex` towards `target` by `amount` (0 = unchanged, 1 = target). */
const mix = (hex: string, target: string, amount: number) => {
  const from = toRgb(hex);
  const to = toRgb(target);
  return toHex([
    from[0] + (to[0] - from[0]) * amount,
    from[1] + (to[1] - from[1]) * amount,
    from[2] + (to[2] - from[2]) * amount,
  ]);
};

/** Backgrounds the colour is read on (the app's lightbox and dark mode). */
export const LIGHT_BACKGROUND = "#f3f7fa";
export const DARK_BACKGROUND = "#0c0b12";
/** Text on a filled button: the app's ink or white. */
const DARK_TEXT = "#141c2e";
const LIGHT_TEXT = "#ffffff";
/** WCAG AA for normal text. */
const READABLE = 4.5;

/**
 * The colour itself if it already reads on `background`, otherwise the
 * closest shade towards black (light background) or white (dark one) that
 * does.
 */
export const readableOn = (hex: string, background: string) => {
  const target = luminance(background) > 0.5 ? "#000000" : "#ffffff";

  for (let step = 0; step <= 20; step += 1) {
    const shade = mix(hex, target, step / 20);

    if (contrast(shade, background) >= READABLE) {
      return shade;
    }
  }

  return target;
};

export interface BrandPalette {
  /** Fill: buttons, the step bar, selected marks. */
  readonly accent: string;
  /** Text and borders in dark mode. */
  readonly darkInk: string;
  /** So light that fills barely show on white (Ajustes warns). */
  readonly faint: boolean;
  /** Text and borders on the light background. */
  readonly ink: string;
  /** Text on the fill. */
  readonly onAccent: string;
}

export const brandPalette = (color: string): BrandPalette => ({
  accent: color,
  onAccent:
    contrast(color, DARK_TEXT) >= contrast(color, LIGHT_TEXT)
      ? DARK_TEXT
      : LIGHT_TEXT,
  ink: readableOn(color, LIGHT_BACKGROUND),
  darkInk: readableOn(color, DARK_BACKGROUND),
  faint: contrast(color, LIGHT_BACKGROUND) < 1.4,
});

/**
 * CSS custom properties that repaint the app's accent (see the design
 * system's globals.css: --signal, --signal-ink and what derives from them).
 */
export const brandVariables = (
  palette: BrandPalette,
  dark = false
): Record<string, string> => {
  const ink = dark ? palette.darkInk : palette.ink;

  return {
    "--signal": palette.accent,
    "--signal-ink": ink,
    "--primary": palette.accent,
    "--primary-foreground": palette.onAccent,
    "--ring": ink,
    "--accent": `color-mix(in oklab, ${palette.accent} 14%, transparent)`,
    "--glow": `color-mix(in oklab, ${palette.accent} 55%, transparent)`,
    "--glow-soft": `color-mix(in oklab, ${palette.accent} 22%, transparent)`,
  };
};

const declarations = (variables: Record<string, string>) =>
  Object.entries(variables)
    .map(([name, value]) => `${name}:${value};`)
    .join("");

/**
 * A stylesheet that repaints a whole public page (light and dark) in the
 * studio's colour, or null for the Uphotox colours. Only a validated
 * #rrggbb ever reaches it.
 */
export const brandStylesheet = (color: string | null | undefined) => {
  const valid = normalizeBrandColor(color);

  if (!valid) {
    return null;
  }

  const palette = brandPalette(valid);
  return `:root{${declarations(brandVariables(palette))}}:root.dark{${declarations(brandVariables(palette, true))}}`;
};
