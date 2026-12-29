// Entregas, phase 1 (docs/plan-entrega.md): from the card, «Preparar
// entrega» → upload the final photos. The original reaches R2 byte for byte,
// with its two screen copies; the same photo again is skipped; a corrected
// one with the same name replaces it and the old files go; the storage limit
// refuses what does not fit; a photo and the whole delivery can be removed;
// the daily job drops uploads that never finished; the module off hides it
// all, a member without the permission gets a 404 and another studio's
// delivery cannot be opened. Temporary studio with real objects in R2.
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { crc32 } from "node:zlib";
import { APP, admin, browser, check, env, fail, finish, logs, require, sharp, signInAs, sleep, tempDir, waitFor } from "../lib/entorno.mjs";

const { AwsClient } = require("aws4fetch");
const r2 = new AwsClient({ accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY, service: "s3", region: "auto" });
const bucket = `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env.R2_BUCKET}`;
const exists = async (key) => (await r2.fetch(`${bucket}/${key}`, { method: "HEAD" })).status === 200;
const object = async (key) => Buffer.from(await (await r2.fetch(`${bucket}/${key}`)).arrayBuffer());
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");

const stamp = Date.now();
const users = [];
const studios = [];
const keys = new Set();
const dir = tempDir("fotos");
let S;
let M;

