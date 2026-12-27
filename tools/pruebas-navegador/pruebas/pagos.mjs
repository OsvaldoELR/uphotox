// Pagos, phase 5a (docs/plan-pagos.md): the module is off for a new studio;
// turned on, the owner sees «Ten a mano», the four cards and «Activar
// cobros», which creates a v2 Stripe account (no Stripe Dashboard, Stripe
// owns fees and losses) and opens Stripe's onboarding inside Uphotox. Pagos
// shows the balance, payouts and payments tabs to the owner and only the
// payments to a member with payments.view; without it, a 404. Members can't
// write the account id. The pages drop COEP/COOP for Stripe's iframes and
// raise no CSP violation. Needs the sandbox keys in apps/app/.env.local
// (STRIPE_SECRET_KEY sk_test_…, NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY); the
// Stripe account it creates is closed at the end.
import { APP, admin, browser, check, env, fail, finish, logs, require, signInAs, sleep, userClient, waitFor } from "../lib/entorno.mjs";

const Stripe = require("stripe");
const stamp = Date.now();
const users = [];
const studios = [];
let accountId = null;
let S;
let M;

const inMenu = (B) => B.evaluate(`Boolean(document.querySelector('[data-sidebar="menu-button"][href="/pagos"]'))`);
const text = (B) => B.evaluate("document.body.textContent");
const notFound = async (B) => /404|no existe|no se encontr/i.test(await text(B));
const stripeFrame = (B) => B.evaluate(`[...document.querySelectorAll("iframe")].some((f) => (f.src || "").includes("stripe.com"))`);

