// Agenda (module «calendar», step 3 of docs/plan-lanzamiento.md): the week
// shows the cards with a session date (length from the session type, colour
// per board), a day-only card as a whole-day entry and the closed hours
// hatched; «Nueva» creates a block for the whole studio and a session (a
// real card with its date); «Buscar hueco» skips the blocked day and opens
// «Nueva sesión» at the picked time; month and list views; a session opens
// its card. The private calendar link serves an .ics with the sessions and
// blocks, «Todo el estudio» / «Mis citas», and «Cambiar el enlace» kills the
// old one. A member with «Solo datos asignados» sees only their session,
// can block only themselves, and the database refuses a studio-wide block
// from them. Ajustes → Agenda saves the hours and a session type's length.
// The automation editor offers «Días antes de la sesión». With the module
// off: no menu item, /agenda not found, the link 404. Temporary studio
// (14 dec 2026).
import { APP, admin, userClient, sleep, check, fail, finish, logs, browser, pick, signInAs } from "../lib/entorno.mjs";

const stamp = Date.now();
const users = [];
const ZONE = "America/New_York";
const makeUser = async (tag) => {
  const email = `delivered+agenda-${tag}-${stamp}@resend.dev`;
  const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `Prueba ${tag}` } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email, password };
};
const signIn = async (B, email, password) => {
  await signInAs(B, email);
};
const notFound = (text) => { const t = text.toLowerCase(); return t.includes("404") || t.includes("no encontr") || t.includes("no existe"); };

// Days and instants in the studio's zone.
const dayOf = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONE }).format(date);
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const offset = (day) => new Intl.DateTimeFormat("en-US", { timeZone: ZONE, timeZoneName: "longOffset" }).formatToParts(new Date(`${day}T12:00:00Z`)).find((p) => p.type === "timeZoneName").value.replace("GMT", "") || "+00:00";
const at = (day, time) => new Date(`${day}T${time}:00${offset(day)}`).toISOString();
const today = dayOf(new Date());
let wednesday = addDays(today, 3);
while (new Date(`${wednesday}T00:00:00Z`).getUTCDay() !== 3) wednesday = addDays(wednesday, 1);
const thursday = addDays(wednesday, 1);
const friday = addDays(wednesday, 2);

