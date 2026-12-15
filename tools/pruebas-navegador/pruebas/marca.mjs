// Studio brand (Ajustes → Marca), end to end against a running app: upload a
// logo and a cover, pick a colour, then look at the public booking form and
// the client gallery as a client; storage and RLS rules; remove and reset.
// Temporary studios and files, deleted at the end.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { out, sharp, env, APP, admin, userClient, sleep, waitFor, check, fail, finish, logs, browser, imageLoaded, rootVar, signInAs } from "../lib/entorno.mjs";

const stamp = Date.now();
const users = [];
const studios = [];
const makeUser = async (tag) => {
  const email = `delivered+marca-${tag}-${stamp}@resend.dev`;
  const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `Prueba ${tag}` } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email, password };
};
const makeStudio = async (owner, name, extra = {}) => {
  const { data: studio } = await admin.from("studios").insert({ name, owner_id: owner.id, ...extra }).select("id").single();
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  studios.push(studio.id);
  return studio;
};
const listBrand = async (studioId) => (await admin.storage.from("studio-brand").list(String(studioId))).data ?? [];

// Test images: a wide logo with transparency and a big camera-sized cover.
const logoFile = join(out, "brand-logo.png");
const logo2File = join(out, "brand-logo-2.png");
const coverFile = join(out, "brand-cover.jpg");
const svgLogo = (fill) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="400"><circle cx="200" cy="200" r="160" fill="${fill}"/><text x="400" y="250" font-size="150" font-family="Georgia" fill="#2f2f2f">Luz</text></svg>`);
await sharp(svgLogo("#c0603f")).png().toFile(logoFile);
await sharp(svgLogo("#2f4a6d")).png().toFile(logo2File);
await sharp({ create: { width: 4000, height: 2667, channels: 3, noise: { type: "gaussian", mean: 128, sigma: 40 } } })
  .composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="2667"><defs><linearGradient id="g"><stop offset="0" stop-color="#e8d5c0"/><stop offset="1" stop-color="#8a6f5a"/></linearGradient></defs><rect width="4000" height="2667" fill="url(#g)" opacity="0.85"/></svg>`) }])
  .jpeg({ quality: 95 }).toFile(coverFile);

