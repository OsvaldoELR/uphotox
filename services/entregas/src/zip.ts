/**
 * The bytes of a ZIP without compression (a JPEG does not shrink), known
 * before reading any photo: the app already has each file's size and CRC-32.
 * So the download has a real size (progress bar) and any part of it can be
 * served again (a cut download resumes).
 *
 * Plain ZIP, no ZIP64: the app splits a delivery well below 4 GB.
 */

export interface ZipFile {
  readonly crc32: number;
  /** Where the bytes are, in R2. */
  readonly key: string;
  readonly name: string;
  readonly size: number;
}

/** A stretch of the ZIP: bytes made here, or a range of a stored file. */
export type ZipPiece =
  | { readonly bytes: Uint8Array }
  | {
      readonly file: ZipFile;
      readonly length: number;
      readonly offset: number;
    };

interface Segment {
  readonly length: number;
  readonly source: Uint8Array | ZipFile;
}

export interface ZipLayout {
  readonly segments: readonly Segment[];
  readonly size: number;
}

const MAX_SIZE = 0xff_ff_ff_ff;
const MAX_FILES = 0xff_ff;
const VERSION = 20;
/** File names are UTF-8. */
const FLAGS = 0x08_00;
const LOCAL_HEADER = 0x04_03_4b_50;
const CENTRAL_HEADER = 0x02_01_4b_50;
const END_RECORD = 0x06_05_4b_50;

/** MS-DOS date and time (UTC), packed: two-second steps, from 1980. */
const dosTime = (date: Date) => ({
  date:
    Math.max(date.getUTCFullYear() - 1980, 0) * 512 +
    (date.getUTCMonth() + 1) * 32 +
    date.getUTCDate(),
  time:
    date.getUTCHours() * 2048 +
    date.getUTCMinutes() * 32 +
    Math.floor(date.getUTCSeconds() / 2),
});

/** Little-endian fields: [size in bytes, value]. */
const record = (
  fields: readonly (readonly [2 | 4, number])[],
  tail: Uint8Array = new Uint8Array()
) => {
  const length = fields.reduce((sum, [size]) => sum + size, 0);
  const bytes = new Uint8Array(length + tail.length);
  const view = new DataView(bytes.buffer);
  let at = 0;

  for (const [size, value] of fields) {
    if (size === 2) {
      view.setUint16(at, value, true);
    } else {
      view.setUint32(at, value, true);
    }
    at += size;
  }

  bytes.set(tail, at);
  return bytes;
};

/** Where every byte of the ZIP comes from. */
export const zipLayout = (
  files: readonly ZipFile[],
  modified: Date
): ZipLayout => {
  const { date, time } = dosTime(modified);
  const encoder = new TextEncoder();
  const segments: Segment[] = [];
  const central: Uint8Array[] = [];
  let size = 0;
  const add = (source: Uint8Array | ZipFile, length: number) => {
    segments.push({ source, length });
    size += length;
  };

  for (const file of files) {
    const name = encoder.encode(file.name);
    const start = size;
    // What the local header and the directory entry have in common.
    const common = [
      [2, VERSION],
      [2, FLAGS],
      [2, 0], // stored
      [2, time],
      [2, date],
      [4, file.crc32],
      [4, file.size],
      [4, file.size],
      [2, name.length],
      [2, 0], // no extra field
    ] as const;
    const local = record([[4, LOCAL_HEADER], ...common], name);

    add(local, local.length);
    add(file, file.size);
    central.push(
      record(
        [
          [4, CENTRAL_HEADER],
          [2, VERSION],
          ...common,
          [2, 0], // no comment
          [2, 0], // disk
          [2, 0],
          [4, 0],
          [4, start],
        ],
        name
      )
    );
  }

  const directoryStart = size;

  for (const entry of central) {
    add(entry, entry.length);
  }

  const directorySize = size - directoryStart;
  const end = record([
    [4, END_RECORD],
    [2, 0],
    [2, 0],
    [2, files.length],
    [2, files.length],
    [4, directorySize],
    [4, directoryStart],
    [2, 0],
  ]);
  add(end, end.length);

  if (size > MAX_SIZE || files.length > MAX_FILES) {
    throw new Error("Too big for a plain ZIP: the app must split it.");
  }

  return { segments, size };
};

/** The pieces of the ZIP from `start` (included) to `end` (not included). */
export function* zipPieces(
  { segments }: ZipLayout,
  start: number,
  end: number
): Generator<ZipPiece> {
  let at = 0;

  for (const { length, source } of segments) {
    const from = Math.max(start - at, 0);
    const to = Math.min(end - at, length);

    if (from < to) {
      yield source instanceof Uint8Array
        ? { bytes: source.subarray(from, to) }
        : { file: source, offset: from, length: to - from };
    }

    at += length;
  }
}

const RANGE = /^bytes=(\d*)-(\d*)$/;

/**
 * The one range a request asks for, "invalid" when it is outside the file,
 * or null for the whole of it (no header, or a kind we do not serve).
 */
export const parseRange = (header: string | null, size: number) => {
  const match = header ? RANGE.exec(header) : null;

  if (!match || (match[1] === "" && match[2] === "")) {
    return null;
  }

  // «-500»: the last 500 bytes.
  const start =
    match[1] === "" ? Math.max(size - Number(match[2]), 0) : Number(match[1]);
  const end =
    match[1] === "" || match[2] === ""
      ? size
      : Math.min(Number(match[2]) + 1, size);

  return start < end ? ({ start, end } as const) : "invalid";
};
