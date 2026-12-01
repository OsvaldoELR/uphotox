// A new owner creates their studio from a browser in Chicago: the studio
// takes America/Chicago. Temporary user, deleted at the end.
import { APP, admin, sleep, check, fail, finish, logs, browser } from "../lib/entorno.mjs";

const stamp = Date.now();
const email = `delivered+onboarding-tz-${stamp}@resend.dev`;
const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
const { data: u, error: ue } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: "Dueña Chicago" } });
if (ue) throw ue;
let S;
try {
  S = await browser("chicago", { timezone: "America/Chicago" });
  await S.go(`${APP}/sign-in`, 7000);
  await S.type("#email", email); await S.type("#password", password);
  await S.evaluate(`document.querySelector("form").requestSubmit(); true`); await sleep(7000);
  await S.go(`${APP}/onboarding`, 7000);
  check("onboarding page", (await S.path()) === "/onboarding", await S.path());
  await S.type("#name", `Estudio Chicago ${stamp}`);
  await S.evaluate(`document.querySelector("#name").form.requestSubmit(); true`); await sleep(9000);
  const { data: studio } = await admin.from("studios").select("timezone").eq("owner_id", u.user.id).maybeSingle();
  check("the studio takes the browser's zone", studio?.timezone === "America/Chicago", studio?.timezone ?? "no studio");
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  await admin.auth.admin.deleteUser(u.user.id);
  const { count } = await admin.from("studios").select("id", { count: "exact", head: true }).like("name", `%${stamp}`);
  console.log(`cleanup: user deleted, temp studios left: ${count}`);
  finish();
}
