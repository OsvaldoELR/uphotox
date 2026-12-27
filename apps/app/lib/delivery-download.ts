// «Descargar todas» and «Guardar en mis fotos» (docs/plan-entrega.md, phase
// 3). Pure rules, shared by the client's page, the route the ZIP service
// asks (services/entregas) and the tests.

import { compareFileNames } from "./gallery";

/** ZIPs stay under 2 GB: every phone, disk and unzipper takes them. */
export const MAX_ZIP_BYTES = 2_000_000_000;

/**
 * Photos saved in one go on a phone. They wait in memory, and the share
 * sheet slows down with many big files.
 */
export const MAX_SAVE_PHOTOS = 15;
export const MAX_SAVE_BYTES = 100_000_000;

/** Consecutive groups within a size (and a count); a huge photo goes alone. */
const groupsOf = <Photo extends { readonly bytes: number }>(
  photos: readonly Photo[],
  maxBytes: number,
  maxPhotos = Number.POSITIVE_INFINITY
) => {
  const groups: Photo[][] = [];
  let bytes = 0;

  for (const photo of photos) {
    const group = groups.at(-1);

    if (group && bytes + photo.bytes <= maxBytes && group.length < maxPhotos) {
      group.push(photo);
      bytes += photo.bytes;
    } else {
      groups.push([photo]);
      bytes = photo.bytes;
    }
  }

  return groups;
};

/** The photos of each ZIP: one, or several when the delivery is big. */
export const zipParts = <Photo extends { readonly bytes: number }>(
  photos: readonly Photo[],
  maxBytes = MAX_ZIP_BYTES
) => groupsOf(photos, maxBytes);

/** The photos of each «Guardar» on a phone. */
export const saveBatches = <Photo extends { readonly bytes: number }>(
  photos: readonly Photo[]
) => groupsOf(photos, MAX_SAVE_BYTES, MAX_SAVE_PHOTOS);

// What Windows does not take in a file name, plus control characters. A
// slash would also create folders when the ZIP is opened.
// biome-ignore lint/suspicious/noControlCharactersInRegex: those are the ones.
const UNSAFE_NAME = /[\u0000-\u001f\u007f<>:"/\\|?*]/g;
const EDGES = /^[\s.]+|[\s.]+$/g;
const EXTENSION = /\.[^.]*$/;

export const safeFileName = (name: string, fallback = "foto") =>
  name.replace(UNSAFE_NAME, "_").replace(EDGES, "") || fallback;

/**
 * Names inside a ZIP: safe, and never the same twice («IMG_1.jpg» and
 * «img_1.JPG» are one file on Windows and Mac: the second gets «(2)»).
 */
export const zipFileNames = (names: readonly string[]) => {
  const used = new Set<string>();

  return names.map((original) => {
    const name = safeFileName(original);
    const extension = EXTENSION.exec(name)?.[0] ?? "";
    const stem = name.slice(0, name.length - extension.length);
    let candidate = name;

    for (let count = 2; used.has(candidate.toLowerCase()); count += 1) {
      candidate = `${stem} (${count})${extension}`;
    }

    used.add(candidate.toLowerCase());
    return candidate;
  });
};

/** «Boda: Ana» → «Boda - Ana»: a file name takes no colon. */
const COLON = /\s*:\s*/g;

/** «Recién nacido Mateo.zip», «… (parte 2 de 3).zip». */
export const zipName = (title: string, part: number, parts: number) =>
  `${safeFileName(title.replace(COLON, " - "), "Fotos").slice(0, 100).trim()}${
    parts > 1 ? ` (parte ${part} de ${parts})` : ""
  }.zip`;

/** The order of the client's page and of the ZIPs. */
export const byFileName = (
  a: { readonly file_name: string; readonly id: number },
  b: { readonly file_name: string; readonly id: number }
) => compareFileNames(a.file_name, b.file_name) || a.id - b.id;

export type SaveMethod = "share" | "download";

const APPLE_PHONE = /iPhone|iPad|iPod/;
const ANDROID = /Android/;
const MAC = /Macintosh/;

/**
 * How this device puts photos in its gallery, or null on a computer. On an
 * iPhone or iPad only the share sheet reaches Fotos (an iPad says it is a
 * Mac, but Macs have no touch); on Android a plain download already shows
 * up in the gallery.
 */
export const saveMethod = (device: {
  readonly canShareFiles: boolean;
  readonly touchPoints: number;
  readonly userAgent: string;
}): SaveMethod | null => {
  const { canShareFiles, touchPoints, userAgent } = device;

  if (APPLE_PHONE.test(userAgent) || (MAC.test(userAgent) && touchPoints > 1)) {
    return canShareFiles ? "share" : null;
  }

  return ANDROID.test(userAgent) ? "download" : null;
};
