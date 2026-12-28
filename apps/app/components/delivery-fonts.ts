import {
  Bellefair,
  Bodoni_Moda,
  Figtree,
  Josefin_Sans,
  Karla,
  Mulish,
  Nunito_Sans,
  Pinyon_Script,
  Tenor_Sans,
} from "next/font/google";
import type {
  DeliveryThemeFonts,
  DeliveryThemeKey,
} from "@/lib/delivery-themes";

/**
 * Fonts of the delivery themes. Next downloads them at build time and serves
 * them from the app (no request to Google, nothing new in the CSP). Not
 * preloaded: the browser only fetches the ones the theme on screen uses.
 */

const bellefair = Bellefair({
  weight: "400",
  subsets: ["latin"],
  preload: false,
});
const mulish = Mulish({ subsets: ["latin"], preload: false });
const pinyon = Pinyon_Script({
  weight: "400",
  subsets: ["latin"],
  preload: false,
});
const nunito = Nunito_Sans({ subsets: ["latin"], preload: false });
const tenor = Tenor_Sans({
  weight: "400",
  subsets: ["latin"],
  preload: false,
});
const karla = Karla({ subsets: ["latin"], preload: false });
const josefin = Josefin_Sans({ subsets: ["latin"], preload: false });
const bodoni = Bodoni_Moda({
  subsets: ["latin"],
  axes: ["opsz"],
  preload: false,
});
const figtree = Figtree({ subsets: ["latin"], preload: false });

export const DELIVERY_THEME_FONTS: Record<
  DeliveryThemeKey,
  DeliveryThemeFonts
> = {
  marfil: {
    display: bellefair.style.fontFamily,
    text: mulish.style.fontFamily,
  },
  rosa: { display: pinyon.style.fontFamily, text: nunito.style.fontFamily },
  salvia: { display: tenor.style.fontFamily, text: karla.style.fontFamily },
  cielo: { display: josefin.style.fontFamily, text: josefin.style.fontFamily },
  noche: { display: bodoni.style.fontFamily, text: figtree.style.fontFamily },
};
