/**
 * Looks of the client's delivery page (/e/<token>). A theme is closed on
 * purpose: its colours, fonts, cover and photo grid go together, and the
 * studio's brand colour does not repaint it (its logo does show). Pure code,
 * tested in __tests__/delivery-themes.test.ts. The fonts are loaded in
 * components/delivery-fonts.ts; the covers, in components/delivery-cover.tsx.
 *
 * The keys are also a check constraint (studios.delivery_theme and
 * deliveries.theme): a new theme needs a migration.
 */

export const DELIVERY_THEME_KEYS = [
  "marfil",
  "rosa",
  "salvia",
  "cielo",
  "noche",
] as const;

export type DeliveryThemeKey = (typeof DELIVERY_THEME_KEYS)[number];

export const DEFAULT_DELIVERY_THEME: DeliveryThemeKey = "marfil";

interface DeliveryThemeColors {
  /** Buttons and marks; also reads as text on the background. */
  readonly accent: string;
  readonly background: string;
  readonly ink: string;
  /** Text on the accent. */
  readonly onAccent: string;
  /** Dialogs, frames and the round buttons over the photos. */
  readonly paper: string;
  /** Secondary text. */
  readonly soft: string;
  /** Behind a photo seen large. */
  readonly viewer: string;
  /** Errors. */
  readonly warning: string;
}

export interface DeliveryTheme {
  readonly colors: DeliveryThemeColors;
  readonly dark: boolean;
  /** For the studio, when choosing. */
  readonly hint: string;
  readonly key: DeliveryThemeKey;
  readonly name: string;
  /** Corners, in px (999 = pill). */
  readonly radius: { readonly button: number; readonly photo: number };
}

export const DELIVERY_THEMES: Record<DeliveryThemeKey, DeliveryTheme> = {
  marfil: {
    key: "marfil",
    name: "Marfil",
    hint: "Crema y letra clásica. Fotos con marco, como copias en papel.",
    dark: false,
    radius: { button: 0, photo: 0 },
    colors: {
      background: "#f5f0e6",
      paper: "#fffdf8",
      ink: "#3a332a",
      soft: "#6b5f50",
      viewer: "#1e1a15",
      accent: "#75603a",
      onAccent: "#fffdf8",
      warning: "#9b2c2c",
    },
  },
  rosa: {
    key: "rosa",
    name: "Rosa empolvado",
    hint: "Rosa suave, el nombre en cursiva y la foto en un arco.",
    dark: false,
    radius: { button: 999, photo: 26 },
    colors: {
      background: "#f6e6e4",
      paper: "#fff8f7",
      ink: "#56303a",
      soft: "#7c525b",
      viewer: "#26161a",
      accent: "#8e4657",
      onAccent: "#fff8f7",
      warning: "#9b2c2c",
    },
  },
  salvia: {
    key: "salvia",
    name: "Salvia",
    hint: "Verde pastel, mitad foto y mitad nombre en grande.",
    dark: false,
    radius: { button: 4, photo: 0 },
    colors: {
      background: "#e3e9dc",
      paper: "#f8faf4",
      ink: "#2c392c",
      soft: "#506050",
      viewer: "#151c15",
      accent: "#46593f",
      onAccent: "#f8faf4",
      warning: "#9b2c2c",
    },
  },
  cielo: {
    key: "cielo",
    name: "Cielo",
    hint: "Azul pastel, letra muy fina y esquinas redondas.",
    dark: false,
    radius: { button: 999, photo: 18 },
    colors: {
      background: "#dfeaf3",
      paper: "#ffffff",
      ink: "#21384c",
      soft: "#48637a",
      viewer: "#0f1a24",
      accent: "#2f5d80",
      onAccent: "#ffffff",
      warning: "#9b2c2c",
    },
  },
  noche: {
    key: "noche",
    name: "Noche",
    hint: "Oscuro con dorado, la foto a toda pantalla.",
    dark: true,
    radius: { button: 0, photo: 0 },
    colors: {
      background: "#231d26",
      paper: "#322a36",
      ink: "#f1e7d8",
      soft: "#c9bbaa",
      viewer: "#17131a",
      accent: "#ddbe86",
      onAccent: "#231d26",
      warning: "#f0a8a0",
    },
  },
};

export const isDeliveryTheme = (value: unknown): value is DeliveryThemeKey =>
  DELIVERY_THEME_KEYS.some((key) => key === value);

