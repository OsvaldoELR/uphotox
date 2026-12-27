// Entregas, phase 2 (docs/plan-entrega.md): the studio sends the final
// photos (email, card to «Entregadas», 90 days), the client opens /e/<token>
// without an account on a phone, sees them and downloads an original with
// its own name; the studio sees it opened and downloaded (its own visits do
// not count), extends the link; an expired link closes and a week later the
// daily job removes the files; a photo of another delivery, an unknown link
// and the module off show nothing. Temporary studio, real objects in R2.
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32 } from "node:zlib";
import { APP, admin, browser, check, env, fail, finish, logs, out, require, sharp, signInAs, sleep, waitFor } from "../lib/entorno.mjs";

const { AwsClient } = require("aws4fetch");
const r2 = new AwsClient({ accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY, service: "s3", region: "auto" });
const bucket = `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env.R2_BUCKET}`;
const exists = async (key) => (await r2.fetch(`${bucket}/${key}`, { method: "HEAD" })).status === 200;
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const DAY = 86_400_000;

const stamp = Date.now();
const users = [];
const keys = [];
const downloads = mkdtempSync(join(tmpdir(), "uphotox-descargas-"));
const clientEmail = `delivered+clienta-${stamp}@resend.dev`;
let studio;
let S;
let C;

/** Emails the fake Resend caught for this client. */
const mails = () => {
  const box = join(out, "correos.jsonl");
  return existsSync(box) ? readFileSync(box, "utf8").split("\n").filter((line) => line.includes(clientEmail)).map((line) => JSON.parse(line)) : [];
};

const addPhoto = async (deliveryId, name, width, height, color) => {
  const original = await sharp({ create: { width, height, channels: 3, background: color } }).jpeg({ quality: 95 }).toBuffer();
  const small = await sharp(original).resize(600, 600, { fit: "inside" }).jpeg().toBuffer();
  const { data: row, error } = await admin.from("delivery_photos").insert({ studio_id: studio.id, delivery_id: deliveryId, file_name: name, bytes: original.length, preview_bytes: small.length, thumbnail_bytes: small.length, crc32: crc32(original), width, height, uploaded_at: new Date().toISOString() }).select("id").single();
  if (error) throw error;
  const base = `entregas/${studio.id}/${deliveryId}/${row.id}`;
  for (const [suffix, body] of [["", original], ["_p", small], ["_t", small]]) {
    keys.push(`${base}${suffix}.jpg`);
    const put = await r2.fetch(`${bucket}/${base}${suffix}.jpg`, { method: "PUT", body, headers: { "content-type": "image/jpeg" } });
    if (!put.ok) throw new Error(`R2 PUT ${put.status}`);
  }
  return { id: row.id, original, key: `${base}.jpg` };
};

