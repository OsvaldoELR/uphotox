// The reset-password email links to {{ .SiteURL }}/auth/confirm?token_hash=…
// (docs/supabase-auth-emails). Rebuild that link with a real token and open
// it in a fresh browser (not the one that asked): it must land on
// /update-password with a session. Temporary user, deleted at the end.
import { APP, admin, check, fail, finish, logs, browser } from "../lib/entorno.mjs";

const email = `delivered+reset-${Date.now()}@resend.dev`;
const { data: u, error: ue } = await admin.auth.admin.createUser({ email, password: `Pw-${Math.random().toString(36).slice(2)}-9x`, email_confirm: true });
if (ue) throw ue;
let S;
try {
  const { data: link, error } = await admin.auth.admin.generateLink({ type: "recovery", email });
  if (error) throw error;
  S = await browser("reset");
  await S.go(`${APP}/auth/confirm?token_hash=${link.properties.hashed_token}&type=recovery&next=/update-password`, 9000);
  const landed = await S.evaluate("location.href");
  check("recovery link lands on /update-password", new URL(landed).pathname === "/update-password", landed.replace(/token_hash=[^&]+/, "token_hash=…"));
  check("with a session (the form to set the password)", (await S.evaluate(`Boolean(document.querySelector('input[type="password"]'))`)) === true);

  // Open redirect (fixed 14 dec 2026): a tab in «next» made the browser read
  // "/<tab>/evil.example" as "//evil.example", another site.
  const { data: again } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  const res = await fetch(`${APP}/auth/confirm?token_hash=${again.properties.hashed_token}&type=magiclink&next=/%09/evil.example`, { redirect: "manual" });
  const location = res.headers.get("location") ?? "";
  check("a link's «next» can't send anyone to another site", [302, 303, 307].includes(res.status) && new URL(location, APP).origin === new URL(APP).origin, `${res.status} ${location}`);
  const signIn = await fetch(`${APP}/sign-in?next=/%09/evil.example`);
  const hidden = (await signIn.text()).match(/<input[^>]*name="next"[^>]*>/)?.[0] ?? "";
  check("the sign-in form drops a «next» that leads away", hidden.includes('value="/"') && !hidden.includes("evil"), hidden);
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  await admin.auth.admin.deleteUser(u.user.id);
  finish();
}
