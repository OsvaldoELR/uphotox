// Entregas, themes and cover: the studio chooses a theme for all its
// deliveries in Ajustes, and in one delivery another theme, the cover photo
// and the part of it that is always in view; the client's page opens with
// that cover, in the colours and letters of the theme whatever the studio's
// brand colour is, and fits a phone and a computer in the five of them. The
// studio's own theme is not kept as a choice, a corrected version of the
// cover stays the cover and a removed one gives way to the first photo.
// Temporary studio, real objects in R2 (the example photos of the themes).
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { crc32 } from "node:zlib";
import { APP, admin, browser, check, env, fail, finish, imageLoaded, logs, out, repo, require, rootVar, sharp, signInAs, sleep, waitFor } from "../lib/entorno.mjs";

const { AwsClient } = require("aws4fetch");
const r2 = new AwsClient({ accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY, service: "s3", region: "auto" });
const bucket = `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env.R2_BUCKET}`;

const THEMES = {
  marfil: { ground: "#f5f0e6", letter: "Bellefair" },
  rosa: { ground: "#f6e6e4", letter: "Pinyon Script" },
  salvia: { ground: "#e3e9dc", letter: "Tenor Sans" },
  cielo: { ground: "#dfeaf3", letter: "Josefin Sans" },
  noche: { ground: "#231d26", letter: "Bodoni Moda" },
};
const stamp = Date.now();
const token = `temas${stamp}`.padEnd(43, "x");
const users = [];
let studio;
let logoPath;
let S;
let M;
let D;

/** Full page, to look at. */
const wholePage = async (B, file) => {
  const { result } = await B.send("Page.captureScreenshot", { format: "jpeg", quality: 80, captureBeyondViewport: true, clip: { ...(await B.evaluate(`({ x: 0, y: 0, width: document.documentElement.clientWidth, height: Math.min(document.documentElement.scrollHeight, 3600), scale: 1 })`)) } });
  writeFileSync(join(out, file), Buffer.from(result.data, "base64"));
};

const put = async (key, body) => {
  const response = await r2.fetch(`${bucket}/${key}`, { method: "PUT", body, headers: { "content-type": "image/jpeg" } });
  if (!response.ok) throw new Error(`R2 PUT ${response.status}`);
};

/** Opens the client's page and waits until it is all there. */
const open = async (B, ready) => {
  await B.go(`${APP}/e/${token}`, 300);
  await waitFor(() => B.evaluate(`document.readyState === "complete" && location.pathname.startsWith("/e/") && Boolean(${ready})`));
  // React attached, fonts asked for.
  await sleep(700);
};

/** Registers and confirms a photo the way the app does. */
const addPhoto = async (deliveryId, name, bytes) => {
  const { width, height } = await sharp(bytes).metadata();
  const { data, error } = await admin.rpc("register_delivery_photos", { target_delivery: deliveryId, target_studio: studio.id, files: [{ name, bytes: bytes.length, previewBytes: bytes.length, thumbnailBytes: bytes.length, crc32: crc32(bytes), width, height }], limit_bytes: 5e9, max_photos: 100 });
  if (error) throw error;
  const id = data[0].photo_id;
  const base = `entregas/${studio.id}/${deliveryId}/${id}`;
  await Promise.all(["", "_p", "_t"].map((suffix) => put(`${base}${suffix}.jpg`, bytes)));
  const confirmed = await admin.rpc("confirm_delivery_photos", { target_delivery: deliveryId, target_studio: studio.id, photo_ids: [id] });
  if (confirmed.error) throw confirmed.error;
  return id;
};

