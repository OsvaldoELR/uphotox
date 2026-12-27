import { parseRange, type ZipFile, zipLayout, zipPieces } from "./zip";

/**
 * Entregas service (Cloudflare Worker): the photos of a delivery in a ZIP.
 *
 *   GET /<delivery token>/<part>
 *
 * The client gets here from the app (/e/<token>/zip/<part>). The app is
 * asked every time what the ZIP holds, so a closed delivery stops working
 * at once; the originals are read from R2 while they are sent, and nothing
 * is stored.
 */

interface Manifest {
  /** Content-Disposition, with the ZIP's own name. */
  readonly disposition: string;
  readonly files: readonly ZipFile[];
  /** Date the files carry. */
  readonly modified: string;
}

const PATH = /^\/([\w-]{32,64})\/(\d{1,4})$/;
/** Originals only: never a selection gallery nor another folder. */
const KEY = /^entregas\/\d+\/\d+\/\d+\.jpg$/;

const text = (message: string, status: number, headers?: HeadersInit) =>
  new Response(message, {
    status,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      ...headers,
    },
  });

/** Same photos, same ZIP: lets a browser resume only what did not change. */
const etagOf = async (manifest: string) => {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(manifest)
  );
  const hex = [...new Uint8Array(digest).slice(0, 16)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return `"${hex}"`;
};

/** Copies the asked stretch of the ZIP, one photo after another. */
const send = async (
  pieces: ReturnType<typeof zipPieces>,
  bucket: R2Bucket,
  writable: WritableStream<Uint8Array>
) => {
  try {
    for (const piece of pieces) {
      if ("bytes" in piece) {
        const writer = writable.getWriter();
        await writer.write(piece.bytes);
        writer.releaseLock();
        continue;
      }

      const { file, length, offset } = piece;
      const object = await bucket.get(file.key, { range: { offset, length } });

      // The size and CRC are already sent: better a failed download, which
      // the browser reports, than a ZIP with a broken photo.
      if (!object || object.size !== file.size) {
        throw new Error(`Missing or changed: ${file.key}`);
      }

      await object.body.pipeTo(writable, { preventClose: true });
    }

    await writable.close();
  } catch (error) {
    // Also when the client cancels the download.
    console.warn("ZIP not finished", String(error));
    await writable.abort(error).catch(() => undefined);
  }
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const match = PATH.exec(url.pathname);

    if (!match) {
      return text("No existe.", 404);
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return text("Método no permitido.", 405, { allow: "GET, HEAD" });
    }

    const [, token, part] = match;
    const answer = await fetch(
      `${env.APP_URL}/api/entregas/zip/${token}/${part}`,
      { headers: { authorization: `Bearer ${env.ENTREGAS_TOKEN}` } }
    );

    // Closed or unknown: the client's page says what happened.
    if (answer.status === 404) {
      return Response.redirect(`${env.APP_URL}/e/${token}`, 302);
    }

    if (!answer.ok) {
      console.error("The app did not give the list", answer.status);
      return text(
        "No pudimos preparar tus fotos. Inténtalo de nuevo en un momento.",
        502
      );
    }

    const body = await answer.text();
    const manifest = JSON.parse(body) as Manifest;

    if (!manifest.files.every((file) => KEY.test(file.key))) {
      console.error("Unexpected key in the list");
      return text("No pudimos preparar tus fotos.", 502);
    }

    const layout = zipLayout(manifest.files, new Date(manifest.modified));
    const etag = await etagOf(body);
    const headers = new Headers({
      "accept-ranges": "bytes",
      "cache-control": "private, no-store",
      "content-disposition": manifest.disposition,
      "content-type": "application/zip",
      etag,
      "referrer-policy": "no-referrer",
      "x-content-type-options": "nosniff",
      "x-robots-tag": "noindex",
    });
    // Resuming a ZIP that has changed since would mix two: send it whole.
    const ifRange = request.headers.get("if-range");
    const range =
      ifRange && ifRange !== etag
        ? null
        : parseRange(request.headers.get("range"), layout.size);

    if (range === "invalid") {
      return text("Rango no válido.", 416, {
        "content-range": `bytes */${layout.size}`,
      });
    }

    const { end, start } = range ?? { start: 0, end: layout.size };

    if (range) {
      headers.set("content-range", `bytes ${start}-${end - 1}/${layout.size}`);
    }

    headers.set("content-length", String(end - start));
    const status = range ? 206 : 200;

    if (request.method === "HEAD") {
      return new Response(null, { headers, status });
    }

    // biome-ignore lint/correctness/noUndeclaredVariables: a Workers global.
    const { readable, writable } = new FixedLengthStream(end - start);
    ctx.waitUntil(send(zipPieces(layout, start, end), env.BUCKET, writable));
    return new Response(readable, { headers, status });
  },
} satisfies ExportedHandler<Env>;
