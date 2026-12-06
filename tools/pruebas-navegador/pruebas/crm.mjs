// CRM, phase 1 (docs/plan-crm.md): the owner creates a client without a
// card from /clientes, tags them, adds a child whose 6-month milestone is in
// 5 days («Fechas importantes»), writes a note and a task due today on the
// client's page; the sidebar counts it on «Marketing», the Panel shows it,
// /campanas/tareas (Marketing → Tareas; /seguimientos redirects there) lists
// it under «Hoy» with the milestone,
// and ticking it moves it to «Hechos» and onto the timeline. The list
// filters by status and tag. In the database: a member without
// «tasks.manage» sees only her tasks and cannot tag or edit the family
// without «clients.manage»; deleting a card keeps its task; another studio
// reads nothing. Temporary studios (4 dec 2026).
import { APP, admin, userClient, sleep, waitFor, check, fail, finish, logs, browser } from "../lib/entorno.mjs";

const stamp = Date.now();
const users = [];
const makeUser = async (tag) => {
  const email = `delivered+crm-${tag}-${stamp}@resend.dev`;
  const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `Prueba ${tag}` } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email, password };
};
const signIn = async (B, email, password) => {
  await B.go(`${APP}/sign-in`, 8000);
  await B.type("#email", email); await B.type("#password", password);
  await B.evaluate(`document.querySelector("form").requestSubmit(); true`); await sleep(7000);
};
const dialog = `document.querySelector('[role="dialog"]')`;

// Days in New York (the studio's zone), as «YYYY-MM-DD».
const nyDay = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
const today = nyDay(new Date());
// Born 6 months minus 5 days ago → «cumple 6 meses» in 5 days.
const [y, m, d] = today.split("-").map(Number);
const milestone = new Date(Date.UTC(y, m - 1, d + 5));
const birth = new Date(Date.UTC(milestone.getUTCFullYear(), milestone.getUTCMonth() - 6, milestone.getUTCDate()));
const birthDate = birth.toISOString().slice(0, 10);

