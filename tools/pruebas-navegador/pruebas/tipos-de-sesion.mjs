// Studio brand (Ajustes → Marca), end to end against a running app: upload a
// logo and a cover, pick a colour, then look at the public booking form and
// the client gallery as a client; storage and RLS rules; remove and reset.
// Temporary studios and files, deleted at the end.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { out, sharp, env, APP, admin, userClient, sleep, waitFor, check, fail, finish, logs, browser, imageLoaded } from "../lib/entorno.mjs";

const stamp = Date.now();
const users = [];
const studios = [];
const makeUser = async (tag) => {
  const email = `delivered+tipos-${tag}-${stamp}@resend.dev`;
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

// --- Session type photo and text (Ajustes → Catálogo → «Editar») ------------------------
const photoFile = join(out, "type-photo.jpg");
const photo2File = join(out, "type-photo-2.jpg");
const scene = (a, b) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="3000" height="2000"><defs><linearGradient id="g"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="3000" height="2000" fill="url(#g)"/><circle cx="1500" cy="1000" r="500" fill="#fff" opacity="0.6"/></svg>`);
await sharp(scene("#c9e4d2", "#f3c6cf")).jpeg({ quality: 95 }).toFile(photoFile);
await sharp(scene("#2f4a6d", "#d4899a")).jpeg({ quality: 95 }).toFile(photo2File);
const CONDITIONS = `De 1 a 7 días desde el día de la sesión recibirá una galería con la preselección de las fotos sin editar, para que elija sus favoritas.\n\n${"El plazo máximo para la entrega es de 1 mes para las fotos digitales. ".repeat(9)}\n\nEl pago se realiza en efectivo o por Zelle.`;
const NAVIDAD = "🎄 Mini Sesiones de Navidad\n\nCaptura un hermoso recuerdo navideño con toda la familia.\n\n⚠️ Cupos limitados.";
const typeRow = async (id) => (await admin.from("session_types").select("name, description, photo_path, archived_at").eq("id", id).single()).data;

let S; let C;
try {
  const owner = await makeUser("duena");
  const studio = await makeStudio(owner, `Estudio Tipos ${stamp}`, { whatsapp: "17865550000" });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stage } = await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Solicitud", position: 1024, notify_client: false }).select("id").single();
  const { data: navidad } = await admin.from("session_types").insert({ studio_id: studio.id, name: "Navidad", position: 1 }).select("id").single();
  const { data: embarazadas } = await admin.from("session_types").insert({ studio_id: studio.id, name: "Embarazadas", position: 2 }).select("id").single();
  await admin.from("packages").insert([
    { studio_id: studio.id, session_type_id: navidad.id, name: "Mini sesión navideña", price: 199, photo_count: 5 },
    { studio_id: studio.id, session_type_id: embarazadas.id, name: "12 fotos editadas", price: 375, photo_count: 12 },
  ]);
  const slug = `tipos-${stamp}`;
  const { data: form } = await admin.from("booking_forms").insert({ studio_id: studio.id, slug, enabled: true, board_id: board.id, stage_id: stage.id, title: "Agenda tu sesión" }).select("id").single();
  await admin.from("booking_questions").insert([
    { studio_id: studio.id, form_id: form.id, session_type_id: null, label: "He leído y acepto cómo se entregan las fotos", kind: "consent", help: CONDITIONS, required: true, position: 1 },
  ]);

  // Database rules first (no browser needed).
  const { error: longHelp } = await admin.from("booking_questions").insert({ studio_id: studio.id, form_id: form.id, label: "x", kind: "consent", help: "a".repeat(1001), required: true });
  check("help over 1000 characters refused", Boolean(longHelp), longHelp?.code);
  const { error: okHelp } = await admin.from("booking_questions").insert({ studio_id: studio.id, form_id: form.id, label: "Larga", kind: "consent", help: "a".repeat(1000), required: false, position: 9 }).select("id");
  check("help of 1000 characters accepted", !okHelp, okHelp?.message);
  await admin.from("booking_questions").delete().eq("form_id", form.id).eq("label", "Larga");
  const { error: foreignPath } = await admin.from("session_types").update({ photo_path: `999999/session-x.jpg` }).eq("id", navidad.id);
  check("photo outside the studio's folder refused", Boolean(foreignPath), foreignPath?.code);
  const { error: longText } = await admin.from("session_types").update({ description: "a".repeat(1001) }).eq("id", navidad.id);
  check("text over 1000 characters refused", Boolean(longText), longText?.code);

  // --- Owner: text and photo ----------------------------------------------------------
  S = await browser("owner");
  await S.go(`${APP}/sign-in`, 8000);
  await S.type("#email", owner.email); await S.type("#password", owner.password);
  await S.evaluate(`document.querySelector("form").requestSubmit(); true`); await sleep(7000);
  await S.go(`${APP}/ajustes/ofertas`, 9000);
  check("«Editar «Navidad»» opens the dialog", (await S.click('[aria-label="Editar «Navidad»"]')) === "ok");
  await sleep(1200);
  check("dialog has name, text and photo", (await S.evaluate(`Boolean(document.querySelector('[role="dialog"] #type-name') && document.querySelector('[role="dialog"] #type-description') && document.querySelector('[role="dialog"] input[data-brand-input="session"]'))`)) === true);
  check("name starts with the saved one", (await S.evaluate(`document.querySelector("#type-name").value`)) === "Navidad");
  await S.type("#type-description", NAVIDAD);
  await S.shot("types-01-dialogo.png");
  check("«Guardar»", (await S.evaluate(`(() => { const f = document.querySelector("#type-description").form; f.requestSubmit(); return "ok"; })()`)) === "ok");
  const saved = await waitFor(async () => (await typeRow(navidad.id)).description === NAVIDAD);
  check("text saved (emoji and line breaks kept)", saved === true, JSON.stringify((await typeRow(navidad.id)).description));
  await sleep(1500);
  check("dialog closes on save", (await S.evaluate(`!document.querySelector('[role="dialog"]')`)) === true);
  const panelText = await S.text();
  check("panel shows the text", panelText.includes("Mini Sesiones de Navidad"));

  // Renaming from the dialog keeps the text (undefined ≠ clearing it).
  await S.click('[aria-label="Editar «Navidad»"]'); await sleep(1200);
  check("dialog reopens with the saved text", (await S.evaluate(`document.querySelector("#type-description").value`)) === NAVIDAD);
  check("photo: choose file", (await S.upload('input[data-brand-input="session"]', photoFile)) === "ok");
  const firstPath = await waitFor(async () => (await typeRow(navidad.id)).photo_path, 30000);
  check("photo saved in the studio's folder", typeof firstPath === "string" && firstPath.startsWith(`${studio.id}/session-`) && firstPath.endsWith(".jpg"), firstPath);
  const files1 = await listBrand(studio.id);
  check("one file, compressed under 1 MB", files1.length === 1 && files1[0].metadata.size < 1024 * 1024, `${files1.length} · ${files1[0]?.metadata?.size}`);
  const meta = await sharp(Buffer.from(await (await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/studio-brand/${firstPath}`)).arrayBuffer())).metadata();
  check("compressed to 1200 px, JPEG", meta.format === "jpeg" && Math.max(meta.width, meta.height) <= 1200, `${meta.format} ${meta.width}x${meta.height}`);
  await sleep(2500);
  const preview = await S.evaluate(imageLoaded('[role="dialog"] section img'));
  check("dialog shows the photo", preview?.ok === true, JSON.stringify(preview));
  check("photo: replace", (await S.upload('input[data-brand-input="session"]', photo2File)) === "ok");
  const secondPath = await waitFor(async () => { const p = (await typeRow(navidad.id)).photo_path; return p !== firstPath ? p : null; }, 30000);
  check("new photo linked", Boolean(secondPath) && secondPath !== firstPath);
  await sleep(1500);
  const files2 = await listBrand(studio.id);
  check("old photo file removed", files2.length === 1 && `${studio.id}/${files2[0].name}` === secondPath, files2.map((f) => f.name).join(","));
  await S.shot("types-02-foto.png");
  await S.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); true`); await sleep(1200);
  const thumb = await S.evaluate(imageLoaded("[data-type-photo]"));
  check("panel shows the photo thumbnail", thumb?.ok === true, JSON.stringify(thumb));
  await S.shot("types-03-panel.png");

  // --- Client on a phone ------------------------------------------------------------
  C = await browser("client", { width: 390, height: 844, mobile: true });
  await C.go(`${APP}/reservar/${slug}`, 9000);
  const photos = await C.evaluate(`[...document.querySelectorAll("[data-session-photo]")].map((i) => ({ ok: i.complete && i.naturalWidth > 0, type: i.closest("[data-session-type]").dataset.sessionType }))`);
  check("form: photo on Navidad only, loaded", photos.length === 1 && photos[0].ok && photos[0].type === String(navidad.id), JSON.stringify(photos));
  check("form: no text before choosing", (await C.evaluate(`!document.querySelector("[data-session-description]")`)) === true);
  await C.shot("types-04-cliente.png");
  await C.click(`[data-session-type="${navidad.id}"]`); await sleep(800);
  const shown = await C.evaluate(`document.querySelector("[data-session-description]")?.textContent ?? null`);
  check("form: picking Navidad shows its text", shown === NAVIDAD, JSON.stringify(shown));
  const fits = await C.evaluate(`document.documentElement.scrollWidth <= window.innerWidth`);
  check("form: nothing overflows on a phone", fits === true);
  await C.evaluate(`document.querySelector("[data-session-description]").scrollIntoView({ block: "center" }); true`); await sleep(500);
  await C.shot("types-05-navidad.png");
  await C.click(`[data-session-type="${embarazadas.id}"]`); await sleep(800);
  check("form: another type without text hides it", (await C.evaluate(`!document.querySelector("[data-session-description]")`)) === true);
  await C.click(`[data-session-type="${navidad.id}"]`); await sleep(500);
  await C.press("Continuar"); await sleep(1500);
  await C.press("Mini sesión navideña"); await sleep(500);
  await C.press("Continuar"); await sleep(1500);
  const order = await C.evaluate(`(() => { const t = document.querySelector("[data-consent-text]"); const box = document.querySelector('button[role="checkbox"]'); if (!t || !box) return null; return { before: Boolean(t.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING), full: t.textContent === ${JSON.stringify(CONDITIONS)} }; })()`);
  check("consent: conditions above the checkbox, complete", order?.before === true && order?.full === true, JSON.stringify(order));
  await C.evaluate(`document.querySelector("[data-consent-text]").scrollIntoView({ block: "start" }); true`); await sleep(500);
  await C.shot("types-06-condiciones.png");

  // --- Permissions --------------------------------------------------------------------
  const helper = await makeUser("ayudante");
  await admin.from("studio_members").insert({ user_id: helper.id, studio_id: studio.id, role: "assistant", permissions: ["cards.view"] });
  const H = await userClient(helper.email, helper.password);
  const { data: hUpd } = await H.from("session_types").update({ description: "hackeado" }).eq("id", navidad.id).select("id");
  check("member without settings.manage cannot change the text", (hUpd ?? []).length === 0 && (await typeRow(navidad.id)).description === NAVIDAD);
  const { error: hUp } = await H.storage.from("studio-brand").upload(`${studio.id}/session-hack.jpg`, readFileSync(photoFile), { contentType: "image/jpeg" });
  check("…nor upload a photo", Boolean(hUp));
  const other = await makeUser("otra");
  const otherStudio = await makeStudio(other, `Otro Estudio ${stamp}`);
  const O = await userClient(other.email, other.password);
  const { data: oUpd } = await O.from("session_types").update({ description: "x" }).eq("id", navidad.id).select("id");
  check("another studio cannot change it", (oUpd ?? []).length === 0);
  const { error: oUp } = await O.storage.from("studio-brand").upload(`${studio.id}/session-hack.jpg`, readFileSync(photoFile), { contentType: "image/jpeg" });
  check("…nor upload into this studio's folder", Boolean(oUp));
  const { error: ownPath } = await O.from("session_types").insert({ studio_id: otherStudio.id, name: "Boda", photo_path: `${studio.id}/x.jpg` });
  check("…nor point a type at this studio's file", Boolean(ownPath), ownPath?.code);

  // --- Quitar the photo; deleting a type takes its photo --------------------------------
  await S.click('[aria-label="Editar «Navidad»"]'); await sleep(1200);
  check("«Quitar» the photo", (await S.press("Quitar", `document.querySelector('[role="dialog"] input[data-brand-input="session"]').closest("section")`)) === "ok");
  check("photo unlinked", (await waitFor(async () => (await typeRow(navidad.id)).photo_path === null)) === true);
  await sleep(1500);
  check("its file removed", (await listBrand(studio.id)).length === 0);
  await S.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); true`); await sleep(800);

  const { data: retratos } = await admin.from("session_types").insert({ studio_id: studio.id, name: "Retratos", position: 3 }).select("id").single();
  await S.go(`${APP}/ajustes/ofertas`, 8000);
  await S.click('[aria-label="Editar «Retratos»"]'); await sleep(1200);
  await S.upload('input[data-brand-input="session"]', photoFile);
  const retratosPath = await waitFor(async () => (await typeRow(retratos.id)).photo_path, 30000);
  check("Retratos gets a photo", Boolean(retratosPath));
  await S.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); true`); await sleep(1000);
  check("«Quitar «Retratos»»", (await S.click('[aria-label="Quitar «Retratos»"]')) === "ok"); await sleep(800);
  await S.press("Quitar", `document.querySelector('[role="alertdialog"]')`);
  const gone = await waitFor(async () => (await admin.from("session_types").select("id").eq("id", retratos.id)).data?.length === 0);
  check("type without packages deleted", gone === true);
  await sleep(1000);
  check("…and its photo file with it", (await listBrand(studio.id)).length === 0);
  await S.go(`${APP}/ajustes/ofertas`, 7000);
  await S.click('[aria-label="Editar «Navidad»"]'); await sleep(1200);
  await S.upload('input[data-brand-input="session"]', photoFile);
  await waitFor(async () => (await typeRow(navidad.id)).photo_path, 30000);
  await S.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); true`); await sleep(1000);
  await S.click('[aria-label="Quitar «Navidad»"]'); await sleep(800);
  await S.press("Quitar", `document.querySelector('[role="alertdialog"]')`);
  const archived = await waitFor(async () => (await typeRow(navidad.id)).archived_at !== null);
  check("type with packages is archived instead", archived === true);
  check("…and keeps its photo", (await listBrand(studio.id)).length === 1 && Boolean((await typeRow(navidad.id)).photo_path));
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