try {
  if (!(env.STRIPE_SECRET_KEY?.startsWith("sk_test_") && env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.startsWith("pk_test_"))) {
    throw new Error("Hacen falta las claves del sandbox de Stripe en apps/app/.env.local");
  }
  const stripe = new Stripe(env.STRIPE_SECRET_KEY);

  const email = `delivered+pagos-${stamp}@resend.dev`;
  const { data: u, error } = await admin.auth.admin.createUser({ email, password: `Pw-${stamp}-9x`, email_confirm: true, user_metadata: { full_name: "Dueña Pagos" } });
  if (error) throw error;
  users.push(u.user.id);
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Pagos ${stamp}`, owner_id: u.user.id, whatsapp: "13055550123" }).select("id, modules, payments_status").single();
  studios.push(studio.id);
  await admin.from("studio_members").insert({ user_id: u.user.id, studio_id: studio.id, role: "owner" });
  check("a new studio has Pagos off and no account", !studio.modules.includes("payments") && studio.payments_status === "none");

  S = await browser("pagos", { width: 1280 });
  await signInAs(S, email);
  await S.go(`${APP}/pagos`, 6000);
  check("module off: /pagos is a 404 and not in the menu", (await notFound(S)) && !(await inMenu(S)));
  await S.go(`${APP}/ajustes/pagos`, 5000);
  check("module off: Ajustes → Pagos is a 404", await notFound(S));

  await admin.from("studios").update({ modules: [...studio.modules, "payments"] }).eq("id", studio.id);
  await S.go(`${APP}/ajustes`, 6000);
  check("Ajustes lists Pagos with its status", (await text(S)).includes("Cobros sin activar"));

  await S.go(`${APP}/ajustes/pagos`, 6000);
  const page = await text(S);
  const listed = { box: await S.evaluate(`Boolean(document.querySelector('[data-testid="payments-checklist"]'))`), ssn: page.includes("SSN"), itin: page.includes("ITIN"), bank: page.includes("banco") };
  check("«Antes de empezar» lists what to have at hand", Object.values(listed).every(Boolean), JSON.stringify(listed));
  check("four cards, none done yet", (await S.evaluate(`[...document.querySelectorAll('[data-testid="payments-steps"] li')].map((li) => li.dataset.done).join(",")`)) === "false,false,false,false");
  check("status: not active yet", (await S.evaluate(`document.querySelector('[data-testid="payments-status"]')?.dataset.status`)) === "none");
  check("Pagos is in the menu", await inMenu(S));

  const headers = await S.evaluate(`fetch("/ajustes/pagos").then((r) => ({ coep: r.headers.get("cross-origin-embedder-policy"), coop: r.headers.get("cross-origin-opener-policy"), csp: r.headers.get("content-security-policy") }))`);
  check("Stripe pages drop COEP and COOP and allow connect-js", !headers.coep && !headers.coop && headers.csp.includes("https://connect-js.stripe.com"));
  const other = await S.evaluate(`fetch("/ajustes").then((r) => ({ coep: r.headers.get("cross-origin-embedder-policy"), csp: r.headers.get("content-security-policy") }))`);
  check("other pages keep COEP and no Stripe hosts", other.coep === "require-corp" && !other.csp.includes("connect-js.stripe.com"));

  check("«Activar cobros»", (await S.press("Activar cobros")) === "ok");
  const row = await waitFor(async () => {
    const { data } = await admin.from("studios").select("stripe_account_id, payments_status").eq("id", studio.id).single();
    return data?.stripe_account_id ? data : null;
  }, 40_000);
  accountId = row?.stripe_account_id ?? null;
  check("a Stripe account was created and stored", /^acct_/.test(accountId ?? ""), accountId ?? "none");
  check("its status is incomplete (the studio has to finish the alta)", row?.payments_status === "incomplete", row?.payments_status);

  const account = await stripe.v2.core.accounts.retrieve(accountId, { include: ["configuration.merchant", "defaults", "requirements"] });
  check("no Stripe Dashboard; Stripe collects fees and owns losses", account.dashboard === "none" && account.defaults?.responsibilities?.fees_collector === "stripe" && account.defaults?.responsibilities?.losses_collector === "stripe");
  check("Uphotox filled the activity and the phone", account.configuration?.merchant?.mcc === "7221" && !(account.requirements?.entries ?? []).some((e) => e.description === "configuration.merchant.support.phone"));
  check("tagged with the studio", account.metadata?.studio_id === String(studio.id));

  check("Stripe's onboarding opens inside the page", Boolean(await waitFor(async () => (await S.evaluate(`Boolean(document.querySelector('[data-testid="payments-onboarding"]'))`)) && (await stripeFrame(S)), 40_000)));
  await S.shot("pagos-alta.png");

  await S.press("Activar cobros");
  await sleep(2000);
  const { count } = await admin.from("studios").select("id", { count: "exact", head: true }).eq("id", studio.id).eq("stripe_account_id", accountId);
  check("a second click keeps the same account", count === 1);

  await S.go(`${APP}/pagos`, 8000);
  check("Pagos: tabs Saldo, Cobros, Disputas, Documentos for the owner", (await S.evaluate(`[...document.querySelectorAll('[role="tab"]')].map((t) => t.textContent).join(",")`)) === "Saldo,Cobros,Disputas,Documentos");
  check("Pagos says the alta is not finished", (await text(S)).includes("Te falta terminar el alta"));
  check("Stripe's balance loads", Boolean(await waitFor(() => stripeFrame(S), 40_000)));
  await S.shot("pagos-saldo.png");

  // Members can't touch the account id.
  const owner = await userClient(email);
  const { error: writeError, count: written } = await owner.from("studios").update({ stripe_account_id: "acct_hackhackhack" }, { count: "exact" }).eq("id", studio.id);
  check("not even the owner can write the account id directly", Boolean(writeError) || written === 0, writeError?.message ?? `count ${written}`);

  // A member who may see the payments.
  const viewer = `delivered+pagos-ver-${stamp}@resend.dev`;
  const { data: v } = await admin.auth.admin.createUser({ email: viewer, password: `Pw-${stamp}-9x`, email_confirm: true });
  users.push(v.user.id);
  await admin.from("studio_members").insert({ user_id: v.user.id, studio_id: studio.id, role: "assistant", permissions: ["boards.view", "payments.view"] });
  M = await browser("pagos-equipo", { width: 1280 });
  await signInAs(M, viewer);
  await M.go(`${APP}/pagos`, 8000);
  check("payments.view: only Cobros and Disputas", (await M.evaluate(`[...document.querySelectorAll('[role="tab"]')].map((t) => t.textContent).join(",")`)) === "Cobros,Disputas");
  check("…and the note about refunds", (await text(M)).includes("Pedir pagos, devolverlos y responder disputas"));
  await M.go(`${APP}/ajustes/pagos`, 5000);
  check("payments.view without settings.manage: no Ajustes → Pagos", await notFound(M));

  // Without the permission.
  await admin.from("studio_members").update({ permissions: ["boards.view"] }).eq("user_id", v.user.id);
  await M.go(`${APP}/pagos`, 6000);
  check("without payments.view: 404 and not in the menu", (await notFound(M)) && !(await inMenu(M)));

  check("no errors in the browser", logs.length === 0, logs.join("\n"));
} catch (error) {
  fail();
  console.error(error);
} finally {
  S?.close();
  M?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  if (accountId) {
    await new Stripe(env.STRIPE_SECRET_KEY).v2.core.accounts.close(accountId, { applied_configurations: ["merchant"] }).catch((e) => console.log("no se pudo cerrar la cuenta de prueba:", e.message));
  }
  for (const id of studios) await admin.from("studios").delete().eq("id", id);
  for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  finish();
}
