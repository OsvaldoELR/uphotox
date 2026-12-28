// Uphotox's subscription (docs/plan-lanzamiento.md, step 1): a new studio
// starts a 7-day free trial (and the Editor off); the owner sees the days
// left and /plan offers $19/month or $190/year. When the trial ends the app
// sends everyone to /plan, the database closes the studio's data (RLS), the
// booking form keeps working 7 more days and then closes. The daily job
// emails «termina» and «terminó» once each. The platform panel puts the
// studio on a trial until a day or makes it a courtesy one (logged). The
// Stripe webhook refuses unsigned calls. With STRIPE_SECRET_KEY (a sandbox
// key) «Mensual» opens Stripe's checkout, the test card pays through the API
// and the signed subscription event makes the studio active.
// Temporary studio (14 dec 2026).
import { LOCAL_WEBHOOK_SECRET } from "../lib/stripe-local.mjs";
import { APP, admin, env, userClient, sleep, waitFor, check, fail, finish, logs, browser, signInAs } from "../lib/entorno.mjs";

const stamp = Date.now();
const users = [];
const DAY = 86_400_000;
const makeUser = async (tag) => {
  const email = `delivered+plan-${tag}-${stamp}@resend.dev`;
  const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `Prueba ${tag}` } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email, password };
};
const signIn = async (B, email, password) => {
  await signInAs(B, email);
};
const billingOf = async (id) => (await admin.from("studios").select("billing_status, trial_ends_at, billing_notice, stripe_customer_id, stripe_subscription_id, billing_interval, current_period_end").eq("id", id).single()).data;
const runPurge = async () => {
  const response = await fetch(`${APP}/api/cron/purge`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } });
  return response.ok ? response.json() : { status: response.status };
};
const iso = (offsetDays) => new Date(Date.now() + offsetDays * DAY).toISOString();