let S;
try {
  const owner = await makeUser("duena");
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio CRM ${stamp}`, owner_id: owner.id }).select("id").single();
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stage } = await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Agendado", position: 1024, notify_client: false }).select("id").single();
  // A client with two sessions held: «Recurrente».
  const { data: regular } = await admin.from("clients").insert({ studio_id: studio.id, full_name: `Clienta Fiel ${stamp}` }).select("id").single();
  await admin.from("cards").insert([
    { studio_id: studio.id, board_id: board.id, stage_id: stage.id, client_id: regular.id, title: "Sesión 1", position: 1024, session_at: "2026-03-01T15:00:00Z" },
    { studio_id: studio.id, board_id: board.id, stage_id: stage.id, client_id: regular.id, title: "Sesión 2", position: 2048, session_at: "2026-09-01T15:00:00Z" },
  ]);

  // 1. New client from the list.
  S = await browser("owner");
  await signIn(S, owner.email, owner.password);
  await S.go(`${APP}/clientes`, 8000);
  check("«Nuevo cliente» on the list", (await S.press("Nuevo cliente")) === "ok"); await sleep(1200);
  await S.type("#new-client-name", `Ana Nueva ${stamp}`);
  await S.type("#new-client-phone", "+1 786 555 0101");
  await S.exact("Crear cliente", dialog);
  const client = await waitFor(async () => (await admin.from("clients").select("id").eq("full_name", `Ana Nueva ${stamp}`).maybeSingle()).data);
  check("client created without a card", Boolean(client));
  await sleep(5000);
  check("lands on the client's page", (await S.path()) === `/clientes/${client?.id}`, await S.path());
  check("status «Interesado»", (await S.text()).includes("INTERESADO") || (await S.text()).includes("Interesado"));

  // 2. Tags, saved at once (a repeated spelling is one tag).
  for (const tag of ["VIP", "Newborn 2026", "vip"]) {
    await S.type('[aria-label="Nueva etiqueta"]', tag);
    await S.clickLabel("Añadir etiqueta"); await sleep(2500);
  }
  const tags = (await admin.from("client_tags").select("name").eq("client_id", client.id)).data?.map((t) => t.name).sort();
  check("tags saved, «vip» = «VIP»", JSON.stringify(tags) === JSON.stringify(["Newborn 2026", "VIP"]), JSON.stringify(tags));
  await S.go(`${APP}/clientes/${client.id}`, 6000);
  await S.clickLabel("Quitar la etiqueta Newborn 2026"); await sleep(2500);
  check("tag removed", (await waitFor(async () => (await admin.from("client_tags").select("name").eq("client_id", client.id)).data?.length === 1)) === true);

  // 3. Family with a birth date.
  check("section «Fechas importantes» (not «Familia»)", (await S.text()).toUpperCase().includes("FECHAS IMPORTANTES") && !(await S.text()).toUpperCase().includes("FAMILIA"));
  check("«Añadir» in Fechas importantes", (await S.exact("Añadir")) === "ok"); await sleep(1200);
  await S.type("#person-name", "Teo");
  await S.type("#person-birth", birthDate);
  await S.exact("Guardar", dialog);
  const person = await waitFor(async () => (await admin.from("client_people").select("name, relation, birth_date").eq("client_id", client.id).maybeSingle()).data);
  check("child saved", person?.name === "Teo" && person.relation === "child" && person.birth_date === birthDate, JSON.stringify(person));
  await sleep(2500);
  check("page shows the next milestone", (await S.text()).toLowerCase().includes("cumple 6 meses"), birthDate);

  // 4. A note on the timeline.
  await S.type('textarea[aria-label="Qué pasó"]', "Pidió precios de la sesión de 6 meses por Instagram.");
  await S.exact("Apuntar"); await sleep(3000);
  const note = (await admin.from("client_activities").select("kind, body, author_id").eq("client_id", client.id)).data;
  check("note saved as the owner", note?.length === 1 && note[0].author_id === owner.id && note[0].kind === "note", JSON.stringify(note));
  check("note on the timeline", (await S.text()).includes("Pidió precios de la sesión de 6 meses"));

  // 5. A follow-up due today, from the client's page.
  await S.press("Nuevo"); await sleep(1200);
  await S.type("#task-title", `Llamar a Ana ${stamp}`);
  await S.type("#task-date", today);
  await S.exact("Guardar", dialog);
  const task = await waitFor(async () => (await admin.from("tasks").select("id, assigned_to, client_id, due_at, created_by").eq("title", `Llamar a Ana ${stamp}`).maybeSingle()).data);
  check("task saved: for this client, assigned to her", task?.client_id === client.id && task.assigned_to === owner.id && task.created_by === owner.id, JSON.stringify(task));
  check("due today at 00:00 New York (whole day)", task && nyDay(new Date(task.due_at)) === today && new Date(task.due_at).toISOString().endsWith(":00:00.000Z"), task?.due_at);
  await S.go(`${APP}/clientes/${client.id}`, 6000);
  const badge = await S.evaluate(`[...document.querySelectorAll('[data-sidebar="menu-badge"]')].map((b) => b.textContent.trim())`);
  check("sidebar counts it", JSON.stringify(badge) === JSON.stringify(["1"]), JSON.stringify(badge));

  check("sidebar: «Marketing», no «Seguimientos» or «Campañas»", await S.evaluate(`(() => { const t = [...document.querySelectorAll('[data-sidebar="menu-button"]')].map((b) => b.textContent.trim()); return t.includes("Marketing") && !t.includes("Seguimientos") && !t.includes("Campañas"); })()`) === true);
  await S.go(`${APP}/`, 8000);
  check("Panel: «Tus tareas de hoy» lists it", (await S.evaluate(`document.querySelector("[data-today-tasks]")?.textContent ?? ""`)).includes(`Llamar a Ana ${stamp}`));

  // 6. Marketing → Tareas: under «Hoy», with the milestone; tick it.
  await S.go(`${APP}/seguimientos`, 8000);
  check("/seguimientos redirects to Marketing → Tareas", (await S.path()) === "/campanas/tareas", await S.path());
  let text = await S.text();
  check("listed under «Hoy»", /HOY · 01/i.test(text) && text.includes(`Llamar a Ana ${stamp}`), text.slice(0, 300).replace(/\s+/g, " "));
  check("«Próximas fechas»: Teo cumple 6 meses", text.includes("Teo") && /cumple\s+6 meses/i.test(text));
  await S.clickLabel("Marcar como hecho"); await sleep(3000);
  check("done in the database", (await waitFor(async () => (await admin.from("tasks").select("done_at, done_by").eq("id", task.id).single()).data?.done_by === owner.id)) === true);
  await S.go(`${APP}/campanas/tareas`, 6000);
  text = await S.text();
  check("now under «Hechos», badge gone", /HECHOS · 01/i.test(text) && (await S.evaluate(`document.querySelectorAll('[data-sidebar="menu-badge"]').length`)) === 0);
  await S.go(`${APP}/clientes/${client.id}`, 6000);
  check("finished task on the timeline", (await S.text()).includes(`Tarea hecha: Llamar a Ana ${stamp}`));

  // 7. The list: status and tag filters, search by the child's name.
  await S.go(`${APP}/clientes`, 8000);
  await S.press("Recurrente"); await sleep(800);
  text = await S.text();
  check("filter «Recurrente»", text.includes(`Clienta Fiel ${stamp}`) && !text.includes(`Ana Nueva ${stamp}`));
  await S.press("Todos"); await sleep(500);
  await S.type('input[type="search"]', "Teo"); await sleep(800);
  text = await S.text();
  check("search finds the mother by the child", text.includes(`Ana Nueva ${stamp}`) && !text.includes(`Clienta Fiel ${stamp}`));

  // 8. A member without tasks.manage / clients.manage, in the database.
  const mate = await makeUser("asistente");
  await admin.from("studio_members").insert({ user_id: mate.id, studio_id: studio.id, role: "assistant", permissions: ["boards.view", "clients.view"] });
  const db = await userClient(mate.email, mate.password);
  const { data: hers0 } = await db.from("tasks").select("id");
  check("RLS: she does not see the owner's task", hers0?.length === 0, JSON.stringify(hers0));
  const { error: handError } = await db.from("tasks").insert({ studio_id: studio.id, title: "Para la dueña", assigned_to: owner.id, client_id: client.id });
  const { data: hers1 } = await db.from("tasks").select("title");
  check("RLS: she can hand a task to the owner and still see it", !handError && hers1?.length === 1, handError?.message);
  await db.from("tasks").delete().eq("id", task.id);
  check("RLS: cannot delete the owner's task", (await admin.from("tasks").select("id").eq("id", task.id).maybeSingle()).data !== null);
  const { error: tagError } = await db.from("client_tags").insert({ studio_id: studio.id, client_id: client.id, name: "Hackeada" });
  const { error: personError } = await db.from("client_people").insert({ studio_id: studio.id, client_id: client.id, name: "Intruso" });
  check("RLS: no tags or family without «clients.manage»", Boolean(tagError) && Boolean(personError));
  const { error: noteError } = await db.from("client_activities").insert({ studio_id: studio.id, client_id: client.id, body: "Llamé y no contestó", kind: "call" });
  check("RLS: she can write on the timeline", !noteError, noteError?.message);
  await db.from("client_activities").delete().eq("author_id", owner.id);
  check("RLS: cannot delete the owner's note", ((await admin.from("client_activities").select("id").eq("author_id", owner.id)).data ?? []).length === 1);

  // 9. Deleting a card keeps the task about it.
  const { data: card } = await admin.from("cards").insert({ studio_id: studio.id, board_id: board.id, stage_id: stage.id, client_id: client.id, title: "Sesión 6 meses", position: 4096 }).select("id").single();
  const { data: cardTask } = await admin.from("tasks").insert({ studio_id: studio.id, title: "Confirmar vestuario", card_id: card.id, client_id: client.id, assigned_to: owner.id }).select("id").single();
  await admin.from("cards").delete().eq("id", card.id);
  const { data: kept } = await admin.from("tasks").select("card_id, client_id").eq("id", cardTask.id).maybeSingle();
  check("card deleted: task kept, without its card", kept?.card_id === null && kept.client_id === client.id, JSON.stringify(kept));

  // 10. Another studio reads nothing.
  const other = await makeUser("otra");
  const { data: otherStudio } = await admin.from("studios").insert({ name: `Estudio Otro ${stamp}`, owner_id: other.id }).select("id").single();
  await admin.from("studio_members").insert({ user_id: other.id, studio_id: otherStudio.id, role: "owner" });
  const odb = await userClient(other.email, other.password);
  const counts = await Promise.all(["tasks", "client_tags", "client_people", "client_activities"].map(async (t) => (await odb.from(t).select("id").eq("studio_id", studio.id)).data?.length ?? 0));
  check("another studio reads no tasks, tags, family or timeline", counts.every((n) => n === 0), JSON.stringify(counts));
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
