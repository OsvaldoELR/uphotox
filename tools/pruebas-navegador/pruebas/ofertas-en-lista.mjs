
import { APP, admin, sleep, waitFor, check, fail, finish, logs, browser } from "../lib/entorno.mjs";

// Ofertas: list view (29 nov 2026).
const stamp = Date.now();
const users = [];
const makeUser = async (tag) => {
  const email = `delivered+lista-${tag}-${stamp}@resend.dev`;
  const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `Prueba ${tag}` } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email, password };
};

let S; let M;
try {
  const owner = await makeUser("duena");
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Lista ${stamp}`, owner_id: owner.id }).select("id").single();
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  const { data: smash } = await admin.from("session_types").insert({ studio_id: studio.id, name: "Smash Cake", position: 1 }).select("id").single();
  const { data: navidad } = await admin.from("session_types").insert({ studio_id: studio.id, name: "Navidad", position: 2, archived_at: new Date().toISOString() }).select("id").single();
  const { data: p1 } = await admin.from("packages").insert({ studio_id: studio.id, session_type_id: smash.id, name: "12 fotos + libro 6x6", price: 485, photo_count: 12, description: "Pastel incluido." }).select("id").single();
  await admin.from("package_products").insert({ studio_id: studio.id, package_id: p1.id, kind: "book", size_short: 6, size_long: 6 });
  const { data: p2 } = await admin.from("packages").insert({ studio_id: studio.id, session_type_id: smash.id, name: "20 fotos", price: 625, photo_count: null, archived_at: new Date().toISOString() }).select("id").single();
  await admin.from("packages").insert({ studio_id: studio.id, session_type_id: navidad.id, name: "Mini sesión", price: 199, photo_count: 5 });
  const { data: deco } = await admin.from("extras").insert({ studio_id: studio.id, session_type_id: smash.id, name: "Decoración", price: 200 }).select("id").single();
  await admin.from("extras").insert({ studio_id: studio.id, session_type_id: null, name: "Maquillaje", price: 180, position: 2 });

  S = await browser("owner");
  await S.go(`${APP}/sign-in`, 8000);
  await S.type("#email", owner.email); await S.type("#password", owner.password);
  await S.evaluate(`document.querySelector("form").requestSubmit(); true`); await sleep(7000);
  await S.go(`${APP}/ajustes/ofertas`, 9000);
  check("sidebar and title say «Ofertas»", (await S.evaluate(`[...document.querySelectorAll('[data-sidebar="menu-sub"] a')].some((a) => a.textContent.trim() === "Ofertas" && a.getAttribute("href") === "/ajustes/ofertas")`)) === true);
  check("starts in cards", (await S.evaluate(`document.querySelector('[data-view="cards"]')?.getAttribute("aria-pressed")`)) === "true" && (await S.evaluate(`!document.querySelector("[data-catalog-list]")`)) === true);
  check("«Lista»", (await S.click('[data-view="list"]')) === "ok"); await sleep(800);
  check("list shown", (await S.evaluate(`Boolean(document.querySelector("[data-catalog-list]"))`)) === true);
  const row = (sel) => S.evaluate(`document.querySelector(${JSON.stringify(sel)})?.innerText.replace(/\\s+/g, " ").trim() ?? null`);
  const r1 = await row(`[data-list-package="${p1.id}"]`);
  check("package row: name, description, price, photos, book, active", r1?.includes("12 fotos + libro 6x6") && r1.includes("Pastel incluido.") && r1.includes("$485") && r1.includes("12") && r1.includes("Libro 6×6") && r1.toUpperCase().includes("ACTIVO"), r1);
  const r2 = await row(`[data-list-package="${p2.id}"]`);
  check("deactivated package listed, «Sin límite», marked", r2?.includes("Sin límite") && r2.toUpperCase().includes("DESACTIVADO"), r2);
  const order = await S.evaluate(`[...document.querySelectorAll("[data-list-type]")].map((t) => t.dataset.listType)`);
  check("active session types first", JSON.stringify(order) === JSON.stringify([String(smash.id), String(navidad.id)]), JSON.stringify(order));
  check("Navidad marked deactivated", (await row(`[data-list-type="${navidad.id}"] tr`))?.toUpperCase().includes("DESACTIVADO"));
  const e1 = await row(`[data-list-extra="${deco.id}"]`);
  check("extras table: price and session", e1?.includes("+$200") && e1.includes("Smash Cake"), e1);
  await S.shot("lista-01.png");

  // Remembered after reload.
  await S.go(`${APP}/ajustes/ofertas`, 8000);
  check("list remembered after reloading", (await S.evaluate(`Boolean(document.querySelector("[data-catalog-list]"))`)) === true);

  // Edit a package from the list.
  check("edit package", (await S.click(`[data-list-package="${p1.id}"] [aria-label="Editar «12 fotos + libro 6x6»"]`)) === "ok"); await sleep(1200);
  check("dialog with its values", (await S.evaluate(`document.querySelector("#package-price")?.value`)) === "485");
  await S.type("#package-price", "495");
  await S.exact("Guardar paquete", `document.querySelector('[role="dialog"]')`); await sleep(3500);
  check("price saved", (await admin.from("packages").select("price").eq("id", p1.id).single()).data.price === 495);
  check("…and shown", (await row(`[data-list-package="${p1.id}"]`))?.includes("$495"));
  // Add a package to Smash Cake.
  check("«Añadir paquete» to Smash Cake", (await S.click('[aria-label="Añadir paquete a «Smash Cake»"]')) === "ok"); await sleep(1200);
  await S.type("#package-name", "26 fotos + libro 8x11"); await S.type("#package-price", "825"); await S.type("#package-photos", "26");
  await S.exact("Guardar paquete", `document.querySelector('[role="dialog"]')`); await sleep(3500);
  const { data: added } = await admin.from("packages").select("id, session_type_id").eq("studio_id", studio.id).eq("name", "26 fotos + libro 8x11").maybeSingle();
  check("new package in Smash Cake", added?.session_type_id === smash.id);
  // Deactivate / activate from the list.
  check("«Desactivar» a package", (await S.click(`[data-list-package="${p1.id}"] [aria-label="Desactivar «12 fotos + libro 6x6»"]`)) === "ok");
  check("deactivated", (await waitFor(async () => (await admin.from("packages").select("archived_at").eq("id", p1.id).single()).data.archived_at !== null)) === true);
  await sleep(1500);
  check("«Activar» it again", (await S.click(`[data-list-package="${p1.id}"] [aria-label="Activar «12 fotos + libro 6x6»"]`)) === "ok");
  check("active", (await waitFor(async () => (await admin.from("packages").select("archived_at").eq("id", p1.id).single()).data.archived_at === null)) === true);
  await sleep(1500);
  // Session type and extra dialogs.
  check("edit session type", (await S.click(`[data-list-type="${smash.id}"] [aria-label="Editar «Smash Cake»"]`)) === "ok"); await sleep(1200);
  check("type dialog with name and photo", (await S.evaluate(`document.querySelector("#type-name")?.value === "Smash Cake" && Boolean(document.querySelector('[role="dialog"] input[data-brand-input="session"]'))`)) === true);
  await S.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); true`); await sleep(1000);
  check("edit extra", (await S.click(`[data-list-extra="${deco.id}"] [aria-label="Editar «Decoración»"]`)) === "ok"); await sleep(1200);
  await S.type("#extra-price", "220");
  await S.exact("Guardar extra", `document.querySelector('[role="dialog"]')`); await sleep(3000);
  check("extra price saved", (await admin.from("extras").select("price").eq("id", deco.id).single()).data.price === 220);
  await S.shot("lista-02.png");
  // Back to cards.
  check("«Tarjetas»", (await S.click('[data-view="cards"]')) === "ok"); await sleep(800);
  check("cards again", (await S.evaluate(`!document.querySelector("[data-catalog-list]") && Boolean(document.querySelector('[data-session-panel]'))`)) === true);

  // Phone: the table scrolls inside its box, the page does not.
  M = await browser("phone", { width: 390, height: 844, mobile: true });
  await M.go(`${APP}/sign-in`, 8000);
  await M.type("#email", owner.email); await M.type("#password", owner.password);
  await M.evaluate(`document.querySelector("form").requestSubmit(); true`); await sleep(7000);
  await M.go(`${APP}/ajustes/ofertas`, 9000);
  await M.click('[data-view="list"]'); await sleep(800);
  const fit = await M.evaluate(`({ page: document.documentElement.scrollWidth <= window.innerWidth + 1, box: (() => { const t = document.querySelector("[data-catalog-list] table"); return t.parentElement.scrollWidth > t.parentElement.clientWidth; })() })`);
  check("phone: page fits, table scrolls in its box", fit.page && fit.box, JSON.stringify(fit));
  await M.shot("lista-03-movil.png");
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close(); M?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  for (const id of users) await admin.auth.admin.deleteUser(id);
  const { count } = await admin.from("studios").select("id", { count: "exact", head: true }).like("name", `%${stamp}`);
  console.log(`cleanup: users deleted, temp studios left: ${count}`);
  finish();
}
