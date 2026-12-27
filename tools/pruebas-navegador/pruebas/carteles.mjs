// Panel notices («Carteles», CLAUDE.md «Platform panel»): a platform admin
// creates a poll in /admin/carteles, limited to a temporary studio (so real
// studios never see it). The owner sees it on the Panel, ticks two options
// and writes «Otra»: saved, and (locally, fake Resend) emailed to the Uphotox
// team. Answered, it is gone; the next card is the newest one still due
// (the seeded poll), «Ahora no» hides it and the seeded idea box comes
// next, whose answer is saved too. The admin sees the counts and the text,
// switches the test poll off and deletes it.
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
const makeUser = async (tag, name) => {
  const email = `delivered+carteles-${tag}-${stamp}@resend.dev`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: `Pw-${Math.random().toString(36).slice(2)}-9x`, email_confirm: true, user_metadata: { full_name: name } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email };
};
const title = `¿Qué te falta? ${stamp}`;
const card = (B) => B.evaluate(`(() => { const el = document.querySelector("[data-panel-notice]"); return el ? { id: Number(el.dataset.panelNotice), text: el.innerText } : null; })()`);

let P;
let O;
try {
  const owner = await makeUser("duena", "Rosa Prueba");
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Carteles ${stamp}`, owner_id: owner.id, billing_status: "comp" }).select("id").single();
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" });
  const answerOf = async (noticeId) => (await admin.from("platform_notice_answers").select("choices, text").eq("notice_id", noticeId).eq("user_id", owner.id).maybeSingle()).data;

  const platformAdmin = await makeUser("plataforma", "Osvaldo Prueba");
  await admin.from("platform_admins").insert({ user_id: platformAdmin.id });
  P = await browser("plataforma", { width: 1360 });
  await signInAs(P, platformAdmin.email);

  // 1. A poll only for the temporary studio.
  await P.go(`${APP}/admin/carteles`, 9000);
  check("menu: «Carteles» in the platform panel", (await P.text()).toUpperCase().includes("CARTELES"));
  check("the seeded poll and idea box are listed", (await P.evaluate(`document.querySelectorAll("[data-notice-row]").length`)) >= 2);
  await P.go(`${APP}/admin/carteles/nuevo`, 9000);
  await P.type("#notice-title", title);
  await P.type("#notice-options", "Cobrar depósitos\nWhatsApp automático\nContratos");
  await sleep(400);
  check("the preview shows the options", (await P.evaluate(`document.querySelectorAll("[data-notice-preview] [data-notice-option]").length`)) === 3);
  await P.shot("carteles-editor.png");
  await P.click("#notice-all"); await sleep(400);
  check("studio list when not for everyone", (await P.click(`#notice-studio-${studio.id}`)) === "ok");
  await P.click("#notice-enabled"); await sleep(300);
  await P.click("#notice-save");
  const notice = await waitFor(async () => (await admin.from("platform_notices").select("id, enabled, studio_ids, options").eq("title", title).maybeSingle()).data);
  check("saved: on, only that studio, three options", notice?.enabled === true && notice.studio_ids?.join() === String(studio.id) && notice.options.length === 3, JSON.stringify(notice));

  // 2. The owner answers it on the Panel.
  O = await browser("duena", { width: 1280 });
  await signInAs(O, owner.email);
  await O.go(`${APP}/`, 9000);
  const first = await card(O);
  check("the Panel shows the newest card: the test poll", first?.id === notice.id && first.text.includes("DE UPHOTOX"), JSON.stringify(first)?.slice(0, 120));
  await O.shot("carteles-panel.png");
  await O.click('[data-notice-option="Cobrar depósitos"]');
  await O.click('[data-notice-option="Contratos"]'); await sleep(300);
  await O.type("[data-notice-other]", "Inventario de vestuario");
  await O.click("[data-notice-send]");
  check("thanks", Boolean(await waitFor(async () => O.evaluate(`Boolean(document.querySelector("[data-panel-notice-thanks]"))`))));
  const answer = await answerOf(notice.id);
  check("answer saved: two options and «Otra»", answer?.choices?.sort().join("|") === "Cobrar depósitos|Contratos" && answer.text === "Inventario de vestuario", JSON.stringify(answer));
  if (local) check("the team gets the text by email", Boolean(await waitFor(async () => mails().find((m) => m.subject?.startsWith(`Idea de Estudio Carteles ${stamp}: Inventario`)), 8000)));

  // 3. Answered, it is gone; «Ahora no» puts the next one off.
  await O.go(`${APP}/`, 9000);
  const second = await card(O);
  const { data: seededPoll } = await admin.from("platform_notices").select("id").eq("kind", "poll").is("studio_ids", null).eq("enabled", true).order("id", { ascending: false }).limit(1).maybeSingle();
  check("the answered poll is gone; the seeded poll comes next", second?.id !== notice.id && (!seededPoll || second?.id === seededPoll.id), JSON.stringify(second)?.slice(0, 80));
  if (second) {
    await O.click("[data-notice-later]");
    check("«Ahora no» is remembered", Boolean(await waitFor(async () => (await admin.from("platform_notice_dismissals").select("dismissed_at").eq("notice_id", second.id).eq("user_id", owner.id).maybeSingle()).data)));
    await O.go(`${APP}/`, 9000);
    const third = await card(O);
    check("…and the next card is a different one", third?.id !== second.id, JSON.stringify(third)?.slice(0, 80));
    if (third?.text.includes("¿Echas de menos")) {
      await O.type("[data-notice-text]", "Recordatorio de pago");
      await O.click("[data-notice-send]");
      check("idea box answered", (await waitFor(async () => (await answerOf(third.id))?.text)) === "Recordatorio de pago");
    }
  }

  // 4. Results, off and delete.
  await P.go(`${APP}/admin/carteles/${notice.id}`, 9000);
  const results = await P.evaluate(`document.querySelector("[data-notice-results]")?.innerText ?? ""`);
  check("results: counts and the text", results.includes("Cobrar depósitos") && results.includes("Inventario de vestuario") && results.toUpperCase().includes("RESPUESTAS · 1"), results.slice(0, 160));
  await P.shot("carteles-resultados.png");
  await P.go(`${APP}/admin/carteles`, 9000);
  await P.click(`[data-notice-toggle="${notice.id}"]`);
  check("switched off from the list", Boolean(await waitFor(async () => (await admin.from("platform_notices").select("enabled").eq("id", notice.id).single()).data.enabled === false)));
  await P.go(`${APP}/admin/carteles/${notice.id}`, 9000);
  await P.press("Borrar"); await sleep(800);
  await P.press("Borrar", 'document.querySelector("[role=alertdialog]")');
  check("deleted, with its answers", Boolean(await waitFor(async () => !(await admin.from("platform_notices").select("id").eq("id", notice.id).maybeSingle()).data)) && !(await answerOf(notice.id)));
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  O?.close();
  P?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  await admin.from("platform_notices").delete().eq("title", title);
  for (const id of users) await admin.from("platform_admins").delete().eq("user_id", id);
  const { data: studios } = await admin.from("studios").select("id").like("name", `%${stamp}`);
  for (const s of studios ?? []) await admin.from("studios").delete().eq("id", s.id);
  for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  finish();
}
