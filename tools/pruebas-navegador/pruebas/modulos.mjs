// Modules from the platform panel (CLAUDE.md «Platform panel»): a platform
// admin opens the studio in /admin and sees a switch per module (CRM,
// Marketing, Ofertas, Formulario de reserva…); turning the CRM off turns
// Marketing off too (and Ofertas off turns the form off), and saving stores
// that. Then, for the studio: without the CRM the client page has no status,
// tags, «Fechas importantes» or timeline and the database refuses tags;
// without Marketing there is no «Marketing» in the menu, /campanas is not
// found and the database refuses tasks; without Ofertas the card has no
// «Paquete» block and /ajustes/ofertas is not found; without the booking form
// /reservar/<slug> says it is closed. Turning everything back on restores it.
// Temporary studio and platform admin (6 dec 2026).
import { APP, admin, userClient, sleep, waitFor, check, fail, finish, logs, browser } from "../lib/entorno.mjs";

const stamp = Date.now();
const users = [];
const makeUser = async (tag) => {
  const email = `delivered+mod-${tag}-${stamp}@resend.dev`;
  const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `Prueba ${tag}` } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email, password };
};
const signIn = async (B, email, password) => {
  await B.go(`${APP}/sign-in`, 8000);
  await B.type("#email", email); await B.type("#password", password);
  await B.evaluate(`document.querySelector("form").requestSubmit(); true`); await sleep(7000);
};
const notFound = (text) => { const t = text.toLowerCase(); return t.includes("404") || t.includes("no encontr") || t.includes("no existe"); };
const menu = (B) => B.evaluate(`[...document.querySelectorAll('[data-sidebar="menu-button"]')].map((b) => b.textContent.trim())`);
const modulesOf = async (id) => (await admin.from("studios").select("modules").eq("id", id).single()).data.modules;
const switchOn = (B, key) => B.evaluate(`document.querySelector("#module-${key}")?.getAttribute("aria-checked") === "true"`);

