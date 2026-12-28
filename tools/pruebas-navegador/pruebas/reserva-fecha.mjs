// «Fecha y hora» in the booking form (step 4 of docs/plan-lanzamiento.md).
// Ajustes → Formulario offers «Sin fecha / Reserva directa / Solicitud».
// Direct: the client picks a free time of the studio's agenda, the card
// gets that session date and the time is no longer offered (session +
// buffer); a time taken meanwhile is refused (the action's check, and the
// database lock in submit_booking). A mini session type is offered only on
// its own date, in back-to-back turns. Request: the card's date is pending
// («por confirmar» on the board) until the studio confirms it. The studio's
// «Nueva reserva» email goes out (to the fake Resend of servidor.mjs).
// Ajustes → Agenda saves a type's mini-session dates. Temporary studio
// (15 dec 2026).
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { APP, admin, sleep, check, fail, finish, logs, browser, signInAs } from "../lib/entorno.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const mailbox = join(here, "..", "capturas", "correos.jsonl");
const stamp = Date.now();
const users = [];
const ZONE = "America/New_York";

const dayOf = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONE }).format(date);
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const offset = (day) => new Intl.DateTimeFormat("en-US", { timeZone: ZONE, timeZoneName: "longOffset" }).formatToParts(new Date(`${day}T12:00:00Z`)).find((p) => p.type === "timeZoneName").value.replace("GMT", "") || "+00:00";
const at = (day, time) => new Date(`${day}T${time}:00${offset(day)}`).toISOString();
const weekday = (from, wanted) => {
  let day = from;
  while (new Date(`${day}T00:00:00Z`).getUTCDay() !== wanted) day = addDays(day, 1);
  return day;
};
const today = dayOf(new Date());
const wednesday = weekday(addDays(today, 3), 3);
const thursday = addDays(wednesday, 1);
const friday = addDays(wednesday, 2);

const makeUser = async (tag) => {
  const email = `delivered+fecha-${tag}-${stamp}@resend.dev`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: `Pw-${Math.random().toString(36).slice(2)}-9x`, email_confirm: true, user_metadata: { full_name: `Prueba ${tag}` } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email };
};

/** Walks the client through: type → (date) → contact, then sends. */
const book = async (C, slug, { type, day, time, name, phone }) => {
  await C.go(`${APP}/reservar/${slug}`, 7000);
  await C.press(type); await C.exact("Continuar"); await sleep(3500);
  const offered = await C.evaluate(`[...document.querySelectorAll('[data-slot-day="${day}"] [data-slot]')].map((b) => b.dataset.slot)`);
  const days = await C.evaluate(`[...document.querySelectorAll("[data-slot-day]")].map((d) => d.dataset.slotDay)`);
  const picked = await C.click(`[data-slot-day="${day}"] [data-slot="${time}"]`);
  await sleep(300);
  await C.shot(`reserva-fecha-${type.split(" ")[0].toLowerCase()}.png`);
  await C.exact("Continuar"); await sleep(1000);
  await C.type("#booking-name", name);
  await C.type("#booking-phone", phone);
  await C.type("#booking-email", `delivered+fecha-${name.split(" ")[0].toLowerCase()}-${stamp}@resend.dev`);
  return { days, offered, picked };
};

