// Entregas, phase 3 (docs/plan-entrega.md): «Descargar todas» gives one ZIP
// with every original under its own name (parts when it is big), and on a
// phone «Guardar en mis fotos» saves them by groups: the share sheet on an
// iPhone (here a stand-in that keeps what it is given), plain downloads on
// Android. The ZIP service (services/entregas) runs in Cloudflare's local
// runtime with a copy of the photos; the app, the database and R2 are real.
// Needs `npm install` in services/entregas and the app started with
// servidor.mjs, on port 3000 (R2's CORS).
import { createHash } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32 } from "node:zlib";
import { APP, admin, browser, check, env, fail, finish, logs, require, sharp, signInAs, sleep, waitFor } from "../lib/entorno.mjs";
import { LOCAL_ZIP_PORT, LOCAL_ZIP_TOKEN } from "../lib/entregas-local.mjs";

const SERVICE = new URL("../../../services/entregas/", import.meta.url);
const { AwsClient } = require("aws4fetch");
const r2 = new AwsClient({ accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY, service: "s3", region: "auto" });
const bucket = `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env.R2_BUCKET}`;
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Mobile Safari/537.36";
const COUNT = 17;

const stamp = Date.now();
const token = `todas${stamp}`.padEnd(43, "x");
const page = `${APP}/e/${token}`;
const keys = [];
const folders = [];
const folder = (name) => {
  const dir = mkdtempSync(join(tmpdir(), `uphotox-${name}-`));
  folders.push(dir);
  return dir;
};
// Chrome's own component updates (a .crx it calls «downloads.htm») land in
// the same folder now and then: not the page's.
const saved = (dir) => readdirSync(dir).filter((name) => !(name.endsWith(".crdownload") || name.startsWith("downloads.htm")));
let owner;
let studio;
let service;
const open = [];

