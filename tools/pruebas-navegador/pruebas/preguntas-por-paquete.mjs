
import { APP, admin, sleep, waitFor, check, fail, finish, logs, browser, pick } from "../lib/entorno.mjs";

// Questions by package and deactivating catalog entries (29 nov 2026).
const stamp = Date.now();
const users = [];
const makeUser = async (tag) => {
  const email = `delivered+condicion-${tag}-${stamp}@resend.dev`;
  const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `Prueba ${tag}` } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email, password };
};
const makeStudio = async (owner, name, extra = {}) => {
  const { data: studio } = await admin.from("studios").insert({ name, owner_id: owner.id, ...extra }).select("id").single();
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  return studio;
};
const CONDITIONS = `Para reservar su turno debe abonar un depósito de $100, que se descuenta del costo total de la sesión.\n\n${"Si desea cancelar, debe hacerlo con 7 días de antelación. ".repeat(13)}`.trim();
const WHERE = "¿Estudio o exterior?";

let S; let C;
try {
  const owner = await makeUser("duena");
  const studio = await makeStudio(owner, `Estudio Condicion ${stamp}`, { whatsapp: "17865550000" });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stage } = await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Solicitud recibida", position: 1024, notify_client: false }).select("id").single();
  const { data: ninos } = await admin.from("session_types").insert({ studio_id: studio.id, name: "Niños y familia", position: 1 }).select("id").single();
  const { data: navidad } = await admin.from("session_types").insert({ studio_id: studio.id, name: "Navidad", position: 2 }).select("id").single();
  const pkg = async (type, name, price, photos) => (await admin.from("packages").insert({ studio_id: studio.id, session_type_id: type, name, price, photo_count: photos }).select("id").single()).data.id;
  const A = await pkg(ninos.id, "12 fotos digitales", 345, 12);
  const B = await pkg(ninos.id, "12 fotos en libro 6x6", 385, 12);
  const Cp = await pkg(ninos.id, "20 fotos digitales", 485, 20);
  await pkg(navidad.id, "Mini sesión navideña", 199, 5);
  const slug = `condicion-${stamp}`;
  const { data: form } = await admin.from("booking_forms").insert({ studio_id: studio.id, slug, enabled: true, board_id: board.id, stage_id: stage.id, title: "Agenda tu sesión" }).select("id").single();
  const qRow = async (label) => (await admin.from("booking_questions").select("id, session_type_id, kind, required, help, options, package_ids").eq("form_id", form.id).eq("label", label).maybeSingle()).data;

  // --- Owner: a question only with the 12-photo packages ------------------------------------
  S = await browser("owner");
  await S.go(`${APP}/sign-in`, 8000);
  await S.type("#email", owner.email); await S.type("#password", owner.password);
  await S.evaluate(`document.querySelector("form").requestSubmit(); true`); await sleep(7000);
  await S.go(`${APP}/ajustes/formulario`, 9000);
  check("Niños y familia list selected first", (await S.evaluate(`[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Niños y familia")?.className.includes("bg-signal") ?? false`)) === true);
  check("«Añadir pregunta»", (await S.press("Añadir pregunta")) === "ok"); await sleep(1200);
  check("dialog offers «¿Con qué paquetes?»", (await S.evaluate(`Boolean(document.querySelector("[data-package-picker]"))`)) === true);
  await S.type("#question-label", WHERE);
  console.log("  kind on screen:", await pick(S, "#question-kind", "Una opción de una lista"));
  await S.type("#question-options", "Estudio\nExterior");
  await S.click("#question-required");
  check("«Solo con algunos»", (await S.exact("Solo con algunos", `document.querySelector("[data-package-picker]")`)) === "ok"); await sleep(400);
  const listed = await S.evaluate(`[...document.querySelectorAll("[data-package-picker] label[for^=question-package-]")].map((l) => l.textContent.trim())`);
  check("picker lists the type's packages with prices", JSON.stringify(listed) === JSON.stringify(["12 fotos digitales · $345", "12 fotos en libro 6x6 · $385", "20 fotos digitales · $485"]), JSON.stringify(listed));
  // Nothing ticked: refused in the browser.
  await S.evaluate(`document.querySelector("#question-label").form.requestSubmit(); true`); await sleep(1500);
  check("none ticked → asks to tick one, nothing saved", (await S.text()).includes("Marca al menos un paquete") && !(await qRow(WHERE)));
  await S.click(`#question-package-${A}`); await S.click(`#question-package-${B}`); await sleep(300);
  await S.shot("cond-01-dialogo.png");
  await S.evaluate(`document.querySelector("#question-label").form.requestSubmit(); true`); await sleep(3500);
  let where = await qRow(WHERE);
  check("saved with its two packages", where?.kind === "choice" && where.required && JSON.stringify([...(where.package_ids ?? [])].sort((x, y) => x - y)) === JSON.stringify([A, B].sort((x, y) => x - y)), JSON.stringify(where));
  const only = await S.evaluate(`document.querySelector("[data-only-with]")?.textContent ?? null`);
  check("list row says «Solo con: …»", only?.includes("12 fotos digitales · $345") && only.includes("12 fotos en libro 6x6 · $385") && !only.includes("20 fotos"), only);
  await S.shot("cond-02-lista.png");
  // Reopen: the choice is kept.
  await S.click(`[aria-label="Editar «${WHERE}»"]`); await sleep(1200);
  const reopened = await S.evaluate(`({ some: document.querySelector('[data-package-picker] button[aria-pressed="true"]')?.textContent.trim(), ticked: [...document.querySelectorAll('[data-package-picker] button[role="checkbox"]')].map((b) => b.getAttribute("aria-checked")) })`);
  check("editing shows «Solo con algunos» and both ticks", reopened.some === "Solo con algunos" && JSON.stringify(reopened.ticked) === JSON.stringify(["true", "true", "false"]), JSON.stringify(reopened));
  await S.exact("Con todos", `document.querySelector("[data-package-picker]")`); await sleep(300);
  await S.evaluate(`document.querySelector("#question-label").form.requestSubmit(); true`); await sleep(3000);
  check("«Con todos» clears the condition", (await qRow(WHERE))?.package_ids === null);
  await S.click(`[aria-label="Editar «${WHERE}»"]`); await sleep(1200);
  await S.exact("Solo con algunos", `document.querySelector("[data-package-picker]")`); await sleep(300);
  await S.click(`#question-package-${A}`); await S.click(`#question-package-${B}`); await sleep(300);
  await S.evaluate(`document.querySelector("#question-label").form.requestSubmit(); true`); await sleep(3000);
  check("…and back to the two packages", ((await qRow(WHERE))?.package_ids ?? []).length === 2);

  // Common list: no package picker, and the long conditions save through the editor.
  check("«Para todas las sesiones» tab", (await S.exact("Para todas las sesiones")) === "ok"); await sleep(800);
  await S.press("Añadir pregunta"); await sleep(1200);
  check("common questions have no package picker", (await S.evaluate(`!document.querySelector("[data-package-picker]")`)) === true);
  await S.type("#question-label", "Acepto el depósito y la política de cancelación");
  console.log("  kind on screen:", await pick(S, "#question-kind", "Casilla de aceptación"));
  await S.type("#question-help", CONDITIONS);
  await S.evaluate(`document.querySelector("#question-label").form.requestSubmit(); true`); await sleep(3500);
  const consent = await qRow("Acepto el depósito y la política de cancelación");
  check(`conditions of ${CONDITIONS.length} characters saved from the editor`, CONDITIONS.length > 300 && consent?.help === CONDITIONS, consent ? `${consent.help?.length}` : "not saved");

  // A member cannot point a question at another studio's packages: the server keeps only the type's.
  const other = await makeUser("otra");
  const otherStudio = await makeStudio(other, `Otro Estudio ${stamp}`);
  const { data: otherType } = await admin.from("session_types").insert({ studio_id: otherStudio.id, name: "Boda" }).select("id").single();
  const { error: commonErr } = await admin.from("booking_questions").update({ package_ids: [A] }).eq("id", consent.id);
  check("database refuses packages on a common question", Boolean(commonErr), commonErr?.code);
  void otherType;

  // --- Deactivate a seasonal type and a package ---------------------------------------
  await S.go(`${APP}/ajustes/ofertas`, 8000);
  check("«Desactivar «Navidad»»", (await S.click('[aria-label="Desactivar «Navidad»"]')) === "ok");
  const off = await waitFor(async () => (await admin.from("session_types").select("archived_at").eq("id", navidad.id).single()).data.archived_at !== null);
  check("Navidad deactivated, not deleted", off === true);
  await sleep(2000);
  check("Navidad shown under «Desactivados», still editable", (await S.evaluate(`(() => { const box = document.querySelector("[data-off-types]"); return Boolean(box && box.querySelector('[data-session-panel="${navidad.id}"]') && box.querySelector('[aria-label="Editar «Navidad»"]') && box.querySelector('[aria-label="Activar «Navidad»"]')); })()`)) === true);
  check("its package still listed", (await S.evaluate(`document.querySelector('[data-session-panel="${navidad.id}"]').textContent.includes("Mini sesión navideña")`)) === true);
  await S.shot("cond-03-catalogo.png");
  check("«Desactivar «20 fotos digitales»»", (await S.click('[aria-label="Desactivar «20 fotos digitales»"]')) === "ok");
  check("package deactivated", (await waitFor(async () => (await admin.from("packages").select("archived_at").eq("id", Cp).single()).data.archived_at !== null)) === true);
  await sleep(2000);
  await S.go(`${APP}/ajustes/formulario`, 8000);
  check("form editor: «Navidad · desactivado» tab", (await S.evaluate(`[...document.querySelectorAll("button")].some((b) => b.textContent.replace(/\\s+/g, " ").trim() === "Navidad · desactivado")`)) === true);

  // --- Client --------------------------------------------------------------------------
  C = await browser("client", { width: 390, height: 844, mobile: true });
  await C.go(`${APP}/reservar/${slug}`, 9000);
  let text = await C.text();
  check("deactivated Navidad not offered", text.includes("Niños y familia") && !text.includes("Navidad"));
  await C.press("Niños y familia"); await C.exact("Continuar"); await sleep(1200);
  text = await C.text();
  check("deactivated package not offered", text.includes("12 fotos digitales") && !text.includes("20 fotos digitales"));
  // Reactivate the 20-photo package from Ajustes, then reload.
  await S.go(`${APP}/ajustes/ofertas`, 8000);
  check("«Activar «20 fotos digitales»»", (await S.click('[aria-label="Activar «20 fotos digitales»"]')) === "ok");
  check("package active again", (await waitFor(async () => (await admin.from("packages").select("archived_at").eq("id", Cp).single()).data.archived_at === null)) === true);
  await C.go(`${APP}/reservar/${slug}`, 8000);
  await C.press("Niños y familia"); await C.exact("Continuar"); await sleep(1200);
  await C.press("20 fotos digitales"); await C.exact("Continuar"); await sleep(1200);
  text = await C.text();
  check("20 photos: no «¿Estudio o exterior?»", !text.includes(WHERE) && text.includes("Acepto el depósito"), text.slice(0, 300));
  await C.exact("Atrás"); await sleep(1000);
  await C.press("12 fotos digitales"); await C.exact("Continuar"); await sleep(1200);
  text = await C.text();
  check("12 photos: «¿Estudio o exterior?» asked", text.includes(WHERE));
  await C.shot("cond-04-cliente.png");
  await C.click(`#q-${consent.id}`); await sleep(300);
  await C.exact("Continuar"); await sleep(800);
  check("required: can't skip it", (await C.text()).includes("Responde esta pregunta."));
  await C.press("Exterior"); await sleep(300);
  await C.exact("Continuar"); await sleep(1200);
  await C.type("#booking-name", "Ana Condición");
  await C.type("#booking-phone", "786 555 0142");
  await C.type("#booking-email", `delivered+condicion-ana-${stamp}@resend.dev`);
  await C.exact("Enviar reserva"); await sleep(6000);
  check("«¡Reserva recibida!»", (await C.text()).toUpperCase().includes("¡RESERVA RECIBIDA!"));
  const { data: card } = await admin.from("cards").select("package_id, notes").eq("studio_id", studio.id).eq("source", "form").maybeSingle();
  check("card: package and the answer in the notes", card?.package_id === A && card.notes.includes(`• ${WHERE}: Exterior`), card?.notes?.slice(0, 400));

  // Back from the 12 to the 20: the answer is not sent (server drops it).
  await C.go(`${APP}/reservar/${slug}`, 8000);
  await C.press("Niños y familia"); await C.exact("Continuar"); await sleep(1000);
  await C.press("12 fotos digitales"); await C.exact("Continuar"); await sleep(1000);
  await C.press("Estudio"); await C.click(`#q-${consent.id}`); await sleep(300);
  await C.exact("Atrás"); await sleep(800);
  await C.press("20 fotos digitales"); await C.exact("Continuar"); await sleep(1000);
  await C.exact("Continuar"); await sleep(1000);
  await C.type("#booking-name", "Luis Cambio");
  await C.type("#booking-phone", "786 555 0143");
  await C.type("#booking-email", `delivered+condicion-luis-${stamp}@resend.dev`);
  await C.exact("Enviar reserva"); await sleep(6000);
  const { data: card2 } = await admin.from("cards").select("package_id, notes").eq("studio_id", studio.id).eq("package_id", Cp).maybeSingle();
  check("changed to 20 photos: card without the hidden answer", Boolean(card2) && !card2.notes.includes(WHERE), card2?.notes?.slice(0, 400));

  // Navidad back for the season.
  await S.go(`${APP}/ajustes/ofertas`, 8000);
  check("«Activar «Navidad»»", (await S.click('[aria-label="Activar «Navidad»"]')) === "ok");
  check("Navidad active again", (await waitFor(async () => (await admin.from("session_types").select("archived_at").eq("id", navidad.id).single()).data.archived_at === null)) === true);
  await C.go(`${APP}/reservar/${slug}`, 8000);
  check("form offers Navidad again", (await C.text()).includes("Navidad"));
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close(); C?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  for (const id of users) await admin.auth.admin.deleteUser(id);
  const { count } = await admin.from("studios").select("id", { count: "exact", head: true }).like("name", `%${stamp}`);
  console.log(`cleanup: users deleted, temp studios left: ${count}`);
  finish();
}