let S; let C;
try {
  const owner = await makeUser("duena");
  const studio = await makeStudio(owner, `Estudio Marca ${stamp}`, { whatsapp: "17865550000" });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stage } = await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Solicitud", position: 1024, notify_client: false }).select("id").single();
  const { data: type } = await admin.from("session_types").insert({ studio_id: studio.id, name: "Smash Cake", position: 1 }).select("id").single();
  await admin.from("packages").insert({ studio_id: studio.id, session_type_id: type.id, name: "12 fotos", price: 485, photo_count: 12 });
  const slug = `marca-${stamp}`;
  await admin.from("booking_forms").insert({ studio_id: studio.id, slug, enabled: true, board_id: board.id, stage_id: stage.id, title: "Reserva tu sesión" });
  const { data: client } = await admin.from("clients").insert({ studio_id: studio.id, full_name: "Ana Cliente" }).select("id").single();
  const { data: card } = await admin.from("cards").insert({ studio_id: studio.id, board_id: board.id, stage_id: stage.id, client_id: client.id, title: "Mateo", position: 1024 }).select("id").single();
  const token = `marca${stamp}`.padEnd(40, "x");
  const { data: gallery } = await admin.from("galleries").insert({ studio_id: studio.id, card_id: card.id, token, extra_price: 20, status: "open", sent_at: new Date().toISOString(), expires_at: new Date(Date.now() + 30 * 864e5).toISOString() }).select("id").single();
  await admin.from("gallery_photos").insert({ studio_id: studio.id, gallery_id: gallery.id, file_name: "IMG_0001.jpg", bytes: 1000, width: 1200, height: 800, uploaded_at: new Date().toISOString() });

  // --- Owner sets the brand --------------------------------------------------------
  S = await browser("owner");
  await signInAs(S, owner.email);
  await S.go(`${APP}/ajustes`, 9000);
  let text = (await S.text()).toUpperCase();
  check("Ajustes index has a «Marca» card", text.includes("MARCA") && text.includes("LOGO Y COLOR QUE VEN TUS CLIENTES"));
  check("…with «Sin logo ni color propio»", text.includes("SIN LOGO NI COLOR PROPIO"));
  check("the card opens Ajustes → Marca", (await S.click('main a[href="/ajustes/marca"]')) === "ok");
  await sleep(7000);
  check("on /ajustes/marca", (await S.evaluate("location.pathname")) === "/ajustes/marca");
  check("sidebar submenu marks «Marca»", (await S.evaluate(`document.querySelector('[data-sidebar="menu-sub-button"][data-active="true"]')?.textContent?.trim()`)) === "Marca");
  text = (await S.text()).toUpperCase();
  check("Marca: logo and colour, no cover", ["LOGO", "COLOR", "ASÍ LO VERÁN TUS CLIENTES"].every((t) => text.includes(t)) && !(await S.evaluate(`Boolean(document.querySelector('[data-brand-input="cover"]'))`)));
  check("Marca: points to the form for the cover", (await S.evaluate(`Boolean(document.querySelector('main a[href="/ajustes/formulario"]'))`)) === true);
  check("three previews: form, gallery, email", (await S.evaluate(`[...document.querySelectorAll("[data-brand-preview]")].map((e) => e.dataset.brandPreview).join(",")`)) === "form,gallery,email");
  check("previews show the studio name while there is no logo", (await S.evaluate(`[...document.querySelectorAll("[data-brand-preview]")].every((e) => e.textContent.includes("Estudio Marca"))`)) === true);

  check("logo: choose file", (await S.upload('input[data-brand-input="logo"]', logoFile)) === "ok");
  const logoRow = await waitFor(async () => (await admin.from("studios").select("brand_logo_path").eq("id", studio.id).single()).data?.brand_logo_path);
  check("logo saved in its studio folder", Boolean(logoRow?.startsWith(`${studio.id}/logo-`)), logoRow);
  let files = await listBrand(studio.id);
  const logoObj = files.find((f) => logoRow?.endsWith(f.name));
  check("logo stored as PNG (emails: Outlook/Gmail break WebP), compressed", Boolean(logoObj) && logoObj.name.endsWith(".png") && logoObj.metadata?.mimetype === "image/png" && logoObj.metadata?.size < 512 * 1024, `${logoObj?.metadata?.mimetype} ${logoObj?.metadata?.size}`);
  const logoUrl = `${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/studio-brand/${logoRow}`;
  const logoMeta = await sharp(Buffer.from(await (await fetch(logoUrl)).arrayBuffer())).metadata();
  check("logo resized to 600 px and has alpha", logoMeta.width === 600 && logoMeta.hasAlpha === true, `${logoMeta.width}x${logoMeta.height} alpha=${logoMeta.hasAlpha}`);
  await sleep(3000);
  const editorLogo = await S.evaluate(imageLoaded(`main section img[src="${logoUrl}"]`));
  check("Ajustes shows the logo (loads under COEP)", editorLogo?.ok === true, JSON.stringify(editorLogo));
  check("all three previews show the logo", (await S.evaluate(`[...document.querySelectorAll("[data-brand-preview]")].every((e) => [...e.querySelectorAll("img")].some((i) => i.getAttribute("src") === ${JSON.stringify(logoUrl)} && i.naturalWidth > 0))`)) === true);

  check("replace logo", (await S.upload('input[data-brand-input="logo"]', logo2File)) === "ok");
  const logo2Row = await waitFor(async () => { const p = (await admin.from("studios").select("brand_logo_path").eq("id", studio.id).single()).data?.brand_logo_path; return p !== logoRow ? p : null; });
  await sleep(1500);
  files = await listBrand(studio.id);
  check("the old logo file is removed (1 file left)", files.length === 1 && !files.some((f) => logoRow.endsWith(f.name)), files.map((f) => f.name).join(","));

  check("pick «Terracota»", (await S.click('[aria-label="Terracota"]')) === "ok");
  await sleep(500);
  check("preview repaints at once", (await S.evaluate(`document.querySelector('[data-brand-preview="form"]').style.getPropertyValue("--signal")`)) === "#c0603f");
  check("…but nothing saved yet", (await admin.from("studios").select("brand_color").eq("id", studio.id).single()).data.brand_color === null);
  check("«Guardar color»", (await S.press("Guardar color")) === "ok");
  check("colour saved", (await waitFor(async () => (await admin.from("studios").select("brand_color").eq("id", studio.id).single()).data.brand_color)) === "#c0603f");
  await sleep(2500);
  check("the app itself keeps the Uphotox colour", !(await S.evaluate(rootVar("--signal"))).startsWith("#"));
  await S.type("#brand-color", "#2F4A6D");
  await sleep(500);
  check("typed colour shows in the preview", (await S.evaluate(`document.querySelector('[data-brand-preview="gallery"]').style.getPropertyValue("--signal")`)) === "#2f4a6d");
  await S.press("Guardar color");
  check("typed colour saved lowercase", (await waitFor(async () => { const c = (await admin.from("studios").select("brand_color").eq("id", studio.id).single()).data.brand_color; return c === "#2f4a6d" ? c : null; })) === "#2f4a6d");
  await S.click('[aria-label="Rosa palo"]'); await sleep(300);
  check("a light colour like «Rosa palo» gets no warning", !(await S.text()).includes("Es un color muy claro"));
  await S.type("#brand-color", "#fbf3e4"); await sleep(400);
  check("a too-pale colour shows the warning", (await S.text()).includes("Es un color muy claro"));
  await S.type("#brand-color", "#2f4a6d"); await sleep(400);

  // --- The form's own cover, in Ajustes → Formulario de reserva -------------------------
  await S.go(`${APP}/ajustes/formulario`, 9000);
  text = (await S.text()).toUpperCase();
  check("form page: «Apariencia» block", text.includes("APARIENCIA") && text.includes("FOTO DE PORTADA"));
  check("form page: link to change logo or colour", (await S.evaluate(`Boolean(document.querySelector('main a[href="/ajustes/marca"]'))`)) === true);
  check("form page: preview with the studio logo and colour", (await S.evaluate(`(() => { const e = document.querySelector('[data-brand-preview="form"]'); return e.style.getPropertyValue("--signal") === "#2f4a6d" && [...e.querySelectorAll("img")].some((i) => i.getAttribute("src") === ${JSON.stringify(`${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/studio-brand/${logo2Row}`)} && i.naturalWidth > 0); })()`)) === true);
  check("cover: choose file", (await S.upload('input[data-brand-input="cover"]', coverFile)) === "ok");
  const coverRow = await waitFor(async () => (await admin.from("booking_forms").select("cover_path").eq("studio_id", studio.id).single()).data?.cover_path, 30000);
  check("cover saved", Boolean(coverRow?.startsWith(`${studio.id}/cover-`)), coverRow);
  files = await listBrand(studio.id);
  const coverObj = files.find((f) => coverRow?.endsWith(f.name));
  check("cover stored as JPEG under 1 MB", coverObj?.metadata?.mimetype === "image/jpeg" && coverObj.metadata.size < 1000 * 1024, `${coverObj?.metadata?.size} bytes`);
  const coverUrl = `${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/studio-brand/${coverRow}`;
  const coverMeta = await sharp(Buffer.from(await (await fetch(coverUrl)).arrayBuffer())).metadata();
  check("cover at most 1600 px on its long side", Math.max(coverMeta.width, coverMeta.height) <= 1600, `${coverMeta.width}x${coverMeta.height}, from 4000x2667 ${Math.round(readFileSync(coverFile).length / 1024)} KB`);

  // The preview's image loads lazily: bring it on screen first (the page
  // grew below the fold with «Fecha y hora»).
  await S.scrollTo('[data-brand-preview="form"]');
  await sleep(2500);
  check("form page: preview shows the cover", (await S.evaluate(imageLoaded(`[data-brand-preview="form"] img[src="${coverUrl}"]`)))?.ok === true);
  await S.evaluate(`document.querySelector('[data-brand-input="cover"]').closest("section").scrollIntoView({ block: "start" }); true`); await sleep(800);
  await S.shot("brand-05-formulario-apariencia.png");
  await S.go(`${APP}/ajustes/marca`, 8000);
  check("Marca: the form preview shows the form's cover", (await S.evaluate(imageLoaded(`[data-brand-preview="form"] img[src="${coverUrl}"]`)))?.ok === true);
  await S.shot("brand-01-ajustes.png");

  await S.go(`${APP}/ajustes`, 7000);
  text = (await S.text()).toUpperCase();
  check("index status: «Logo · Color propio»", text.includes("LOGO · COLOR PROPIO"));

  // --- The client sees it ------------------------------------------------------------
  C = await browser("client", { width: 390, height: 844, mobile: true });
  await C.go(`${APP}/reservar/${slug}`, 9000);
  check("form: page in the studio colour", (await C.evaluate(rootVar("--signal"))) === "#2f4a6d");
  check("form: dark text derived from the colour", (await C.evaluate(rootVar("--signal-ink"))) === "#2f4a6d");
  check("form: button fill uses it", (await C.evaluate(`getComputedStyle(document.querySelector('button[type="submit"]')).getPropertyValue("--primary").trim()`)) === "#2f4a6d");
  const formLogo = await C.evaluate(imageLoaded(`header img[alt="Estudio Marca ${stamp}"]`));
  check("form: logo in the header, loaded", formLogo?.ok === true && formLogo.src.includes(logo2Row), JSON.stringify(formLogo));
  const formCover = await C.evaluate(imageLoaded("[data-booking-cover]"));
  check("form: cover on the first step, loaded", formCover?.ok === true && formCover.src.includes(coverRow));
  check("form: cover goes edge to edge on a phone", (await C.evaluate(`Math.round(document.querySelector("[data-booking-cover]").getBoundingClientRect().width)`)) === 390);
  check("form: link preview uses the cover", (await C.evaluate(`document.querySelector('meta[property="og:image"]')?.content`)) === coverUrl);
  check("form: large preview card", (await C.evaluate(`document.querySelector('meta[name="twitter:card"]')?.content`)) === "summary_large_image");
  await C.shot("brand-02-formulario.png");
  await C.press("Smash Cake"); await sleep(400);
  await C.press("Continuar"); await sleep(1500);
  check("form: next step has no cover, keeps the logo", (await C.evaluate(`!document.querySelector("[data-booking-cover]") && Boolean(document.querySelector("header img"))`)) === true);
  await C.shot("brand-03-paquete.png");

  await C.go(`${APP}/g/${token}`, 9000);
  check("gallery: page in the studio colour", (await C.evaluate(rootVar("--signal"))) === "#2f4a6d");
  const galleryLogo = await C.evaluate(imageLoaded(`header img[alt="Estudio Marca ${stamp}"]`));
  check("gallery: logo in the header, loaded under COEP", galleryLogo?.ok === true, JSON.stringify(galleryLogo));
  await C.evaluate(`document.querySelector(".driver-popover-close-btn, [aria-label='Close']")?.click(); true`); await sleep(800);
  await C.shot("brand-04-galeria.png");
  check("no images blocked in the client pages", C.failed.filter((f) => !f.includes("ERR_ABORTED")).length === 0, C.failed.join(" | "));

  // --- Storage and RLS ---------------------------------------------------------------
  const publicRes = await fetch(coverUrl, { headers: { Origin: "https://app.uphotox.com" } });
  check("files are public, with CORS", publicRes.status === 200 && Boolean(publicRes.headers.get("access-control-allow-origin")), `${publicRes.status} ${publicRes.headers.get("access-control-allow-origin")}`);
  const O = await userClient(owner.email, owner.password);
  const png = readFileSync(logoFile);
  const other = await makeStudio(await makeUser("otro"), `Otro Marca ${stamp}`);
  const { error: crossErr } = await O.storage.from("studio-brand").upload(`${other.id}/x.png`, png, { contentType: "image/png" });
  check("can't upload into another studio's folder", Boolean(crossErr), crossErr?.message);
  const { error: svgErr } = await O.storage.from("studio-brand").upload(`${studio.id}/x.svg`, Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"), { contentType: "image/svg+xml" });
  check("SVG refused by the bucket", Boolean(svgErr), svgErr?.message);
  const { error: badColor } = await O.from("studios").update({ brand_color: "red" }).eq("id", studio.id);
  check("database refuses a colour that isn't #rrggbb", badColor?.code === "23514", badColor?.code);
  const { error: badPath } = await O.from("studios").update({ brand_logo_path: `${other.id}/x.png` }).eq("id", studio.id);
  check("database refuses a logo outside the studio folder", badPath?.code === "23514", badPath?.code);

  const helper = await makeUser("ayudante");
  await admin.from("studio_members").insert({ user_id: helper.id, studio_id: studio.id, role: "assistant", permissions: ["boards.view"] });
  const H = await userClient(helper.email, helper.password);
  const { error: helperUpload } = await H.storage.from("studio-brand").upload(`${studio.id}/x.png`, png, { contentType: "image/png" });
  check("member without settings.manage can't upload", Boolean(helperUpload), helperUpload?.message);
  const { data: helperUpdate } = await H.from("studios").update({ brand_color: "#000000" }).eq("id", studio.id).select("id");
  check("…nor change the colour", !helperUpdate?.length);
  const { data: helperDelete } = await H.storage.from("studio-brand").remove([coverRow]);
  check("…nor delete the cover", !helperDelete?.length && (await listBrand(studio.id)).length === 2);

  // --- Remove and reset --------------------------------------------------------------
  await S.go(`${APP}/ajustes/marca`, 8000);
  check("«Quitar» the logo", (await S.press("Quitar", `document.querySelector('[data-brand-input="logo"]').closest("section")`)) === "ok");
  check("logo removed from the studio", (await waitFor(async () => (await admin.from("studios").select("brand_logo_path").eq("id", studio.id).single()).data.brand_logo_path === null)) === true);
  await sleep(1500);
  check("…and its file deleted", (await listBrand(studio.id)).length === 1);
  await S.go(`${APP}/ajustes/formulario`, 8000);
  check("«Quitar» the form cover", (await S.press("Quitar", `document.querySelector('[data-brand-input="cover"]').closest("section")`)) === "ok");
  check("cover removed from the form", (await waitFor(async () => (await admin.from("booking_forms").select("cover_path").eq("studio_id", studio.id).single()).data.cover_path === null)) === true);
  await sleep(1500);
  check("…and its file deleted (none left)", (await listBrand(studio.id)).length === 0);
  await S.go(`${APP}/ajustes/marca`, 8000);
  check("pick «Sin color propio»", (await S.click('[aria-label="Sin color propio (cian de Uphotox)"]')) === "ok");
  await S.press("Guardar color");
  check("colour back to Uphotox", (await waitFor(async () => (await admin.from("studios").select("brand_color").eq("id", studio.id).single()).data.brand_color === null)) === true);
  await C.go(`${APP}/reservar/${slug}`, 8000);
  check("form: no cover any more", (await C.evaluate(`!document.querySelector("[data-booking-cover]") && !document.querySelector('meta[property="og:image"]')`)) === true);
  check("form: back to the Uphotox colour", !(await C.evaluate(rootVar("--signal"))).startsWith("#"));
  check("form: studio name instead of the logo", (await C.evaluate(`!document.querySelector("header img[alt]:not([alt=''])") && document.querySelector("header").textContent.includes("Estudio Marca")`)) === true);
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close(); C?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  for (const id of studios) {
    const names = (await listBrand(id)).map((f) => `${id}/${f.name}`);
    if (names.length) await admin.storage.from("studio-brand").remove(names);
  }
  for (const id of users) await admin.auth.admin.deleteUser(id);
  const { count } = await admin.from("studios").select("id", { count: "exact", head: true }).like("name", `%${stamp}`);
  const left = (await Promise.all(studios.map(listBrand))).flat().length;
  console.log(`cleanup: users deleted, temp studios left: ${count}, brand files left: ${left}`);
  finish();
}