let S; let C;
try {
  const owner = await makeUser("duena");
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Fecha ${stamp}`, owner_id: owner.id, whatsapp: "17865550000", modules: ["galleries", "campaigns", "crm", "catalog", "booking", "calendar"] }).select("id").single();
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stage } = await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Agendado", position: 1024, notify_client: false }).select("id").single();
  const { data: portrait } = await admin.from("session_types").insert({ studio_id: studio.id, name: "Retrato", position: 1, duration_minutes: 60 }).select("id").single();
  const { data: mini } = await admin.from("session_types").insert({ studio_id: studio.id, name: "Mini Navidad", position: 2, duration_minutes: 20, booking_dates: [{ day: thursday, from: "10:00", to: "11:00" }] }).select("id").single();
  const { data: mothers } = await admin.from("session_types").insert({ studio_id: studio.id, name: "Día de las Madres", position: 3, duration_minutes: 30 }).select("id").single();
  const slug = `fecha-${stamp}`;
  const { data: form } = await admin.from("booking_forms").insert({ studio_id: studio.id, slug, enabled: true, board_id: board.id, stage_id: stage.id, title: "Reserva", email_required: false, schedule_mode: "direct" }).select("id").single();

  // 1. Ajustes → Formulario: the three modes.
  S = await browser("duena", { width: 1280 });
  await signInAs(S, owner.email);
  await S.go(`${APP}/ajustes/formulario`, 9000);
  check("Ajustes → Formulario: «Fecha y hora» with three modes, direct chosen", (await S.evaluate(`["off", "direct", "request"].every((id) => document.querySelector("#schedule-" + id)) && document.querySelector("#schedule-direct").checked`)) === true);

  // 2. Direct booking: Wednesday 10:00.
  C = await browser("cliente", { width: 390, height: 844, mobile: true });
  const first = await book(C, slug, { type: "Retrato", day: wednesday, time: "10:00", name: "Ana Fecha", phone: "786 555 0101" });
  check("date step: free times from the studio hours (9:00–17:00 for one hour)", first.offered[0] === "09:00" && first.offered.at(-1) === "17:00" && first.picked === "ok", JSON.stringify(first.offered));
  await C.exact("Enviar reserva"); await sleep(6000);
  let text = await C.text();
  check("thanks: the time is booked", text.includes("queda reservada para el") && text.includes("10:00"), text.slice(0, 300));
  const { data: ana } = await admin.from("cards").select("id, session_at, session_pending, session_type_id").eq("studio_id", studio.id).eq("source", "form").order("id").limit(1).maybeSingle();
  check("card with that session date, confirmed", ana && new Date(ana.session_at).toISOString() === at(wednesday, "10:00") && ana.session_pending === false && ana.session_type_id === portrait.id, JSON.stringify(ana));

  // 2b. …and it is on the studio's agenda, at its time.
  await S.go(`${APP}/agenda?vista=semana&dia=${wednesday}`, 7000);
  const onAgenda = await S.evaluate(`document.querySelector('[data-entry-id="${ana.id}"]')?.textContent ?? ""`);
  check("agenda: the booking from the form is there at 10:00", onAgenda.includes("10:00"), onAgenda);

  // 3. The next client no longer sees it (60 min + 15 min buffer).
  await C.go(`${APP}/reservar/${slug}`, 7000);
  await C.press("Retrato"); await C.exact("Continuar"); await sleep(3500);
  const after = await C.evaluate(`[...document.querySelectorAll('[data-slot-day="${wednesday}"] [data-slot]')].map((b) => b.dataset.slot)`);
  // 9:00 too: it would end at 10:00 and its 15-minute buffer reaches 10:15.
  check("taken: 9:00 to 11:00 gone (buffer both sides), 11:30 first", after[0] === "11:30", JSON.stringify(after));

  // 4. A time taken while the client fills the form is refused.
  await C.click(`[data-slot-day="${wednesday}"] [data-slot="11:30"]`); await sleep(300);
  await C.exact("Continuar"); await sleep(800);
  await C.type("#booking-name", "Bea Tarde"); await C.type("#booking-phone", "786 555 0102");
  await admin.from("cards").insert({ studio_id: studio.id, board_id: board.id, stage_id: stage.id, title: "Otra reserva", position: 99, session_at: at(wednesday, "11:30") });
  await C.exact("Enviar reserva"); await sleep(5000);
  text = await C.text();
  check("taken meanwhile: «Esa hora se acaba de ocupar», back on the date step", text.includes("Esa hora se acaba de ocupar") && (await C.evaluate(`!!document.querySelector('[data-booking-step="date"]')`)) === true, text.slice(0, 200));
  const raced = await admin.rpc("submit_booking", { target_form_id: form.id, entry: { submission_id: crypto.randomUUID(), client_name: "Robot", phone: "7865550199", title: "Doble", session_type_id: portrait.id, session_at: at(wednesday, "10:30"), session_end: at(wednesday, "11:45") } });
  check("the database refuses an overlapping time too (P0003)", raced.error?.code === "P0003", JSON.stringify(raced.error));

  // 5. Mini session: only its date, back-to-back turns.
  const minis = await book(C, slug, { type: "Mini Navidad", day: thursday, time: "10:20", name: "Carla Mini", phone: "786 555 0103" });
  check("mini session: only its own date, 20-minute turns", JSON.stringify(minis.offered) === JSON.stringify(["10:00", "10:20", "10:40"]) && JSON.stringify(minis.days) === JSON.stringify([thursday]), JSON.stringify(minis));
  await C.exact("Enviar reserva"); await sleep(6000);
  await C.go(`${APP}/reservar/${slug}`, 7000);
  await C.press("Mini Navidad"); await C.exact("Continuar"); await sleep(3500);
  const miniAfter = await C.evaluate(`[...document.querySelectorAll('[data-slot-day="${thursday}"] [data-slot]')].map((b) => b.dataset.slot)`);
  check("after one turn is booked, the turns before and after stay (no buffer)", JSON.stringify(miniAfter) === JSON.stringify(["10:00", "10:40"]), JSON.stringify(miniAfter));

  // 6. Request mode: the date is pending until the studio confirms it.
  await S.go(`${APP}/ajustes/formulario`, 8000);
  await S.click("#schedule-request"); await sleep(300);
  await S.exact("Guardar"); await sleep(3000);
  check("owner switches to «Solicitud»", (await admin.from("booking_forms").select("schedule_mode").eq("id", form.id).single()).data.schedule_mode === "request");
  await book(C, slug, { type: "Retrato", day: friday, time: "15:00", name: "Dani Pide", phone: "786 555 0104" });
  await C.exact("Enviar reserva"); await sleep(6000);
  text = await C.text();
  check("thanks: the studio will confirm it", text.includes("Te confirmaremos") && text.includes("(por confirmar)"), text.slice(0, 300));
  const { data: dani } = await admin.from("cards").select("id, session_at, session_pending").eq("studio_id", studio.id).eq("session_at", at(friday, "15:00")).maybeSingle();
  check("card with the proposed date, pending", dani?.session_pending === true, JSON.stringify(dani));
  await S.go(`${APP}/agenda?vista=semana&dia=${friday}`, 7000);
  check("agenda: a proposed date is there too, dashed", (await S.evaluate(`document.querySelector('[data-entry-id="${dani.id}"]')?.className ?? ""`)).includes("border-dashed"), await S.evaluate(`document.querySelector('[data-entry-id="${dani.id}"]')?.className ?? "missing"`));
  await S.go(`${APP}/tableros/${board.id}?tarjeta=${dani.id}`, 9000);
  check("board: «por confirmar» on the card and in its sheet", (await S.evaluate(`!!document.querySelector("[data-session-pending]")`)) === true && (await S.text()).includes("El cliente propuso esta fecha"));
  await S.exact("Confirmar fecha"); await sleep(3000);
  check("«Confirmar fecha» confirms it", (await admin.from("cards").select("session_pending").eq("id", dani.id).single()).data.session_pending === false);

  // 7. The studio's «Nueva reserva» emails, caught by the fake Resend.
  const mails = existsSync(mailbox) ? readFileSync(mailbox, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
  const toOwner = mails.filter((m) => [m.to].flat().includes(owner.email) && m.subject?.startsWith("Nueva reserva"));
  check("«Nueva reserva» emails to the owner (fake Resend, nothing sent)", toOwner.length >= 3, `${toOwner.length}`);

  // 8. Ajustes → Agenda: mini-session dates for a type.
  await S.go(`${APP}/ajustes/agenda`, 8000);
  await S.click(`[data-mini-open="${mothers.id}"]`); await sleep(600);
  await S.type(`[data-mini-dates="${mothers.id}"] input[type="date"]`, addDays(today, 20));
  await S.evaluate(`[...document.querySelectorAll('[data-mini-dates="${mothers.id}"] button')].find((b) => b.textContent.includes("Guardar fechas")).click(); true`); await sleep(3000);
  const saved = (await admin.from("session_types").select("booking_dates").eq("id", mothers.id).single()).data.booking_dates;
  check("Ajustes → Agenda saves a type's mini-session dates", saved?.length === 1 && saved[0].day === addDays(today, 20) && saved[0].from === "10:00" && saved[0].to === "13:00", JSON.stringify(saved));
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close();
  C?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  const { data: left } = await admin.from("studios").select("id").like("name", `%${stamp}`);
  for (const row of left ?? []) await admin.from("studios").delete().eq("id", row.id);
  console.log(`cleanup: temp studios left: ${(await admin.from("studios").select("id", { count: "exact", head: true }).like("name", `%${stamp}`)).count}`);
  finish();
}
