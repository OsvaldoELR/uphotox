// First-visit guides (lib/tours.ts, components/tour): the Panel's guide
// starts by itself the first time, walks every step to «Entendido» and is
// saved for the account (tours_seen); it does not start again, and «Guía»
// replays it. The board's guide starts on the board; the card's guide runs
// inside the card sheet, which stays open while it runs. On a phone, with
// the same account, the Panel's guide does not start again (saved per
// account, not per device); a second person on a phone gets the Panel guide
// with «El menú» on the menu button and without the sidebar search. The database refuses a row for someone
// else or an unknown id shape. Every other test turns the guides off
// (lib/entorno.mjs), so they never cover what those tests click. Also the v0.34.0 phone fixes: the agenda opens
// on «Lista», Ajustes → Agenda shows the whole time («AM/PM»), the board
// menu stays on the header row. Temporary studio (15 dec 2026).
import { APP, admin, userClient, sleep, waitFor, check, fail, finish, logs, browser, signInAs } from "../lib/entorno.mjs";

const stamp = Date.now();
const users = [];
const makeUser = async (tag) => {
  const email = `delivered+guias-${tag}-${stamp}@resend.dev`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: `Pw-${stamp}-9x`, email_confirm: true, user_metadata: { full_name: `Prueba ${tag}` } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email };
};

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const popover = `document.querySelector(".driver-popover")`;
const title = () => `(() => document.querySelector(".driver-popover-title")?.textContent.trim() ?? null)()`;
const progress = () => `(() => document.querySelector(".driver-popover-progress-text")?.textContent.trim() ?? null)()`;
/** Clicks «Siguiente» until the guide ends; returns the titles it showed. */
const walk = async (B, max = 15) => {
  const titles = [];
  for (let i = 0; i < max; i++) {
    const t = await B.evaluate(title());
    if (!t) break;
    titles.push(t);
    await B.evaluate(`document.querySelector(".driver-popover-next-btn")?.click(); true`);
    await sleep(900);
  }
  return titles;
};
const seen = async (userId) => (await admin.from("tours_seen").select("tour").eq("user_id", userId)).data.map((r) => r.tour).sort();

