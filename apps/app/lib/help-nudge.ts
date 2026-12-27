// The help bubble's gentle reminder («Recuerda: si necesitas ayuda, aquí
// estoy»): a floating button that opens «Ayuda» and, now and then, a small
// message next to it. No AI: fixed lines, chosen by screen. Pure, so when
// it shows and what it says are tested.

/** Days between two reminders (and after the person opened «Ayuda»). */
export const NUDGE_EVERY_DAYS = 3;
/** How long the screen must be open before the reminder appears. */
export const NUDGE_DELAY_MS = 25_000;
/** It hides by itself after this long. */
export const NUDGE_VISIBLE_MS = 15_000;

const DAY_MS = 86_400_000;

/** Due when neither the last reminder nor the last opening is recent. */
export const shouldNudge = ({
  lastNudged,
  lastOpened,
  now,
}: {
  readonly lastNudged: number | null;
  readonly lastOpened: number | null;
  readonly now: number;
}) => {
  const quiet = NUDGE_EVERY_DAYS * DAY_MS;
  return [lastNudged, lastOpened].every(
    (at) => at === null || !Number.isFinite(at) || now - at >= quiet
  );
};

const GENERAL = [
  "Recuerda: si necesitas ayuda, aquí estoy.",
  "¿Dudas con algo? Pregúntame y te llevo a la pantalla.",
  "Si algo no te sale, escríbeme: te respondo al momento.",
] as const;

const BY_SCREEN: readonly { readonly prefix: string; readonly line: string }[] =
  [
    {
      prefix: "/ajustes/formulario",
      line: "¿Dudas con tu formulario de reserva? Pregúntame.",
    },
    {
      prefix: "/ajustes/ofertas",
      line: "¿Quieres crear tus ofertas desde tu lista de precios? Te explico.",
    },
    {
      prefix: "/agenda",
      line: "¿Quieres que tus clientes elijan hora solos? Te explico cómo.",
    },
    { prefix: "/galerias", line: "¿Dudas con tus galerías? Aquí estoy." },
    {
      prefix: "/campanas",
      line: "¿Quieres que los correos salgan solos? Pregúntame cómo.",
    },
    {
      prefix: "/equipo",
      line: "¿Dudas con los permisos de tu equipo? Aquí estoy.",
    },
  ];

/** The line for this screen; on the rest, one of the general ones by day. */
export const nudgeLine = (pathname: string | null, now: number) => {
  const path = pathname ?? "/";
  const screen = BY_SCREEN.find(
    (entry) => path === entry.prefix || path.startsWith(`${entry.prefix}/`)
  );

  return (
    screen?.line ??
    GENERAL[Math.floor(now / DAY_MS) % GENERAL.length] ??
    GENERAL[0]
  );
};
