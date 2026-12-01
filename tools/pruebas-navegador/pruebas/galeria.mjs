// Galleries end to end: the studio signs in, creates a gallery from a card,
// uploads photos straight to R2 (CORS PUT), sends it (email to
// delivered+…@resend.dev); the client opens the link, the photos load (CORS
// GET under COEP), picks and confirms; the studio deletes the gallery through
// the app so R2 empties. Against production it runs on both domains
// (app.uphotox.com and uphotox-app.vercel.app, which links already sent use)
// and the client also opens the link on the other one. Temporary studio.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { out, sharp, env, APP, admin, sleep, check, fail, finish, logs, browser } from "../lib/entorno.mjs";

const NEW = "https://app.uphotox.com";
const OLD = "https://uphotox-app.vercel.app";
const production = APP === NEW || APP === OLD;
/** Where «Ver como cliente» must point: the app's main address. */
const MAIN = production ? NEW : env.NEXT_PUBLIC_APP_URL;

const photoDir = join(out, "domain-photos");
mkdirSync(photoDir, { recursive: true });
const files = [];
for (const [i, color] of ["#c8553d", "#2d7dd2", "#97cc04"].entries()) {
  const file = join(photoDir, `IMG_000${i + 1}.jpg`);
  await sharp({ create: { width: 1200, height: 800, channels: 3, background: color } }).jpeg({ quality: 80 }).toFile(file);
  files.push(file.replaceAll("/", "\\"));
}

const stamp = Date.now();
const email = `delivered+dominio-${stamp}@resend.dev`;
const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
const { data: u, error: ue } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: "Dueña Dominio" } });
if (ue) throw ue;
const browsers = [];
const galleries = [];