try {
  if (!(env.R2_ACCOUNT_ID && env.R2_BUCKET && env.CRON_SECRET)) throw new Error("R2_* and CRON_SECRET are needed in apps/app/.env.local");
  const email = `delivered+entrega-${stamp}@resend.dev`;
  const { data: u, error } = await admin.auth.admin.createUser({ email, password: `Pw-${stamp}-9x`, email_confirm: true, user_metadata: { full_name: "Dueña Entrega" } });
  if (error) throw error;
  users.push(u.user.id);
  ({ data: studio } = await admin.from("studios").insert({ name: `Estudio Entrega ${stamp}`, owner_id: u.user.id, whatsapp: "13055550100" }).select("id, modules").single());
  await admin.from("studios").update({ modules: [...studio.modules, "deliveries"] }).eq("id", studio.id);
  await admin.from("studio_members").insert({ user_id: u.user.id, studio_id: studio.id, role: "owner" });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stages } = await admin.from("board_stages").insert([
    { board_id: board.id, studio_id: studio.id, name: "Editadas", position: 1024, notify_client: false, gallery_role: null },
    { board_id: board.id, studio_id: studio.id, name: "Entregadas", position: 2048, notify_client: true, gallery_role: "delivered" },
    { board_id: board.id, studio_id: studio.id, name: "Álbum impreso", position: 3072, notify_client: true, gallery_role: null },
  ]).select("id, name");
  const stage = (name) => stages.find((s) => s.name === name).id;
  const { data: client } = await admin.from("clients").insert({ studio_id: studio.id, full_name: "Laura Gómez", email: clientEmail, phone: "+1 305 555 0123" }).select("id").single();
  const { data: cards } = await admin.from("cards").insert(["Recién nacido Mateo", "Otra sesión"].map((title, i) => ({ studio_id: studio.id, board_id: board.id, stage_id: stage("Editadas"), client_id: client.id, title, position: 1024 * (i + 1) }))).select("id, title");
  const token = `entrega${stamp}`.padEnd(43, "x");
  const { data: deliveries } = await admin.from("deliveries").insert(cards.map((card, i) => ({ studio_id: studio.id, card_id: card.id, token: i ? `otra${stamp}`.padEnd(43, "y") : token }))).select("id, card_id");
  const delivery = deliveries.find((d) => d.card_id === cards[0].id);
  const wide = await addPhoto(delivery.id, "Ñandú 1.jpg", 3000, 2000, "#c08457");
  await addPhoto(delivery.id, "Mateo 2.jpg", 2000, 3000, "#5b7fa6");
  const foreign = await addPhoto(deliveries.find((d) => d.id !== delivery.id).id, "Ajena.jpg", 900, 600, "#444444");
  const read = async () => (await admin.from("deliveries").select("status, sent_at, expires_at, first_viewed_at, downloaded_at, purged_at").eq("id", delivery.id).single()).data;
  const events = async (kind) => (await admin.from("card_events").select("id", { count: "exact", head: true }).eq("card_id", cards[0].id).eq("kind", kind)).count;

  C = await browser("clienta", { width: 390, height: 844, mobile: true, touch: true, downloads });
  await C.go(`${APP}/e/${token}`, 6000);
  check("not sent yet: the client sees no photos", /aún no están listas/i.test(await C.text()) && !(await C.evaluate(`Boolean(document.querySelector("[data-delivered-photos]"))`)));

  // The studio sends it.
  S = await browser("estudio", { width: 1280 });
  await signInAs(S, email);
  await S.go(`${APP}/entregas/${delivery.id}`, 6000);
  await waitFor(async () => (await S.press("Enviar al cliente")) === "ok");
  await sleep(800);
  const dialog = await S.evaluate(`document.querySelector('[role="alertdialog"]')?.textContent ?? ""`);
  check("the dialog says who, how long and where the card goes", dialog.includes(clientEmail) && dialog.includes("90 días") && dialog.includes("«Entregadas»"), dialog);
  await S.shot("entrega-enviar.png");
  await S.press("Enviar al cliente", `document.querySelector('[role="alertdialog"]')`);
  const sent = await waitFor(async () => { const row = await read(); return row.status === "sent" ? row : null; });
  const days = (Date.parse(sent?.expires_at) - Date.now()) / DAY;
  check("sent, open for 90 days", days > 89.9 && days <= 90, String(days));
  check("the card moved to «Entregadas»", Boolean(await waitFor(async () => (await admin.from("cards").select("stage_id").eq("id", cards[0].id).single()).data.stage_id === stage("Entregadas"))));
  const ready = await waitFor(() => mails()[0]);
  check("one email to the client, with the link", ready?.subject.startsWith("Tus fotos están listas · ") && ready.links.some((href) => href.endsWith(`/e/${token}`)), JSON.stringify(ready));
  await sleep(2500);
  check("and no stage email on top", mails().length === 1, String(mails().length));
  check("it is in the card's history", (await events("delivery_sent")) === 1);

  // The studio looks at the client's page: that is not the client.
  await S.go(`${APP}/e/${token}`, 6000);
  await S.evaluate(`fetch("/e/${token}/foto/${wide.id}", { redirect: "manual" }).then(() => true)`);
  await sleep(1500);
  const own = await read();
  check("the studio's own visit does not count", !own.first_viewed_at && !own.downloaded_at, JSON.stringify(own));
  await S.shot("entrega-cliente-escritorio.png");

  // The client, on a phone and without an account.
  await C.go(`${APP}/e/${token}`, 6000);
  const page = await C.text();
  check("the client sees their two photos and until when", (await C.evaluate(`document.querySelectorAll("[data-download]").length`)) === 2 && /DISPONIBLES HASTA EL/i.test(page) && page.toUpperCase().includes("RECIÉN NACIDO MATEO"), page.slice(0, 300));
  const shown = await C.images();
  check("the photos load", shown.ok === 2, JSON.stringify(shown));
  check("fits the phone", await C.evaluate("document.documentElement.scrollWidth <= 390"));
  check("opening it is noted", Boolean(await waitFor(async () => (await read()).first_viewed_at)));
  const widths = await C.evaluate(`[...document.querySelectorAll("[data-delivered-photos] > li:not([aria-hidden])")].map((li) => Math.round(li.getBoundingClientRect().right))`);
  check("on the phone the photos fill the width", Math.max(...widths) >= 376, JSON.stringify(widths));
  await C.shot("entrega-cliente-movil.png");
  await C.clickLabel("Ver Ñandú 1");
  await sleep(1200);
  const viewer = await C.evaluate(`document.querySelector('[role="dialog"]')?.textContent ?? ""`);
  check("large view with its download button", viewer.includes("Ñandú 1") && /Descargar · \d+ (KB|MB)/.test(viewer) && !viewer.includes("favoritas"), viewer);
  await C.shot("entrega-cliente-foto.png");
  await C.press("Descargar", `document.querySelector('[role="dialog"]')`);
  const file = await waitFor(() => readdirSync(downloads).find((name) => name.endsWith(".jpg")), 30_000);
  check("it downloads with the studio's file name", file?.normalize("NFC") === "Ñandú 1.jpg", String(file));
  check("and it is the original, byte for byte", Boolean(file) && sha(readFileSync(join(downloads, file))) === sha(wide.original));
  check("the page stays open", (await C.path()) === `/e/${token}`);
  check("the download is noted", Boolean(await waitFor(async () => (await read()).downloaded_at)));
  await fetch(`${APP}/e/${token}/foto/${wide.id}`, { redirect: "manual" });
  await sleep(1000);
  check("once in the history", (await events("delivery_downloaded")) === 1);

  // What the link must not open.
  const location = async (path) => (await fetch(`${APP}${path}`, { redirect: "manual" })).headers.get("location") ?? "";
  check("a photo of another delivery: back to the page", (await location(`/e/${token}/foto/${foreign.id}`)).endsWith(`/e/${token}`));
  await C.go(`${APP}/e/${"z".repeat(43)}`, 5000);
  check("an unknown link says so", /este enlace no existe/i.test(await C.text()));

  // The studio follows it up.
  await S.go(`${APP}/entregas/${delivery.id}`, 6000);
  const share = await S.evaluate(`document.querySelector("[data-delivery-share]")?.textContent ?? ""`);
  check("the studio sees that it was downloaded", share.includes("Empezó a descargar el"), share);
  await S.shot("entrega-estudio-enviada.png");
  await admin.from("studios").update({ delivery_days: 365 }).eq("id", studio.id);
  await S.go(`${APP}/entregas/${delivery.id}`, 5000);
  await S.press("Alargar el plazo");
  await sleep(800);
  await S.exact("Alargar", `document.querySelector('[role="alertdialog"]')`);
  check("extended with the studio's days, without email", Boolean(await waitFor(async () => Date.parse((await read()).expires_at) - Date.now() > 364 * DAY)) && mails().length === 1);
  await S.go(`${APP}/entregas?filtro=draft`, 5000);
  const drafts = await S.evaluate(`document.querySelector('[data-tour="delivery-list"]')?.textContent ?? ""`);
  check("the list filters: only the one not sent", drafts.includes("Otra sesión") && !drafts.includes("Mateo"), drafts);
  await S.go(`${APP}/tableros/${board.id}?tarjeta=${cards[0].id}`, 6000);
  const block = await waitFor(() => S.evaluate(`(document.querySelector("[data-card-delivery]")?.textContent ?? "").includes("Descargada") ? document.querySelector("[data-card-delivery]").textContent : null`));
  check("and the card shows it, saying the year of a far deadline", Boolean(block?.includes(` ${new Date(Date.now() + 365 * DAY).getFullYear()}`)), String(block));

  // While the link is open, the stage emails carry it.
  await S.go(`${APP}/tableros/${board.id}`, 6000);
  await S.clickAt(`document.querySelector('[aria-label="Mover ${cards[0].title} a otra etapa"]')`);
  await sleep(700);
  await S.clickAt(`[...document.querySelectorAll('[role="menuitem"]')].find((m) => m.textContent.includes("Álbum impreso"))`);
  const staged = await waitFor(() => mails()[1]);
  check("the next stage's email links the delivery", Boolean(staged?.links.some((href) => href.endsWith(`/e/${token}`))), JSON.stringify(staged?.links));

  // Module off, then expired.
  await admin.from("studios").update({ modules: studio.modules }).eq("id", studio.id);
  await C.go(`${APP}/e/${token}`, 5000);
  check("module off: closed", /no están disponibles/i.test(await C.text()) && (await location(`/e/${token}/foto/${wide.id}`)).endsWith(`/e/${token}`));
  await admin.from("studios").update({ modules: [...studio.modules, "deliveries"] }).eq("id", studio.id);
  await admin.from("deliveries").update({ expires_at: new Date(Date.now() - DAY).toISOString() }).eq("id", delivery.id);
  await C.go(`${APP}/e/${token}`, 5000);
  check("expired: closed, with the studio's WhatsApp", /plazo para descargar terminó/i.test(await C.text()) && (await C.evaluate(`Boolean(document.querySelector('a[href^="https://wa.me/13055550100"]'))`)));
  check("nor can a photo be downloaded", (await location(`/e/${token}/foto/${wide.id}`)).endsWith(`/e/${token}`));
  await S.go(`${APP}/entregas/${delivery.id}`, 5000);
  check("the studio is told when the files go", (await S.text()).includes("7 días después de caducar"));

  // A week after expiring. The same job sends the trial emails of every
  // studio: against the fake Resend a real one's would be marked as sent
  // without leaving, so it only runs when none is due.
  const { data: trials } = await admin.from("studios").select("id, trial_ends_at, billing_notice").eq("billing_status", "trialing").lt("trial_ends_at", new Date(Date.now() + 2.1 * DAY).toISOString());
  const waiting = trials.filter((s) => s.id !== studio.id && s.billing_notice !== (Date.parse(s.trial_ends_at) > Date.now() ? "ending" : "ended"));
  if (waiting.length) {
    console.log(`SKIP  the daily job: ${waiting.length} studio(s) with a trial email due`);
  } else {
    const runPurge = async () => (await fetch(`${APP}/api/cron/purge`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } })).json();
    await runPurge();
    check("one day after expiring the files are still there", !(await read()).purged_at && (await exists(wide.key)));
    await admin.from("deliveries").update({ expires_at: new Date(Date.now() - 8 * DAY).toISOString() }).eq("id", delivery.id);
    const job = await runPurge();
    check("a week later the daily job removes them", job.deliveries >= 1 && Boolean((await read()).purged_at) && !(await exists(wide.key)), JSON.stringify(job));
    const { data: used } = await admin.rpc("delivery_storage_used", { target_studio: studio.id });
    check("and they no longer use space", Number(used) < wide.original.length + 100_000 && (await exists(foreign.key)), String(used));
    await S.go(`${APP}/entregas/${delivery.id}`, 5000);
    check("the studio sees them as removed", /ya se borraron/i.test(await S.text()));
  }
  // `next dev` warns about the theme's script on every not-found page (the
  // gallery's too); anything else counts.
  const errors = logs.filter((line) => !(line.includes("/e/zzz") && line.includes("Encountered a script tag")));
  check("no errors in the browser", errors.length === 0, errors.join("\n"));
} catch (error) {
  fail();
  console.error(error);
} finally {
  S?.close();
  C?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  if (studio) await admin.from("studios").delete().eq("id", studio.id);
  for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  rmSync(downloads, { recursive: true, force: true });
  await Promise.all(keys.map((key) => r2.fetch(`${bucket}/${key}`, { method: "DELETE" }).catch(() => {})));
  if (studio) await admin.from("storage_deletions").delete().like("object_key", `entregas/${studio.id}/%`);
  finish();
}
