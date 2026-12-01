
import { APP, admin, sleep, check, fail, finish, logs, browser } from "../lib/entorno.mjs";

const stamp = Date.now();
const email = `delivered+tel-${stamp}@resend.dev`;
const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
const { data: u, error: ue } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: "Dueña Tel" } });
if (ue) throw ue;
let S;
try {
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Tel ${stamp}`, owner_id: u.user.id }).select("id").single();
  await admin.from("studio_members").insert({ user_id: u.user.id, studio_id: studio.id, role: "owner" });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Agendado", position: 1024, notify_client: true });
  S = await browser("studio");
  await S.go(`${APP}/sign-in`, 8000);
  await S.type("#email", email); await S.type("#password", password);
  await S.evaluate(`document.querySelector("form").requestSubmit(); true`); await sleep(7000);
  await S.go(`${APP}/tableros/${board.id}`, 9000);
  check("«Añadir cliente» opens", (await S.clickText("Añadir cliente")) === "ok"); await sleep(800);
  check("form asks for the phone", (await S.evaluate(`Boolean(document.querySelector("input[name=clientPhone]"))`)) === true);
  await S.type("input[name=clientName]", "Rosa Solo WhatsApp");
  await S.type("input[name=clientPhone]", "+1 305 555 0199");
  await S.shot("phone-01-formulario.png");
  await S.evaluate(`document.querySelector("input[name=clientName]").form.requestSubmit(); true`); await sleep(4000);
  const { data: rows } = await admin.from("clients").select("full_name, phone, email").eq("studio_id", studio.id);
  check("client saved with phone and no email", rows.length === 1 && rows[0].phone === "+1 305 555 0199" && rows[0].email === null, JSON.stringify(rows));
  const { count } = await admin.from("cards").select("id", { count: "exact", head: true }).eq("studio_id", studio.id);
  check("card created", count === 1);
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  await admin.auth.admin.deleteUser(u.user.id);
  finish();
}
