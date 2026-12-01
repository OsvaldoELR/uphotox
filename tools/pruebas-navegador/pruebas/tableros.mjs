// Boards end to end: create a board from the session template; add,
// configure and delete a stage; add a client card (the client gets the stage
// email); move it with «Mover a…» and by dragging; a teammate moves it (the
// owner gets «tarjeta movida»); edit the card, see its history, delete it
// (the client stays); the phone view (one stage at a time, «Mover a…»);
// rename and delete the board. Temporary studio (30 nov 2026).
import { APP, admin, sleep, waitFor, check, fail, finish, logs, browser } from "../lib/entorno.mjs";

const stamp = Date.now();
const users = [];
const makeUser = async (tag) => {
  const email = `delivered+tableros-${tag}-${stamp}@resend.dev`;
  const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `Prueba ${tag}` } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email, password };
};
const signIn = async (B, user) => {
  await B.go(`${APP}/sign-in`, 8000);
  await B.type("#email", user.email); await B.type("#password", user.password);
  await B.evaluate(`document.querySelector("form").requestSubmit(); true`); await sleep(7000);
};
const column = (name) => `document.querySelector('section[aria-label="${name}"]')`;
const dialog = `document.querySelector('[role="dialog"]')`;
const alert = `document.querySelector('[role="alertdialog"]')`;
/** Opens a Radix dropdown (pointer events) and picks the item with that text. */
const menu = async (B, trigger, item) => {
  if ((await B.clickAt(trigger)) !== "ok") return "no trigger";
  await sleep(700);
  return B.clickAt(`[...document.querySelectorAll('[role="menuitem"]')].find((m) => m.textContent.trim().includes(${JSON.stringify(item)}))`);
};

