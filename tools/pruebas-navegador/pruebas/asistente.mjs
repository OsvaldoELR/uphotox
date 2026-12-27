// «Ayuda», the help assistant (docs/plan-asistente.md, phase 1). Against
// servidor.mjs, whose fake Gemini streams a fixed answer and logs what it was
// asked (capturas/gemini.jsonl), so no AI is spent:
// - the floating bubble: a reminder for the screen, «Preguntar» opens the
//   chat, and opening it postpones the next reminder;
// - the owner opens «Ayuda» in the menu: suggestions for the screen, the
//   questions left; a question streams an answer whose app links work and
//   whose outside link is plain text, with «Llévame ahí» buttons;
// - what reaches Gemini: the whole manual as the fixed prompt, the studio's
//   set-up and screen as context, never its clients;
// - the run is logged (tokens, cache, cost), the conversation survives a
//   reload, «Llévame ahí» takes you to the screen and closes the panel;
// - caps: the month's (set by the platform) and the per-minute one;
// - module off: no «Ayuda», «Centro de ayuda» instead, the API says 404;
// - the public help center /ayuda and its topics (an unknown one → index);
// - platform panel: usage per month and the monthly cap, logged.
// With ASISTENTE_REAL=1 (an app without the fake Gemini) it asks one real
// question and only checks that a Spanish answer with a screen link arrives.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { APP, admin, browser, check, fail, finish, logs, out, signInAs, sleep, waitFor } from "../lib/entorno.mjs";

const REAL = process.env.ASISTENTE_REAL === "1";
const stamp = Date.now();
const users = [];
const geminiLog = join(out, "gemini.jsonl");
const makeUser = async (tag) => {
  const email = `delivered+ayuda-${tag}-${stamp}@resend.dev`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: `Pw-${Math.random().toString(36).slice(2)}-9x`, email_confirm: true, user_metadata: { full_name: `Prueba ${tag}` } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email };
};
const lastAsked = () => {
  if (!existsSync(geminiLog)) return null;
  const lines = readFileSync(geminiLog, "utf8").trim().split("\n");
  return JSON.parse(lines.at(-1));
};
const answers = (B) => B.evaluate(`[...document.querySelectorAll('[data-assistant-message="assistant"]')].map((m) => m.textContent)`);
const ask = async (B, question) => {
  await B.type("[data-assistant-input]", question);
  await sleep(200);
  return B.click("[data-assistant-send]");
};
const askedCount = () => (existsSync(geminiLog) ? readFileSync(geminiLog, "utf8").trim().split("\n").length : 0);

