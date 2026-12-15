// Team and permissions: the owner creates a photographer from /equipo with
// «solo asignados» and without «Ver clientes»; the photographer sees only the
// card assigned to her, no Clientes / Equipo / Ajustes (menu and address),
// and the database refuses the rest (RLS); the owner turns «solo asignados»
// off (she sees both cards) and deletes her (account gone, card without
// owner). Another studio sees nothing. Temporary studios (30 nov 2026).
import { APP, admin, userClient, sleep, waitFor, check, fail, finish, logs, browser, signInAs } from "../lib/entorno.mjs";

const stamp = Date.now();
const users = [];
const makeUser = async (tag) => {
  const email = `delivered+equipo-${tag}-${stamp}@resend.dev`;
  const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `Prueba ${tag}` } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email, password };
};
const signIn = async (B, email, password) => {
  await signInAs(B, email);
};
const sheet = `document.querySelector('[role="dialog"]')`;
const sidebar = (B) => B.evaluate(`[...document.querySelectorAll('[data-sidebar="menu-button"]')].map((a) => a.textContent.trim())`);

let S; let P;
try {
  const owner = await makeUser("duena");
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Equipo ${stamp}`, owner_id: owner.id }).select("id").single();
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stage } = await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Agendado", position: 1024, notify_client: false }).select("id").single();
  const { data: client } = await admin.from("clients").insert({ studio_id: studio.id, full_name: `Clienta Privada ${stamp}` }).select("id").single();
  const { data: otherClient } = await admin.from("clients").insert({ studio_id: studio.id, full_name: `Clienta Ajena ${stamp}` }).select("id").single();

  // 1. The owner creates the photographer.
  const mateEmail = `delivered+equipo-fotografa-${stamp}@resend.dev`;
  const matePassword = `Pw-${Math.random().toString(36).slice(2)}-9x`;
  S = await browser("owner");
  await signIn(S, owner.email, owner.password);
  await S.go(`${APP}/equipo`, 8000);
  check("«Añadir usuario»", (await S.press("Añadir usuario")) === "ok"); await sleep(1200);
  await S.type("#member-name", "Ana Fotógrafa");
  await S.type("#member-email", mateEmail);
  await S.type("#member-password", matePassword);
  check("role starts as Photographer with its permissions", (await S.evaluate(`document.querySelector("#member-role")?.textContent.includes("Photographer") && document.querySelector('[id="perm-cards.move"]')?.getAttribute("aria-checked") === "true"`)) === true);
  await S.click("#member-only-assigned"); await sleep(300);
  await S.click('[id="perm-clients.view"]'); await sleep(300);
  check("switches show the choice", (await S.evaluate(`document.querySelector("#member-only-assigned").getAttribute("aria-checked") === "true" && document.querySelector('[id="perm-clients.view"]').getAttribute("aria-checked") === "false"`)) === true);
  await S.exact("Crear usuario", sheet);
  const profile = await waitFor(async () => (await admin.from("profiles").select("id").eq("email", mateEmail).maybeSingle()).data);
  check("account created", Boolean(profile));
  if (profile) users.push(profile.id);
  const { data: member } = await admin.from("studio_members").select("role, permissions, only_assigned").eq("user_id", profile?.id).maybeSingle();
  check("membership: photographer, solo asignados, without «Ver clientes»", member?.role === "photographer" && member.only_assigned === true && !member.permissions.includes("clients.view") && member.permissions.includes("cards.move"), JSON.stringify(member));
  await sleep(2000);
  check("listed with «solo asignados»", (await S.text()).includes("Ana Fotógrafa") && (await S.text()).toLowerCase().includes("solo asignados"));

  // 2. What she sees.
  await admin.from("cards").insert([
    { studio_id: studio.id, board_id: board.id, stage_id: stage.id, client_id: client.id, title: `Suya ${stamp}`, position: 1024, assigned_to: profile.id },
    { studio_id: studio.id, board_id: board.id, stage_id: stage.id, client_id: otherClient.id, title: `Ajena ${stamp}`, position: 2048 },
  ]);
  P = await browser("fotografa");
  await signIn(P, mateEmail, matePassword);
  await P.go(`${APP}/tableros/${board.id}`, 8000);
  const boardText = await P.text();
  check("board: only her card", boardText.includes(`Suya ${stamp}`) && !boardText.includes(`Ajena ${stamp}`));
  const menu = await sidebar(P);
  check("menu without Clientes, Equipo, Ajustes", menu.includes("Tableros") && !menu.some((m) => ["Clientes", "Equipo", "Ajustes"].includes(m)), JSON.stringify(menu));
  for (const path of ["/clientes", "/equipo", "/ajustes"]) {
    await P.go(`${APP}${path}`, 6000);
    const text = await P.text();
    check(`${path} by address: not found`, text.includes("404") && !text.includes(`Clienta Privada ${stamp}`), text.slice(0, 80).replace(/\s+/g, " "));
  }

  // 3. The database is the real gate.
  const db = await userClient(mateEmail, matePassword);
  const { data: seen } = await db.from("cards").select("title");
  check("RLS: she reads only her card", seen?.length === 1 && seen[0].title === `Suya ${stamp}`, JSON.stringify(seen));
  // «Ver tableros» reads clients (the board shows them), but with «solo
  // asignados» only those of her own cards.
  const { data: clientsSeen } = await db.from("clients").select("id");
  check("RLS: solo asignados reads only her card's client", clientsSeen?.length === 1 && clientsSeen[0].id === client.id, JSON.stringify(clientsSeen));
  await db.from("clients").delete().eq("id", client.id);
  check("RLS: cannot delete clients without «Gestionar clientes»", (await admin.from("clients").select("id").eq("id", client.id).maybeSingle()).data !== null);
  await db.from("cards").update({ title: "hackeada" }).eq("title", `Ajena ${stamp}`);
  check("RLS: cannot edit the other card", (await admin.from("cards").select("title").eq("board_id", board.id).eq("title", "hackeada")).data.length === 0);
  const { error: selfPromote } = await db.from("studio_members").update({ permissions: ["team.manage"] }).eq("user_id", profile.id);
  const { data: after } = await admin.from("studio_members").select("permissions").eq("user_id", profile.id).single();
  check("RLS: cannot give herself permissions", !after.permissions.includes("team.manage"), selfPromote?.message ?? "no error, nothing changed");

  // 4. The owner turns «solo asignados» off.
  await S.go(`${APP}/equipo`, 8000);
  await S.evaluate(`[...document.querySelectorAll("li button")].find((b) => b.textContent.includes("Ana Fotógrafa"))?.click(); true`); await sleep(1200);
  check("edit sheet with her values", (await S.evaluate(`document.querySelector("#member-only-assigned")?.getAttribute("aria-checked")`)) === "true");
  await S.click("#member-only-assigned"); await sleep(300);
  await S.exact("Guardar cambios", sheet);
  check("«solo asignados» off", (await waitFor(async () => (await admin.from("studio_members").select("only_assigned").eq("user_id", profile.id).single()).data.only_assigned === false)) === true);
  await P.go(`${APP}/tableros/${board.id}`, 8000);
  check("she now sees both cards", (await P.text()).includes(`Ajena ${stamp}`));
  check("…and reads both clients", ((await db.from("clients").select("id")).data ?? []).length === 2);

  // 5. Another studio sees nothing of this one.
  const other = await makeUser("otra");
  const { data: otherStudio } = await admin.from("studios").insert({ name: `Estudio Otro ${stamp}`, owner_id: other.id }).select("id").single();
  await admin.from("studio_members").insert({ user_id: other.id, studio_id: otherStudio.id, role: "owner" });
  const odb = await userClient(other.email, other.password);
  const counts = await Promise.all(["cards", "clients", "boards", "studio_members"].map(async (t) => (await odb.from(t).select("*").eq("studio_id", studio.id)).data?.length ?? 0));
  check("another studio reads none of its cards, clients, boards or team", counts.every((n) => n === 0), JSON.stringify(counts));

  // 5b. A manager can only add the account «Crear usuario» just made, never
  // an existing one without a studio (security fix, 14 dec 2026: it could
  // be pulled in and then deleted with «Eliminar»).
  const stray = await makeUser("suelta");
  await userClient(stray.email); // has signed in: an account in use
  const ownerDb = await userClient(owner.email);
  const { error: pulled } = await ownerDb.from("studio_members").insert({ user_id: stray.id, studio_id: studio.id, role: "assistant" });
  const strayRow = (await admin.from("studio_members").select("user_id").eq("user_id", stray.id).maybeSingle()).data;
  check("RLS: a manager cannot pull an existing account into the studio", Boolean(pulled) && strayRow === null, pulled?.message ?? "inserted!");
  await admin.from("studio_members").delete().eq("user_id", stray.id);

  // 6. The owner deletes her.
  await S.go(`${APP}/equipo`, 8000);
  await S.evaluate(`[...document.querySelectorAll("li button")].find((b) => b.textContent.includes("Ana Fotógrafa"))?.click(); true`); await sleep(1200);
  await S.exact("Eliminar usuario", sheet); await sleep(800);
  await S.exact("Eliminar", `document.querySelector('[role="alertdialog"]')`);
  check("membership removed", (await waitFor(async () => (await admin.from("studio_members").select("user_id").eq("user_id", profile.id).maybeSingle()).data === null)) === true);
  check("her account deleted", (await admin.auth.admin.getUserById(profile.id)).data?.user == null);
  check("her card stays, without owner", (await admin.from("cards").select("assigned_to").eq("title", `Suya ${stamp}`).single()).data?.assigned_to === null);
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close(); P?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  const { count } = await admin.from("studios").select("id", { count: "exact", head: true }).like("name", `%${stamp}`);
  console.log(`cleanup: users deleted, temp studios left: ${count}`);
  finish();
}
