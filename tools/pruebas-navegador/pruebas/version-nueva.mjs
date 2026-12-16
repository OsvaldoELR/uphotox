// «Hay una versión nueva» (v0.36.0): /api/version answers without a session
// with this deploy's build and its news. An open page that finds a different
// build when it comes back to the front shows the notice: for the studio
// with the news it has not seen (or a plain line when the news are the same,
// a fix), «Más tarde» hides it, «Actualizar» reloads. The client gallery
// gets the plain line for clients. A page on the server's build shows
// nothing. The other build is faked by answering the page's own request.
// Temporary studio.
import { APP, admin, env, require, sharp, sleep, check, fail, finish, logs, browser, signInAs, waitFor } from "../lib/entorno.mjs";

const { AwsClient } = require("aws4fetch");
const r2 = new AwsClient({ accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY, service: "s3", region: "auto" });
const bucket = `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env.R2_BUCKET}`;

const stamp = Date.now();
const users = [];
const keys = [];
let S;
let C;
let studio;

/** Makes the page's next /api/version answer another build, then brings it to the front. */
const fakeServer = (B, answer) =>
  B.evaluate(`(() => {
    const real = window.__realFetch ?? window.fetch;
    window.__realFetch = real;
    window.fetch = (input, init) => String(input).includes("/api/version")
      ? Promise.resolve(new Response(${JSON.stringify(JSON.stringify(answer))}, { headers: { "content-type": "application/json" } }))
      : real(input, init);
    window.dispatchEvent(new Event("focus"));
    return true;
  })()`);
const noticeText = (B) => B.evaluate(`document.querySelector("[data-update-notice]")?.textContent ?? ""`);

try {
  // 1. The route.
  const response = await fetch(`${APP}/api/version`, { redirect: "manual" });
  const live = response.status === 200 ? await response.json() : null;
  check("/api/version answers without a session, not cached", live && typeof live.build === "string" && response.headers.get("cache-control")?.includes("no-store"), `${response.status} ${JSON.stringify(live)}`);
  check("…with this release's news", live?.news?.release && live.news.items.length > 0, JSON.stringify(live?.news));

  const email = `delivered+version-${stamp}@resend.dev`;
  const { data: u, error } = await admin.auth.admin.createUser({ email, password: `Pw-${stamp}-9x`, email_confirm: true, user_metadata: { full_name: "Dueña Versión" } });
  if (error) throw error;
  users.push(u.user.id);
  ({ data: studio } = await admin.from("studios").insert({ name: `Estudio Versión ${stamp}`, owner_id: u.user.id }).select("id").single());
  await admin.from("studio_members").insert({ user_id: u.user.id, studio_id: studio.id, role: "owner" });

  // 2. The studio.
  S = await browser("estudio", { width: 1280 });
  await signInAs(S, email);
  await S.go(`${APP}/`, 9000);
  await S.evaluate(`window.dispatchEvent(new Event("focus"))`);
  await sleep(1500);
  check("same build as the server: no notice", (await noticeText(S)) === "");
  await S.go(`${APP}/`, 9000);
  await fakeServer(S, { build: "otra-version", news: { release: "99.0.0", items: ["Ya puedes importar tu calendario.", "Las galerías guardan la fecha de borrado."] } });
  await waitFor(async () => (await noticeText(S)) !== "", 8000).catch(() => {});
  let text = await noticeText(S);
  check("newer build: «Hay una versión nueva de Uphotox» with its news", text.includes("Hay una versión nueva de Uphotox") && text.includes("Ya puedes importar tu calendario.") && text.includes("Actualizar"), text);
  await S.shot("version-nueva.png");
  check("«Más tarde» hides it", (await S.clickLabel("Más tarde")) === "ok" && (await sleep(500), (await noticeText(S)) === ""));

  await S.go(`${APP}/`, 9000);
  await fakeServer(S, { build: "otra-version", news: live?.news });
  await waitFor(async () => (await noticeText(S)) !== "", 8000).catch(() => {});
  text = await noticeText(S);
  check("same news (a fix): the plain line", text.includes("Actualiza para tener las últimas mejoras") && !text.includes("Ya puedes importar"), text);
  await S.evaluate(`window.__beforeReload = true`);
  check("«Actualizar» reloads the page", (await S.click("[data-update-reload]")) === "ok");
  await sleep(6000);
  check("…and the reloaded page shows nothing", (await S.evaluate(`window.__beforeReload === undefined`)) && (await noticeText(S)) === "");

  // 3. The client gallery (one photo with its files in R2).
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stage } = await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Galería", position: 1024, notify_client: false }).select("id").single();
  const { data: client } = await admin.from("clients").insert({ studio_id: studio.id, full_name: "Laura Gómez" }).select("id").single();
  const { data: card } = await admin.from("cards").insert({ studio_id: studio.id, board_id: board.id, stage_id: stage.id, client_id: client.id, title: "Sesión", position: 1024 }).select("id").single();
  const token = `${stamp}${Math.random().toString(36).slice(2)}`.padEnd(40, "x").slice(0, 40);
  const { data: gallery } = await admin.from("galleries").insert({ studio_id: studio.id, card_id: card.id, token, extra_price: 15, included_count: 5, status: "open", sent_at: new Date().toISOString(), expires_at: new Date(Date.now() + 30 * 86_400_000).toISOString() }).select("id").single();
  const jpeg = await sharp({ create: { width: 600, height: 400, channels: 3, background: "#97cc04" } }).jpeg({ quality: 70 }).toBuffer();
  const { data: photo } = await admin.from("gallery_photos").insert({ studio_id: studio.id, gallery_id: gallery.id, file_name: "IMG_1.jpg", bytes: jpeg.length, width: 600, height: 400, uploaded_at: new Date().toISOString() }).select("id").single();
  for (const key of [`${studio.id}/${gallery.id}/${photo.id}.jpg`, `${studio.id}/${gallery.id}/${photo.id}_t.jpg`]) {
    const put = await r2.fetch(`${bucket}/${key}`, { method: "PUT", body: jpeg, headers: { "content-type": "image/jpeg" } });
    if (!put.ok) throw new Error(`R2 PUT ${put.status}`);
    keys.push(key);
  }
  C = await browser("cliente", { width: 420, mobile: true });
  await C.go(`${APP}/g/${token}`, 9000);
  await fakeServer(C, { build: "otra-version", news: { release: "99.0.0", items: ["Algo para los estudios."] } });
  await waitFor(async () => (await noticeText(C)) !== "", 8000).catch(() => {});
  text = await noticeText(C);
  check("client gallery: «Hay una versión nueva de esta página», no studio news", text.includes("Hay una versión nueva de esta página") && text.includes("Tus favoritas ya están guardadas") && !text.includes("Algo para los estudios"), text);
  await C.shot("version-nueva-cliente.png");
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close();
  C?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  if (studio) {
    await admin.from("studios").delete().eq("id", studio.id);
    for (const key of keys) await r2.fetch(`${bucket}/${key}`, { method: "DELETE" }).catch(() => {});
    await admin.from("storage_deletions").delete().like("object_key", `${studio.id}/%`);
  }
  const { count } = await admin.from("studios").select("id", { count: "exact", head: true }).like("name", `%${stamp}`);
  console.log(`cleanup: users deleted, temp studios left: ${count}`);
  finish();
}
