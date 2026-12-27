// «Acompañamiento» (CLAUDE.md «Platform panel»): Uphotox's onboarding for new
// studios. A temporary studio on its first day shows up in
// /admin/acompanamiento; «El de hoy» sends it the day-0 welcome (one a day:
// a second click sends nothing); its button goes through /consejos/ir/<token>
// (counted) and «No quiero más consejos» stops them. Three days later, with
// «Primeros pasos» still pending, the tip it gets is the set-up call offer
// («stalled», GoHighLevel style). The owner books a 15-minute call in
// /llamada (the Uphotox team gets «Llamada agendada» with a copy and the .ics,
// the owner its confirmation) and cancels it; leaves an opinion in /opinion;
// and lengthening its trial from its page emails «Te regalamos N días más».
// A platform admin writes a tip, sends himself a test and deletes it.
// The booking and the opinion email the real Uphotox addresses, so those
// steps run only against localhost (fake Resend, servidor.mjs).
// Temporary studio, owner and platform admin (27 dec 2026).
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { APP, admin, sleep, waitFor, check, fail, finish, logs, browser, signInAs } from "../lib/entorno.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const mailbox = join(here, "..", "capturas", "correos.jsonl");
const local = /localhost|127\.0\.0\.1/.test(APP);
const stamp = Date.now();
const users = [];
const mails = () => (existsSync(mailbox) ? readFileSync(mailbox, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
const mailTo = (to, part) => mails().find((m) => [m.to].flat().includes(to) && m.subject?.includes(part));
const makeUser = async (tag, name) => {
  const email = `delivered+acomp-${tag}-${stamp}@resend.dev`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: `Pw-${Math.random().toString(36).slice(2)}-9x`, email_confirm: true, user_metadata: { full_name: name } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email };
};
const tipSubject = `Consejo de prueba ${stamp}`;

let P;
let O;
try {
  const owner = await makeUser("duena", "Marta Prueba");
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Acompañamiento ${stamp}`, owner_id: owner.id, modules: ["galleries", "crm", "campaigns", "catalog", "booking", "calendar"] }).select("id, tips_token").single();
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" });
  const sendsOf = async () => (await admin.from("platform_tip_sends").select("tip_id, token, status, clicked_at").eq("studio_id", studio.id).order("id")).data ?? [];

  const platformAdmin = await makeUser("plataforma", "Osvaldo Prueba");
  await admin.from("platform_admins").insert({ user_id: platformAdmin.id });
  P = await browser("plataforma", { width: 1360 });
  await signInAs(P, platformAdmin.email);

  // 1. The new studio in the panel, on its day 0.
  await P.go(`${APP}/admin/acompanamiento`, 9000);
  check("menu: «Acompañamiento» in the platform panel", (await P.text()).toUpperCase().includes("ACOMPAÑAMIENTO"));
  const row = await P.evaluate(`document.querySelector('[data-studio-row="${studio.id}"]')?.innerText ?? ""`);
  check("the new studio has its row, on day 0", row.includes(`Estudio Acompañamiento ${stamp}`) && row.toUpperCase().includes("DÍA 0"), row.slice(0, 120));
  check("its progress shows what is missing", row.toUpperCase().includes("OFERTAS") && row.toUpperCase().includes("FORMULARIO"));
  await P.shot("acompanamiento-panel.png");
  check("the seeded tips are listed", (await P.evaluate(`document.querySelectorAll("[data-tip-row]").length`)) >= 10);

  // 2. «El de hoy»: the welcome, once a day.
  check("«El de hoy» sends the tip of the day", (await P.click(`[data-send-now="${studio.id}"]`)) === "ok");
  const sent = await waitFor(async () => (await sendsOf()).find((s) => s.status === "sent"));
  const { data: welcome } = await admin.from("platform_tips").select("id, subject").eq("day", 0).order("id").limit(1).single();
  check("the day-0 welcome went", sent?.tip_id === welcome.id);
  const welcomeMail = await waitFor(async () => mailTo(owner.email, "Bienvenida a Uphotox, Marta"), 8000);
  check("email to the owner, from Osvaldo, replies to him", Boolean(welcomeMail) && welcomeMail.from.startsWith("Osvaldo de Uphotox") && [welcomeMail.replyTo].flat().includes("osvaldo@upgradixagency.com"), JSON.stringify(welcomeMail ?? {}).slice(0, 160));
  await sleep(1500);
  await P.click(`[data-send-now="${studio.id}"]`); await sleep(3000);
  check("a second one the same day sends nothing", (await sendsOf()).length === 1);

  // 3. Its button is counted and goes into the app.
  O = await browser("duena", { width: 1280 });
  await signInAs(O, owner.email);
  await O.go(`${APP}/consejos/ir/${sent.token}`, 8000);
  check("the button lands in the app (the Panel)", (await O.path()) === "/");
  check("the click is counted", Boolean(await waitFor(async () => (await sendsOf())[0]?.clicked_at)));

  // 4. «No quiero más consejos», then the platform admin resumes them.
  await O.go(`${APP}/consejos/baja/${studio.tips_token}`, 8000);
  check("opt-out page", (await O.click("#stop-tips")) === "ok");
  const stopped = await waitFor(async () => (await admin.from("studios").select("tips_stopped_at").eq("id", studio.id).single()).data.tips_stopped_at);
  check("tips stopped", Boolean(stopped));
  await P.go(`${APP}/admin/acompanamiento`, 9000);
  check("the panel says so", (await P.evaluate(`document.querySelector('[data-studio-row="${studio.id}"]')?.innerText ?? ""`)).toUpperCase().includes("CONSEJOS PARADOS"));
  await P.click(`[data-tips-switch="${studio.id}"]`);
  check("resumed from the panel", Boolean(await waitFor(async () => (await admin.from("studios").select("tips_stopped_at").eq("id", studio.id).single()).data.tips_stopped_at === null)));

  // 5. Three days later, «Primeros pasos» still pending: the call offer.
  await admin.from("platform_tip_sends").delete().eq("studio_id", studio.id);
  await admin.from("studios").update({ created_at: new Date(Date.now() - 3 * 86_400_000).toISOString() }).eq("id", studio.id);
  await P.go(`${APP}/admin/acompanamiento`, 9000);
  await P.click(`[data-send-now="${studio.id}"]`);
  const stalled = await waitFor(async () => (await sendsOf()).find((s) => s.status === "sent"));
  const { data: callTip } = await admin.from("platform_tips").select("id").eq("condition", "stalled").order("id").limit(1).single();
  check("a stalled studio gets the set-up call offer first", stalled?.tip_id === callTip.id);
  check("«Marta, ¿lo dejamos listo juntos?»", Boolean(await waitFor(async () => mailTo(owner.email, "Marta, ¿lo dejamos listo juntos?"), 8000)));

  // 6. A tip written in the panel, tested and deleted.
  await P.go(`${APP}/admin/acompanamiento/nuevo`, 8000);
  await P.type("#tip-subject", tipSubject);
  await P.type("#tip-body", "Hola {nombre}:\n\nEsto es una prueba de {estudio}.\n\nOsvaldo");
  await sleep(400);
  await P.shot("acompanamiento-editor.png");
  check("the preview fills the fields", (await P.evaluate(`document.querySelector("[data-tip-preview]")?.innerText ?? ""`)).includes("Esto es una prueba de Foto Ana"));
  await P.click("#tip-save");
  const tip = await waitFor(async () => (await admin.from("platform_tips").select("id, enabled").eq("subject", tipSubject).maybeSingle()).data);
  check("saved, switched off", Boolean(tip) && tip.enabled === false);
  await P.go(`${APP}/admin/acompanamiento/${tip.id}`, 8000);
  check("«Enviarme una prueba»", (await P.press("Enviarme una prueba")) === "ok");
  check("the test reaches the platform admin", Boolean(await waitFor(async () => mailTo(platformAdmin.email, `[Prueba] ${tipSubject}`), 8000)));
  await P.press("Borrar"); await sleep(800);
  await P.press("Borrar", 'document.querySelector("[role=alertdialog]")');
  check("deleted", Boolean(await waitFor(async () => !(await admin.from("platform_tips").select("id").eq("id", tip.id).maybeSingle()).data)));

  // 7. The 15-minute call (local only: it emails the Uphotox team).
  await O.go(`${APP}/llamada`, 9000);
  check("/llamada offers free times", (await O.evaluate(`document.querySelectorAll("[data-call-start]").length`)) > 0);
  await O.shot("acompanamiento-llamada.png");
  if (local) {
    await O.click("[data-call-start]"); await sleep(300);
    await O.type("#call-note", "Mis paquetes");
    await O.click("#call-book");
    const call = await waitFor(async () => (await admin.from("platform_calls").select("id, status, phone").eq("studio_id", studio.id).eq("status", "booked").maybeSingle()).data);
    check("call booked", Boolean(call));
    check("the page shows it", Boolean(await waitFor(async () => O.evaluate(`Boolean(document.querySelector("[data-call-booked]"))`))));
    const { data: settings } = await admin.from("platform_call_settings").select("notify_emails").single();
    const team = await waitFor(async () => mails().find((m) => m.subject?.startsWith(`Llamada agendada: Estudio Acompañamiento ${stamp}`)), 8000);
    check("the team gets «Llamada agendada» with the copy and the .ics", Boolean(team) && [team.to].flat()[0] === settings.notify_emails[0] && [team.cc].flat().includes(settings.notify_emails[1]) && team.attachments?.includes("llamada-uphotox.ics"), JSON.stringify(team ?? {}).slice(0, 200));
    check("the owner gets its confirmation", Boolean(await waitFor(async () => mailTo(owner.email, "Tu llamada con Osvaldo:"), 8000)));
    await P.go(`${APP}/admin/acompanamiento`, 9000);
    check("the panel lists the call", (await P.evaluate(`document.querySelector('[data-call-row="${call.id}"]')?.innerText ?? ""`)).includes("Mis paquetes"));
    await O.press("Cancelar la llamada");
    check("canceled", Boolean(await waitFor(async () => (await admin.from("platform_calls").select("status").eq("id", call.id).single()).data.status === "canceled")));
    check("the team hears it was canceled", Boolean(await waitFor(async () => mails().find((m) => m.subject?.startsWith(`Llamada cancelada: Estudio Acompañamiento ${stamp}`)), 8000)));

    // 8. The opinion.
    await O.go(`${APP}/opinion?de=prueba`, 8000);
    await O.click('[data-score="4"]');
    await O.type("#feedback-liked", "La galería");
    await O.type("#feedback-missing", "Cobrar depósitos");
    await O.click("#feedback-send");
    await O.shot("acompanamiento-opinion.png");
    check("thanks screen", Boolean(await waitFor(async () => O.evaluate(`Boolean(document.querySelector("[data-feedback-sent]"))`))));
    const { data: opinion } = await admin.from("platform_feedback").select("score, missing, source").eq("studio_id", studio.id).maybeSingle();
    check("opinion saved with where it came from", opinion?.score === 4 && opinion.missing === "Cobrar depósitos" && opinion.source === "prueba");
    check("the team gets it by email", Boolean(await waitFor(async () => mails().find((m) => m.subject === `Opinión de Estudio Acompañamiento ${stamp}: 4/5`), 8000)));
  }

  // 9. Courtesy days from the studio's page.
  const until = new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);
  await P.go(`${APP}/admin/estudios/${studio.id}`, 9000);
  await P.type("#trial-until", until); await sleep(300);
  check("«Cambiar la prueba» with «avisarle por correo»", (await P.press("Cambiar la prueba")) === "ok");
  const ends = await waitFor(async () => (await admin.from("studios").select("trial_ends_at").eq("id", studio.id).single()).data.trial_ends_at?.startsWith(until));
  check("trial lengthened", Boolean(ends));
  check("«Te regalamos N días más» to the owner", Boolean(await waitFor(async () => mailTo(owner.email, "Te regalamos"), 10000)));
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  O?.close();
  P?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  await admin.from("platform_tips").delete().eq("subject", tipSubject);
  for (const id of users) await admin.from("platform_admins").delete().eq("user_id", id);
  const { data: studios } = await admin.from("studios").select("id").like("name", `%${stamp}`);
  for (const s of studios ?? []) await admin.from("studios").delete().eq("id", s.id);
  for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  finish();
}