const makeStudio = async (name) => {
  const email = `delivered+${name}-${stamp}@resend.dev`;
  const { data: u, error } = await admin.auth.admin.createUser({ email, password: `Pw-${stamp}-9x`, email_confirm: true, user_metadata: { full_name: `Dueña ${name}` } });
  if (error) throw error;
  users.push(u.user.id);
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio ${name} ${stamp}`, owner_id: u.user.id }).select("id, modules").single();
  studios.push(studio.id);
  await admin.from("studio_members").insert({ user_id: u.user.id, studio_id: studio.id, role: "owner" });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stage } = await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Edición", position: 1024, notify_client: false }).select("id").single();
  const { data: client } = await admin.from("clients").insert({ studio_id: studio.id, full_name: "Laura Gómez" }).select("id").single();
  const { data: card } = await admin.from("cards").insert({ studio_id: studio.id, board_id: board.id, stage_id: stage.id, client_id: client.id, title: "Recién nacido Mateo", position: 1024 }).select("id").single();
  return { email, studio, board, card };
};

/** A noisy JPG, so it weighs like a real one. */
const photo = async (name, width, height) => {
  const raw = Buffer.from(Array.from({ length: 300 * 300 * 3 }, () => Math.floor(Math.random() * 256)));
  const bytes = await sharp(raw, { raw: { width: 300, height: 300, channels: 3 } }).resize(width, height, { fit: "fill", kernel: "nearest" }).jpeg({ quality: 90 }).toBuffer();
  const path = join(dir, name);
  writeFileSync(path, bytes);
  return { name, path, bytes };
};

const choose = async (B, files) => {
  const { result: { root } } = await B.send("DOM.getDocument", { depth: 1 });
  const { result } = await B.send("DOM.querySelector", { nodeId: root.nodeId, selector: "[data-delivery-files]" });
  if (!result?.nodeId) return "missing";
  await B.send("DOM.setFileInputFiles", { nodeId: result.nodeId, files });
  return "ok";
};
/** «Espacio» in the menu: label, use and limit. */
const menuSpace = (B) => B.evaluate(`document.querySelector("[data-sidebar-storage]")?.textContent ?? null`);
/** Waits for the toast that ends an upload. */
const toast = (B, text, ms = 60_000) => waitFor(() => B.evaluate(`[...document.querySelectorAll("[data-sonner-toast]")].map((t) => t.textContent).find((t) => t.includes(${JSON.stringify(text)})) ?? null`), ms);

try {
  if (!(env.R2_ACCOUNT_ID && env.R2_BUCKET && env.CRON_SECRET)) throw new Error("R2_* and CRON_SECRET are needed in apps/app/.env.local");
  const { email, studio, board, card } = await makeStudio("entregas");
  check("a new studio has Entregas off", !studio.modules.includes("deliveries"));

  S = await browser("entregas", { width: 1280 });
  await signInAs(S, email);
  await S.go(`${APP}/entregas`, 5000);
  check("module off: /entregas is a 404 and not in the menu", !(await S.evaluate(`Boolean(document.querySelector('[data-sidebar="menu-button"][href="/entregas"]') || document.querySelector("[data-storage-meter], [data-sidebar-storage]"))`)));
  await admin.from("studios").update({ modules: [...studio.modules, "deliveries"] }).eq("id", studio.id);

  // From the card.
  await S.go(`${APP}/tableros/${board.id}?tarjeta=${card.id}`, 6000);
  await waitFor(async () => (await S.press("Preparar entrega")) === "ok");
  const path = await waitFor(async () => {
    const now = await S.path();
    return /^\/entregas\/\d+$/.test(now) ? now : null;
  }, 40_000);
  check("«Preparar entrega» on the card opens the delivery", Boolean(path), await S.path());
  const deliveryId = Number(path.split("/")[2]);
  await waitFor(() => S.evaluate(`Boolean(document.querySelector("[data-delivery-files]"))`));
  check("the trial's storage: 5 GB", (await S.evaluate(`document.querySelector("[data-storage-meter]").textContent`)).includes("0 MB de 5 GB"));
  check("and at the foot of the menu, above «Ayuda»", (await menuSpace(S))?.startsWith("Espacio0 MB de 5 GB") && (await S.evaluate(`document.querySelector("[data-sidebar-storage]").getBoundingClientRect().bottom <= document.querySelector("[data-assistant-open]").getBoundingClientRect().top`)), String(await menuSpace(S)));

  // Upload: two photos and a file that is not one.
  const big = await photo("DSC_0010.jpg", 4000, 3000);
  const small = await photo("DSC_0002.jpg", 900, 1200);
  const text = join(dir, "notas.txt");
  writeFileSync(text, "hola");
  check("files chosen", (await choose(S, [big.path, small.path, text])) === "ok");
  check("2 uploaded, the .txt left out", Boolean(await toast(S, "2 subidas · 1 con error")), await S.evaluate(`document.querySelector("[data-upload-problems]")?.textContent ?? ""`));
  const rowsOf = async () => (await admin.from("delivery_photos").select("id, file_name, bytes, preview_bytes, thumbnail_bytes, crc32, width, height, uploaded_at").eq("delivery_id", deliveryId).order("file_name")).data;
  const keysOf = (id) => ["", "_p", "_t"].map((suffix) => `entregas/${studio.id}/${deliveryId}/${id}${suffix}.jpg`);
  let rows = await rowsOf();
  for (const row of rows) for (const key of keysOf(row.id)) keys.add(key);
  const bigRow = rows.find((row) => row.file_name === big.name);
  check("rows: size, pixels and CRC of the original", rows.length === 2 && rows.every((row) => row.uploaded_at) && bigRow.bytes === big.bytes.length && bigRow.width === 4000 && bigRow.height === 3000 && bigRow.crc32 === crc32(big.bytes), JSON.stringify(rows));
  const [original, preview, thumb] = await Promise.all(keysOf(bigRow.id).map(object));
  check("the original is in R2 byte for byte", sha(original) === sha(big.bytes), `${original.length} / ${big.bytes.length}`);
  const [pMeta, tMeta] = await Promise.all([sharp(preview).metadata(), sharp(thumb).metadata()]);
  check("with a 2048 px copy and a 600 px thumbnail", pMeta.width === 2048 && tMeta.width === 600, `${pMeta.width} ${tMeta.width}`);
  await waitFor(() => S.evaluate(`document.querySelectorAll("[data-delivery-photos] img").length === 2`));
  const shown = await S.images();
  check("both show on the screen, in file order", shown.ok === shown.total && (await S.evaluate(`[...document.querySelectorAll("[data-delivery-photos] img")].filter((i) => i.naturalWidth > 0).length`)) === 2 && (await S.evaluate(`[...document.querySelectorAll("[data-delivery-photos] img")].map((i) => i.alt).join()`)) === "DSC_0002.jpg,DSC_0010.jpg", JSON.stringify(shown));
  await S.shot("entregas-estudio.png");

  const megabytes = `${Math.ceil(rows.reduce((sum, row) => sum + row.bytes + row.preview_bytes + row.thumbnail_bytes, 0) / 1e6)} MB`;
  check("the menu's space grows without reloading", Boolean(await waitFor(async () => (await menuSpace(S)).includes(`Espacio${megabytes} de`))), `${megabytes} · ${await menuSpace(S)}`);

  // The same file again, then a corrected version of it.
  await choose(S, [small.path]);
  check("the same photo again is skipped", Boolean(await toast(S, "1 ya estaba")));
  const fixed = await photo("DSC_0002.jpg", 1200, 900);
  const smallRow = rows.find((row) => row.file_name === small.name);
  await choose(S, [fixed.path]);
  check("a corrected one replaces it", Boolean(await toast(S, "1 sustituida")));
  rows = await rowsOf();
  const fixedRow = rows.find((row) => row.file_name === small.name);
  for (const key of keysOf(fixedRow.id)) keys.add(key);
  check("one row per name, the new file", rows.length === 2 && fixedRow.id !== smallRow.id && fixedRow.crc32 === crc32(fixed.bytes));
  check("the old files left R2", Boolean(await waitFor(async () => !(await exists(keysOf(smallRow.id)[0])) && !(await exists(keysOf(smallRow.id)[2])))));

  // Full: a row that takes almost all of the 5 GB.
  const { data: filler } = await admin.from("delivery_photos").insert({ studio_id: studio.id, delivery_id: deliveryId, file_name: "relleno.jpg", bytes: 4_999_000_000, preview_bytes: 1, thumbnail_bytes: 1, crc32: 0, width: 1, height: 1 }).select("id").single();
  const extra = await photo("DSC_0099.jpg", 4000, 3000);
  await choose(S, [extra.path]);
  const refused = await waitFor(() => S.evaluate(`(document.querySelector("[data-upload-problems]")?.textContent ?? "").includes("No queda espacio") ? document.querySelector("[data-upload-problems]").textContent : null`), 40_000);
  check("over the limit: refused, saying why", Boolean(refused) && refused.includes("5 GB"), String(refused));
  await S.go(`${APP}/tableros`, 4000);
  const fullLevel = await S.evaluate(`document.querySelector("[data-sidebar-storage]").dataset.level`);
  check("full: the menu says so on every screen", fullLevel === "full" && (await menuSpace(S)).includes("Sin espacio para más fotos"), `${fullLevel} · ${await menuSpace(S)}`);
  await S.shot("entregas-menu-lleno.png");
  check("it opens the deliveries", (await S.click("[data-sidebar-storage]")) === "ok" && Boolean(await waitFor(async () => (await S.path()) === "/entregas")));
  check("and nothing was registered", !(await rowsOf()).some((row) => row.file_name === extra.name));

  // The daily job: an upload that never finished goes after a day.
  await admin.from("delivery_photos").update({ created_at: new Date(Date.now() - 2 * 86_400_000).toISOString() }).eq("id", filler.id);
  const cron = await (await fetch(`${APP}/api/cron/purge`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } })).json();
  check("the daily job drops it and keeps the finished ones", cron.deliveryUploads >= 1 && (await rowsOf()).length === 2, JSON.stringify(cron));

  // Settings.
  await S.go(`${APP}/ajustes/entregas`, 5000);
  check("Ajustes → Entregas: 90 days", (await S.evaluate(`document.querySelector('[aria-pressed="true"]:not([data-choose-theme])')?.textContent`)) === "90 días");
  await S.press("30 días");
  check("30 days is saved", Boolean(await waitFor(async () => (await admin.from("studios").select("delivery_days").eq("id", studio.id).single()).data.delivery_days === 30)));

  // List, and a phone without sideways scroll.
  await S.go(`${APP}/entregas`, 5000);
  const list = await S.text();
  check("the list shows it with its 2 photos", list.includes("Recién nacido Mateo") && /2 FOTOS/i.test(list), list.slice(0, 400));
  await S.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await S.go(`${APP}/entregas/${deliveryId}`, 5000);
  check("fits a phone", await S.evaluate("document.documentElement.scrollWidth <= 390"));
  await S.shot("entregas-movil.png");
  await S.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

  // Another studio, also with the module: a 404.
  const other = await makeStudio("vecina");
  await admin.from("studios").update({ modules: [...other.studio.modules, "deliveries"] }).eq("id", other.studio.id);
  M = await browser("vecina", { width: 1280 });
  await signInAs(M, other.email);
  await M.go(`${APP}/entregas/${deliveryId}`, 5000);
  check("another studio cannot open it", !(await M.text()).includes("Recién nacido Mateo") && !(await M.evaluate(`Boolean(document.querySelector("[data-delivery-files]"))`)));

  // Remove one, then the delivery.
  await S.go(`${APP}/entregas/${deliveryId}`, 5000);
  await S.clickLabel("Quitar DSC_0010.jpg");
  check("a photo removed leaves R2 too", Boolean(await waitFor(async () => !(await exists(keysOf(bigRow.id)[0])))));
  await S.press("Eliminar entrega");
  await sleep(800);
  await S.exact("Eliminar", `document.querySelector('[role="alertdialog"]')`);
  check("the delivery is deleted and we are back on the list", Boolean(await waitFor(async () => (await S.path()) === "/entregas")));
  check("and the menu's space goes back to 0", Boolean(await waitFor(async () => (await menuSpace(S)) === "Espacio0 MB de 5 GB")), String(await menuSpace(S)));
  check("its files left R2", Boolean(await waitFor(async () => (await Promise.all(keysOf(fixedRow.id).map(exists))).every((there) => !there))));

  // A member who may only see the boards.
  const { data: mate } = await admin.auth.admin.createUser({ email: `delivered+sin-permiso-${stamp}@resend.dev`, password: `Pw-${stamp}-9x`, email_confirm: true });
  users.push(mate.user.id);
  await admin.from("studio_members").insert({ user_id: mate.user.id, studio_id: other.studio.id, role: "assistant", permissions: ["boards.view"] });
  await signInAs(M, `delivered+sin-permiso-${stamp}@resend.dev`);
  await M.go(`${APP}/tableros/${other.board.id}?tarjeta=${other.card.id}`, 6000);
  check("without the permission the card has no «Entrega» and the menu neither", !(await M.evaluate(`Boolean(document.querySelector("[data-card-delivery]") || document.querySelector('[data-sidebar="menu-button"][href="/entregas"]'))`)));
  check("no errors in the browser", logs.length === 0, logs.join("\n"));
} catch (error) {
  fail();
  console.error(error);
} finally {
  S?.close();
  M?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  for (const id of studios) await admin.from("studios").delete().eq("id", id);
  for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  await Promise.all([...keys].map((key) => r2.fetch(`${bucket}/${key}`, { method: "DELETE" }).catch(() => {})));
  for (const id of studios) await admin.from("storage_deletions").delete().like("object_key", `entregas/${id}/%`);
  finish();
}