let S;
let P;
let V;
let studioId;
try {
  const owner = await makeUser("duena");
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Ayuda ${stamp}`, owner_id: owner.id }).select("id, modules, assistant_monthly_limit").single();
  studioId = studio.id;
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  check("a new studio has the assistant on, 100 questions a month", studio.modules.includes("assistant") && studio.assistant_monthly_limit === 100, JSON.stringify(studio));
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Agendado", position: 1024, notify_client: false });
  await admin.from("clients").insert({ studio_id: studio.id, full_name: `Cliente Secreto ${stamp}`, email: `delivered+ayuda-cliente-${stamp}@resend.dev` });
  await admin.from("booking_forms").insert({ studio_id: studio.id, slug: `ayuda-${stamp}`, enabled: false, board_id: board.id });

  S = await browser("duena", { width: 1280 });
  await signInAs(S, owner.email);
  await S.go(`${APP}/ajustes/formulario`, 9000);
  check("menu: «Ayuda» button", (await S.click("[data-assistant-open]")) === "ok");
  await sleep(1500);
  check("the panel opens", (await S.evaluate(`Boolean(document.querySelector("[data-assistant]"))`)) === true);

  // The floating bubble: a reminder now and then (forced here), «Preguntar»
  // opens the same chat, and it hides while the chat is open.
  if (!REAL) {
    await S.evaluate(`document.querySelector('[data-assistant] button[data-slot="sheet-close"], [data-assistant] button.absolute')?.click()`);
    await sleep(800);
    check("a floating help bubble on the screen", (await S.evaluate(`Boolean(document.querySelector("[data-help-bubble-open]"))`)) === true);
    await S.evaluate(`localStorage.setItem("uphotox:ayuda-globito", "ahora"); localStorage.removeItem("uphotox:ayuda-abierta")`);
    await S.go(`${APP}/ajustes/formulario`, 8000);
    const nudge = await waitFor(async () => (await S.evaluate(`document.querySelector("[data-help-nudge]")?.textContent`)) || null, 8000);
    check("the reminder appears, about this screen", Boolean(nudge?.includes("formulario")), nudge);
    await S.shot("asistente-00-burbuja.png");
    await S.evaluate(`[...document.querySelectorAll("[data-help-nudge] button")].find((b) => b.textContent.includes("Preguntar")).click()`);
    await sleep(1200);
    check("«Preguntar» opens the chat and the bubble steps aside", (await S.evaluate(`Boolean(document.querySelector("[data-assistant]")) && !document.querySelector("[data-help-bubble]")`)) === true);
    check("using it postpones the next reminder", Number(await S.evaluate(`localStorage.getItem("uphotox:ayuda-abierta")`)) > Date.now() - 60_000);
  }

  if (REAL) {
    await ask(S, "¿Cómo hago que mis clientes elijan día y hora al reservar?");
    const answer = await waitFor(async () => {
      const list = await answers(S);
      const done = await S.evaluate(`!document.querySelector("[data-assistant-send]")?.closest("form")?.querySelector("textarea")?.disabled`);
      return list.at(-1)?.length > 80 && done ? list.at(-1) : null;
    }, 60_000);
    console.log("ANSWER:", answer);
    check("real Gemini: a Spanish answer", Boolean(answer) && /formulario|reserva/i.test(answer ?? ""), (answer ?? "").slice(0, 300));
    check("real Gemini: a link to a screen", (await S.evaluate(`document.querySelectorAll('[data-assistant-messages] a[href^="/"]').length`)) > 0);
    const { data: run } = await admin.from("assistant_runs").select("*").eq("studio_id", studio.id).single();
    console.log("RUN:", JSON.stringify(run));
    check("real Gemini: run logged with tokens and cost", run?.succeeded === true && run.input_tokens > 10_000 && Number(run.cost) > 0, JSON.stringify(run));
  } else {
    // 1. Suggestions and the questions left.
    const suggestions = await S.evaluate(`[...document.querySelectorAll("[data-assistant-suggestion]")].map((b) => b.textContent)`);
    check("suggestions for the booking form screen", suggestions[0]?.includes("día y hora"), JSON.stringify(suggestions));
    check("«Quedan 100 preguntas este mes»", (await waitFor(async () => (await S.evaluate(`document.querySelector("[data-assistant-left]")?.textContent`))?.includes("100") || null)) === true);

    // 2. A question, streamed.
    const before = askedCount();
    await ask(S, "¿Cómo hago que mis clientes elijan hora?");
    const answer = await waitFor(async () => (await answers(S)).find((t) => t.includes("Esto no es un enlace")) ?? null);
    check("the answer arrives", Boolean(answer?.includes("Reserva directa")), answer);
    check("app links are links", (await S.evaluate(`[...document.querySelectorAll('[data-assistant-messages] a')].some((a) => a.getAttribute("href") === "/ajustes/formulario")`)) === true);
    check("an outside link is plain text", (await S.evaluate(`document.querySelectorAll('[data-assistant-messages] a[href*="ejemplo"]').length`)) === 0 && answer.includes("fuera"));
    check("«Llévame ahí» buttons, once per screen", JSON.stringify(await S.evaluate(`[...document.querySelectorAll("[data-assistant-go]")].map((b) => b.dataset.assistantGo)`)) === JSON.stringify(["/ajustes/formulario", "/ajustes/agenda"]));
    await S.shot("asistente-01-respuesta.png");
    check("«Quedan 99 preguntas»", (await S.evaluate(`document.querySelector("[data-assistant-left]")?.textContent`))?.includes("99"));

    // 3. What Gemini was asked.
    const asked = lastAsked();
    check("one request to Gemini", askedCount() === before + 1);
    check("the fixed prompt carries the whole manual", asked?.instructions > 80_000, String(asked?.instructions));
    check("context: the studio, the screen, the form off", ["Estudio: Estudio Ayuda", "Pantalla en la que está: Ajustes → Formulario de reserva", "Formulario de reserva: apagado", "Primeros pasos sin hacer", "PREGUNTA DEL USUARIO\n¿Cómo hago que mis clientes elijan hora?"].every((s) => asked?.last?.includes(s)), asked?.last);
    check("no client data in the prompt", !asked?.last?.includes("Cliente Secreto"));
    const { data: run } = await admin.from("assistant_runs").select("*").eq("studio_id", studio.id).single();
    check("run logged: tokens, cache, cost, model", run?.succeeded && run.input_tokens === 30_000 && run.cached_tokens === 28_000 && run.output_tokens === 120 && Number(run.cost) > 0 && run.model === "fake-gemini" && run.user_id === owner.id, JSON.stringify(run));

    // 4. A follow-up carries the conversation.
    await ask(S, "¿Y si quiero que lo confirme yo?");
    await waitFor(async () => ((await answers(S)).length === 2 && askedCount() === before + 2) || null);
    await sleep(1500);
    check("follow-up: the earlier turns go along", lastAsked()?.turns === 3, String(lastAsked()?.turns));

    // 5. The conversation stays after a reload; «Llévame ahí» goes there.
    await S.go(`${APP}/tableros`, 7000);
    await S.click("[data-assistant-open]");
    await sleep(1500);
    check("after a reload the conversation is still there", (await answers(S)).length === 2);
    check("on another screen, the same buttons", (await S.click('[data-assistant-go="/ajustes/agenda"]')) === "ok");
    await sleep(5000);
    check("«Llévame ahí» opens the screen and closes the panel", (await S.evaluate("location.pathname")) === "/ajustes/agenda" && (await S.evaluate(`!document.querySelector("[data-assistant]")`)) === true);
    await S.click("[data-assistant-open]");
    await sleep(1000);
    await S.click("[data-assistant-restart]");
    await sleep(500);
    check("«Nueva conversación» empties it", (await answers(S)).length === 0 && (await S.evaluate(`document.querySelectorAll("[data-assistant-suggestion]").length`)) > 0);

    // 6. Caps.
    await admin.from("assistant_runs").insert(Array.from({ length: 5 }, () => ({ studio_id: studio.id, user_id: owner.id, model: "prueba" })));
    await ask(S, "Hola");
    check("per-minute cap", Boolean(await waitFor(async () => (await answers(S)).find((t) => t.includes("Demasiadas preguntas")) ?? null)));
    await admin.from("assistant_runs").delete().eq("studio_id", studio.id).eq("model", "prueba");
    await admin.from("studios").update({ assistant_monthly_limit: 2 }).eq("id", studio.id);
    const sent = askedCount();
    await ask(S, "Hola otra vez");
    check("monthly cap (set by the platform)", Boolean(await waitFor(async () => (await answers(S)).find((t) => t.includes("ya usó todas las preguntas")) ?? null)));
    check("no Gemini request over the cap", askedCount() === sent);
    check("the box closes for the month", (await S.evaluate(`document.querySelector("[data-assistant-input]")?.disabled`)) === true);
    const badType = await S.evaluate(`fetch("/api/assistant", { method: "POST", headers: { "content-type": "text/plain" }, body: "{}" }).then((r) => r.status)`);
    check("the API only takes JSON", badType === 415, String(badType));

    // 7. The platform panel.
    const platformAdmin = await makeUser("plataforma");
    await admin.from("platform_admins").insert({ user_id: platformAdmin.id });
    P = await browser("plataforma", { width: 1280 });
    await signInAs(P, platformAdmin.email);
    await P.go(`${APP}/admin/estudios/${studio.id}`, 9000);
    const adminText = (await P.text()).toUpperCase();
    check("admin: «Asistente de ayuda» with this month's questions", adminText.includes("ASISTENTE DE AYUDA") && (await P.evaluate(`document.querySelector("[data-assistant-usage] tbody tr td:nth-child(2)")?.textContent`)) === "2");
    await P.type("#assistant-limit", "250");
    await sleep(300);
    await P.evaluate(`document.querySelector("[data-assistant-limit-form] button[type=submit]").click()`);
    const limit = await waitFor(async () => (await admin.from("studios").select("assistant_monthly_limit").eq("id", studio.id).single()).data.assistant_monthly_limit === 250 || null);
    check("admin: the cap is saved", limit === true);
    const { data: audit } = await admin.from("platform_audit").select("action, detail").eq("studio_id", studio.id).eq("action", "assistant");
    check("admin: the change is logged", audit?.length === 1 && audit[0].detail.after.assistant_monthly_limit === 250, JSON.stringify(audit));
    await P.go(`${APP}/admin/estudios/${studio.id}`, 8000);
    check("admin: the log says it in words", (await P.text()).includes("Preguntas al asistente: 2 → 250 al mes"));
    await admin.from("platform_admins").delete().eq("user_id", platformAdmin.id);

    // 8. Module off.
    await admin.from("studios").update({ modules: studio.modules.filter((m) => m !== "assistant") }).eq("id", studio.id);
    await S.go(`${APP}/`, 8000);
    check("module off: no «Ayuda», «Centro de ayuda» instead", (await S.evaluate(`!document.querySelector("[data-assistant-open]") && [...document.querySelectorAll('[data-sidebar="menu-button"]')].some((b) => b.textContent.includes("Centro de ayuda"))`)) === true);
    const offStatus = await S.evaluate(`fetch("/api/assistant", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: "Hola" }) }).then((r) => r.status)`);
    check("module off: the API says 404", offStatus === 404, String(offStatus));

    // 9. The public help center, without a session.
    V = await browser("visitante", { width: 1280 });
    await V.go(`${APP}/ayuda`, 7000);
    const topics = readdirSync(join(import.meta.dirname, "../../../apps/app/content/manual")).filter((name) => name.endsWith(".md")).length;
    const listed = await V.evaluate(`document.querySelectorAll("[data-help-topic]").length`);
    check("/ayuda lists every topic", topics > 0 && listed === topics, `${listed} of ${topics}`);
    await V.go(`${APP}/ayuda/formulario-de-reserva`, 7000);
    const article = await V.evaluate(`document.querySelector('[data-help-article="formulario-de-reserva"]')?.textContent ?? ""`);
    await V.shot("asistente-02-centro-de-ayuda.png");
    check("a topic page with its text", article.includes("Formulario de reserva") && article.length > 3000, article.slice(0, 200));
    check("its links go to the app's screens", (await V.evaluate(`[...document.querySelectorAll("[data-help-article] a")].some((a) => a.href.endsWith("/ajustes/formulario"))`)) === true);
    await V.go(`${APP}/ayuda/no-existe`, 6000);
    check("an unknown topic goes to the index", (await V.evaluate("location.pathname")) === "/ayuda");
  }
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close();
  P?.close();
  V?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  if (studioId) await admin.from("studios").delete().eq("id", studioId);
  const { count } = await admin.from("studios").select("id", { count: "exact", head: true }).like("name", `%${stamp}`);
  console.log(`cleanup: users deleted, temp studios left: ${count}`);
  finish();
}