try {
  const { startLocal } = await import(new URL("scripts/local.mjs", SERVICE));
  const { unzipSync } = await import(new URL("node_modules/fflate/esm/index.mjs", SERVICE));

  const email = `delivered+todas-${stamp}@resend.dev`;
  const { data: u, error } = await admin.auth.admin.createUser({ email, password: `Pw-${stamp}-9x`, email_confirm: true, user_metadata: { full_name: "Dueña Descargas" } });
  if (error) throw error;
  owner = u.user.id;
  ({ data: studio } = await admin.from("studios").insert({ name: `Estudio Descargas ${stamp}`, owner_id: owner }).select("id, modules").single());
  await admin.from("studios").update({ modules: [...studio.modules, "deliveries"] }).eq("id", studio.id);
  await admin.from("studio_members").insert({ user_id: owner, studio_id: studio.id, role: "owner" });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stage } = await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Entregadas", position: 1024, notify_client: false }).select("id").single();
  const { data: card } = await admin.from("cards").insert({ studio_id: studio.id, board_id: board.id, stage_id: stage.id, title: "Boda: Ana & Íñigo", position: 1024 }).select("id").single();
  const { data: delivery } = await admin.from("deliveries").insert({ studio_id: studio.id, card_id: card.id, token, status: "sent", sent_at: new Date().toISOString(), expires_at: new Date(Date.now() + 90 * 86_400_000).toISOString() }).select("id").single();
  const originals = await Promise.all(Array.from({ length: COUNT }, (_, i) => sharp({ create: { width: 900 + i, height: 600, channels: 3, background: `hsl(${i * 20}, 40%, 55%)` } }).jpeg({ quality: 95 }).toBuffer()));
  const names = originals.map((_, i) => (i === 0 ? "Ñandú 1.jpg" : `Boda ${i + 1}.jpg`));
  const { data: rows, error: rowsError } = await admin.from("delivery_photos").insert(originals.map((bytes, i) => ({ studio_id: studio.id, delivery_id: delivery.id, file_name: names[i], bytes: bytes.length, preview_bytes: bytes.length, thumbnail_bytes: bytes.length, crc32: crc32(bytes), width: 900 + i, height: 600, uploaded_at: new Date().toISOString() }))).select("id, file_name");
  if (rowsError) throw rowsError;
  const objects = {};
  await Promise.all(rows.map(async (row) => {
    const bytes = originals[names.indexOf(row.file_name)];
    const base = `entregas/${studio.id}/${delivery.id}/${row.id}`;
    objects[`${base}.jpg`] = bytes;
    for (const suffix of ["", "_p", "_t"]) {
      keys.push(`${base}${suffix}.jpg`);
      const put = await r2.fetch(`${bucket}/${base}${suffix}.jpg`, { method: "PUT", body: bytes, headers: { "content-type": "image/jpeg" } });
      if (!put.ok) throw new Error(`R2 PUT ${put.status}`);
    }
  }));
  service = await startLocal({ appUrl: APP, objects, port: LOCAL_ZIP_PORT, token: LOCAL_ZIP_TOKEN });
  const read = async () => (await admin.from("deliveries").select("downloaded_at").eq("id", delivery.id).single()).data;
  const same = (bytes, name) => sha(bytes) === sha(originals[names.indexOf(name.normalize("NFC"))] ?? Buffer.from("none"));

  // The list is only for the service.
  const list = `${APP}/api/entregas/zip/${token}/1`;
  check("the list of files needs the service's secret", (await fetch(list)).status === 401 && (await fetch(list, { headers: { authorization: "Bearer other" } })).status === 401);
  check("and has no part that does not exist", (await fetch(`${APP}/api/entregas/zip/${token}/2`, { headers: { authorization: `Bearer ${LOCAL_ZIP_TOKEN}` } })).status === 404);

  // The studio trying its own link does not count as the client.
  const S = await browser("estudio", { width: 1280 });
  open.push(S);
  await signInAs(S, email);
  await S.go(page, 6000);
  await S.evaluate(`fetch("/e/${token}/zip/1", { redirect: "manual" }).then(() => true)`);
  await sleep(1200);
  check("the studio's own ZIP does not count", !(await read()).downloaded_at);

  // A computer: one ZIP.
  const zipDir = folder("zip");
  const C = await browser("ordenador", { width: 1280, downloads: zipDir });
  open.push(C);
  await C.go(page, 6000);
  const buttons = await C.evaluate(`[...document.querySelectorAll("[data-zip], [data-save-photos]")].map((b) => b.textContent.trim())`);
  check("a computer gets one button, with its size", buttons.length === 1 && /^Descargar todas · [\d,.]+ (KB|MB)$/.test(buttons[0]), JSON.stringify(buttons));
  await C.shot("entrega-descargas-ordenador.png");
  await C.click("[data-zip]");
  const zip = await waitFor(() => saved(zipDir).find((name) => name.endsWith(".zip")), 30_000);
  check("the ZIP is called like the session", zip?.normalize("NFC") === "Boda - Ana & Íñigo.zip", String(zip));
  const inside = zip ? unzipSync(readFileSync(join(zipDir, zip))) : {};
  check("every original is inside, byte for byte, in order", Object.keys(inside).length === COUNT && Object.entries(inside).every(([name, bytes]) => same(bytes, name)), Object.keys(inside).join(", "));
  check("the page stays open", (await C.path()) === `/e/${token}`);
  check("and the studio sees the download", Boolean((await read()).downloaded_at));

  // A big delivery: parts (only the numbers are big here).
  await admin.from("delivery_photos").update({ bytes: 80_000_000 }).eq("delivery_id", delivery.id);
  await admin.from("delivery_photos").insert(Array.from({ length: 10 }, (_, i) => ({ studio_id: studio.id, delivery_id: delivery.id, file_name: `Extra ${i}.jpg`, bytes: 80_000_000, preview_bytes: 1, thumbnail_bytes: 1, crc32: 1, width: 3, height: 2, uploaded_at: new Date().toISOString() })));
  await C.go(page, 5000);
  const parts = await C.evaluate(`[...document.querySelectorAll("[data-zip]")].map((b) => b.textContent.trim() + " " + b.getAttribute("href").split("/").at(-1))`);
  check("over 2 GB, in parts", parts.length === 2 && parts[0].startsWith("Descargar parte 1 de 2") && parts[1].endsWith(" 2"), JSON.stringify(parts));
  await admin.from("delivery_photos").delete().eq("delivery_id", delivery.id).like("file_name", "Extra%");
  for (const row of rows) await admin.from("delivery_photos").update({ bytes: originals[names.indexOf(row.file_name)].length }).eq("id", row.id);

  // An iPhone: the share sheet, by groups of 15.
  const I = await browser("iphone", { width: 390, height: 844, mobile: true, touch: true, userAgent: IPHONE });
  open.push(I);
  await I.send("Page.addScriptToEvaluateOnNewDocument", { source: `
    window.shared = []; window.cancelShare = true;
    navigator.canShare = () => true;
    navigator.share = async ({ files }) => {
      if (!navigator.userActivation.isActive) throw new DOMException("no tap", "NotAllowedError");
      if (window.cancelShare) { window.cancelShare = false; throw new DOMException("closed", "AbortError"); }
      window.shared.push(files.map((f) => [f.name, f.size, f.type]));
    };` });
  await I.go(page, 6000);
  check("the iPhone offers its gallery first, then the ZIP", JSON.stringify(await I.evaluate(`[...document.querySelectorAll("[data-zip], [data-save-photos]")].map((b) => b.textContent.trim().split(" · ")[0])`)) === '["Guardar en mis fotos","Descargar todas"]');
  check("fits the phone", await I.evaluate("document.documentElement.scrollWidth <= 390"));
  await I.shot("entrega-descargas-movil.png");
  const dialog = (B) => B.evaluate(`document.querySelector("[data-save-dialog]")?.innerText ?? ""`);
  const tap = async (B, text) => {
    const button = `[...document.querySelectorAll("[data-save-dialog] button")].find((b) => b.textContent.trim() === ${JSON.stringify(text)} && !b.disabled)`;
    if (!(await waitFor(() => B.evaluate(`Boolean(${button})`), 40_000))) return `no «${text}»: ${await dialog(B)}`;
    return B.clickAt(button);
  };
  await I.clickAt(`document.querySelector("[data-save-photos]")`);
  check("15 photos ready to save", (await tap(I, "Guardar 15 fotos")) === "ok", await dialog(I));
  await I.shot("entrega-descargas-guardar.png");
  await sleep(500);
  check("closing the share sheet keeps the same group", (await dialog(I)).includes("1 de 2") && (await I.evaluate("window.shared.length")) === 0);
  await tap(I, "Guardar 15 fotos");
  check("then the other 2", (await tap(I, "Guardar 2 fotos")) === "ok", await dialog(I));
  check("and it says it is done", Boolean(await waitFor(async () => (await dialog(I)).includes("¡Listo!"))));
  const shared = await I.evaluate("window.shared");
  check("the originals reached the share sheet, each once", shared.length === 2 && new Set(shared.flat().map(([name]) => name)).size === COUNT && shared.flat().every(([name, size, type]) => size === originals[names.indexOf(name)].length && type === "image/jpeg"), JSON.stringify(shared.map((group) => group.length)));

  // Android: downloads, which its gallery shows.
  const androidDir = folder("android");
  const D = await browser("android", { width: 390, height: 844, mobile: true, touch: true, userAgent: ANDROID, downloads: androidDir });
  open.push(D);
  await D.go(page, 6000);
  await D.clickAt(`document.querySelector("[data-save-photos]")`);
  await tap(D, "Guardar 15 fotos");
  await tap(D, "Guardar 2 fotos");
  await waitFor(() => saved(androidDir).length === COUNT, 30_000);
  const files = saved(androidDir);
  check("Android saves every original with its name", files.length === COUNT && files.every((name) => same(readFileSync(join(androidDir, name)), name)), files.join(", "));

  // A closed link closes all of it.
  await admin.from("deliveries").update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq("id", delivery.id);
  const viaApp = await fetch(`${page}/zip/1`, { redirect: "manual" });
  const direct = await fetch(`http://127.0.0.1:${LOCAL_ZIP_PORT}/${token}/1`, { redirect: "manual" });
  check("expired: no ZIP, not even from the service's own address", viaApp.headers.get("location")?.endsWith(`/e/${token}`) && direct.headers.get("location") === page, `${viaApp.headers.get("location")} ${direct.headers.get("location")}`);
  check("no errors in the browser", logs.length === 0, logs.join("\n"));
} catch (error) {
  fail();
  console.error(error);
} finally {
  for (const B of open) B.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  await service?.stop();
  if (studio) await admin.from("studios").delete().eq("id", studio.id);
  if (owner) await admin.auth.admin.deleteUser(owner).catch(() => {});
  await Promise.all(keys.map((key) => r2.fetch(`${bucket}/${key}`, { method: "DELETE" }).catch(() => {})));
  if (studio) await admin.from("storage_deletions").delete().like("object_key", `entregas/${studio.id}/%`);
  await sleep(500);
  for (const dir of folders) rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  finish();
}
