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
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  await admin.auth.admin.deleteUser(u.user.id);
  finish();
}
