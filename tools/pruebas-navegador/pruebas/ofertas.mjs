
import { APP, admin, userClient, sleep, check, fail, finish, logs, browser } from "../lib/entorno.mjs";

const dialog = `document.querySelector('[role="dialog"]')`;

const stamp = Date.now();
const users = [];
const makeUser = async (tag) => {
  const email = `delivered+catalogo-${tag}-${stamp}@resend.dev`;
  const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `Prueba ${tag}` } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email, password };
};
const makeStudio = async (owner, name) => {
  const { data: studio } = await admin.from("studios").insert({ name, owner_id: owner.id }).select("id").single();
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  return studio;
};

let S;
try {
  const owner = await makeUser("duena");
  const studio = await makeStudio(owner, `Estudio Catálogo ${stamp}`);
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const stages = [["Agendado", null], ["Enviadas para escoger", "sent"], ["Escogidas", "submitted"]];
  const { data: stageRows } = await admin.from("board_stages").insert(stages.map(([name, role], i) => ({ board_id: board.id, studio_id: studio.id, name, position: (i + 1) * 1024, notify_client: false, gallery_role: role }))).select("id");
  const { data: client } = await admin.from("clients").insert({ studio_id: studio.id, full_name: "Valerie Prueba", email: `delivered+catalogo-cliente-${stamp}@resend.dev` }).select("id").single();
  const notes = "Sesión: Smash Cake\nOferta: $495- 12 FOTOS digitales en alta calidad + *libro 6x6*, *pastel incluido*\nExtras: Decoraciòn Personalizada - Smash Kake - 200, Maquillage - $180\n\nRecibido automáticamente el 2026-11-27T20:00:00.000Z.";
  const { data: card } = await admin.from("cards").insert({ studio_id: studio.id, board_id: board.id, stage_id: stageRows[0].id, client_id: client.id, title: "Valerie · Smash Cake", position: 1024, notes, source: "webhook" }).select("id").single();

  S = await browser("owner");
  await S.go(`${APP}/sign-in`, 8000);
  await S.type("#email", owner.email); await S.type("#password", owner.password);
  await S.evaluate(`document.querySelector("form").requestSubmit(); true`); await sleep(7000);

  // --- Ajustes shows the entry point ---------------------------------------------
  await S.go(`${APP}/ajustes`, 9000);
  let text = await S.text();
  check("Ajustes: «Ofertas» section, empty", text.toUpperCase().includes("TODAVÍA SIN OFERTAS"));
  check("the «Ofertas» card opens the page", (await S.evaluate(`(() => { const a = document.querySelector('main a[href="/ajustes/ofertas"], a[href="/ajustes/ofertas"]'); if (!a) return "missing"; a.click(); return "ok"; })()`)) === "ok");
  await sleep(6000);
  check("Ofertas page", (await S.evaluate("location.pathname")) === "/ajustes/ofertas");
  check("page called «Ofertas»", (await S.text()).toUpperCase().includes("OFERTAS"));
  await S.go(`${APP}/ajustes/catalogo`, 7000);
  check("the old address /ajustes/catalogo leads to Ofertas", (await S.evaluate("location.pathname")) === "/ajustes/ofertas");

  // --- Session types -------------------------------------------------------------
  for (const name of ["Smash Cake", "Niños y familia"]) {
    await S.type('[aria-label="Nuevo tipo de sesión"]', name);
    await S.evaluate(`document.querySelector('[aria-label="Nuevo tipo de sesión"]').form.requestSubmit(); true`);
    await sleep(2500);
  }
  await S.type('[aria-label="Nuevo tipo de sesión"]', "smash  CAKE");
  await S.evaluate(`document.querySelector('[aria-label="Nuevo tipo de sesión"]').form.requestSubmit(); true`);
  await sleep(2500);
  const { data: types } = await admin.from("session_types").select("id, name").eq("studio_id", studio.id).order("id");
  check("two session types created, the duplicate refused", types.length === 2 && types[0].name === "Smash Cake", JSON.stringify(types.map((t) => t.name)));
  text = await S.text();
  check("duplicate shows a message", text.includes("Ya tienes «smash  CAKE»") || text.includes("Ya tienes"));
  const smash = types[0].id; const ninos = types[1].id;

  // --- Package with book (dialog) ------------------------------------------------
  check("«Añadir paquete» on Smash Cake", (await S.evaluate(`(() => { const b = [...document.querySelectorAll("button")].filter((x) => x.textContent.trim() === "Añadir paquete")[0]; if (!b) return "missing"; b.click(); return "ok"; })()`)) === "ok");
  await sleep(1200);
  await S.type("#package-name", "12 fotos + libro 6x6");
  await S.type("#package-price", "485");
  await S.type("#package-photos", "12");
  await S.type("#package-description", "Pastel incluido, decoración según temática. Puede traer 2 vestuarios.");
  await S.clickText("Añadir libro o canvas", dialog); await sleep(500);
  await S.type(`[role="dialog"] [aria-label="Medida"]`, "6x6");
  await S.shot("catalog-01-paquete.png");
  await S.clickText("Guardar paquete", dialog); await sleep(3500);
  let { data: pkgs } = await admin.from("packages").select("id, name, price, photo_count, description, session_type_id, products:package_products(kind, size_short, size_long)").eq("studio_id", studio.id);
  check("package saved with its book", pkgs.length === 1 && pkgs[0].price === 485 && pkgs[0].photo_count === 12 && pkgs[0].session_type_id === smash && pkgs[0].products.length === 1 && pkgs[0].products[0].kind === "book" && pkgs[0].products[0].size_short === 6, JSON.stringify(pkgs));
  const pkgId = pkgs[0]?.id;
  text = await S.text();
  check("list shows «$485 · 12 fotos · Libro 6×6»", text.includes("$485 · 12 fotos · Libro 6×6"));

  // Edit: new price and a canvas 16x20 (products are replaced).
  check("edit button", (await S.clickLabel("Editar «12 fotos + libro 6x6»")) === "ok");
  await sleep(1200);
  check("edit form starts with the saved values", (await S.evaluate(`document.querySelector("#package-price").value + "|" + document.querySelector('[role="dialog"] [aria-label="Medida"]').value`)) === "485|6x6");
  await S.type("#package-price", "495");
  await S.clickText("Añadir libro o canvas", dialog); await sleep(500);
  await S.evaluate(`(() => { const rows = [...document.querySelectorAll('[role="dialog"] [aria-label="Medida"]')]; const row = rows.at(-1).parentElement; [...row.querySelectorAll("button")].find((b) => b.textContent.trim() === "Canvas").click(); return true; })()`);
  await sleep(300);
  await S.evaluate(`(() => { const el = [...document.querySelectorAll('[role="dialog"] [aria-label="Medida"]')].at(-1); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, "20x16"); el.dispatchEvent(new Event("input", { bubbles: true })); return true; })()`);
  await S.clickText("Guardar paquete", dialog); await sleep(3500);
  ({ data: pkgs } = await admin.from("packages").select("price, products:package_products(kind, size_short, size_long)").eq("id", pkgId));
  const kinds = pkgs[0].products.map((p) => `${p.kind}:${p.size_short}x${p.size_long}`).sort();
  check("edited: $495, book 6x6 and canvas 16x20 (short side first)", pkgs[0].price === 495 && JSON.stringify(kinds) === JSON.stringify(["book:6x6", "canvas:16x20"]), JSON.stringify(kinds));

  // A bad size is refused and nothing changes.
  await S.clickLabel("Editar «12 fotos + libro 6x6»"); await sleep(1200);
  await S.evaluate(`(() => { const el = [...document.querySelectorAll('[role="dialog"] [aria-label="Medida"]')].at(-1); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, "grande"); el.dispatchEvent(new Event("input", { bubbles: true })); return true; })()`);
  await S.clickText("Guardar paquete", dialog); await sleep(2500);
  text = await S.text();
  ({ data: pkgs } = await admin.from("packages").select("products:package_products(kind)").eq("id", pkgId));
  check("bad size refused, products kept", text.includes("Escribe cada medida así: 8x11.") && pkgs[0].products.length === 2);
  await S.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }); await sleep(800);

  // --- Extras (one only for Smash Cake: Radix Select) -----------------------------
  const addExtra = async (name, price, onlyFor) => {
    await S.clickText("Añadir extra"); await sleep(1200);
    await S.type("#extra-name", name); await S.type("#extra-price", String(price));
    if (onlyFor) {
      await S.clickAt(`document.querySelector("#extra-type")`); await sleep(800);
      await S.clickAt(`[...document.querySelectorAll('[role="option"]')].find((o) => o.textContent.trim() === ${JSON.stringify(`Solo ${onlyFor}`)})`); await sleep(600);
    }
    await S.clickText("Guardar extra", dialog); await sleep(3000);
  };
  await addExtra("Decoración personalizada Smash Cake", 200, "Smash Cake");
  await addExtra("Maquillaje", 180, null);
  await addExtra("Sesión Milk Bath", 100, null);
  const { data: extras } = await admin.from("extras").select("id, name, price, session_type_id").eq("studio_id", studio.id).order("id");
  check("three extras, decoration only for Smash Cake", extras.length === 3 && extras[0].session_type_id === smash && extras[1].session_type_id === null, JSON.stringify(extras.map((e) => [e.name, e.session_type_id])));
  text = await S.text();
  check("extras list says «solo Smash Cake» / «todas las sesiones»", text.includes("solo Smash Cake") && text.includes("todas las sesiones"));
  await S.evaluate("window.scrollTo(0, 0); true");
  await S.shot("catalog-02-pagina.png");

  // --- Card: the notes are recognised -------------------------------------------
  await S.go(`${APP}/tableros/${board.id}?tarjeta=${card.id}`, 9000);
  text = await S.text();
  check("card shows «Leído en las notas» with package and extras", text.includes("Leído en las notas: Smash Cake · 12 fotos + libro 6x6 ($495 · 12 fotos · Libro 6×6 · Canvas 16×20) · + Decoración personalizada Smash Cake ($200) · + Maquillaje ($180)"), (text.match(/Leído en las notas[^\n]*/) ?? [""])[0]);
  check("«Usar» applies it", (await S.clickText("Usar")) === "ok");
  await sleep(800);
  text = await S.text();
  check("total $875 and suggestion gone", /TOTAL \$875|Total \$875/i.test(text) && !text.includes("Leído en las notas"));
  await S.evaluate(`document.querySelector("#card-session-type")?.scrollIntoView({ block: "center" }); true`);
  await S.shot("catalog-03-tarjeta.png");
  // Untick makeup, then save.
  check("untick «Maquillaje»", (await S.clickAt(`[...document.querySelectorAll('[role="checkbox"]')].find((c) => c.id === "card-extra-${extras[1].id}")`)) === "ok");
  await sleep(500);
  text = await S.text();
  check("total updates to $695", /\$695/.test(text));
  await S.clickText("Guardar"); await sleep(4000);
  let { data: saved } = await admin.from("cards").select("session_type_id, package_id, extras:card_extras(extra_id)").eq("id", card.id).single();
  check("card saved: Smash Cake, the package and the decoration", saved.session_type_id === smash && saved.package_id === pkgId && JSON.stringify(saved.extras.map((e) => e.extra_id)) === JSON.stringify([extras[0].id]), JSON.stringify(saved));

  // Reopen: values are there, no suggestion (the type is set and the package too; makeup was removed on purpose → suggestion offers it again? It adds the extra back.)
  await S.go(`${APP}/tableros/${board.id}?tarjeta=${card.id}`, 8000);
  text = await S.text();
  check("reopened card keeps package and total $695", text.includes("$695") && (await S.evaluate(`document.querySelector("#card-package")?.textContent ?? ""`)).includes("12 fotos + libro 6x6"));

  // --- Gallery from the package ------------------------------------------------
  check("«Crear galería»", (await S.clickText("Crear galería")) === "ok");
  await sleep(8000);
  const { data: gallery } = await admin.from("galleries").select("id, included_count, products:gallery_products(kind, size_short, size_long, back_cover)").eq("card_id", card.id).single();
  const gp = (gallery?.products ?? []).map((p) => `${p.kind}:${p.size_short}x${p.size_long}`).sort();
  check("gallery: 12 included, book 6x6 + canvas 16x20 from the package (notes only say libro 6x6)", gallery?.included_count === 12 && JSON.stringify(gp) === JSON.stringify(["book:6x6", "canvas:16x20"]), JSON.stringify(gallery));

  // --- Archive what is in use, delete what is not -------------------------------------
  await S.go(`${APP}/ajustes/ofertas`, 8000);
  const remove = async (label) => {
    await S.clickLabel(`Quitar «${label}»`); await sleep(800);
    await S.evaluate(`(() => { const b = [...document.querySelectorAll('[role="alertdialog"] button')].find((x) => x.textContent.trim() === "Quitar"); b?.click(); return Boolean(b); })()`);
    await sleep(3000);
  };
  await remove("12 fotos + libro 6x6");
  const { data: archivedPkg } = await admin.from("packages").select("archived_at").eq("id", pkgId).maybeSingle();
  check("package in use is archived, not deleted", archivedPkg && archivedPkg.archived_at !== null);
  await remove("Niños y familia");
  const { count: ninosLeft } = await admin.from("session_types").select("id", { count: "exact", head: true }).eq("id", ninos);
  check("unused session type is deleted", ninosLeft === 0);
  await remove("Sesión Milk Bath");
  const { count: bathLeft } = await admin.from("extras").select("id", { count: "exact", head: true }).eq("id", extras[2].id);
  check("unused extra is deleted", bathLeft === 0);
  text = await S.text();
  check("deactivated package listed under «Desactivados (1)»", text.includes("Desactivados (1)") || text.includes("DESACTIVADOS (1)"));
  await S.go(`${APP}/tableros/${board.id}?tarjeta=${card.id}`, 8000);
  check("card keeps the archived package, marked", (await S.evaluate(`document.querySelector("#card-package")?.textContent ?? ""`)).includes("(desactivado)"));
  // Restore.
  await S.go(`${APP}/ajustes/ofertas`, 8000);
  await S.evaluate(`document.querySelectorAll("details").forEach((d) => { d.open = true; }); true`); await sleep(500);
  check("«Activar»", (await S.evaluate(`(() => { const b = [...document.querySelectorAll("button")].find((x) => (x.getAttribute("aria-label") ?? "").startsWith("Activar «")); if (!b) return "missing"; b.click(); return "ok"; })()`)) === "ok"); await sleep(3000);
  const { data: restored } = await admin.from("packages").select("archived_at").eq("id", pkgId).single();
  check("package offered again", restored.archived_at === null);

  // --- RLS --------------------------------------------------------------------------
  const helper = await makeUser("ayudante");
  await admin.from("studio_members").insert({ user_id: helper.id, studio_id: studio.id, role: "assistant", permissions: ["boards.view", "cards.edit"] });
  const H = await userClient(helper.email, helper.password);
  const { data: seen } = await H.from("packages").select("id");
  check("member sees the catalog", seen?.length === 1);
  const { error: insertErr } = await H.from("session_types").insert({ studio_id: studio.id, name: "Intruso" });
  check("member without settings.manage cannot add to the catalog", Boolean(insertErr), insertErr?.code);
  const { data: priceChange } = await H.from("packages").update({ price: 1 }).eq("id", pkgId).select("id");
  check("…nor change a price", (priceChange ?? []).length === 0);
  const { error: extraErr } = await H.from("card_extras").insert({ card_id: card.id, extra_id: extras[1].id, studio_id: studio.id });
  check("member with cards.edit can add an extra to a card", !extraErr, extraErr?.message);

  const other = await makeUser("otro");
  const otherStudio = await makeStudio(other, `Otro Estudio ${stamp}`);
  const O = await userClient(other.email, other.password);
  const [{ data: otherTypes }, { data: otherPkgs }, { data: otherExtras }, { data: otherCardExtras }] = await Promise.all([
    O.from("session_types").select("id"), O.from("packages").select("id"), O.from("extras").select("id"), O.from("card_extras").select("card_id"),
  ]);
  check("another studio sees none of it", [otherTypes, otherPkgs, otherExtras, otherCardExtras].every((rows) => (rows ?? []).length === 0));
  const { data: otherType } = await O.from("session_types").insert({ studio_id: otherStudio.id, name: "Boda" }).select("id").single();
  const { error: crossErr } = await admin.from("cards").update({ session_type_id: smash, package_id: pkgId }).eq("id", card.id).select("id");
  check("(control) same-studio package accepted", !crossErr, crossErr?.message);
  const { error: crossStudioErr } = await admin.from("cards").update({ session_type_id: otherType?.id, package_id: null }).eq("id", card.id);
  check("database refuses another studio's session type on a card", Boolean(crossStudioErr), crossStudioErr?.code);
  const { data: retratos } = await admin.from("session_types").insert({ studio_id: studio.id, name: "Retratos" }).select("id").single();
  const { error: mismatchErr } = await admin.from("cards").update({ session_type_id: retratos.id, package_id: pkgId }).eq("id", card.id);
  check("database refuses a package of another session type", Boolean(mismatchErr), mismatchErr?.code);
  const { error: noTypeErr } = await admin.from("cards").update({ session_type_id: null, package_id: pkgId }).eq("id", card.id);
  check("database refuses a package without session type", Boolean(noTypeErr), noTypeErr?.code);

  await admin.from("galleries").delete().eq("card_id", card.id);
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  for (const id of users) await admin.auth.admin.deleteUser(id);
  const { count } = await admin.from("studios").select("id", { count: "exact", head: true }).like("name", `%${stamp}`);
  console.log(`cleanup: users deleted, temp studios left: ${count}`);
  finish();
}