let S;
let P;
let platformAdmin;
let stripe = null;
try {
  const owner = await makeUser("duena");
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Plan ${stamp}`, owner_id: owner.id }).select("id, modules, billing_status, trial_ends_at").single();
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  const trialDays = (new Date(studio.trial_ends_at).getTime() - Date.now()) / DAY;
  check("new studio: 7-day free trial", studio.billing_status === "trialing" && trialDays > 6.9 && trialDays < 7.01, `${studio.billing_status} ${trialDays.toFixed(2)}`);
  check("new studio: Editor off by default", !studio.modules.includes("editor") && studio.modules.includes("galleries"), JSON.stringify(studio.modules));
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Solicitud", position: 1024, notify_client: false });
  const { data: type } = await admin.from("session_types").insert({ studio_id: studio.id, name: "Newborn" }).select("id").single();
  await admin.from("packages").insert({ studio_id: studio.id, session_type_id: type.id, name: "Básico", price: 300 });
  const slug = `plan-${stamp}`;
  await admin.from("booking_forms").insert({ studio_id: studio.id, slug, enabled: true, board_id: board.id });

  // 1. During the trial.
  S = await browser("owner", { width: 1280 });
  await signIn(S, owner.email, owner.password);
  await S.go(`${APP}/`, 8000);
  const banner = await S.evaluate(`document.querySelector("[data-billing-banner]")?.textContent ?? ""`);
  check("banner: «Te quedan 7 días de prueba gratis» with «Elegir mi plan»", banner.includes("Te quedan 7 días") && banner.includes("Elegir mi plan"), banner);
  await S.go(`${APP}/plan`, 8000);
  let text = await S.text();
  check("/plan: days left and both plans", text.includes("quedan 7 días") && text.includes("$19 al mes") && text.includes("$190 al año") && (await S.evaluate(`document.querySelectorAll("[data-plan]").length`)) === 2, text.slice(0, 300));

  // 2. Trial over: the app closes, the data too (RLS), nothing is deleted.
  await admin.from("studios").update({ trial_ends_at: iso(-1) }).eq("id", studio.id);
  await S.go(`${APP}/tableros`, 8000);
  check("trial over: every page goes to /plan", (await S.path()) === "/plan", await S.path());
  text = await S.text();
  check("/plan: «Tu prueba gratis terminó», form still open for clients", text.includes("Tu prueba gratis terminó") && text.includes("siguen abiertos para tus clientes"), text.slice(0, 400));
  const db = await userClient(owner.email, owner.password);
  check("database: the studio's boards are closed (RLS)", ((await db.from("boards").select("id")).data ?? []).length === 0);
  check("…but kept", ((await admin.from("boards").select("id").eq("studio_id", studio.id)).data ?? []).length === 1);
  const C = await browser("cliente");
  await C.go(`${APP}/reservar/${slug}`, 8000);
  check("booking form open during the 7-day grace", (await C.text()).includes("Newborn") && !(await C.text()).toUpperCase().includes("RESERVAS CERRADAS"));
  await admin.from("studios").update({ trial_ends_at: iso(-8) }).eq("id", studio.id);
  await C.go(`${APP}/reservar/${slug}`, 8000);
  check("after the grace: «Reservas cerradas»", (await C.text()).toUpperCase().includes("RESERVAS CERRADAS"));
  C.close();

  // 3. Trial emails from the daily job, once each.
  await admin.from("studios").update({ trial_ends_at: iso(1.5), billing_notice: null }).eq("id", studio.id);
  let purge = await runPurge();
  check("daily job: «termina» email", (await billingOf(studio.id)).billing_notice === "ending" && typeof purge.trialEmails === "number", JSON.stringify(purge));
  await admin.from("studios").update({ trial_ends_at: iso(-0.5) }).eq("id", studio.id);
  await runPurge();
  check("daily job: «terminó» email", (await billingOf(studio.id)).billing_notice === "ended");
  purge = await runPurge();
  check("…and not twice", (await billingOf(studio.id)).billing_notice === "ended");

  // 4. Platform panel: trial until a day, then courtesy.
  platformAdmin = await makeUser("plataforma");
  await admin.from("platform_admins").insert({ user_id: platformAdmin.id });
  P = await browser("plataforma", { width: 1280 });
  await signIn(P, platformAdmin.email, platformAdmin.password);
  await P.go(`${APP}/admin`, 9000);
  check("studio list: «Prueba vencida»", (await P.text()).includes("Prueba vencida") || (await P.text()).toUpperCase().includes("PRUEBA VENCIDA"));
  await P.go(`${APP}/admin/estudios/${studio.id}`, 9000);
  const until = new Date(Date.now() + 10 * DAY).toISOString().slice(0, 10);
  await P.type("#trial-until", until); await sleep(300);
  await P.exact("Cambiar la prueba"); await sleep(3000);
  let billing = await billingOf(studio.id);
  check("panel: trial until the chosen day", billing.billing_status === "trialing" && billing.trial_ends_at.startsWith(until) && billing.billing_notice === null, JSON.stringify(billing));
  await S.go(`${APP}/`, 8000);
  check("owner back in, with the days left", (await S.path()) === "/" && (await S.evaluate(`document.querySelector("[data-billing-banner]")?.textContent ?? ""`)).includes("Te quedan"));
  await P.go(`${APP}/admin/estudios/${studio.id}`, 9000);
  await P.exact("Dar cortesía (gratis)"); await sleep(3000);
  check("panel: courtesy", (await billingOf(studio.id)).billing_status === "comp");
  const { data: audit } = await admin.from("platform_audit").select("action").eq("studio_id", studio.id).eq("action", "billing");
  check("both changes in the platform log", (audit ?? []).length === 2, JSON.stringify(audit));
  await S.go(`${APP}/`, 8000);
  check("courtesy: no banner", (await S.evaluate(`document.querySelectorAll("[data-billing-banner]").length`)) === 0);

  // 5. Webhook without Stripe's signature.
  const hook = await fetch(`${APP}/api/stripe/webhook`, { method: "POST", body: "{}", headers: { "content-type": "application/json" } });
  check("webhook: refuses an unsigned call (400, or 503 without keys)", [400, 503].includes(hook.status), String(hook.status));

  // 6. Paying with Stripe's test card (sandbox key only).
  if (env.STRIPE_SECRET_KEY?.includes("_test_")) {
    const { createRequire } = await import("node:module");
    const { join } = await import("node:path");
    const { repo } = await import("../lib/entorno.mjs");
    const Stripe = createRequire(join(repo, "apps/app/package.json"))("stripe");
    stripe = new Stripe(env.STRIPE_SECRET_KEY);
    await admin.from("studios").update({ billing_status: "trialing", trial_ends_at: iso(5) }).eq("id", studio.id);
    await S.go(`${APP}/plan`, 8000);
    await S.click('[data-plan="month"]');
    const onStripe = await waitFor(async () => (await S.evaluate("location.host")).includes("stripe.com"), 30_000);
    check("«Mensual» opens Stripe's checkout page", onStripe === true, await S.evaluate("location.href"));
    // Paying on Stripe's page can't be automated any more (dec 2026: the
    // form lives in Stripe's frames, its layout changes between loads and an
    // invisible hCaptcha watches). So the test pays like the page would,
    // through Stripe's API with the test card, and Stripe's event reaches
    // the app's webhook: signed here with the local server's secret
    // (servidor.mjs), or sent by Stripe itself against a deployed app.
    const customer = (await billingOf(studio.id)).stripe_customer_id;
    check("the checkout created the studio's Stripe customer", customer?.startsWith("cus_"), String(customer));
    const card = await stripe.paymentMethods.attach("pm_card_visa", { customer });
    await stripe.customers.update(customer, { invoice_settings: { default_payment_method: card.id } });
    const [monthly] = (await stripe.prices.list({ lookup_keys: ["uphotox_mensual"] })).data;
    const created = await stripe.subscriptions.create({ customer, items: [{ price: monthly.id }], trial_end: Math.floor(Date.parse(iso(5)) / 1000) });
    if (new URL(APP).hostname === "localhost") {
      const payload = JSON.stringify({ id: `evt_prueba_${stamp}`, object: "event", type: "customer.subscription.created", created: Math.floor(Date.now() / 1000), data: { object: created } });
      const signature = stripe.webhooks.generateTestHeaderString({ payload, secret: LOCAL_WEBHOOK_SECRET });
      const hook = await fetch(`${APP}/api/stripe/webhook`, { method: "POST", body: payload, headers: { "content-type": "application/json", "stripe-signature": signature } });
      check("webhook: a signed subscription event is accepted", hook.ok, `${hook.status} ${await hook.text()}`);
    }
    await waitFor(async () => (await billingOf(studio.id)).billing_status === "active", 60_000).catch(() => {});
    billing = await billingOf(studio.id);
    check("studio active, monthly, with its Stripe ids", billing.billing_status === "active" && billing.billing_interval === "month" && billing.stripe_customer_id?.startsWith("cus_") && billing.stripe_subscription_id?.startsWith("sub_"), JSON.stringify(billing));
    const sub = await stripe.subscriptions.retrieve(billing.stripe_subscription_id);
    check("first charge waits for the end of the trial", sub.status === "trialing" && Math.abs(sub.trial_end * 1000 - (Date.now() + 5 * DAY)) < DAY, `${sub.status} ${sub.trial_end}`);
    await S.go(`${APP}/plan`, 8000);
    check("/plan: «Gestionar mi plan»", (await S.text()).toUpperCase().includes("GESTIONAR MI PLAN"));
    await S.press("Gestionar mi plan");
    const portal = await waitFor(async () => (await S.evaluate("location.host")).includes("billing.stripe.com"), 30_000);
    check("…opens Stripe's customer portal", portal === true, await S.evaluate("location.href"));
  } else {
    console.log("  (sin STRIPE_SECRET_KEY de sandbox: se omite el pago con la tarjeta de prueba)");
  }
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close();
  P?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  if (stripe) {
    const { data } = await admin.from("studios").select("stripe_customer_id").like("name", `%${stamp}`);
    for (const row of data ?? []) if (row.stripe_customer_id) await stripe.customers.del(row.stripe_customer_id).catch(() => {});
  }
  if (platformAdmin) await admin.from("platform_admins").delete().eq("user_id", platformAdmin.id);
  for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  const { count } = await admin.from("studios").select("id", { count: "exact", head: true }).like("name", `%${stamp}`);
  console.log(`cleanup: users deleted, temp studios left: ${count}`);
  finish();
}
