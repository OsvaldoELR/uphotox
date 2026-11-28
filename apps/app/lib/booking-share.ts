import { renderSVG } from "uqr";

/**
 * Sharing a booking form: its link, a QR code and the code that puts it
 * inside the studio's own website (an iframe that grows with the form).
 * Pure code, tested in __tests__/booking-share.test.ts.
 */

/** ?embed=1: the form inside another site (no fixed footer, reports its height). */
export const EMBED_PARAM = "embed";

/** Messages the embedded form sends to the page around it. */
export const EMBED_MESSAGES = {
  /** { type, slug, height }: resize the iframe to the form. */
  height: "uphotox:height",
  /** { type, slug }: a new step began, bring the form's top into view. */
  top: "uphotox:top",
} as const;

const TRAILING_SLASHES = /\/+$/;
const HTML_SPECIAL = /[&<>"']/g;
const HTML_ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

const escapeHtml = (text: string) =>
  text.replace(HTML_SPECIAL, (char) => HTML_ENTITIES[char] ?? char);

export const bookingFormUrl = (appUrl: string, slug: string) =>
  `${appUrl.replace(TRAILING_SLASHES, "")}/reservar/${slug}`;

export const bookingEmbedUrl = (appUrl: string, slug: string) =>
  `${bookingFormUrl(appUrl, slug)}?${EMBED_PARAM}=1`;

/**
 * HTML to paste into the studio's website (an «HTML» or «código» block in
 * Pixieset, Wix, Squarespace, WordPress…). Works as a plain iframe even if
 * the site strips the script; with it, the iframe takes the form's height and
 * each new step scrolls the form into view. Only messages from this iframe
 * and from Uphotox's origin are listened to. The slug is [a-z0-9-] (checked
 * by the database), so it is safe inside the id and the script.
 */
export const embedSnippet = ({
  appUrl,
  slug,
  title,
}: {
  readonly appUrl: string;
  readonly slug: string;
  readonly title: string;
}) => {
  const origin = new URL(appUrl).origin;
  const id = `uphotox-${slug}`;

  return [
    `<iframe id="${id}" src="${escapeHtml(bookingEmbedUrl(appUrl, slug))}" title="${escapeHtml(title)}" style="width:100%;height:900px;border:0;display:block" loading="lazy"></iframe>`,
    "<script>",
    'window.addEventListener("message", function (e) {',
    `  var f = document.getElementById("${id}");`,
    `  if (!f || e.source !== f.contentWindow || e.origin !== "${origin}") return;`,
    "  var d = e.data || {};",
    `  if (d.type === "${EMBED_MESSAGES.height}" && d.height > 0) f.style.height = Math.ceil(d.height) + "px";`,
    // After the new step's height is applied, or the browser's scroll
    // anchoring moves the page while it shrinks or grows.
    `  if (d.type === "${EMBED_MESSAGES.top}") setTimeout(function () { f.scrollIntoView({ behavior: "smooth", block: "start" }); }, 120);`,
    "});",
    "</script>",
  ].join("\n");
};

/** Black on white with a quiet zone: what every phone camera reads best. */
export const bookingQrSvg = (url: string) =>
  renderSVG(url, { ecc: "M", border: 2, pixelSize: 10 });

/** File-name friendly: qr-reserva-<slug>. */
export const qrFileName = (slug: string, extension: "png" | "svg") =>
  `qr-reserva-${slug}.${extension}`;