let S; let T; let M;
try {
  const owner = await makeUser("duena");
  const mate = await makeUser("fotografa");
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Tableros ${stamp}`, owner_id: owner.id }).select("id").single();
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  await admin.from("studio_members").insert({ user_id: mate.id, studio_id: studio.id, role: "photographer", permissions: ["boards.view", "cards.move"] });

  S = await browser("owner");
  await signIn(S, owner);

  // 1. New board from the session template.
  await S.go(`${APP}/tableros`, 8000);
  check("«Nuevo tablero»", (await S.press("Nuevo tablero")) === "ok"); await sleep(1000);
  await S.type("#board-name", `Sesiones ${stamp}`);
  await S.exact("Crear tablero", dialog); await sleep(7000);
  const { data: board } = await admin.from("boards").select("id").eq("studio_id", studio.id).eq("name", `Sesiones ${stamp}`).maybeSingle();
  check("board created", Boolean(board));
  check("opens the new board", (await S.path()) === `/tableros/${board?.id}`, await S.path());
  const stagesNow = async () => (await admin.from("board_stages").select("id, name, notify_client, client_message").eq("board_id", board.id).order("position")).data;
  const initial = await stagesNow();
  check("template stages, in order, notifying the client", initial.map((s) => s.name).join(" → ") === "Agendado → Sesión realizada → Enviadas para escoger → Escogidas → En edición → Editadas → Entregadas" && initial.every((s) => s.notify_client), initial.map((s) => s.name).join(" → "));
  const stageId = (name) => initial.find((s) => s.name === name).id;

  // 2. A new stage, configured, then deleted.
  check("«Nueva etapa»", (await S.press("Nueva etapa")) === "ok"); await sleep(600);
  await S.type('[aria-label="Nombre de la etapa"]', "Álbum impreso");
  await S.evaluate(`document.querySelector('[aria-label="Nombre de la etapa"]').form.requestSubmit(); true`); await sleep(3500);
  const added = (await stagesNow()).at(-1);
  check("stage added at the end", added?.name === "Álbum impreso", added?.name);
  check("its column shows", (await S.evaluate(`Boolean(${column("Álbum impreso")})`)) === true);
  check("«Configurar Agendado»", (await S.clickLabel("Configurar Agendado")) === "ok"); await sleep(1000);
  await S.type("#stage-message", `Ya tienes fecha ${stamp}`);
  await S.exact("Guardar", dialog); await sleep(3500);
  check("stage message saved", (await stagesNow()).find((s) => s.name === "Agendado").client_message === `Ya tienes fecha ${stamp}`);
  check("«Configurar Álbum impreso»", (await S.clickLabel("Configurar Álbum impreso")) === "ok"); await sleep(1000);
  await S.exact("Eliminar etapa", dialog); await sleep(800);
  await S.exact("Eliminar", alert); await sleep(3500);
  check("empty stage deleted", !(await stagesNow()).some((s) => s.name === "Álbum impreso"));

  // 3. A client card in «Agendado»: the client gets the stage email.
  const clientEmail = `delivered+tableros-cliente-${stamp}@resend.dev`;
  const title = `Lucía · Smash Cake ${stamp}`;
  check("«Añadir cliente» in Agendado", (await S.press("Añadir cliente", column("Agendado"))) === "ok"); await sleep(600);
  await S.type('section[aria-label="Agendado"] input[name="clientName"]', "Lucía Prueba");
  await S.type('section[aria-label="Agendado"] input[name="clientEmail"]', clientEmail);
  await S.type('section[aria-label="Agendado"] input[name="title"]', title);
  await S.evaluate(`document.querySelector('section[aria-label="Agendado"] input[name="clientName"]').form.requestSubmit(); true`);
  const card = await waitFor(async () => (await admin.from("cards").select("id, stage_id, client_id").eq("board_id", board.id).eq("title", title).maybeSingle()).data);
  check("card created in Agendado with its client", card?.stage_id === stageId("Agendado") && Boolean(card?.client_id));
  const emailed = (stage) => waitFor(async () => (await admin.from("card_events").select("detail").eq("card_id", card.id).eq("kind", "email_sent").eq("to_stage_id", stageId(stage))).data?.map((e) => e.detail).join(" | "));
  check("client emailed on entering Agendado", (await emailed("Agendado"))?.includes(`Cliente ${clientEmail}`));
  await sleep(2000);
  check("card shown in its column", (await S.evaluate(`${column("Agendado")}?.innerText.includes(${JSON.stringify(title)})`)) === true);

  // 4. «Mover a…».
  check("«Mover a…» → Sesión realizada", (await menu(S, `document.querySelector('[aria-label="Mover ${title} a otra etapa"]')`, "Sesión realizada")) === "ok");
  check("moved", (await waitFor(async () => (await admin.from("cards").select("stage_id").eq("id", card.id).single()).data.stage_id === stageId("Sesión realizada"))) === true);
  check("client emailed again", (await emailed("Sesión realizada"))?.includes(`Cliente ${clientEmail}`));
  await sleep(1500);
  check("card now in that column", (await S.evaluate(`${column("Sesión realizada")}?.innerText.includes(${JSON.stringify(title)})`)) === true);

  // 5. Drag it with the mouse to the next column.
  const from = await S.evaluate(`(() => { const r = document.querySelector('[aria-label="Abrir ${title}"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  const to = await S.evaluate(`(() => { const r = ${column("Enviadas para escoger")}.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + 90 }; })()`);
  await S.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: from.x, y: from.y });
  await S.send("Input.dispatchMouseEvent", { type: "mousePressed", x: from.x, y: from.y, button: "left", clickCount: 1 });
  for (let i = 1; i <= 25; i++) { await S.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: from.x + ((to.x - from.x) * i) / 25, y: from.y + ((to.y - from.y) * i) / 25, button: "left", buttons: 1 }); await sleep(30); }
  await sleep(400);
  await S.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: to.x, y: to.y, button: "left", clickCount: 1 });
  check("dragged to «Enviadas para escoger»", (await waitFor(async () => (await admin.from("cards").select("stage_id").eq("id", card.id).single()).data.stage_id === stageId("Enviadas para escoger"))) === true);
  await S.shot("tableros-01.png");

  // 6. A teammate moves it: the owner gets «tarjeta movida».
  T = await browser("fotografa");
  await signIn(T, mate);
  await T.go(`${APP}/tableros/${board.id}`, 8000);
  check("teammate sees the board without «Nueva etapa»", (await T.evaluate(`Boolean(${column("Escogidas")}) && ![...document.querySelectorAll("button")].some((b) => b.textContent.includes("Nueva etapa"))`)) === true);
  check("teammate: «Mover a…» → Escogidas", (await menu(T, `document.querySelector('[aria-label="Mover ${title} a otra etapa"]')`, "Escogidas")) === "ok");
  check("owner emailed «tarjeta movida»", (await emailed("Escogidas"))?.includes(`Dueña ${owner.email}`));
  check("teammate cannot edit the card", (await T.evaluate(`(() => { document.querySelector('[aria-label="Abrir ${title}"]').click(); return true; })()`)) && (await sleep(1500), await T.evaluate(`![...(${dialog}?.querySelectorAll("button") ?? [])].some((b) => b.textContent.trim() === "Guardar")`)) === true);

  // 7. Edit, history, delete.
  await S.go(`${APP}/tableros/${board.id}?tarjeta=${card.id}`, 8000);
  await S.type("#card-notes", `Notas de prueba ${stamp}`);
  await S.exact("Guardar", dialog); await sleep(3500);
  check("notes saved", (await admin.from("cards").select("notes").eq("id", card.id).single()).data.notes === `Notas de prueba ${stamp}`);
  await S.go(`${APP}/tableros/${board.id}?tarjeta=${card.id}`, 8000);
  const history = await S.evaluate(`${dialog}?.innerText ?? ""`);
  check("history lists the moves", ["Sesión realizada", "Enviadas para escoger", "Escogidas"].every((s) => history.includes(s)), history.slice(-300).replace(/\s+/g, " "));
  await S.exact("Eliminar", dialog); await sleep(800);
  await S.exact("Eliminar", alert); await sleep(4000);
  check("card deleted", (await admin.from("cards").select("id").eq("id", card.id).maybeSingle()).data === null);
  check("client kept", (await admin.from("clients").select("id").eq("id", card.client_id).maybeSingle()).data !== null);

  // 8. Phone: one stage at a time, tabs, «Mover a…».
  const { data: phoneCard } = await admin.from("cards").insert({ studio_id: studio.id, board_id: board.id, stage_id: stageId("Escogidas"), title: `Móvil ${stamp}`, position: 1024 }).select("id").single();
  M = await browser("phone", { width: 390, height: 844, mobile: true, touch: true });
  await signIn(M, owner);
  await M.go(`${APP}/tableros/${board.id}`, 8000);
  const shown = await M.evaluate(`[...document.querySelectorAll("section[aria-label]")].filter((s) => s.offsetParent !== null && !s.getAttribute("aria-label").startsWith("Notifications")).map((s) => s.getAttribute("aria-label"))`);
  check("phone: one stage shown", shown.length === 1, JSON.stringify(shown));
  await M.evaluate(`[...document.querySelectorAll("button")].find((b) => b.textContent.includes("Escogidas"))?.click(); true`); await sleep(800);
  check("phone: tab shows Escogidas and its card", (await M.evaluate(`${column("Escogidas")}?.offsetParent !== null && ${column("Escogidas")}.innerText.includes("Móvil ${stamp}")`)) === true);
  check("phone: «Mover a…» → En edición", (await menu(M, `document.querySelector('[aria-label="Mover Móvil ${stamp} a otra etapa"]')`, "En edición")) === "ok");
  check("phone: moved", (await waitFor(async () => (await admin.from("cards").select("stage_id").eq("id", phoneCard.id).single()).data.stage_id === stageId("En edición"))) === true);
  check("phone: page does not scroll sideways", (await M.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")) === true);
  await M.shot("tableros-02-movil.png");

  // 9. Rename and delete the board.
  await S.go(`${APP}/tableros/${board.id}`, 8000);
  check("«Renombrar»", (await menu(S, `document.querySelector('[aria-label="Opciones del tablero"]')`, "Renombrar")) === "ok"); await sleep(800);
  await S.type("#board-rename", `Bodas ${stamp}`);
  await S.exact("Guardar", dialog); await sleep(3500);
  check("board renamed", (await admin.from("boards").select("name").eq("id", board.id).single()).data.name === `Bodas ${stamp}`);
  check("«Eliminar tablero»", (await menu(S, `document.querySelector('[aria-label="Opciones del tablero"]')`, "Eliminar tablero")) === "ok"); await sleep(800);
  await S.exact("Eliminar", alert); await sleep(6000);
  check("board deleted with its cards", (await admin.from("boards").select("id").eq("id", board.id).maybeSingle()).data === null && (await admin.from("cards").select("id", { count: "exact", head: true }).eq("board_id", board.id)).count === 0);
  check("back on the boards list", (await S.path()) === "/tableros", await S.path());
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close(); T?.close(); M?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  for (const id of users) await admin.auth.admin.deleteUser(id);
  const { count } = await admin.from("studios").select("id", { count: "exact", head: true }).like("name", `%${stamp}`);
  console.log(`cleanup: users deleted, temp studios left: ${count}`);
  finish();
}
