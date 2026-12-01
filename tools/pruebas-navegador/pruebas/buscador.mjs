
import { APP, admin, sleep, check, fail, finish, logs, browser } from "../lib/entorno.mjs";

// Global search opens the card (30 nov 2026).
const stamp = Date.now();
const users = [];
const makeUser = async (tag) => {
  const email = `delivered+buscar-${tag}-${stamp}@resend.dev`;
  const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `Prueba ${tag}` } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email, password };
};

let S; let M;
try {
  const owner = await makeUser("duena");
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Buscar ${stamp}`, owner_id: owner.id }).select("id").single();
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  const mk = async (boardName, clientName, title, phone) => {
    const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: boardName }).select("id").single();
    const { data: stage } = await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Agendada", position: 1024, notify_client: false }).select("id").single();
    const { data: cl } = await admin.from("clients").insert({ studio_id: studio.id, full_name: clientName, phone }).select("id").single();
    const { data: card } = await admin.from("cards").insert({ studio_id: studio.id, board_id: board.id, stage_id: stage.id, client_id: cl.id, title, position: 1024 }).select("id").single();
    // A second card on the same board, so "some card opened" isn't enough.
    await admin.from("cards").insert({ studio_id: studio.id, board_id: board.id, stage_id: stage.id, title: `Otra ${boardName}`, position: 2048 });
    return { board: board.id, card: card.id };
  };
  const a = await mk("Sesiones", "Valentina Rosales", "Smash Cake Mía", "7865550101");
  const b = await mk("Bodas", "Marcos Iturbe", "Boda Iturbe", "7865550202");

  // Title as text + the client fields' values, from the open sheet only.
  const sheetText = (B) => B.evaluate(`(() => { const d = document.querySelector('[role="dialog"]'); if (!d) return null; return [d.innerText.split(String.fromCharCode(10))[0], d.querySelector("#card-client")?.value, d.querySelector('[name="clientPhone"]')?.value].join(" | "); })()`);
  const searchFor = async (B, term) => {
    await B.type('input[name="q"]', term);
    await B.evaluate(`document.querySelector('input[name="q"]').form.requestSubmit(); true`);
    await sleep(5000);
  };

  S = await browser("owner");
  await S.go(`${APP}/sign-in`, 8000);
  await S.type("#email", owner.email); await S.type("#password", owner.password);
  await S.evaluate(`document.querySelector("form").requestSubmit(); true`); await sleep(7000);
  await S.go(`${APP}/tableros/${b.board}`, 8000);

  // 1. By client name, from another board's page (as the user does).
  await searchFor(S, "valentina");
  check("search page lists the card", (await S.evaluate(`location.pathname`)) === "/search" && (await S.text()).includes("Smash Cake Mía"));
  const href = await S.evaluate(`[...document.querySelectorAll("main a, a")].find((l) => l.textContent.includes("Smash Cake Mía"))?.getAttribute("href")`);
  check("result links to the card", href === `/tableros/${a.board}?tarjeta=${a.card}`, href);
  await S.evaluate(`[...document.querySelectorAll("a")].find((l) => l.textContent.includes("Smash Cake Mía")).click(); true`);
  await sleep(6000);
  check("lands on its board", (await S.evaluate(`location.pathname`)) === `/tableros/${a.board}`);
  const t1 = await sheetText(S);
  check("card sheet open with that client", t1?.toUpperCase().includes("SMASH CAKE MÍA") && t1.includes("Valentina Rosales") && t1.includes("7865550101"), t1?.slice(0, 160));
  await S.shot("buscar-01.png");

  // 2. By card title, the other board.
  await S.evaluate(`document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); true`); await sleep(800);
  await searchFor(S, "Boda Iturbe");
  await S.evaluate(`[...document.querySelectorAll("a")].find((l) => l.textContent.includes("Boda Iturbe")).click(); true`);
  await sleep(6000);
  const t2 = await sheetText(S);
  check("by title: the right card on the other board", (await S.evaluate(`location.pathname`)) === `/tableros/${b.board}` && t2?.toUpperCase().includes("BODA ITURBE") && t2.includes("Marcos Iturbe"), t2?.slice(0, 160));

  // 3. Back to the results and a different card: opens the new one.
  await searchFor(S, "rosales");
  await S.evaluate(`[...document.querySelectorAll("a")].find((l) => l.textContent.includes("Smash Cake Mía")).click(); true`);
  await sleep(6000);
  const t3 = await sheetText(S);
  check("again: opens the new card, not the previous", t3?.includes("Valentina Rosales") && !t3.includes("Marcos"), t3?.slice(0, 160));

  // 4. Phone: the card opens too (its stage tab is shown behind it).
  M = await browser("phone", { width: 390, height: 844, mobile: true });
  await M.go(`${APP}/sign-in`, 8000);
  await M.type("#email", owner.email); await M.type("#password", owner.password);
  await M.evaluate(`document.querySelector("form").requestSubmit(); true`); await sleep(7000);
  await M.go(`${APP}/search?q=iturbe`, 8000);
  await M.evaluate(`[...document.querySelectorAll("a")].find((l) => l.textContent.includes("Boda Iturbe")).click(); true`);
  await sleep(6000);
  const t4 = await sheetText(M);
  check("phone: card sheet open", t4?.toUpperCase().includes("BODA ITURBE") && t4.includes("Marcos Iturbe"), t4?.slice(0, 160));
  await M.shot("buscar-02-movil.png");
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close(); M?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  for (const id of users) await admin.auth.admin.deleteUser(id);
  const { count } = await admin.from("studios").select("id", { count: "exact", head: true }).like("name", `%${stamp}`);
  console.log(`cleanup: users deleted, temp studios left: ${count}`);
  finish();
}
