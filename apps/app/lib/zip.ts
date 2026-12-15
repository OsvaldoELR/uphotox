/**
 * The text files inside a .zip (Google Calendar exports a .zip with one .ics
 * per calendar). Stored and deflated entries only, read with the browser's
 * DecompressionStream (Node has it too, so it is tested in
 * __tests__/ics-import.test.ts).
 */

const LOCAL_HEADER = 0x04_03_4b_50;
const CENTRAL_HEADER = 0x02_01_4b_50;
const END_OF_DIRECTORY = 0x06_05_4b_50;

/** Bigger entries are not read (a zip bomb, or not a calendar). */
export const MAX_ENTRY_BYTES = 20 * 1024 * 1024;

export const isZip = (bytes: Uint8Array) =>
  bytes.length > 4 &&
  new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0, true) ===
    LOCAL_HEADER;

const inflate = async (data: Uint8Array) => {
  const stream = new Blob([data as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"));
  return await new Response(stream).text();
};

const decoder = new TextDecoder();

/** Files whose name passes `accept`, as text; throws on a broken zip. */
export const unzipTexts = async (
  bytes: Uint8Array,
  accept: (name: string) => boolean
) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;

  for (
    let index = bytes.length - 22;
    index >= Math.max(0, bytes.length - 65_557);
    index -= 1
  ) {
    if (view.getUint32(index, true) === END_OF_DIRECTORY) {
      end = index;
      break;
    }
  }

  if (end < 0) {
    throw new Error("zip");
  }

  const entries = view.getUint16(end + 10, true);
  let offset = view.getUint32(end + 16, true);
  const files: { name: string; text: string }[] = [];

  for (let entry = 0; entry < entries; entry += 1) {
    if (view.getUint32(offset, true) !== CENTRAL_HEADER) {
      throw new Error("zip");
    }

    const method = view.getUint16(offset + 10, true);
    const compressed = view.getUint32(offset + 20, true);
    const size = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const local = view.getUint32(offset + 42, true);
    const name = decoder.decode(
      bytes.subarray(offset + 46, offset + 46 + nameLength)
    );
    offset += 46 + nameLength + extraLength + commentLength;

    if (
      !accept(name) ||
      size > MAX_ENTRY_BYTES ||
      (method !== 0 && method !== 8) ||
      view.getUint32(local, true) !== LOCAL_HEADER
    ) {
      continue;
    }

    const start =
      local +
      30 +
      view.getUint16(local + 26, true) +
      view.getUint16(local + 28, true);
    const data = bytes.subarray(start, start + compressed);
    const text = method === 0 ? decoder.decode(data) : await inflate(data);

    if (text.length <= MAX_ENTRY_BYTES) {
      files.push({ name, text });
    }
  }

  return files;
};