try {
  const email = `delivered+temas-${stamp}@resend.dev`;
  const { data: u, error } = await admin.auth.admin.createUser({ email, password: `Pw-${stamp}-9x`, email_confirm: true, user_metadata: { full_name: "Dueña Temas" } });
  if (error) throw error;
  users.push(u.user.id);
  ({ data: studio } = await admin.from("studios").insert({ name: "Estudio Alba", owner_id: u.user.id, whatsapp: "13055550100", brand_color: "#ff0000" }).select("id, modules, delivery_theme").single());
  check("a new studio starts with Marfil", studio.delivery_theme === "marfil");
  await admin.from("studios").update({ modules: [...studio.modules, "deliveries"] }).eq("id", studio.id);
  await admin.from("studio_members").insert({ user_id: u.user.id, studio_id: studio.id, role: "owner" });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stage } = await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Edición", position: 1024, notify_client: false }).select("id").single();
  const { data: card } = await admin.from("cards").insert({ studio_id: studio.id, board_id: board.id, stage_id: stage.id, title: "Mateo", position: 1024, session_at: "2026-11-14T17:00:00Z" }).select("id").single();
  const { data: delivery } = await admin.from("deliveries").insert({ studio_id: studio.id, card_id: card.id, token, status: "sent", sent_at: new Date().toISOString(), expires_at: new Date(Date.now() + 30 * 86_400_000).toISOString() }).select("id").single();
  const example = (name) => readFileSync(join(repo, "apps/app/public/entregas", `${name}.jpg`));
  const upright = (name, left) => sharp(example(name)).extract({ left, top: 0, width: 375, height: 563 }).jpeg({ quality: 85 }).toBuffer();
  const first = await addPhoto(delivery.id, "a1.jpg", example("noche"));
  await addPhoto(delivery.id, "a2.jpg", await upright("marfil", 320));
  await addPhoto(delivery.id, "a3.jpg", example("cielo"));
  const chosen = await addPhoto(delivery.id, "a4.jpg", example("rosa"));
  await addPhoto(delivery.id, "a5.jpg", await upright("salvia", 420));
  await addPhoto(delivery.id, "a6.jpg", example("salvia"));
  await addPhoto(delivery.id, "a7.jpg", await upright("cielo", 330));
  const read = async () => (await admin.from("deliveries").select("theme, cover_photo_id, cover_x, cover_y").eq("id", delivery.id).single()).data;

  // Ajustes: the theme of every delivery.
  S = await browser("estudio", { width: 1280 });
  await signInAs(S, email);
  await S.go(`${APP}/ajustes/entregas`, 6000);
  check("Ajustes shows the five themes, Marfil chosen", (await S.evaluate(`[...document.querySelectorAll("[data-choose-theme]")].map((b) => b.dataset.chooseTheme + (b.getAttribute("aria-pressed") === "true" ? "*" : "")).join()`)) === "marfil*,rosa,salvia,cielo,noche");
  const examples = await waitFor(() => S.evaluate(`[...document.querySelectorAll('[data-choose-theme] img[src^="/entregas/"]')].filter((i) => i.complete && i.naturalWidth > 0).length === 5`));
  check("with their example covers", examples === true);
  await S.shot("entrega-temas-ajustes.png");
  await S.click(`[data-choose-theme="rosa"]`);
  check("one click saves it", Boolean(await waitFor(async () => (await admin.from("studios").select("delivery_theme").eq("id", studio.id).single()).data.delivery_theme === "rosa")));

  // One delivery: cover, focal point and another theme.
  await S.go(`${APP}/entregas/${delivery.id}`, 7000);
  const previews = () => S.evaluate(`[...document.querySelectorAll("[data-delivery-look] .entrega-preview > .entrega")].slice(0, 2).map((el) => ({ theme: el.dataset.theme, src: (el.querySelector("img")?.src ?? "").split("?")[0], position: el.querySelector("img")?.style.objectPosition, shown: el.getBoundingClientRect().width > 100 }))`);
  const before = await previews();
  check("the delivery starts with the studio's theme and its first photo", before.length === 2 && before.every((p) => p.theme === "rosa" && p.shown && p.src.includes(`/${first}_p.jpg`)), JSON.stringify(before));
  check("nothing to save yet", (await S.press("Guardar tema y portada")) === "missing");
  await S.clickLabel("Portada: a4.jpg");
  await sleep(500);
  await S.evaluate(`document.querySelector("[data-cover-focus]").scrollIntoView({ block: "center" })`);
  await waitFor(() => S.evaluate(`document.querySelector("[data-cover-focus] img").complete`));
  const spot = await S.evaluate(`(() => { const b = document.querySelector("[data-cover-focus]").getBoundingClientRect(); return { x: b.left + b.width * 0.3, y: b.top + b.height * 0.4 }; })()`);
  for (const type of ["mousePressed", "mouseReleased"]) await S.send("Input.dispatchMouseEvent", { type, ...spot, button: "left", clickCount: 1 });
  await sleep(400);
  const focus = await S.evaluate(`document.querySelector("[data-cover-focus]").dataset.coverFocus`);
  check("a click marks the part that is always in view", /^(29|30|31)% (39|40|41)%$/.test(focus), focus);
  for (const type of ["keyDown", "keyUp"]) await S.send("Input.dispatchKeyEvent", { type, key: "ArrowRight", code: "ArrowRight", windowsVirtualKeyCode: 39 });
  await sleep(300);
  check("and the arrows move it", (await S.evaluate(`document.querySelector("[data-cover-focus]").dataset.coverFocus`)) === focus.replace(/^\d+/, (x) => String(Number(x) + 5)));
  await S.click(`[data-delivery-look] [data-choose-theme="noche"]`);
  await sleep(500);
  const after = await previews();
  check("the previews change at once", after.every((p) => p.theme === "noche" && p.src.includes(`/${chosen}_p.jpg`) && p.position !== "50% 50%"), JSON.stringify(after));
  check("but nothing is saved until they say so", (await read()).theme === null);
  await S.evaluate(`document.querySelector("[data-delivery-look]").scrollIntoView()`);
  await sleep(600);
  const bar = await S.evaluate(`(() => { const b = document.querySelector("[data-look-unsaved]").getBoundingClientRect(); return b.top > 0 && b.bottom <= innerHeight; })()`);
  check("the save button stays on screen", bar === true);
  await S.shot("entrega-temas-estudio.png");
  await S.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await sleep(1200);
  await S.evaluate(`document.querySelector("[data-delivery-look]").scrollIntoView()`);
  await sleep(400);
  const narrow = await S.evaluate(`({ width: document.documentElement.scrollWidth, over: [...document.querySelectorAll("[data-delivery-look] *")].filter((el) => !el.closest(".entrega-preview") && el.getBoundingClientRect().right > 391).length, bar: document.querySelector("[data-look-unsaved]").getBoundingClientRect().right })`);
  check("the studio can do it from a phone too", narrow.width <= 390 && narrow.over === 0 && narrow.bar <= 390, JSON.stringify(narrow));
  await S.shot("entrega-temas-estudio-movil.png");
  await S.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(600);
  await S.press("Guardar tema y portada");
  const saved = await waitFor(async () => { const row = await read(); return row.theme === "noche" ? row : null; });
  check("saved: theme, photo and point", saved?.cover_photo_id === chosen && Math.abs(saved.cover_x - 35) <= 1 && Math.abs(saved.cover_y - 40) <= 1, JSON.stringify(saved));
  check("and nothing left to save", Boolean(await waitFor(() => S.evaluate(`!document.querySelector("[data-look-unsaved]")`))));

  // The client, in the five themes, on a phone and on a computer.
  M = await browser("clienta", { width: 390, height: 844, mobile: true, touch: true });
  D = await browser("clienta-ordenador", { width: 1280, height: 860 });
  for (const [theme, { ground, letter }] of Object.entries(THEMES)) {
    await admin.from("deliveries").update({ theme }).eq("id", delivery.id);
    await Promise.all([M, D].map(async (B) => {
      const screen = B === M ? "móvil" : "ordenador";
      await open(B, `document.querySelector("main")?.dataset.theme === "${theme}"`);
      const look = await B.evaluate(`document.fonts.ready.then(() => { const title = document.querySelector("h1"); const photo = document.querySelector(".entrega-cover-photo img"); const box = title.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(title); const ink = range.getBoundingClientRect(); return { theme: document.querySelector("main").dataset.theme, ground: ${rootVar("--background")}, accent: ${rootVar("--signal")}, title: title.textContent, letters: [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replaceAll('"', "")).join(), size: getComputedStyle(title).fontSize, lines: Math.round(ink.height / parseFloat(getComputedStyle(title).lineHeight)), inside: ink.right <= innerWidth && ink.left >= 0, photo: photo.src.split("?")[0], position: photo.style.objectPosition, width: document.documentElement.scrollWidth, buttons: [...document.querySelectorAll(".entrega-button")].filter((b) => b.offsetHeight).every((b) => b.offsetHeight >= 44 && b.offsetHeight <= 52), text: document.body.innerText }; })`);
      check(`${theme}, ${screen}: its colours and letters, not the brand's`, look.theme === theme && look.ground === ground && look.accent !== "#ff0000" && look.letters.includes(letter), JSON.stringify({ ...look, text: "" }));
      check(`${theme}, ${screen}: the cover chosen, with name, date and studio`, look.title === "Mateo" && look.photo.includes(`/${chosen}_p.jpg`) && look.position === "35% 40%" && look.text.includes("14 de noviembre de 2026") && look.text.includes("Estudio Alba"), look.position);
      check(`${theme}, ${screen}: fits, name in one line`, look.width <= (B === M ? 390 : 1280) && look.inside && look.lines === 1 && look.buttons, JSON.stringify({ ...look, text: "" }));
      await B.evaluate(`window.scrollTo(0, 99999)`);
      const shown = await B.images();
      check(`${theme}, ${screen}: the photos load`, shown.ok >= 8 && shown.ok === shown.total, JSON.stringify(shown));
      await B.evaluate(`window.scrollTo(0, 0)`);
      await wholePage(B, `entrega-tema-${theme}-${B === M ? "movil" : "ordenador"}.jpg`);
    }));
  }

  // A long name, and a logo drawn for light paper over the dark cover.
  const logo = await sharp({ create: { width: 480, height: 160, channels: 4, background: "#00000000" } }).composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="160"><text x="240" y="100" font-family="Georgia" font-size="72" text-anchor="middle" fill="#1d1d1d">Alba foto</text></svg>`) }]).png().toBuffer();
  logoPath = `${studio.id}/logo-${stamp}.png`;
  await admin.storage.from("studio-brand").upload(logoPath, logo, { contentType: "image/png" });
  await admin.from("studios").update({ brand_logo_path: logoPath }).eq("id", studio.id);
  await admin.from("cards").update({ title: "Laura Gómez y Maximiliano · Recién nacido en casa con sus abuelos" }).eq("id", card.id);
  for (const theme of ["noche", "rosa"]) {
    await admin.from("deliveries").update({ theme }).eq("id", delivery.id);
    await Promise.all([M, D].map(async (B) => {
      await open(B, `document.querySelector("main")?.dataset.theme === "${theme}" && document.querySelector(".entrega-studio img")?.complete`);
      const long = await B.evaluate(`(() => { const range = document.createRange(); range.selectNodeContents(document.querySelector("h1")); const ink = range.getBoundingClientRect(); const cover = document.querySelector(".entrega-cover").getBoundingClientRect(); return { fits: ink.right <= innerWidth && ink.left >= 0 && ink.bottom < cover.bottom && ink.top > 0, width: document.documentElement.scrollWidth <= innerWidth }; })()`);
      const mark = await B.evaluate(imageLoaded(".entrega-studio img"));
      check(`${theme}: a long name fits too, with the studio's logo (${B === M ? "móvil" : "ordenador"})`, long.fits && long.width && mark?.ok, JSON.stringify({ long, mark }));
      await wholePage(B, `entrega-tema-${theme}-largo-${B === M ? "movil" : "ordenador"}.jpg`);
    }));
  }

  // The studio's own theme is not a choice of this delivery.
  await admin.from("deliveries").update({ theme: "noche" }).eq("id", delivery.id);
  await S.go(`${APP}/entregas/${delivery.id}`, 6000);
  await S.click(`[data-delivery-look] [data-choose-theme="rosa"]`);
  await sleep(400);
  await S.press("Guardar tema y portada");
  check("back to the studio's theme: it follows Ajustes again", Boolean(await waitFor(async () => (await read()).theme === null)));

  // Corrected and removed covers.
  const corrected = await addPhoto(delivery.id, "a4.jpg", example("marfil"));
  check("a corrected version of the cover stays the cover", corrected !== chosen && (await read()).cover_photo_id === corrected, JSON.stringify(await read()));
  await admin.from("delivery_photos").delete().eq("id", corrected);
  await D.go(`${APP}/e/${token}`, 5000);
  check("without it, the first photo", (await D.evaluate(`document.querySelector(".entrega-cover-photo img").src`)).includes(`/${first}_p.jpg`));

  // Closed links keep the theme.
  await admin.from("deliveries").update({ expires_at: new Date(Date.now() - 86_400_000).toISOString() }).eq("id", delivery.id);
  await D.go(`${APP}/e/${token}`, 5000);
  check("a closed link keeps the theme", (await D.evaluate(rootVar("--background"))) === THEMES.rosa.ground && /plazo para descargar terminó/i.test(await D.text()));
  await D.shot("entrega-tema-cerrada.png");
  check("no errors in the browser", logs.length === 0, logs.join("\n"));
} catch (error) {
  fail();
  console.error(error);
} finally {
  for (const B of [S, M, D]) B?.close();
  if (logoPath) await admin.storage.from("studio-brand").remove([logoPath]);
  if (studio) {
    const { data: rows } = await admin.from("delivery_photos").select("id, delivery_id").eq("studio_id", studio.id);
    const { data: queued } = await admin.from("storage_deletions").select("object_key").like("object_key", `entregas/${studio.id}/%`);
    const keys = [...(rows ?? []).flatMap((row) => ["", "_p", "_t"].map((s) => `entregas/${studio.id}/${row.delivery_id}/${row.id}${s}.jpg`)), ...(queued ?? []).map((row) => row.object_key)];
    await admin.from("studios").delete().eq("id", studio.id);
    await Promise.all(keys.map((key) => r2.fetch(`${bucket}/${key}`, { method: "DELETE" }).catch(() => {})));
    await admin.from("storage_deletions").delete().like("object_key", `entregas/${studio.id}/%`);
  }
  for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  finish();
}