/** The delivery's own theme, or else the studio's. */
export const deliveryTheme = (
  own: string | null | undefined,
  studio: string | null | undefined
): DeliveryThemeKey => {
  if (isDeliveryTheme(own)) {
    return own;
  }

  return isDeliveryTheme(studio) ? studio : DEFAULT_DELIVERY_THEME;
};

/** CSS font-family values. */
export interface DeliveryThemeFonts {
  readonly display: string;
  readonly text: string;
}

/**
 * CSS custom properties that repaint whatever is inside: the design system's
 * tokens (globals.css), its two fonts and --entrega-display for the names.
 */
export const deliveryThemeVariables = (
  key: DeliveryThemeKey,
  fonts: DeliveryThemeFonts
): Record<string, string> => {
  const { colors, radius } = DELIVERY_THEMES[key];
  const ink = (percent: number) =>
    `color-mix(in oklab, ${colors.ink} ${percent}%, transparent)`;

  return {
    "--background": colors.background,
    "--foreground": colors.ink,
    "--card": colors.paper,
    "--card-foreground": colors.ink,
    "--popover": colors.paper,
    "--popover-foreground": colors.ink,
    "--primary": colors.accent,
    "--primary-foreground": colors.onAccent,
    "--secondary": ink(9),
    "--secondary-foreground": colors.ink,
    "--muted": ink(7),
    "--muted-foreground": colors.soft,
    "--accent": ink(9),
    "--accent-foreground": colors.ink,
    "--border": ink(18),
    "--ring": colors.accent,
    "--signal": colors.accent,
    "--signal-ink": colors.accent,
    "--flare": colors.warning,
    "--glow": "transparent",
    "--glow-soft": "transparent",
    "--font-geist-sans": fonts.text,
    "--font-geist-mono": fonts.text,
    "--entrega-display": fonts.display,
    "--entrega-button-radius": `${radius.button}px`,
    "--entrega-photo-radius": `${radius.photo}px`,
    "--entrega-viewer": colors.viewer,
  };
};

/**
 * The same for a whole page, dialogs included (they open outside <main>).
 * One look for everybody: the visitor's dark mode does not change it.
 */
export const deliveryThemeStylesheet = (
  key: DeliveryThemeKey,
  fonts: DeliveryThemeFonts
) => {
  const variables = Object.entries(deliveryThemeVariables(key, fonts))
    .map(([name, value]) => `${name}:${value};`)
    .join("");
  const scheme = DELIVERY_THEMES[key].dark ? "dark" : "light";

  // «html:root» wins over the app's own «:root», «.dark» and font classes.
  return `html:root{${variables}color-scheme:${scheme};}@media (prefers-reduced-motion:no-preference){html{scroll-behavior:smooth;}}`;
};

// --- Cover ---------------------------------------------------------------------

interface CoverPhoto {
  readonly height: number;
  readonly id: number;
  readonly width: number;
}

/** What is saved in the delivery. */
export interface CoverChoice {
  readonly photoId: number | null;
  readonly x: number | null;
  readonly y: number | null;
}

/** The chosen photo; if none (or it was removed), the first one. */
export const coverPhoto = <Photo extends CoverPhoto>(
  photos: readonly Photo[],
  photoId: number | null
): Photo | null =>
  photos.find((photo) => photo.id === photoId) ?? photos[0] ?? null;

/** In a portrait the faces are usually above the middle. */
const PORTRAIT_FOCUS_Y = 35;

export interface CoverFocus {
  readonly x: number;
  readonly y: number;
}

/** The point that stays in view, in % (as in CSS object-position). */
export const coverFocus = (
  photo: CoverPhoto,
  choice: CoverChoice
): CoverFocus =>
  choice.photoId === photo.id && choice.x !== null && choice.y !== null
    ? { x: choice.x, y: choice.y }
    : { x: 50, y: photo.height > photo.width ? PORTRAIT_FOCUS_Y : 50 };

export const focusPosition = ({ x, y }: CoverFocus) => `${x}% ${y}%`;

/**
 * How much smaller a long title goes, so it fits the cover: the themes are
 * drawn for a name («Mateo»), but a card can say «Laura Gómez · Recién
 * nacido en casa». Very long words are handled in the stylesheet with
 * longestWord, by the width there is.
 */
export const coverTitleScale = (title: string) => {
  const byLength = [
    [12, 1],
    [22, 0.78],
    [36, 0.62],
    [60, 0.5],
  ] as const;

  return (
    byLength.find(([length]) => title.trim().length <= length)?.[1] ?? 0.42
  );
};

const SPACES = /\s+/;

export const longestWord = (title: string) =>
  Math.max(1, ...title.split(SPACES).map((word) => word.length));