let S;
let P;
let platformAdmin;
try {
  const owner = await makeUser("duena");
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Modulos ${stamp}`, owner_id: owner.id }).select("id, modules").single();
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  check("a new studio has every module on except the Editor (off by default)", ["galleries", "campaigns", "crm", "catalog", "booking", "calendar"].every((m) => studio.modules.includes(m)) && !studio.modules.includes("editor"), JSON.stringify(studio.modules));
  await admin.from("studios").update({ modules: [...studio.modules, "editor"] }).eq("id", studio.id);
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stage } = await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Agendado", position: 1024, notify_client: false }).select("id").single();
  const { data: client } = await admin.from("clients").insert({ studio_id: studio.id, full_name: `Ana Modulos ${stamp}` }).select("id").single();
  const { data: card } = await admin.from("cards").insert({ studio_id: studio.id, board_id: board.id, stage_id: stage.id, client_id: client.id, title: "Sesión de Teo", position: 1024 }).select("id").single();
  await admin.from("client_people").insert({ studio_id: studio.id, client_id: client.id, name: "Teo", relation: "child", birth_date: "2026-06-03" });
  const { data: type } = await admin.from("session_types").insert({ studio_id: studio.id, name: "Newborn" }).select("id").single();
  await admin.from("packages").insert({ studio_id: studio.id, session_type_id: type.id, name: "Básico", price: 300 });
  const slug = `modulos-${stamp}`;
  await admin.from("booking_forms").insert({ studio_id: studio.id, slug, enabled: true, board_id: board.id, stage_id: stage.id });

  // 1. The platform panel: switches and their dependencies.
  platformAdmin = await makeUser("plataforma");
  await admin.from("platform_admins").insert({ user_id: platformAdmin.id });
  P = await browser("plataforma", { width: 1280 });
  await signIn(P, platformAdmin.email, platformAdmin.password);
  await P.go(`${APP}/admin/estudios/${studio.id}`, 9000);
  const labels = (await P.text()).toUpperCase();
  check("admin: a switch per module", ["CRM", "MARKETING", "OFERTAS", "FORMULARIO DE RESERVA", "GALERÍAS", "EDITOR DE IMÁGENES", "AGENDA"].every((l) => labels.includes(l)), labels.slice(0, 300));
  await P.click("#module-crm"); await sleep(400);
  check("turning the CRM off turns Marketing off", (await switchOn(P, "crm")) === false && (await switchOn(P, "campaigns")) === false);
  await P.click("#module-catalog"); await sleep(400);
  check("turning Ofertas off turns the booking form off", (await switchOn(P, "catalog")) === false && (await switchOn(P, "booking")) === false);
  await P.exact("Guardar cambios"); await sleep(4000);
  const saved = await waitFor(async () => { const m = await modulesOf(studio.id); return m.includes("crm") ? null : m; });
  check("saved: only galleries, editor and the agenda left", JSON.stringify(saved) === JSON.stringify(["galleries", "editor", "calendar"]), JSON.stringify(saved));
  const { data: audit } = await admin.from("platform_audit").select("id").eq("studio_id", studio.id);
  check("the change is in the platform log", (audit ?? []).length >= 1);

  // 2. The studio without those modules.
  S = await browser("owner", { width: 1280 });
  await signIn(S, owner.email, owner.password);
  await S.go(`${APP}/`, 8000);
  check("no «Marketing» in the menu", !(await menu(S)).includes("Marketing"), JSON.stringify(await menu(S)));
  check("Panel: no «Tus tareas de hoy»", (await S.evaluate(`document.querySelectorAll("[data-today-tasks]").length`)) === 0);
  await S.go(`${APP}/campanas/tareas`, 7000);
  check("Marketing → Tareas not found", notFound(await S.text()));
  await S.go(`${APP}/clientes/${client.id}`, 8000);
  let text = (await S.text()).toUpperCase();
  check("client page without the CRM: data and sessions only", text.includes("SESIÓN DE TEO") && !text.includes("FECHAS IMPORTANTES") && (await S.evaluate(`document.querySelectorAll('textarea[aria-label="Qué pasó"]').length`)) === 0 && !text.includes("INTERESADO") && (await S.evaluate(`document.querySelectorAll('[aria-label="Nueva etiqueta"]').length`)) === 0, text.slice(0, 400));
  const db = await userClient(owner.email, owner.password);
  const { error: tagError } = await db.from("client_tags").insert({ studio_id: studio.id, client_id: client.id, name: "VIP" });
  check("database: no tags without the CRM", tagError?.code === "42501", tagError?.message);
  const { error: taskError } = await db.from("tasks").insert({ studio_id: studio.id, title: "Llamar", assigned_to: owner.id });
  check("database: no tasks without Marketing", Boolean(taskError), taskError?.message);
  const { error: typeError } = await db.from("session_types").insert({ studio_id: studio.id, name: "Bodas" });
  check("database: no session types without Ofertas", typeError?.code === "42501", typeError?.message);
  await S.go(`${APP}/ajustes/ofertas`, 7000);
  check("/ajustes/ofertas not found", notFound(await S.text()));
  await S.go(`${APP}/tableros/${board.id}?tarjeta=${card.id}`, 9000);
  check("card without Ofertas: no «Paquete» block", !(await S.text()).toUpperCase().includes("PAQUETE"));
  const C = await browser("cliente");
  await C.go(`${APP}/reservar/${slug}`, 8000);
  check("booking form off: «Reservas cerradas»", (await C.text()).toUpperCase().includes("RESERVAS CERRADAS"));

  // 3. Everything back on.
  await P.go(`${APP}/admin/estudios/${studio.id}`, 9000);
  await P.click("#module-campaigns"); await sleep(400);
  check("turning Marketing on turns the CRM on", (await switchOn(P, "campaigns")) === true && (await switchOn(P, "crm")) === true);
  await P.click("#module-booking"); await sleep(400);
  check("turning the form on turns Ofertas on", (await switchOn(P, "booking")) === true && (await switchOn(P, "catalog")) === true);
  await P.exact("Guardar cambios"); await sleep(4000);
  check("saved: all seven on", (await waitFor(async () => (await modulesOf(studio.id)).length === 7)) === true, JSON.stringify(await modulesOf(studio.id)));
  await S.go(`${APP}/clientes/${client.id}`, 8000);
  text = (await S.text()).toUpperCase();
  check("client page: «Fechas importantes» back, Teo kept", text.includes("FECHAS IMPORTANTES") && text.includes("TEO"));
  check("menu: «Marketing» back", (await menu(S)).includes("Marketing"));
  await C.go(`${APP}/reservar/${slug}`, 8000);
  check("booking form open again", (await C.text()).includes("Newborn"));
  C.close();
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close();
  P?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  if (platformAdmin) await admin.from("platform_admins").delete().eq("user_id", platformAdmin.id);
  for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  const { count } = await admin.from("studios").select("id", { count: "exact", head: true }).like("name", `%${stamp}`);
  console.log(`cleanup: users deleted, temp studios left: ${count}`);
  finish();
}
