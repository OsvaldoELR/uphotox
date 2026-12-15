// Agenda → «Importar» (v0.35.0): an .ics exported from Google Calendar comes
// in as blocks of the whole studio. The preview lists what has not ended
// (past, cancelled and Uphotox's own entries left out and counted; «free»
// events unticked); a weekly event comes as its occurrences minus the
// exception; whole days land at 00:00 in the studio zone; «Buscar hueco»
// stops offering the imported hours. The same calendar again, as the .zip
// Google downloads, adds only the new event (here as «Eventos»). A member
// without calendar.manage has no «Importar». Temporary studio.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateRawSync } from "node:zlib";
import { APP, admin, sleep, check, fail, finish, logs, browser, out, signInAs, waitFor } from "../lib/entorno.mjs";

const stamp = Date.now();
const users = [];
const ZONE = "America/New_York";
const makeUser = async (tag) => {
  const email = `delivered+importar-${tag}-${stamp}@resend.dev`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: `Pw-${stamp}-9x`, email_confirm: true, user_metadata: { full_name: `Prueba ${tag}` } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email };
};

const dayOf = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONE }).format(date);
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const offset = (day) => new Intl.DateTimeFormat("en-US", { timeZone: ZONE, timeZoneName: "longOffset" }).formatToParts(new Date(`${day}T12:00:00Z`)).find((p) => p.type === "timeZoneName").value.replace("GMT", "") || "+00:00";
const at = (day, time) => new Date(`${day}T${time}:00${offset(day)}`).toISOString();
const compact = (day) => day.replaceAll("-", "");
const today = dayOf(new Date());
let thursday = addDays(today, 3);
while (new Date(`${thursday}T00:00:00Z`).getUTCDay() !== 4) thursday = addDays(thursday, 1);
const friday = addDays(thursday, 1);
let tuesday = addDays(today, 1);
while (new Date(`${tuesday}T00:00:00Z`).getUTCDay() !== 2) tuesday = addDays(tuesday, 1);

const vevent = (...lines) => ["BEGIN:VEVENT", ...lines, "END:VEVENT"].join("\r\n");
const ics = (events) => ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Google Inc//Google Calendar 70.9054//EN", "X-WR-CALNAME:Lente Libre", "X-WR-TIMEZONE:America/New_York", ...events, "END:VCALENDAR"].join("\r\n");
const base = [
  vevent(`UID:boda-${stamp}@google.com`, `DTSTART;TZID=America/New_York:${compact(thursday)}T100000`, `DTEND;TZID=America/New_York:${compact(thursday)}T120000`, "SUMMARY:Sesión Smash Cake\\, Mateo", "LOCATION:Parque Tropical", "DESCRIPTION:Mamá: Ana<br>Pagado"),
  vevent(`UID:vacaciones-${stamp}@google.com`, `DTSTART;VALUE=DATE:${compact(friday)}`, `DTEND;VALUE=DATE:${compact(addDays(friday, 1))}`, "SUMMARY:Vacaciones"),
  vevent(`UID:clase-${stamp}@google.com`, `DTSTART;TZID=America/New_York:${compact(tuesday)}T180000`, `DTEND;TZID=America/New_York:${compact(tuesday)}T190000`, "RRULE:FREQ=WEEKLY;COUNT=3", `EXDATE;TZID=America/New_York:${compact(addDays(tuesday, 7))}T180000`, "SUMMARY:Clase de yoga"),
  vevent(`UID:pasado-${stamp}@google.com`, "DTSTART:20200101T150000Z", "DTEND:20200101T160000Z", "SUMMARY:Pasado"),
  vevent(`UID:cancelado-${stamp}@google.com`, "STATUS:CANCELLED", `DTSTART;TZID=America/New_York:${compact(thursday)}T150000`, `DTEND;TZID=America/New_York:${compact(thursday)}T160000`, "SUMMARY:Cancelado"),
  vevent(`UID:libre-${stamp}@google.com`, "TRANSP:TRANSPARENT", `DTSTART;TZID=America/New_York:${compact(thursday)}T140000`, `DTEND;TZID=America/New_York:${compact(thursday)}T150000`, "SUMMARY:Recordatorio libre"),
  vevent("UID:card-1@uphotox.com", `DTSTART;TZID=America/New_York:${compact(thursday)}T160000`, `DTEND;TZID=America/New_York:${compact(thursday)}T170000`, "SUMMARY:De Uphotox"),
];
const icsPath = join(out, `importar-${stamp}.ics`);
writeFileSync(icsPath, ics(base));

