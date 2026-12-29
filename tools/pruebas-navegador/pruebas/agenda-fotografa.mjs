// Agenda: «¿Quién hace la sesión?» when creating one by hand. Alone in the
// team, it says where to add people; with photographers, one button each
// (they go first), «Ocupada» and what they already have at that time, and
// the chosen one is saved on the card and shown on the agenda. With the
// agenda filtered by someone, that person comes chosen. Temporary studio.
import { APP, admin, browser, check, fail, finish, logs, signInAs, sleep, waitFor } from "../lib/entorno.mjs";
import { at, wednesday } from "../lib/deposito.mjs";

const stamp = Date.now();
const users = [];
let studio; let S;
const makeUser = async (tag, name) => {
  const email = `delivered+foto-${tag}-${stamp}@resend.dev`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: `Pw-${stamp}-9x`, email_confirm: true, user_metadata: { full_name: name } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email };
};
const openNew = async (extra = "") => {
  await S.go(`${APP}/agenda?vista=semana&dia=${wednesday}${extra}`, 2500);
  await waitFor(async () => {
    await S.press("Nueva");
    await sleep(400);
    return S.evaluate(`Boolean(document.querySelector("[data-who-picker]"))`);
  });
  await S.type("#agenda-day", wednesday);
};
const picker = () => S.evaluate(`document.querySelector("[data-who-picker]")?.textContent ?? ""`);
const chosen = () => S.evaluate(`document.querySelector('input[name="agenda-who"]:checked')?.value ?? null`);

try {
  const owner = await makeUser("duena", "Lis Dueña");
  ({ data: studio } = await admin.from("studios").insert({ name: `Estudio Fotógrafas ${stamp}`, owner_id: owner.id }).select("id").single());
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stage } = await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Agendado", position: 1, notify_client: false }).select("id").single();
  S = await browser("fotografas", { width: 1400 });
  await signInAs(S, owner.email);
  await openNew();
  check("alone in the team: it is there, and says where to add photographers", (await picker()).includes("Añade a tus fotógrafas en Equipo"));

  const zoe = await makeUser("zoe", "Zoe Ayudante");
  const eva = await makeUser("eva", "Eva Luz");
  const ana = await makeUser("ana", "Ana Ríos");
  await admin.from("studio_members").insert([
    { user_id: zoe.id, studio_id: studio.id, role: "assistant" },
    { user_id: eva.id, studio_id: studio.id, role: "photographer" },
    { user_id: ana.id, studio_id: studio.id, role: "photographer" },
  ]);
  await admin.from("cards").insert({ studio_id: studio.id, board_id: board.id, stage_id: stage.id, title: "Newborn de Leo", position: 1, session_at: at(wednesday, "11:00"), assigned_to: ana.id });
  await openNew();
  await S.type("#agenda-time", "11:30");
  const order = await S.evaluate(`[...document.querySelectorAll("[data-who]")].map((l) => l.dataset.who)`);
  check("one button each, photographers first, «Sin asignar» last", JSON.stringify(order) === JSON.stringify([ana.id, eva.id, owner.id, zoe.id, "nadie"]) && (await chosen()) === "", JSON.stringify(order));
  check("the busy one is marked, only her", Boolean(await waitFor(async () => JSON.stringify(await S.evaluate(`[...document.querySelectorAll("[data-who][data-busy]")].map((l) => l.dataset.who)`)) === JSON.stringify([ana.id]))));
  await S.click(`[data-who="${ana.id}"] input`);
  check("choosing her says what she has", Boolean(await waitFor(async () => (await picker()).includes("Ana Ríos ya tiene «Newborn de Leo» de 11:00 a 12:00"))), await picker());
  await S.shot("agenda-fotografa.png");
  await S.type("#agenda-time", "15:00");
  check("another time: free again", Boolean(await waitFor(async () => !(await S.evaluate(`Boolean(document.querySelector("[data-who-clash], [data-who][data-busy]"))`)))));
  await S.click(`[data-who="${eva.id}"] input`);
  await S.type("#agenda-client", "Rosa Nueva");
  await S.exact("Crear sesión");
  const card = await waitFor(async () => (await admin.from("cards").select("id, assigned_to").eq("studio_id", studio.id).eq("title", "Rosa Nueva").maybeSingle()).data);
  check("the session is hers", card?.assigned_to === eva.id, JSON.stringify(card));
  check("her name is on the agenda", Boolean(await waitFor(async () => (await S.evaluate(`document.querySelector('[data-entry-id="${card.id}"] [data-entry-who]')?.textContent ?? ""`)) === "Eva")));
  await S.shot("agenda-nombres.png");

  await openNew(`&persona=${eva.id}`);
  check("looking at her agenda, she comes chosen", (await chosen()) === eva.id);
  check("no errors in the browser", logs.length === 0, logs.join("\n"));
} catch (error) {
  fail();
  console.error(error);
} finally {
  S?.close();
  if (studio) await admin.from("studios").delete().eq("id", studio.id);
  for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  finish();
}