let S;
let M;
try {
  const owner = await makeUser("duena");
  const member = await makeUser("foto");
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Agenda ${stamp}`, owner_id: owner.id, modules: ["galleries", "campaigns", "crm", "catalog", "booking", "calendar"] }).select("id").single();
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  await admin.from("studio_members").insert({ user_id: member.id, studio_id: studio.id, role: "photographer", permissions: ["boards.view", "cards.create", "cards.edit", "calendar.view"], only_assigned: true });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stages } = await admin.from("board_stages").insert([
    { studio_id: studio.id, board_id: board.id, name: "Agendado", position: 1024, notify_client: false },
    { studio_id: studio.id, board_id: board.id, name: "Entregado", position: 2048, notify_client: false },
  ]).select("id, name");
  const stage = stages.find((s) => s.name === "Agendado");
  const { data: type } = await admin.from("session_types").insert({ studio_id: studio.id, name: "Smash Cake", duration_minutes: 90 }).select("id").single();
  const { data: client } = await admin.from("clients").insert({ studio_id: studio.id, full_name: "Ana Pérez", phone: "+17865550101" }).select("id").single();
  const { data: cards, error: cardsError } = await admin.from("cards").insert([
    { studio_id: studio.id, board_id: board.id, stage_id: stage.id, client_id: client.id, title: "Mateo · Smash Cake", position: 1, session_at: at(wednesday, "10:00"), session_type_id: type.id },
    { studio_id: studio.id, board_id: board.id, stage_id: stage.id, title: "Sofía (sin hora)", position: 2, session_at: at(wednesday, "00:00") },
    { studio_id: studio.id, board_id: board.id, stage_id: stage.id, title: "Boda Luis", position: 3, session_at: at(thursday, "15:00"), assigned_to: member.id },
  ]).select("id, title");
  if (cardsError) throw cardsError;
  const mateo = cards.find((c) => c.title.startsWith("Mateo"));

  // 1. The week.
  S = await browser("duena", { width: 1400 });
  await signIn(S, owner.email, owner.password);
  check("sidebar has «Agenda»", (await S.evaluate(`[...document.querySelectorAll('[data-sidebar="menu-button"]')].some((b) => b.textContent.trim() === "Agenda")`)) === true);
  await S.go(`${APP}/agenda?vista=semana&dia=${wednesday}`, 9000);
  const sessions = await S.evaluate(`[...document.querySelectorAll('[data-entry="session"]')].map((e) => e.textContent.trim())`);
  check("week: the three sessions", sessions.length === 3 && sessions.some((t) => t.includes("Mateo")) && sessions.some((t) => t.includes("Boda Luis")), JSON.stringify(sessions));
  const mateoBox = await S.evaluate(`(() => { const e = document.querySelector('[data-day-column="${wednesday}"] [data-entry-id="${mateo.id}"]'); return e ? e.getBoundingClientRect().height : null; })()`);
  check("a Smash Cake lasts its 90 minutes (72 px)", mateoBox !== null && Math.abs(mateoBox - 70) <= 2, String(mateoBox));
  check("a day-only card is a whole-day entry", (await S.evaluate(`[...document.querySelectorAll('[data-day-column] [data-entry]')].every((e) => !e.textContent.includes("Sofía"))`)) === true && sessions.some((t) => t.includes("Sofía")));
  check("closed hours are hatched (Sunday all day)", (await S.evaluate(`(() => { const col = document.querySelector('[data-day-column]'); return [...col.children].some((c) => c.style.backgroundImage.includes("repeating-linear-gradient") && c.offsetHeight >= col.offsetHeight - 2); })()`)) === true);

  // 2. «Nueva» → a block for the whole studio on Friday.
  await S.exact("Nueva"); await sleep(1200);
  check("«Nueva» opens with Sesión, Bloqueo, Evento", (await S.evaluate(`[...document.querySelectorAll("[data-entry-dialog] [data-kind]")].map((b) => b.dataset.kind).join()`)) === "session,block,event");
  await S.click('[data-kind="block"]'); await sleep(500);
  await S.type("#agenda-title", "Vacaciones");
  await S.type("#agenda-from-day", friday); await sleep(200);
  await S.type("#agenda-to-day", friday);
  await S.exact("Crear bloqueo"); await sleep(3500);
  const { data: blocks } = await admin.from("calendar_events").select("kind, title, all_day, member_id, starts_at, ends_at").eq("studio_id", studio.id);
  check("block saved: whole day, whole studio, in the studio's zone", blocks?.length === 1 && blocks[0].all_day && blocks[0].member_id === null && new Date(blocks[0].starts_at).toISOString() === at(friday, "00:00") && new Date(blocks[0].ends_at).toISOString() === at(addDays(friday, 1), "00:00"), JSON.stringify(blocks));
  check("the block shows on the week", (await S.evaluate(`[...document.querySelectorAll('[data-entry="block"]')].some((e) => e.textContent.includes("Vacaciones"))`)) === true);

  // 3. Click Thursday 11:00 → a session (a card).
  const column = await S.evaluate(`(() => { const b = document.querySelector('[data-add-day="${thursday}"]'); b.scrollIntoView({ block: "center" }); return true; })()`);
  await sleep(400);
  const box = await S.evaluate(`(() => { const b = document.querySelector('[data-add-day="${thursday}"]').getBoundingClientRect(); return { x: b.x + b.width / 2, top: b.y }; })()`);
  // The grid starts at 08:00 and each hour is 48 px: 11:00 is 3 h down.
  const y = box.top + 3 * 48 + 10;
  for (const t of ["mouseMoved", "mousePressed", "mouseReleased"]) await S.send("Input.dispatchMouseEvent", { type: t, x: box.x, y, button: "left", clickCount: 1 });
  await sleep(1200);
  check("clicking the grid opens «Nueva» at that day and time", column && (await S.evaluate(`document.querySelector("#agenda-day")?.value`)) === thursday && (await S.evaluate(`document.querySelector("#agenda-time")?.value`)) === "11:00", `${await S.evaluate(`document.querySelector("#agenda-day")?.value`)} ${await S.evaluate(`document.querySelector("#agenda-time")?.value`)}`);
  await S.type("#agenda-client", "Laura Gómez");
  await S.type("#agenda-phone", "+17865550199");
  await S.type("#agenda-title", "Newborn de Leo");
  await S.exact("Crear sesión"); await sleep(4000);
  const { data: leo } = await admin.from("cards").select("id, session_at, stage_id, board_id, client:clients(full_name)").eq("studio_id", studio.id).eq("title", "Newborn de Leo").maybeSingle();
  check("session created as a card with its date and client", leo && new Date(leo.session_at).toISOString() === at(thursday, "11:00") && leo.stage_id === stage.id && leo.client?.full_name === "Laura Gómez", JSON.stringify(leo));
  await S.evaluate(`window.scrollTo(0, 0); true`); await sleep(300);
  await S.shot("agenda-semana.png");
  check("…and it is on the agenda", (await S.evaluate(`[...document.querySelectorAll('[data-entry="session"]')].some((e) => e.textContent.includes("Newborn de Leo"))`)) === true);

  // 3b. The same client again: chosen from the ones the studio has, not
  // created twice (typed without the accent; by phone too).
  await S.click(`[data-add-day="${wednesday}"]`); await sleep(1000);
  if (!(await S.evaluate(`Boolean(document.querySelector("#agenda-client"))`))) { await S.press("Nueva"); await sleep(1000); }
  await S.type("#agenda-client", "786 555 0199"); await sleep(2500);
  check("typing their phone finds the client", (await S.evaluate(`document.querySelector("[data-client-matches]")?.textContent ?? ""`)).includes("Laura Gómez"));
  await S.type("#agenda-client", "gomez"); await sleep(2500);
  await S.shot("agenda-cliente.png");
  check("…and so does the name without its accent", (await S.press("Laura Gómez", `document.querySelector("[data-client-matches]")`)) === "ok");
  await sleep(500);
  check("the chosen client: no phone or email to fill in", (await S.evaluate(`Boolean(document.querySelector("[data-client-selected]")) && !document.querySelector("#agenda-phone")`)) === true);
  await S.type("#agenda-title", "Segunda de Laura");
  await S.type("#agenda-day", addDays(wednesday, 21));
  await S.type("#agenda-time", "16:00");
  await S.exact("Crear sesión"); await sleep(4000);
  const { data: lauras } = await admin.from("clients").select("id, cards(title)").eq("studio_id", studio.id).eq("full_name", "Laura Gómez");
  check("one Laura with both sessions, not two", lauras?.length === 1 && lauras[0].cards.length === 2, JSON.stringify(lauras));

  // 4. A session opens its card.
  await S.click(`[data-entry-id="${mateo.id}"]`); await sleep(1200);
  const open = await S.evaluate(`[...document.querySelectorAll("[data-entry-dialog] a")].find((a) => a.textContent.includes("Abrir la tarjeta"))?.getAttribute("href")`);
  check("a session shows its client and «Abrir la tarjeta»", open === `/tableros/${board.id}?tarjeta=${mateo.id}` && (await S.evaluate(`document.querySelector("[data-entry-dialog]").textContent`)).includes("Ana Pérez"), open);
  await S.key("Escape"); await sleep(600);

  // 5. «Buscar hueco»: Friday is blocked; a slot opens «Nueva sesión».
  await S.exact("Buscar hueco"); await sleep(4000);
  await S.shot("agenda-huecos.png");
  const slotDays = await S.evaluate(`[...document.querySelectorAll("[data-slot-day]")].map((s) => s.dataset.slotDay)`);
  check("free slots: none on the blocked Friday, some on Thursday", slotDays.length > 0 && !slotDays.includes(friday) && slotDays.includes(thursday), JSON.stringify(slotDays));
  const thursdaySlots = await S.evaluate(`[...document.querySelectorAll('[data-slot-day="${thursday}"] [data-slot]')].map((b) => b.dataset.slot)`);
  check("a 90-minute session cannot overlap Leo (11:00–12:00 + margin)", !thursdaySlots.includes("10:00") && !thursdaySlots.includes("11:30") && thursdaySlots.includes("12:30"), JSON.stringify(thursdaySlots));
  await S.click(`[data-slot-day="${thursday}"] [data-slot="12:30"]`); await sleep(1200);
  check("picking a slot opens «Nueva sesión» at that time", (await S.evaluate(`document.querySelector("#agenda-time")?.value`)) === "12:30" && (await S.evaluate(`document.querySelector("#agenda-day")?.value`)) === thursday);
  await S.key("Escape"); await sleep(600);

  // 6. Month and list.
  await S.go(`${APP}/agenda?vista=mes&dia=${wednesday}`, 8000);
  await S.shot("agenda-mes.png");
  check("month view with the sessions", (await S.evaluate(`!!document.querySelector('[data-agenda-grid="mes"]') && document.querySelectorAll('[data-agenda-grid="mes"] [data-entry]').length >= 4`)) === true);
  await S.go(`${APP}/agenda?vista=lista&dia=${wednesday}`, 8000);
  const list = await S.text();
  await S.shot("agenda-lista.png");
  check("list view, grouped by day", list.includes("Mateo · Smash Cake") && list.includes("10:00 – 11:30") && list.includes("Vacaciones"));

  // 7. The calendar link.
  await S.exact("Google Calendar"); await sleep(3500);
  const feedUrl = await S.evaluate(`document.querySelector("[data-feed-url]")?.value`);
  check("calendar link shown, with the Google button", feedUrl?.includes("/api/agenda/") && feedUrl.endsWith(".ics") && (await S.evaluate(`[...document.querySelectorAll("[data-calendar-link] a")].some((a) => a.href.startsWith("https://calendar.google.com/calendar/r?cid=webcal"))`)) === true, feedUrl);
  let ics = await (await fetch(feedUrl.replace(/^https?:\/\/[^/]+/, APP))).text();
  check("«Mis citas»: the studio's block, not others' sessions", ics.startsWith("BEGIN:VCALENDAR") && ics.includes("Bloqueado: Vacaciones") && !ics.includes("Boda Luis"), ics.slice(0, 120));
  await S.click('[data-scope="all"]'); await sleep(2500);
  ics = await (await fetch(feedUrl.replace(/^https?:\/\/[^/]+/, APP))).text();
  check("«Todo el estudio»: every session, with its client", ics.includes("SUMMARY:Mateo · Smash Cake · Ana Pérez") && ics.includes("Boda Luis") && ics.includes("DTSTART;VALUE=DATE:"), "");
  await S.exact("Cambiar el enlace"); await sleep(2500);
  const renewed = await S.evaluate(`document.querySelector("[data-feed-url]")?.value`);
  const old = await fetch(feedUrl.replace(/^https?:\/\/[^/]+/, APP));
  check("«Cambiar el enlace»: a new link, the old one 404", renewed !== feedUrl && old.status === 404, `${old.status}`);
  await S.key("Escape"); await sleep(500);

  // 8. Ajustes → Agenda.
  await S.go(`${APP}/ajustes/agenda`, 8000);
  await S.click("#open-6"); await sleep(400);
  await S.type("#agenda-bufferMinutes", "30");
  await S.exact("Guardar horario"); await sleep(3000);
  const { data: saved } = await admin.from("studios").select("calendar_hours, calendar_buffer_minutes").eq("id", studio.id).single();
  check("hours saved: Saturday closed, 30 min margin", Array.isArray(saved.calendar_hours) && saved.calendar_hours[6].length === 0 && saved.calendar_hours[1][0]?.from === "09:00" && saved.calendar_buffer_minutes === 30, JSON.stringify(saved));
  await S.evaluate(`document.querySelector("#type-${type.id}").focus(); true`);
  await S.type(`#type-${type.id}`, "120");
  await S.evaluate(`document.querySelector("#type-${type.id}").dispatchEvent(new FocusEvent("focusout", { bubbles: true })); true`); await sleep(2500);
  const toastText = await S.evaluate(`[...document.querySelectorAll("[data-sonner-toast]")].map((t) => t.textContent).join(" | ")`);
  check("a session type's length is saved on leaving the field", (await admin.from("session_types").select("duration_minutes").eq("id", type.id).single()).data.duration_minutes === 120, toastText);
  await S.go(`${APP}/ajustes`, 7000);
  check("Ajustes index lists Agenda with its status", (await S.text()).toLowerCase().includes("abierto 5 días · sesiones de 60 min"));

  // 9. The automation editor: «Días antes de la sesión».
  await S.go(`${APP}/campanas/nueva?plantilla=recordatorio-sesion`, 9000);
  await S.exact("Guardar"); await sleep(4000);
  const { data: reminder } = await admin.from("email_campaigns").select("trigger, subject").eq("studio_id", studio.id).eq("kind", "automation").maybeSingle();
  check("preset «Recordatorio de la sesión» saves the session trigger", reminder?.trigger?.type === "session" && reminder.trigger.daysBefore === 2 && reminder.subject === "Te esperamos el {fecha}", JSON.stringify(reminder));
  await S.go(`${APP}/campanas`, 8000);
  check("the automation list describes it", (await S.text()).toLowerCase().includes("2 días antes de la sesión"));

  // 10. A member who sees only what is assigned to them.
  M = await browser("foto", { width: 1400 });
  await signIn(M, member.email, member.password);
  await M.go(`${APP}/agenda?vista=semana&dia=${wednesday}`, 9000);
  const theirs = await M.evaluate(`[...document.querySelectorAll('[data-entry="session"]')].map((e) => e.textContent.trim())`);
  check("restricted member: only their own session", theirs.length === 1 && theirs[0].includes("Boda Luis"), JSON.stringify(theirs));
  check("restricted member: no «Buscar hueco» and no person filter", (await M.evaluate(`[...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Buscar hueco")`)) === false && (await M.evaluate(`!document.querySelector("#agenda-person")`)) === true);
  await M.exact("Nueva"); await sleep(1200);
  await M.click('[data-kind="block"]'); await sleep(500);
  const options = await M.evaluate(`document.querySelector("#agenda-who")?.textContent`);
  check("they can block only themselves", options?.includes("(tú)") && !options.includes("Todo el estudio"), options);
  await M.type("#agenda-title", "Médico");
  await M.exact("Crear bloqueo"); await sleep(3500);
  check("their own block is saved for them", (await admin.from("calendar_events").select("member_id").eq("studio_id", studio.id).eq("title", "Médico").maybeSingle()).data?.member_id === member.id);
  const as = await userClient(member.email, member.password);
  const refused = await as.from("calendar_events").insert({ studio_id: studio.id, kind: "block", title: "Cerrado", starts_at: at(friday, "09:00"), ends_at: at(friday, "10:00"), member_id: null });
  check("the database refuses them a studio-wide block", Boolean(refused.error));

  // 11. Module off.
  await admin.from("calendar_feeds").select("token").eq("user_id", owner.id).single();
  await admin.from("studios").update({ modules: ["galleries", "campaigns", "crm", "catalog", "booking"] }).eq("id", studio.id);
  await S.go(`${APP}/agenda`, 8000);
  check("module off: /agenda not found", notFound(await S.text()));
  check("module off: no «Agenda» in the menu", (await S.evaluate(`[...document.querySelectorAll('[data-sidebar="menu-button"]')].some((b) => b.textContent.trim() === "Agenda")`)) === false);
  const off = await fetch(renewed.replace(/^https?:\/\/[^/]+/, APP));
  check("module off: the calendar link 404", off.status === 404, `${off.status}`);
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close();
  M?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  const { data: left } = await admin.from("studios").select("id").like("name", `%${stamp}`);
  for (const row of left ?? []) await admin.from("studios").delete().eq("id", row.id);
  const { count } = await admin.from("studios").select("id", { count: "exact", head: true }).like("name", `%${stamp}`);
  console.log(`cleanup: users deleted, temp studios left: ${count}`);
  finish();
}