/** The .zip Google Calendar downloads: one .ics per calendar, deflated. */
const zipOf = (files) => {
  const locals = [];
  const centrals = [];
  let offsetBytes = 0;
  for (const { name, text } of files) {
    const nameBytes = Buffer.from(name);
    const raw = Buffer.from(text);
    const data = deflateRawSync(raw);
    const local = Buffer.alloc(30 + nameBytes.length + data.length);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(raw.length, 22); local.writeUInt16LE(nameBytes.length, 26);
    nameBytes.copy(local, 30); data.copy(local, 30 + nameBytes.length);
    const central = Buffer.alloc(46 + nameBytes.length);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(8, 10); central.writeUInt32LE(data.length, 20); central.writeUInt32LE(raw.length, 24); central.writeUInt16LE(nameBytes.length, 28); central.writeUInt32LE(offsetBytes, 42);
    nameBytes.copy(central, 46);
    locals.push(local); centrals.push(central); offsetBytes += local.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offsetBytes, 16);
  return Buffer.concat([...locals, directory, end]);
};
const zipPath = join(out, `importar-${stamp}.zip`);
writeFileSync(zipPath, zipOf([
  { name: "lentelibre@gmail.com.ics", text: ics([...base, vevent(`UID:nuevo-${stamp}@google.com`, `DTSTART;TZID=America/New_York:${compact(friday)}T090000`, `DTEND;TZID=America/New_York:${compact(friday)}T100000`, "SUMMARY:Reunión con la imprenta")]) },
]));

