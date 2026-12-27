// The Worker in Cloudflare's local runtime, with a fake app that gives the
// list of files: the ZIP opens and holds the same bytes, resumes at any
// point, and fails instead of delivering a broken photo.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import http from "node:http";
import { after, before, test } from "node:test";
import { crc32 } from "node:zlib";
import { unzipSync } from "fflate";
import { startLocal } from "../scripts/local.mjs";

const DELIVERY = "d".repeat(43);
const ZIP_NAME = /Sesion\.zip/;
const SECRET = "s".repeat(40);
const photos = [
  { name: "Ñandú 1.jpg", bytes: randomBytes(3_000_000) },
  { name: "Mateo 2.jpg", bytes: randomBytes(1_234_567) },
  { name: "sub 3.jpg", bytes: randomBytes(1) },
].map((photo, index) => ({ ...photo, key: `entregas/1/2/${index + 1}.jpg` }));
const files = photos.map(({ bytes, key, name }) => ({
  key,
  name,
  size: bytes.length,
  crc32: crc32(bytes),
}));
const manifest = (list = files) => ({
  disposition: 'attachment; filename="Sesion.zip"',
  modified: "2026-12-27T15:00:00.000Z",
  files: list,
});
/** What the fake app answers for each part. */
const parts = {
  1: manifest(),
  2: manifest([files[0], { ...files[1], size: files[1].size + 1 }]),
  3: manifest([{ ...files[0], key: "1/2/3.jpg" }]),
};
let app;
let service;
const url = (part, token = DELIVERY) => `${service.url}/${token}/${part}`;
const bytesOf = async (response) =>
  new Uint8Array(await response.arrayBuffer());

before(async () => {
  app = http.createServer((request, response) => {
    const part = parts[request.url.split("/").at(-1)];
    const allowed = request.headers.authorization === `Bearer ${SECRET}`;
    const found = part ? 200 : 404;
    const status = allowed ? found : 401;
    response.writeHead(status, { "content-type": "application/json" });
    response.end(status === 200 ? JSON.stringify(part) : "{}");
  });
  await new Promise((resolve) => app.listen(0, "127.0.0.1", resolve));
  service = await startLocal({
    appUrl: `http://127.0.0.1:${app.address().port}`,
    token: SECRET,
    objects: Object.fromEntries(photos.map(({ bytes, key }) => [key, bytes])),
  });
});

after(async () => {
  await service?.stop();
  app?.close();
});

test("the ZIP holds every photo, byte for byte, under its own name", async () => {
  const response = await fetch(url(1));
  const zip = await bytesOf(response);

  assert.equal(response.status, 200);
  assert.equal(Number(response.headers.get("content-length")), zip.length);
  assert.match(response.headers.get("content-disposition"), ZIP_NAME);

  const inside = unzipSync(zip);
  assert.deepEqual(
    Object.keys(inside),
    photos.map(({ name }) => name)
  );
  for (const { bytes, name } of photos) {
    assert.ok(bytes.equals(inside[name]), name);
  }
});

test("a cut download resumes at any byte", async () => {
  const whole = await bytesOf(await fetch(url(1)));
  const { headers } = await fetch(url(1), { method: "HEAD" });
  const etag = headers.get("etag");
  assert.equal(Number(headers.get("content-length")), whole.length);

  for (const [start, end] of [
    [0, 9],
    [20, 45],
    [2_999_000, 3_500_000],
    [whole.length - 30, whole.length - 1],
  ]) {
    const response = await fetch(url(1), {
      headers: { range: `bytes=${start}-${end}`, "if-range": etag },
    });
    assert.equal(response.status, 206);
    assert.equal(
      response.headers.get("content-range"),
      `bytes ${start}-${end}/${whole.length}`
    );
    assert.deepEqual(await bytesOf(response), whole.slice(start, end + 1));
  }

  const rest = await fetch(url(1), { headers: { range: "bytes=4000000-" } });
  assert.deepEqual(await bytesOf(rest), whole.slice(4_000_000));

  // The photos changed since: whole again, never a mix.
  const changed = await fetch(url(1), {
    headers: { range: "bytes=10-", "if-range": '"other"' },
  });
  assert.equal(changed.status, 200);
  assert.equal((await bytesOf(changed)).length, whole.length);

  const outside = await fetch(url(1), {
    headers: { range: `bytes=${whole.length}-` },
  });
  assert.equal(outside.status, 416);
});

test("a photo that is not what the app said breaks the download", async () => {
  await assert.rejects(async () => bytesOf(await fetch(url(2))));
});

test("only originals of a delivery are ever read", async () => {
  assert.equal((await fetch(url(3))).status, 502);
});

test("closed, unknown or malformed links", async () => {
  const closed = await fetch(url(9), { redirect: "manual" });
  assert.equal(closed.status, 302);
  assert.match(closed.headers.get("location"), new RegExp(`/e/${DELIVERY}$`));
  assert.equal((await fetch(`${service.url}/x/1`)).status, 404);
  assert.equal((await fetch(url(1), { method: "POST" })).status, 405);
});