let S; let P; let Q;
try {
  const owner = await makeUser("duena");
  const mate = await makeUser("foto");
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Guías ${stamp}`, owner_id: owner.id }).select("id").single();
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  await admin.from("studio_members").insert({ user_id: mate.id, studio_id: studio.id, role: "photographer", permissions: ["boards.view", "cards.move", "calendar.view"] });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stages } = await admin.from("board_stages").insert([
    { studio_id: studio.id, board_id: board.id, name: "Agendado", position: 1024, notify_client: false },
    { studio_id: studio.id, board_id: board.id, name: "Entregado", position: 2048, notify_client: false },
  ]).select("id");
  const { data: client } = await admin.from("clients").insert({ studio_id: studio.id, full_name: "Ana Guía" }).select("id").single();
  const { data: card } = await admin.from("cards").insert({ studio_id: studio.id, board_id: board.id, stage_id: stages[0].id, client_id: client.id, title: "Ana · Smash Cake", position: 1024 }).select("id").single();

  // 0. A browser with guides off (every other test) gets none by itself.
  const R = await browser("robot");
  await signInAs(R, owner.email);
  await sleep(2500);
  check("guides off: no guide starts", (await R.evaluate(`Boolean(${popover})`)) === false);
  R.close();
  check("…and nothing is saved", (await seen(owner.id)).length === 0);

  // 1. The Panel's guide on a computer: starts by itself, every step, saved.
  S = await browser("duena", { width: 1280, height: 900, guides: true });
  await signInAs(S, owner.email);
  await sleep(1500);
  check("Panel: the guide starts by itself", (await S.evaluate(title())) === "Bienvenida a Uphotox", await S.evaluate(title()));
  check("Panel: progress «1 de N»", /^1 de \d+$/.test((await S.evaluate(progress())) ?? ""), await S.evaluate(progress()));
  const panelTitles = await walk(S);
  check("Panel: the sidebar, search, boards and «Ayuda» steps", ["El menú", "Buscar", "Tus tableros", "Ayuda"].every((t) => panelTitles.includes(t)), panelTitles.join(" | "));
  check("Panel: ends on the «Guía» button", panelTitles.at(-1) === "Esta guía, cuando quieras", panelTitles.at(-1));
  check("Panel: closed after «Entendido»", (await S.evaluate(`Boolean(${popover})`)) === false);
  await waitFor(async () => (await seen(owner.id)).includes("panel") || null, 10_000);
  check("Panel: saved for the account", (await seen(owner.id)).includes("panel"), (await seen(owner.id)).join(","));

  await S.go(`${APP}/`, 7000);
  check("Panel: does not start again", (await S.evaluate(`Boolean(${popover})`)) === false);
  check("«Guía» replays it", (await S.click('[data-tour="tour-button"]')) === "ok");
  await sleep(1200);
  check("…from the first step", (await S.evaluate(title())) === "Bienvenida a Uphotox");
  await S.evaluate(`document.querySelector(".driver-popover-close-btn")?.click(); true`);
  await sleep(800);
  check("the X closes it", (await S.evaluate(`Boolean(${popover})`)) === false);

  // 2. The board's guide, then the card's inside its sheet.
  await S.go(`${APP}/tableros/${board.id}`, 8000);
  check("Board: its guide starts", (await S.evaluate(title())) === "Las etapas", await S.evaluate(title()));
  const boardTitles = await walk(S);
  check("Board: add a client, the card, change stage, stage settings", ["Añadir un cliente", "La tarjeta", "Cambiar de etapa", "Configurar la etapa", "Más opciones"].every((t) => boardTitles.includes(t)), boardTitles.join(" | "));
  await S.go(`${APP}/tableros/${board.id}?tarjeta=${card.id}`, 8000);
  check("the board's guide waits while the card is open (already seen anyway)", (await S.evaluate(`document.querySelectorAll('[role="dialog"]:not(.driver-popover)').length`)) === 1);
  check("Card: its guide starts inside the sheet", (await S.evaluate(title())) === "La tarjeta por dentro", await S.evaluate(title()));
  await S.evaluate(`document.querySelector(".driver-popover-next-btn").click(); true`); await sleep(900);
  await S.evaluate(`document.querySelector(".driver-popover-next-btn").click(); true`); await sleep(900);
  await S.key("Escape"); await sleep(900);
  check("Card: Escape closes the guide, not the card", (await S.evaluate(`Boolean(${popover})`)) === false && (await S.evaluate(`Boolean(document.querySelector('[role="dialog"]'))`)) === true);
  // Saved in the background: give the request a moment.
  check("Card: saved", Boolean(await waitFor(async () => (await seen(owner.id)).includes("tarjeta") || null, 10_000)));
  check("Card: «Guía» in the sheet replays it", (await S.click('[data-tour="card-tour-button"]')) === "ok");
  await sleep(1200);
  const cardTitles = await walk(S);
  check("Card: stage, client, notes and history steps", ["Etapa", "El cliente", "Notas", "Historial"].every((t) => cardTitles.includes(t)), cardTitles.join(" | "));
  check("Card: the sheet is still open at the end", (await S.evaluate(`Boolean(document.querySelector('[role="dialog"]'))`)) === true);
  await S.shot("guias-tarjeta.png");

  // 2b. Marketing → Envíos: its own guide (it had none until v0.45.1).
  await S.go(`${APP}/campanas/envios`, 4000);
  check("Envíos: its guide starts", Boolean(await waitFor(async () => (await S.evaluate(title())) === "Envíos" || null, 15_000)), await S.evaluate(title()));
  const sendTitles = await walk(S);
  check("Envíos: templates and the list", ["Nuevo envío", "Tus envíos"].every((t) => sendTitles.includes(t)), sendTitles.join(" | "));
  await S.shot("guias-envios.png");

  // 3. Same account on a phone: the Panel guide was seen on the computer.
  P = await browser("duena-movil", { width: 390, height: 844, mobile: true, touch: true, guides: true, userAgent: IPHONE });
  await signInAs(P, owner.email);
  await sleep(2500);
  check("Phone, same account: no Panel guide (saved per account)", (await P.evaluate(`Boolean(${popover})`)) === false);
  await P.go(`${APP}/agenda`, 8000);
  check("Phone: the agenda opens on «Lista»", (await P.evaluate(`document.querySelector('[data-view="lista"]')?.getAttribute("aria-current")`)) === "page");
  check("Phone: the agenda guide starts", (await P.evaluate(title())) === "Tu agenda", await P.evaluate(title()));
  await P.shot("guias-agenda-movil.png");
  await walk(P);
  await P.go(`${APP}/ajustes/agenda`, 8000);
  const timeWidth = await P.evaluate(`document.querySelector('input[type="time"]')?.getBoundingClientRect().width ?? 0`);
  check("Phone: Ajustes → Agenda time fields wide enough for «10:00 AM»", timeWidth >= 130, String(timeWidth));
  await P.go(`${APP}/tableros/${board.id}`, 8000);
  const header = await P.evaluate(`(() => { const label = document.querySelector('[data-tour="email-status"]').getBoundingClientRect(); const menu = document.querySelector('[data-tour="board-menu"]').getBoundingClientRect(); return { label: Math.round(label.top), menu: Math.round(menu.top) }; })()`);
  check("Phone: the board menu stays on the header row", Math.abs(header.label - header.menu) < 12, JSON.stringify(header));

  // 4. A second person on a phone: the Panel guide fits the phone.
  Q = await browser("foto-movil", { width: 390, height: 844, mobile: true, touch: true, guides: true, userAgent: IPHONE });
  await signInAs(Q, mate.email);
  await sleep(1500);
  const phoneTitles = await walk(Q);
  check("Phone: «El menú» points at the menu button", phoneTitles.includes("El menú") && (await Q.evaluate(`Boolean(document.querySelector('[data-tour="menu-button"]'))`)), phoneTitles.join(" | "));
  check("Phone: no sidebar search step (hidden there)", !phoneTitles.includes("Buscar"), phoneTitles.join(" | "));
  check("Phone: saved for that person only", (await seen(mate.id)).join(",") === "panel", (await seen(mate.id)).join(","));

  // 5. The database: own rows only, known id shape.
  const db = await userClient(mate.email);
  const { error: other } = await db.from("tours_seen").insert({ user_id: owner.id, tour: "agenda" });
  check("database refuses a row for someone else", Boolean(other), other?.message);
  const { error: shape } = await db.from("tours_seen").insert({ user_id: mate.id, tour: "No Vale!" });
  check("database refuses an id with another shape", Boolean(shape), shape?.message);
  const { data: theirs } = await db.from("tours_seen").select("user_id, tour");
  check("each person reads only their own", theirs.every((row) => row.user_id === mate.id), JSON.stringify(theirs));
} catch (error) {
  fail();
  console.log(error);
} finally {
  for (const B of [S, P, Q]) B?.close();
  const { data: studios } = await admin.from("studios").select("id").like("name", `Estudio Guías ${stamp}`);
  for (const s of studios ?? []) await admin.from("studios").delete().eq("id", s.id);
  for (const id of users) await admin.auth.admin.deleteUser(id);
  if (logs.length) console.log("Browser errors:\n" + logs.join("\n"));
  finish();
}