let S;
let M;
try {
  const owner = await makeUser("duena");
  const member = await makeUser("foto");
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Importar ${stamp}`, owner_id: owner.id, timezone: ZONE, modules: ["galleries", "crm", "catalog", "booking", "calendar"] }).select("id").single();
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  await admin.from("studio_members").insert({ user_id: member.id, studio_id: studio.id, role: "photographer", permissions: ["boards.view", "cards.create", "calendar.view"] });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  await admin.from("board_stages").insert({ studio_id: studio.id, board_id: board.id, name: "Agendado", position: 1024, notify_client: false });

  // 1. The preview.
  S = await browser("duena", { width: 1400 });
  await signInAs(S, owner.email);
  await S.go(`${APP}/agenda?vista=semana&dia=${thursday}`, 9000);
  check("«Importar» in the agenda", (await S.exact("Importar")) === "ok");
  await sleep(800);
  check("the dialog explains Google's export", (await S.evaluate(`document.querySelector("[data-import-dialog]")?.textContent ?? ""`)).includes("Importar y exportar"));
  check("file chosen", (await S.upload("[data-import-file]", icsPath)) === "ok");
  await waitFor(() => S.evaluate(`document.querySelectorAll("[data-import-row]").length > 0`), 10_000);
  const rows = await S.evaluate(`[...document.querySelectorAll("[data-import-row]")].map((r) => ({ text: r.textContent, on: r.querySelector('[role="checkbox"]').getAttribute("data-state") === "checked" }))`);
  const titles = rows.map((r) => r.text);
  check("preview: the session, the vacation, two yoga classes and the free one", rows.length === 5 && titles.some((t) => t.includes("Sesión Smash Cake, Mateo")) && titles.some((t) => t.includes("Vacaciones") && t.includes("Todo el día")) && titles.filter((t) => t.includes("Clase de yoga") && t.includes("se repite")).length === 2, JSON.stringify(titles));
  check("preview: the free one is not ticked, the rest are", rows.filter((r) => r.on).length === 4 && !rows.find((r) => r.text.includes("Recordatorio libre")).on);
  const skipped = await S.evaluate(`document.querySelector("[data-import-skipped]")?.textContent ?? ""`);
  check("preview: says what stays out", skipped.includes("1 ya pasado") && skipped.includes("1 cancelado") && skipped.includes("1 de Uphotox"), skipped);
  check("preview: «Bloqueos» chosen by default", (await S.evaluate(`document.querySelector('[data-import-kind="block"]').getAttribute("aria-pressed")`)) === "true");
  await S.shot("agenda-importar.png");

  // 2. Import.
  await S.click("[data-import-save]");
  await waitFor(async () => ((await admin.from("calendar_events").select("id", { count: "exact", head: true }).eq("studio_id", studio.id)).count ?? 0) >= 4, 15_000);
  await sleep(1500);
  const { data: saved } = await admin.from("calendar_events").select("kind, title, all_day, member_id, starts_at, ends_at, notes, import_uid").eq("studio_id", studio.id).order("starts_at");
  check("4 blocks of the whole studio, each with its UID", saved.length === 4 && saved.every((e) => e.kind === "block" && e.member_id === null && e.import_uid), JSON.stringify(saved));
  const session = saved.find((e) => e.title === "Sesión Smash Cake, Mateo");
  check("the session at 10:00–12:00 studio time, with its place and notes", session && new Date(session.starts_at).toISOString() === at(thursday, "10:00") && new Date(session.ends_at).toISOString() === at(thursday, "12:00") && session.notes === "Lugar: Parque Tropical\n\nMamá: Ana\nPagado", JSON.stringify(session));
  const vacation = saved.find((e) => e.title === "Vacaciones");
  check("the vacation: whole day, 00:00 to 00:00 in the studio zone", vacation?.all_day && new Date(vacation.starts_at).toISOString() === at(friday, "00:00") && new Date(vacation.ends_at).toISOString() === at(addDays(friday, 1), "00:00"), JSON.stringify(vacation));
  const yoga = saved.filter((e) => e.title === "Clase de yoga").map((e) => new Date(e.starts_at).toISOString());
  check("the weekly class: weeks 1 and 3 (week 2 was removed)", yoga.length === 2 && yoga[0] === at(tuesday, "18:00") && yoga[1] === at(addDays(tuesday, 14), "18:00"), JSON.stringify(yoga));
  check("the agenda shows them", (await S.evaluate(`[...document.querySelectorAll('[data-entry="block"]')].some((e) => e.textContent.includes("Sesión Smash Cake"))`)) === true);

  // 3. «Buscar hueco» skips the imported hours.
  await S.exact("Buscar hueco"); await sleep(4000);
  const slots = await S.evaluate(`[...document.querySelectorAll('[data-slot-day="${thursday}"] [data-slot]')].map((b) => b.dataset.slot)`);
  const days = await S.evaluate(`[...document.querySelectorAll("[data-slot-day]")].map((s) => s.dataset.slotDay)`);
  // A 60-minute session plus the 15-minute margin: 09:00 would reach 10:15.
  check("free slots: nothing from 09:00 to 11:30 on Thursday, 12:00 free", slots.length > 0 && ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30"].every((t) => !slots.includes(t)) && slots.includes("12:00"), JSON.stringify(slots));
  check("free slots: none on the imported vacation", !days.includes(friday), JSON.stringify(days));
  await S.key("Escape"); await sleep(600);

  // 4. The Google .zip again, with one new event, as «Eventos».
  await S.exact("Importar"); await sleep(800);
  await S.upload("[data-import-file]", zipPath);
  await waitFor(() => S.evaluate(`document.querySelectorAll("[data-import-row]").length > 0`), 10_000);
  check("the zip is read: 6 events", (await S.evaluate(`document.querySelectorAll("[data-import-row]").length`)) === 6);
  await S.click('[data-import-kind="event"]'); await sleep(300);
  await S.click("[data-import-save]");
  await waitFor(async () => ((await admin.from("calendar_events").select("id", { count: "exact", head: true }).eq("studio_id", studio.id)).count ?? 0) >= 5, 15_000);
  await sleep(1500);
  const toast = await S.evaluate(`[...document.querySelectorAll("[data-sonner-toast]")].map((t) => t.textContent).join(" | ")`);
  check("only the new one is added; the toast says the rest were there", toast.includes("1 evento añadido") && toast.includes("4 ya estaban"), toast);
  const { data: after } = await admin.from("calendar_events").select("kind, title").eq("studio_id", studio.id);
  check("no duplicates; the new one is an event", after.length === 5 && after.find((e) => e.title === "Reunión con la imprenta")?.kind === "event" && after.filter((e) => e.kind === "block").length === 4, JSON.stringify(after));

  // 5. A member without calendar.manage.
  M = await browser("foto", { width: 1400 });
  await signInAs(M, member.email);
  await M.go(`${APP}/agenda`, 9000);
  check("member without «Gestionar la agenda»: no «Importar»", (await M.evaluate(`[...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "Importar")`)) === false);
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
