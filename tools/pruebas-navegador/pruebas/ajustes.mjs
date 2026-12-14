
import { APP, admin, sleep, check, fail, finish, logs, browser } from "../lib/entorno.mjs";

const stamp = Date.now();
const users = [];
let O; let M;
const makeUser = async (tag) => {
  const email = `delivered+ajustes-${tag}-${stamp}@resend.dev`;
  const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  users.push(data.user.id);
  return { id: data.user.id, email, password };
};
const login = async (B, user) => {
  await B.go(`${APP}/sign-in`, 8000);
  await B.type("#email", user.email); await B.type("#password", user.password);
  await B.evaluate(`document.querySelector("form").requestSubmit(); true`); await sleep(7000);
};
const SECTIONS = [
  ["/ajustes/estudio", "ESTUDIO", "#studio-name"],
  ["/ajustes/marca", "MARCA", "#brand-color"],
  ["/ajustes/ofertas", "OFERTAS", '[aria-label="Nuevo tipo de sesión"]'],
  ["/ajustes/formulario", "FORMULARIO DE RESERVA", "button"],
  ["/ajustes/canales", "CANALES", "#email-enabled"],
  ["/ajustes/entrada", "ENTRADA DE CLIENTES", "button"],
  ["/ajustes/galerias", "GALERÍAS", "#extra-photo-price, input"],
  ["/ajustes/editor", "EDITOR", "button"],
];
const subLinks = (B) => B.evaluate(`[...document.querySelectorAll('[data-sidebar="menu-sub"] a')].map((a) => a.getAttribute("href"))`);
const cards = (B) => B.evaluate(`[...document.querySelectorAll("main ul a, [data-slot=sidebar-inset] ul a")].map((a) => a.getAttribute("href")).filter((h) => h.startsWith("/ajustes/"))`);

try {
  const owner = await makeUser("duena");
  // The Editor is off for new studios since v0.28: turned on here to see every section.
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Ajustes ${stamp}`, owner_id: owner.id, modules: ["galleries", "editor", "campaigns", "crm", "catalog", "booking"] }).select("id, modules").single();
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  console.log("  modules:", JSON.stringify(studio.modules));

  O = await browser("owner");
  await login(O, owner);
  await O.go(`${APP}/`, 7000);
  check("panel: «Añade tu WhatsApp» goes to Ajustes → Estudio", (await O.evaluate(`[...document.querySelectorAll("a")].find((a) => a.textContent.trim() === "Ir a Ajustes")?.getAttribute("href")`)) === "/ajustes/estudio");
  check("sidebar outside Ajustes: no submenu", (await subLinks(O)).length === 0);
  await O.go(`${APP}/ajustes`, 8000);
  const all = SECTIONS.map(([href]) => href);
  check("index: one card per section", JSON.stringify([...new Set(await cards(O))]) === JSON.stringify(all), JSON.stringify(await cards(O)));
  const text = (await O.text()).toUpperCase();
  check("index: status lines", text.includes("FALTA EL WHATSAPP") && text.includes("TODAVÍA SIN OFERTAS") && text.includes("TODAVÍA SIN FORMULARIO") && text.includes("SIN ACTIVAR") && text.includes("FOTO EXTRA A $20"));
  check("index: not everything on one page (no forms here)", (await O.evaluate(`document.querySelectorAll("main input, main textarea, [data-slot=sidebar-inset] input:not([type=search])").length`)) <= 1);
  check("sidebar in Ajustes: submenu with the sections", JSON.stringify(await subLinks(O)) === JSON.stringify(all), JSON.stringify(await subLinks(O)));
  await O.shot("ajustes-01-indice.png");

  for (const [href, title, selector] of SECTIONS) {
    await O.go(`${APP}${href}`, 7000);
    const t = (await O.text()).toUpperCase();
    const active = await O.evaluate(`document.querySelector('[data-sidebar="menu-sub"] a[data-active="true"]')?.getAttribute("href")`);
    const has = await O.evaluate(`Boolean(document.querySelector(${JSON.stringify(selector)}))`);
    check(`${href}: own page, breadcrumb, active in submenu`, t.includes(title) && t.includes("AJUSTES") && active === href && has && !t.includes("404"), `active=${active}`);
  }
  await O.go(`${APP}/ajustes/estudio`, 7000);
  await O.shot("ajustes-02-estudio.png");

  // Studio settings still save from their own page.
  await O.type("#studio-name", `Estudio Ajustes Nuevo ${stamp}`);
  await O.evaluate(`document.querySelector("#studio-name").form.requestSubmit(); true`); await sleep(4000);
  const { data: renamed } = await admin.from("studios").select("name").eq("id", studio.id).single();
  check("Estudio: saving still works", renamed.name === `Estudio Ajustes Nuevo ${stamp}`, renamed.name);

  // Module off: its section disappears.
  await admin.from("studios").update({ modules: ["galleries"] }).eq("id", studio.id);
  await O.go(`${APP}/ajustes`, 8000);
  check("editor module off: no Editor card", !(await cards(O)).includes("/ajustes/editor"));
  check("…nor in the submenu", !(await subLinks(O)).includes("/ajustes/editor"));
  await O.go(`${APP}/ajustes/editor`, 7000);
  check("…and its page is not found", (await O.text()).includes("404") || (await O.text()).toLowerCase().includes("no encontr") || (await O.text()).toLowerCase().includes("no existe"), (await O.text()).slice(0, 120));
  check("Ofertas, Formulario and Canales off too: no cards", (await cards(O)).every((href) => !["/ajustes/ofertas", "/ajustes/formulario", "/ajustes/canales"].includes(href)), JSON.stringify(await cards(O)));
  for (const href of ["/ajustes/ofertas", "/ajustes/formulario"]) {
    await O.go(`${APP}${href}`, 7000);
    const t = (await O.text()).toLowerCase();
    check(`${href} off: not found`, t.includes("404") || t.includes("no encontr") || t.includes("no existe"), t.slice(0, 120));
  }

  // Phone.
  M = await browser("phone", { width: 390, height: 844, mobile: true, touch: true });
  await login(M, owner);
  await M.go(`${APP}/ajustes`, 8000);
  await M.shot("ajustes-03-movil.png");
  // Only «galleries» is on now: Estudio, Marca, Entrada and Galerías.
  check("phone: the index lists the sections", (await cards(M)).length === 4, JSON.stringify(await cards(M)));

  // A member without settings.manage.
  const helper = await makeUser("ayudante");
  await admin.from("studio_members").insert({ user_id: helper.id, studio_id: studio.id, role: "assistant", permissions: ["boards.view"] });
  M.close(); M = await browser("helper");
  await login(M, helper);
  await M.go(`${APP}/ajustes/estudio`, 7000);
  const ht = await M.text();
  check("member without settings.manage: no Ajustes", !(await M.evaluate(`Boolean(document.querySelector('a[href="/ajustes"]'))`)) && !ht.includes("Zona horaria"));
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  O?.close(); M?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  for (const id of users) await admin.auth.admin.deleteUser(id);
  const { count } = await admin.from("studios").select("id", { count: "exact", head: true }).like("name", `%${stamp}`);
  console.log(`cleanup: temp studios left: ${count}`);
  finish();
}
