// Marketing (docs/plan-crm.md): the owner turns the email channel on in
// Ajustes → Canales (refused without the postal address), sends a one-off
// campaign to the clients in «Entregado» (the count leaves out who has no
// email or unsubscribed; one real email to delivered+…@resend.dev), and
// switches on three automations: baby milestones by email (a child turns 6
// months in 7 days), a due date (a baby on the way in 45 days) by email plus
// a task, and a task-only one («Aviso al equipo»), which also covers the
// client without email. The daily job sends and creates each once (running
// it again does nothing). The tasks show on the Panel and in Marketing →
// Tareas. The client's unsubscribe page and the one-click link work, the
// client's timeline shows the campaign, and a member without
// «campaigns.manage» cannot read campaigns and lands on «Tareas».
// Temporary studio (6 dec 2026).
import { APP, admin, env, userClient, sleep, waitFor, check, fail, finish, logs, browser, pick, signInAs } from "../lib/entorno.mjs";

const stamp = Date.now();
const users = [];
const makeUser = async (tag) => {
  const email = `delivered+camp-${tag}-${stamp}@resend.dev`;
  const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `Prueba ${tag}` } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email, password };
};
const signIn = async (B, email, password) => {
  await signInAs(B, email);
};
const alert = `document.querySelector('[role="alertdialog"]')`;

const nyDay = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
const today = nyDay(new Date());
const [y, m, d] = today.split("-").map(Number);
const day = (offset) => new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10);
// 6 months old in 7 days.
const sixMonths = new Date(Date.UTC(y, m - 1, d + 7));
const birth = new Date(Date.UTC(sixMonths.getUTCFullYear(), sixMonths.getUTCMonth() - 6, sixMonths.getUTCDate())).toISOString().slice(0, 10);
const due = day(45);

const runCron = async () => {
  const response = await fetch(`${APP}/api/cron/campaigns`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } });
  return response.ok ? response.json() : { status: response.status };
};