const runOn = async (APP, OTHER, tag, studio, board, stageRows) => {
  const { data: client } = await admin.from("clients").insert({ studio_id: studio.id, full_name: `Cliente ${tag}`, email: `delivered+dominio-cliente-${tag}-${stamp}@resend.dev` }).select("id").single();
  const { data: card } = await admin.from("cards").insert({ studio_id: studio.id, board_id: board.id, stage_id: stageRows[0].id, client_id: client.id, title: `Prueba ${tag}`, position: 1024 }).select("id").single();
  const S = await browser(`studio-${tag}`); browsers.push(S);
  await S.go(`${APP}/sign-in`, 7000);
  await S.type("#email", email); await S.type("#password", password);
  await S.evaluate(`document.querySelector("form").requestSubmit(); true`); await sleep(7000);
  check(`[${tag}] signed in on ${APP}`, (await S.path()) !== "/sign-in", await S.path());
  await S.go(`${APP}/tableros/${board.id}?tarjeta=${card.id}`, 9000);
  check(`[${tag}] «Crear galería»`, (await S.clickText("Crear galería")) === "ok");
  await sleep(8000);
  const { data: gallery } = await admin.from("galleries").select("id, token").eq("card_id", card.id).single();
  galleries.push(gallery.id);
  check(`[${tag}] gallery page opened`, (await S.path()) === `/galerias/${gallery.id}`, await S.path());
  const { root } = (await S.send("DOM.getDocument")).result;
  const { nodeId } = (await S.send("DOM.querySelector", { nodeId: root.nodeId, selector: "input[type=file]" })).result;
  await S.send("DOM.setFileInputFiles", { nodeId, files });
  let uploaded = 0;
  for (let i = 0; i < 40 && uploaded < 3; i++) { await sleep(1500); uploaded = (await admin.from("gallery_photos").select("id", { count: "exact", head: true }).eq("gallery_id", gallery.id).not("uploaded_at", "is", null)).count; }
  check(`[${tag}] 3 photos uploaded from ${APP} straight to R2`, uploaded === 3, `${uploaded}`);
  await S.go(`${APP}/galerias/${gallery.id}`, 7000);
  const studioImgs = await S.images();
  check(`[${tag}] studio sees the thumbnails`, studioImgs.total >= 3 && studioImgs.ok === studioImgs.total, JSON.stringify(studioImgs));
  check(`[${tag}] «Enviar al cliente» opens`, (await S.clickText("Enviar al cliente")) === "ok");
  await sleep(1000);
  await S.evaluate(`(() => { const bs = [...document.querySelectorAll('[role="alertdialog"] button')]; bs.at(-1)?.click(); return bs.map((b) => b.textContent.trim()); })()`);
  await sleep(6000);
  const { data: sent } = await admin.from("galleries").select("status").eq("id", gallery.id).single();
  check(`[${tag}] gallery sent (open)`, sent.status === "open", sent.status);
  const href = await S.evaluate(`[...document.querySelectorAll("a")].find((x) => x.textContent.trim() === "Ver como cliente")?.href`);
  check(`[${tag}] «Ver como cliente» link uses the main address`, href === `${MAIN}/g/${gallery.token}`, href);
  await S.shot(`domain-${tag}-estudio.png`);

  // Client opens the link on both domains: photos must load.
  for (const where of OTHER ? [APP, OTHER] : [APP]) {
    const C = await browser(`client-${tag}`); browsers.push(C);
    await C.go(`${where}/sign-in`, 3000);
    await C.evaluate(`localStorage.setItem("uphotox:gallery-tour:v1", "1"); true`);
    await C.go(`${where}/g/${gallery.token}`, 8000);
    const imgs = await C.images();
    check(`[${tag}] client page on ${where}: photos load`, imgs.total >= 3 && imgs.ok === imgs.total, JSON.stringify(imgs));
    if (where === (OTHER ?? APP)) {
      await C.click(`[aria-label="Elegir IMG_0001"]`); await sleep(1500);
      await C.clickText("ConfirmarConfirmar selección"); await sleep(1500);
      check(`[${tag}] confirmation dialog asks`, (await C.text()).toLowerCase().includes("¿confirmar tu selección?"));
      const buttons = await C.evaluate(`[...document.querySelectorAll("button")].map((b) => b.textContent.trim()).filter(Boolean)`);
      console.log("  buttons after «Confirmar selección»:", JSON.stringify(buttons));
      await C.clickText("Confirmar"); await sleep(6000);
      const { data: done } = await admin.from("galleries").select("status").eq("id", gallery.id).single();
      check(`[${tag}] client confirmed on ${where}`, done.status === "submitted", done.status);
      await C.shot(`domain-${tag}-cliente.png`);
    }
    C.close();
  }

  // Clean up R2 through the app.
  await S.go(`${APP}/galerias/${gallery.id}`, 7000);
  await S.evaluate(`window.scrollTo(0, document.body.scrollHeight); true`); await sleep(500);
  await S.clickText("Eliminar galería"); await sleep(1200);
  await S.evaluate(`(() => { const b = [...document.querySelectorAll('[role="alertdialog"] button')].find((x) => x.textContent.trim() === "Eliminar"); b?.click(); return Boolean(b); })()`);
  await sleep(6000);
  const { count: left } = await admin.from("galleries").select("id", { count: "exact", head: true }).eq("id", gallery.id);
  check(`[${tag}] gallery deleted from the app`, left === 0);
  if (left === 0) galleries.splice(galleries.indexOf(gallery.id), 1);
  S.close();
};

try {
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Dominio ${stamp}`, owner_id: u.user.id, modules: ["galleries", "editor"] }).select("id").single();
  await admin.from("studio_members").insert({ user_id: u.user.id, studio_id: studio.id, role: "owner" });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const stages = [["Agendado", null], ["Enviadas para escoger", "sent"], ["Escogidas", "submitted"]];
  const { data: stageRows } = await admin.from("board_stages").insert(stages.map(([name, role], i) => ({ board_id: board.id, studio_id: studio.id, name, position: (i + 1) * 1024, notify_client: false, gallery_role: role }))).select("id, name");
  if (production) {
    await runOn(NEW, OLD, "nuevo", studio, board, stageRows);
    await runOn(OLD, NEW, "viejo", studio, board, stageRows);
  } else {
    await runOn(APP, null, "local", studio, board, stageRows);
  }
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  for (const b of browsers) { try { b.close(); } catch {} }
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  if (galleries.length) console.log("WARNING galleries left (photos stay queued in storage_deletions):", galleries);
  await admin.auth.admin.deleteUser(u.user.id);
  const { count: studiosLeft } = await admin.from("studios").select("id", { count: "exact", head: true }).eq("owner_id", u.user.id);
  console.log(`cleanup: user deleted, studios left: ${studiosLeft}`);
  finish();
}