let S;
try {
  const owner = await makeUser("duena");
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Campañas ${stamp}`, owner_id: owner.id }).select("id").single();
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const stages = (await admin.from("board_stages").insert([
    { board_id: board.id, studio_id: studio.id, name: "Agendado", position: 1024, notify_client: false },
    { board_id: board.id, studio_id: studio.id, name: "Entregado", position: 2048, notify_client: false },
  ]).select("id, name")).data;
  const stageId = (name) => stages.find((s) => s.name === name).id;
  const client = async (name, email, extra = {}) => (await admin.from("clients").insert({ studio_id: studio.id, full_name: name, email, ...extra }).select("id, email_token").single()).data;
  const ana = await client(`Ana Campaña ${stamp}`, `delivered+camp-ana-${stamp}@resend.dev`);
  const bea = await client(`Bea Campaña ${stamp}`, `delivered+camp-bea-${stamp}@resend.dev`);
  const sinCorreo = await client(`Sin Correo ${stamp}`, null);
  const baja = await client(`Baja Campaña ${stamp}`, `delivered+camp-baja-${stamp}@resend.dev`, { unsubscribed_at: new Date().toISOString() });
  await admin.from("cards").insert([
    { studio_id: studio.id, board_id: board.id, stage_id: stageId("Entregado"), client_id: ana.id, title: "Sesión de Teo", position: 1024 },
    { studio_id: studio.id, board_id: board.id, stage_id: stageId("Entregado"), client_id: sinCorreo.id, title: "Sin correo", position: 2048 },
    { studio_id: studio.id, board_id: board.id, stage_id: stageId("Entregado"), client_id: baja.id, title: "Baja", position: 3072 },
    { studio_id: studio.id, board_id: board.id, stage_id: stageId("Agendado"), client_id: bea.id, title: "Maternidad de Bea", position: 1024 },
  ]);
  await admin.from("client_people").insert([
    { studio_id: studio.id, client_id: ana.id, name: "Teo", relation: "child", birth_date: birth },
    { studio_id: studio.id, client_id: bea.id, name: "Luna", relation: "expected", birth_date: due },
    { studio_id: studio.id, client_id: sinCorreo.id, name: "Leo", relation: "child", birth_date: birth },
  ]);

  // 1. The email channel.
  S = await browser("owner", { width: 1440 });
  await signIn(S, owner.email, owner.password);
  await S.go(`${APP}/ajustes/canales`, 8000);
  let text = (await S.text()).toLowerCase();
  check("Canales lists email and the coming channels", text.includes("correo") && text.includes("whatsapp") && text.includes("instagram") && text.includes("próximamente"));
  await S.click("#email-enabled"); await sleep(400);
  await S.exact("Guardar"); await sleep(2500);
  check("refused without the postal address", (await admin.from("studios").select("email_campaigns_enabled").eq("id", studio.id).single()).data.email_campaigns_enabled === false);
  await S.type("#postal-address", "123 Main St, Miami, FL 33101");
  await S.exact("Guardar"); await sleep(2500);
  check("channel on with the address", (await waitFor(async () => (await admin.from("studios").select("email_campaigns_enabled, postal_address").eq("id", studio.id).single()).data.email_campaigns_enabled === true)) === true);

  // 2. A one-off email («Envíos») to «Entregado».
  await S.go(`${APP}/campanas`, 8000);
  text = (await S.text()).toLowerCase();
  check("Marketing opens on «Automatizaciones» with its templates", text.includes("meses y cumpleaños") && text.includes("aviso al equipo") && !text.includes("sesiones de temporada"));
  check("tabs: Automatizaciones · Envíos · Tareas", (await S.evaluate(`[...document.querySelectorAll('nav[aria-label="Marketing"] a')].map((a) => a.textContent.trim()).join("|")`)) === "Automatizaciones|Envíos|Tareas");
  await S.go(`${APP}/campanas/envios`, 8000);
  check("«Envíos» has the one-off templates", (await S.text()).toLowerCase().includes("sesiones de temporada"));
  await S.go(`${APP}/campanas/nueva?plantilla=temporada`, 9000);
  await S.click(`#stage-${stageId("Entregado")}`); await sleep(2500);
  const count = await waitFor(async () => { const t = await S.evaluate(`document.querySelector('[data-testid="audience-count"]')?.textContent`); return t?.includes("Llegará") ? t : null; });
  check("count: 1 reachable, 1 without email, 1 unsubscribed", /Llegará a\s*1\s*cliente/.test(count ?? "") && count.includes("1 sin correo") && count.includes("1 dados de baja"), count);
  const preview = await waitFor(async () => (await S.evaluate(`document.querySelector('iframe[title="Vista previa del correo"]')?.srcdoc ?? ""`)).includes("Mini sesiones"));
  check("preview renders the email", preview === true);
  await S.exact("Guardar"); await sleep(4000);
  const campaign = await waitFor(async () => (await admin.from("email_campaigns").select("id, status, audience").eq("studio_id", studio.id).eq("kind", "broadcast").maybeSingle()).data);
  check("broadcast saved as draft with its audience", campaign?.status === "draft" && campaign.audience.stageIds?.[0] === stageId("Entregado"), JSON.stringify(campaign));
  check("page moved to the campaign", (await S.path()) === `/campanas/${campaign?.id}`, await S.path());
  await S.exact("Enviar ahora"); await sleep(1000);
  await S.exact("Enviar", alert);
  const sends = await waitFor(async () => { const rows = (await admin.from("email_campaign_sends").select("client_id, status, subject, error").eq("campaign_id", campaign.id)).data; return rows?.length && rows.every((r) => r.status !== "pending") ? rows : null; }, 60_000);
  check("sent only to Ana", sends?.length === 1 && sends[0].client_id === ana.id && sends[0].status === "sent", JSON.stringify(sends));
  check("campaign marked sent", (await waitFor(async () => (await admin.from("email_campaigns").select("status").eq("id", campaign.id).single()).data.status === "sent")) === true);
  await S.go(`${APP}/campanas/${campaign.id}`, 7000);
  check("report shows it", /1\s*ENVIADOS/i.test((await S.text()).replace(/\s+/g, " ")));

  // 3. Automations: email, email + task, task only.
  for (const preset of ["meses-y-cumple", "bebe-en-camino", "aviso-whatsapp"]) {
    await S.go(`${APP}/campanas/nueva?plantilla=${preset}`, 9000);
    if (preset === "aviso-whatsapp") {
      check("task-only template: no email section, says it only makes the task", (await S.evaluate(`document.querySelector("#campaign-subject")?.closest("section")?.classList.contains("hidden")`)) === true && (await S.text()).includes("no escribe al cliente"));
    }
    await S.click("#campaign-enabled"); await sleep(400);
    await S.exact("Guardar"); await sleep(4000);
  }
  const automations = (await admin.from("email_campaigns").select("id, name, enabled, trigger, send_email, task_title, task_assignee, subject").eq("studio_id", studio.id).eq("kind", "automation")).data;
  check("three automations saved and on", automations?.length === 3 && automations.every((a) => a.enabled), JSON.stringify(automations?.map((a) => a.trigger)));
  const aviso = automations.find((a) => !a.send_email);
  check("task-only automation: no email, a task for the owner", aviso?.subject === null && aviso.task_title?.includes("{hijo}") && aviso.task_assignee === owner.id, JSON.stringify(aviso));
  // 27 dec 2026: with the fake Resend, this run marked two real studios' tip
  // as sent and they never got it. The job must leave real studios alone.
  const { data: everyone } = await admin.from("studios").select("id, owner:profiles!studios_owner_id_fkey(email)");
  const real = everyone.filter((s) => !s.owner?.email?.endsWith("@resend.dev")).map((s) => s.id);
  const realMarks = async () => {
    const [tips, notices, sends] = await Promise.all([
      admin.from("platform_tip_sends").select("tip_id, studio_id").in("studio_id", real).order("id"),
      admin.from("studios").select("id, billing_notice").in("id", real).order("id"),
      admin.from("email_campaign_sends").select("id", { count: "exact", head: true }).in("studio_id", real).eq("status", "sent"),
    ]);
    return JSON.stringify([tips.data, notices.data, sends.count]);
  };
  const marksBefore = await realMarks();
  const cron1 = await runCron();
  check("daily job runs", typeof cron1.emails === "number" && typeof cron1.tasks === "number", JSON.stringify(cron1));
  if (/localhost|127\.0\.0\.1/.test(APP)) {
    const marksAfter = await realMarks();
    check("with the fake Resend, no real studio is marked as written to", marksAfter === marksBefore && cron1.tips === 0, `${marksBefore}\n${marksAfter}`);
  }
  const autoSends = (await admin.from("email_campaign_sends").select("client_id, occurrence, status, subject, vars").in("campaign_id", automations.map((a) => a.id))).data;
  const teo = autoSends.find((r) => r.client_id === ana.id);
  const luna = autoSends.find((r) => r.client_id === bea.id);
  check("milestone email to Ana: «¡Teo cumple 6 meses!»", teo?.status === "sent" && teo.subject === "¡Teo cumple 6 meses!" && teo.occurrence.startsWith("m:"), JSON.stringify(teo));
  check("due-date email to Bea for Luna", luna?.status === "sent" && luna.subject.includes("Luna") && luna.occurrence.startsWith("d:"), JSON.stringify(luna));
  check("nobody else got them", autoSends.length === 2, JSON.stringify(autoSends.map((r) => r.client_id)));
  const autoTasks = (await admin.from("tasks").select("title, client_id, assigned_to, due_at, campaign_id").eq("studio_id", studio.id).not("campaign_id", "is", null)).data ?? [];
  const taskTitles = autoTasks.map((t) => t.title).sort();
  check("tasks: newborn call for Bea, WhatsApp for Ana and for the client without email", JSON.stringify(taskTitles) === JSON.stringify([
    "Escribir a Ana por WhatsApp: Teo cumple 6 meses",
    "Escribir a Sin por WhatsApp: Leo cumple 6 meses",
    "Llamar a Bea: reservar la sesión newborn de Luna",
  ]), JSON.stringify(taskTitles));
  check("tasks for the owner, due today (whole day)", autoTasks.every((t) => t.assigned_to === owner.id && nyDay(new Date(t.due_at)) === today), JSON.stringify(autoTasks.map((t) => t.due_at)));
  await runCron();
  check("running the job again sends nothing new", ((await admin.from("email_campaign_sends").select("id").in("campaign_id", automations.map((a) => a.id))).data ?? []).length === 2);
  check("…and creates no task twice", ((await admin.from("tasks").select("id").eq("studio_id", studio.id).not("campaign_id", "is", null)).data ?? []).length === 3);
  await S.go(`${APP}/campanas`, 7000);
  text = (await S.text()).toLowerCase();
  check("list shows the automations with their trigger and action", text.includes("7 días antes") && text.includes("45 días antes de la fecha prevista") && text.includes("correo + tarea") && text.includes("2 tareas"));
  await S.go(`${APP}/`, 8000);
  check("Panel: the automation's tasks under «Tus tareas de hoy»", (await S.evaluate(`document.querySelector("[data-today-tasks]")?.textContent ?? ""`)).includes("Escribir a Ana por WhatsApp: Teo cumple 6 meses"));
  await S.go(`${APP}/campanas/tareas`, 8000);
  check("Marketing → Tareas lists them", (await S.text()).includes("Llamar a Bea: reservar la sesión newborn de Luna"));

  // 4. The client's timeline.
  await S.go(`${APP}/clientes/${ana.id}`, 8000);
  check("timeline: campaign received", (await S.text()).includes("Recibió la campaña") && (await S.text()).includes("¡Teo cumple 6 meses!"));

  await S.go(`${APP}/clientes/${bea.id}`, 8000);
  text = (await S.text()).toLowerCase();
  check("a baby on the way shows its due date, not «nació»", text.includes("bebé en camino") && text.includes("fecha prevista") && !text.includes("nació el") && text.includes("nace en"));

  // 5. Unsubscribe page and one-click.
  const C = await browser("cliente");
  await C.go(`${APP}/baja/${ana.email_token}`, 8000);
  check("unsubscribe page names the studio", (await C.text()).includes(`Estudio Campañas ${stamp}`));
  await C.exact("Darme de baja"); await sleep(3000);
  check("unsubscribed", Boolean((await admin.from("clients").select("unsubscribed_at").eq("id", ana.id).single()).data.unsubscribed_at));
  await C.exact("Volver a recibirlos"); await sleep(3000);
  check("…and back", (await admin.from("clients").select("unsubscribed_at").eq("id", ana.id).single()).data.unsubscribed_at === null);
  C.close();
  const oneClick = await fetch(`${APP}/api/baja/${bea.email_token}`, { method: "POST" });
  check("one-click unsubscribe (mail apps)", oneClick.ok && Boolean((await admin.from("clients").select("unsubscribed_at").eq("id", bea.id).single()).data.unsubscribed_at));
  check("bad token: 404", (await fetch(`${APP}/baja/no-es-un-token`)).status === 404);

  // 6. Permissions.
  const mate = await makeUser("asistente");
  await admin.from("studio_members").insert({ user_id: mate.id, studio_id: studio.id, role: "assistant", permissions: ["boards.view", "clients.view"] });
  const db = await userClient(mate.email, mate.password);
  check("RLS: no campaigns without «campaigns.manage»", ((await db.from("email_campaigns").select("id")).data ?? []).length === 0);
  check("RLS: she sees what was sent to her clients", ((await db.from("email_campaign_sends").select("id").eq("client_id", ana.id)).data ?? []).length === 2);
  const { error: writeError } = await db.from("email_campaigns").insert({ studio_id: studio.id, kind: "broadcast", name: "x", subject: "x", body: "x" });
  check("RLS: she cannot create one", Boolean(writeError));
  const M = await browser("asistente");
  await signIn(M, mate.email, mate.password);
  await M.go(`${APP}/campanas`, 8000);
  check("without «campaigns.manage», Marketing opens on her tasks (no tabs)", (await M.path()) === "/campanas/tareas" && (await M.evaluate(`document.querySelectorAll('nav[aria-label="Marketing"]').length`)) === 0, await M.path());
  await M.go(`${APP}/campanas/envios`, 6000);
  const notFound = (await M.text()).toLowerCase();
  check("…and «Envíos» is not found", notFound.includes("404") || notFound.includes("no encontr") || notFound.includes("no existe"), notFound.slice(0, 120));
  M.close();
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  const { count } = await admin.from("studios").select("id", { count: "exact", head: true }).like("name", `%${stamp}`);
  console.log(`cleanup: users deleted, temp studios left: ${count}`);
  finish();
}
