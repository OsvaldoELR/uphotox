// Pagos, phase 5b (docs/plan-pagos.md): from the card, «Pedir un pago» makes
// a /pagar/<token> link (deposit from Ajustes → Pagos, the rest, or another
// amount) sent by WhatsApp or email; the client pays on Stripe's page and
// the card, the board and the client page show it. «Apuntar un pago» writes
// down a Zelle. Refunds and repeated or unsigned events. A member without
// the permission sees no money, another studio can't read it and nobody
// can write a Stripe payment through the API.
//
// Needs servidor.mjs: its fake Stripe answers for the test studio's account
// (acct_pruebas…), «pays» its Checkout pages and signs the Connect events.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { APP, admin, browser, check, fail, finish, logs, out, signInAs, sleep, userClient, waitFor } from "../lib/entorno.mjs";
import { sendConnectEvent } from "../lib/stripe-falso.mjs";
import { FAKE_ACCOUNT_PREFIX } from "../lib/stripe-local.mjs";

const stamp = Date.now();
const users = [];
const studios = [];
const clientEmail = `delivered+cliente-cobros-${stamp}@resend.dev`;
const ownerEmail = `delivered+cobros-${stamp}@resend.dev`;
const account = `${FAKE_ACCOUNT_PREFIX}${stamp}`;
let S;
let C;
let M;

const mails = (to) => {
  const box = join(out, "correos.jsonl");
  return existsSync(box) ? readFileSync(box, "utf8").split("\n").filter((line) => line.includes(to)).map((line) => JSON.parse(line)) : [];
};
const paymentsOf = async (cardId) => (await admin.from("payments").select("*").eq("card_id", cardId).order("id")).data ?? [];
const block = (B) => B.evaluate(`document.querySelector("[data-card-payments]")?.textContent ?? null`);
const total = (B, name) => B.evaluate(`document.querySelector('[data-total="${name}"]')?.textContent ?? null`);
const badge = (B) => B.evaluate(`document.querySelector("[data-payment-badge]")?.textContent ?? null`);
const openCard = async (B, board, card) => {
  await B.go(`${APP}/tableros/${board}?tarjeta=${card}`, 6000);
  await waitFor(async () => (await total(B, "pagado")) !== null, 20_000).catch(() => {});
};
/** «Pagar» on the client page: the address of Stripe's page it opens. */
const payUrl = async (B) => {
  await B.press("Pagar $");
  return waitFor(async () => {
    const href = await B.evaluate("location.href");
    return href.includes("/pagar-falso/") ? href : null;
  }, 20_000);
};

try {
  const { data: u, error } = await admin.auth.admin.createUser({ email: ownerEmail, password: `Pw-${stamp}-9x`, email_confirm: true, user_metadata: { full_name: "Dueña Cobros" } });
  if (error) throw error;
  users.push(u.user.id);
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Cobros ${stamp}`, owner_id: u.user.id, whatsapp: "13055550123" }).select("id, modules, offline_payments, payment_methods, deposit_mode").single();
  studios.push(studio.id);
  await admin.from("studio_members").insert({ user_id: u.user.id, studio_id: studio.id, role: "owner" });
  check("new studios: offline payments on with the usual ways, no deposit", studio.offline_payments && studio.payment_methods.includes("Zelle") && studio.deposit_mode === "off");
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stage } = await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Agendada", position: 1024, notify_client: false }).select("id").single();
  const { data: type } = await admin.from("session_types").insert({ studio_id: studio.id, name: "Recién nacido", position: 1 }).select("id").single();
  const { data: pack } = await admin.from("packages").insert({ studio_id: studio.id, session_type_id: type.id, name: "Básico", price: 345, position: 1 }).select("id").single();
  const { data: extra } = await admin.from("extras").insert({ studio_id: studio.id, session_type_id: type.id, name: "Maquillaje", price: 50, position: 1 }).select("id").single();
  const { data: client } = await admin.from("clients").insert({ studio_id: studio.id, full_name: "Laura Gómez", email: clientEmail, phone: "+1 305 555 0199" }).select("id").single();
  const { data: card } = await admin.from("cards").insert({ studio_id: studio.id, board_id: board.id, stage_id: stage.id, client_id: client.id, title: "Recién nacido Mateo", position: 1024, session_type_id: type.id, package_id: pack.id }).select("id").single();
  await admin.from("card_extras").insert({ studio_id: studio.id, card_id: card.id, extra_id: extra.id });

  S = await browser("cobros", { width: 1280 });
  await signInAs(S, ownerEmail);
  await openCard(S, board.id, card.id);
  check("module off: the card has no «Pagos»", (await block(S)) === null);

  await admin.from("studios").update({ modules: [...studio.modules, "payments"] }).eq("id", studio.id);
  await openCard(S, board.id, card.id);
  check("module on: total of package + extras, nothing paid", (await total(S, "total")) === "$395" && (await total(S, "pagado")) === "$0" && (await total(S, "falta")) === "$395", `${await total(S, "total")} ${await total(S, "falta")}`);
  check("without Stripe yet: «Pedir un pago» is off, «Apuntar un pago» is there", (await S.press("Pedir un pago", `document.querySelector("[data-card-payments]")`)) === "disabled" && (await block(S)).includes("Apuntar un pago"));

  // Ajustes → Pagos: a $100 deposit and PayPal among the ways.
  await S.go(`${APP}/ajustes/pagos`, 7000);
  await S.evaluate(`document.querySelector('input[name="deposit-mode"][value="fixed"]').click()`);
  await sleep(300);
  await S.type("#deposit-amount", "100");
  await S.type('[aria-label="Otra forma de pago"]', "PayPal");
  await S.press("Añadir");
  await sleep(300);
  await S.press("Guardar", `document.querySelector('[data-testid="payment-rules"]')`);
  const rules = await waitFor(async () => {
    const { data } = await admin.from("studios").select("deposit_mode, deposit_amount, payment_methods").eq("id", studio.id).single();
    return data.deposit_mode === "fixed" ? data : null;
  });
  check("Ajustes saves the deposit and the new way of payment", rules?.deposit_amount === 100 && rules.payment_methods.includes("PayPal"), JSON.stringify(rules));
  const { error: badDeposit } = await (await userClient(ownerEmail)).from("studios").update({ deposit_mode: "percent", deposit_amount: 150 }).eq("id", studio.id);
  check("the database refuses a deposit of 150 %", Boolean(badDeposit));

  // The studio's Stripe account (the fake one), not active yet in our row:
  // asking for a payment reads it again.
  await admin.from("studios").update({ stripe_account_id: account, payments_status: "incomplete" }).eq("id", studio.id);
  await openCard(S, board.id, card.id);
  check("«Pedir un pago»", (await S.press("Pedir un pago", `document.querySelector("[data-card-payments]")`)) === "ok");
  await sleep(500);
  const options = await S.evaluate(`[...document.querySelectorAll('[data-card-payments] input[name="kind"]')].map((r) => r.parentElement.textContent.trim())`);
  check("options: the deposit, the whole rest, another amount", JSON.stringify(options) === JSON.stringify(["Depósito · $100", "Resto · $395", "Otra cantidad"]), JSON.stringify(options));
  await S.press("Crear enlace de pago");
  const [deposit] = await waitFor(async () => {
    const rows = await paymentsOf(card.id);
    return rows.length ? rows : null;
  });
  check("a pending $100 deposit with its link", deposit?.amount_cents === 10_000 && deposit.kind === "deposit" && deposit.status === "pending" && deposit.method === "stripe" && deposit.token?.length >= 32, JSON.stringify(deposit));
  check("the studio's status was read again from Stripe", (await admin.from("studios").select("payments_status").eq("id", studio.id).single()).data.payments_status === "active");
  await sleep(1500);
  const whatsapp = await S.evaluate(`[...document.querySelectorAll("[data-card-payments] a")].find((a) => a.textContent.includes("WhatsApp"))?.href ?? ""`);
  check("WhatsApp goes to the client's number with the link", whatsapp.startsWith("https://wa.me/13055550199?text=") && decodeURIComponent(whatsapp).includes(`/pagar/${deposit.token}`), whatsapp);
  await S.evaluate(`document.querySelector("[data-card-payments]")?.scrollIntoView({ block: "start" })`);
  await S.shot("cobros-tarjeta.png");
  check("«Enviar por correo»", (await S.press("Enviar por correo")) === "ok");
  const sent = await waitFor(() => mails(clientEmail).find((mail) => mail.links.some((link) => link.includes(`/pagar/${deposit.token}`))) ?? null);
  check("the client gets the link by email, from the studio", Boolean(sent) && sent.subject.includes("$100") && sent.from.startsWith("Estudio Cobros"), JSON.stringify(sent?.subject));

  await S.go(`${APP}/tableros/${board.id}`, 5000);
  check("board: «Sin pagar»", (await badge(S)) === "Sin pagar", String(await badge(S)));

  // The client pays (fake Stripe sends the signed event).
  C = await browser("cobros-cliente", { width: 420 });
  await C.go(`${APP}/pagar/${deposit.token}`, 6000);
  check("the client page: what, how much and «Pagar»", (await C.evaluate(`document.querySelector('[data-testid="pay-amount"]')?.textContent`)) === "$100" && (await C.text()).includes("depósito de tu sesión de recién nacido"));
  await C.shot("cobros-cliente.png");
  const checkout = await payUrl(C);
  check("«Pagar» opens a Stripe page", String(checkout).includes("/pagar-falso/cs_test_pruebas"), String(checkout));
  await C.go(`${APP}/pagar/${deposit.token}`, 5000);
  check("pressing again reuses the same page", (await payUrl(C)) === checkout);
  await C.press("Pagar con tarjeta");
  check("back from Stripe: paid", Boolean(await waitFor(async () => (await C.evaluate(`document.querySelector('[data-testid="pay-card"]')?.dataset.payState`)) === "paid", 20_000)));
  await C.shot("cobros-pagado.png");
  const [paidDeposit] = await paymentsOf(card.id);
  check("the payment is paid with its PaymentIntent", paidDeposit.status === "paid" && paidDeposit.payment_intent_id?.startsWith("pi_pruebas") && Boolean(paidDeposit.paid_at));
  const { data: events } = await admin.from("card_events").select("kind, detail").eq("card_id", card.id);
  check("the card's history: asked and paid, without amounts", events.some((e) => e.kind === "payment_requested") && events.some((e) => e.kind === "payment_received" && !e.detail.includes("$")), JSON.stringify(events.map((e) => e.kind)));
  const notice = await waitFor(() => mails(ownerEmail).find((mail) => mail.subject.startsWith("Pago recibido")) ?? null);
  check("«Pago recibido» to the owner", Boolean(notice) && notice.subject.includes("$100"), JSON.stringify(notice?.subject));
  await S.go(`${APP}/tableros/${board.id}`, 5000);
  check("board: «Falta $295»", (await badge(S)) === "Falta $295", String(await badge(S)));

  // Another amount, paid without the event: the return page reads it.
  await openCard(S, board.id, card.id);
  await S.press("Pedir un pago", `document.querySelector("[data-card-payments]")`);
  await sleep(500);
  const kinds = await S.evaluate(`[...document.querySelectorAll('[data-card-payments] input[name="kind"]')].map((r) => r.value)`);
  check("after the deposit it is not offered again", JSON.stringify(kinds) === JSON.stringify(["balance", "other"]), JSON.stringify(kinds));
  await S.evaluate(`document.querySelector('[data-card-payments] input[name="kind"][value="other"]').click()`);
  await sleep(300);
  await S.type(`#pay-amount-${card.id}`, "45");
  await S.type(`#pay-description-${card.id}`, "Fotos extra impresas");
  await S.press("Crear enlace de pago");
  const other = await waitFor(async () => (await paymentsOf(card.id)).find((p) => p.kind === "other") ?? null);
  check("«Otra cantidad» with its own text", other?.amount_cents === 4500 && other.description === "Fotos extra impresas");
  await C.go(`${APP}/pagar/${other.token}`, 5000);
  await payUrl(C);
  await C.press("Pagar sin aviso");
  check("without Stripe's event the return page marks it paid", Boolean(await waitFor(async () => (await paymentsOf(card.id)).find((p) => p.id === other.id)?.status === "paid", 15_000)));

  // The rest, then cancelled: the link stops and its Stripe page closes.
  await openCard(S, board.id, card.id);
  await S.press("Pedir un pago", `document.querySelector("[data-card-payments]")`);
  await sleep(500);
  const restLabel = await S.evaluate(`document.querySelector('[data-card-payments] input[value="balance"]')?.parentElement.textContent.trim()`);
  check("the rest is what is left: $250", restLabel === "Resto · $250", String(restLabel));
  await S.press("Crear enlace de pago");
  const rest = await waitFor(async () => (await paymentsOf(card.id)).find((p) => p.kind === "balance") ?? null);
  await C.go(`${APP}/pagar/${rest.token}`, 5000);
  const restPage = await payUrl(C);
  await sleep(1500);
  await S.press("Cancelar", `document.querySelector('[data-payment-id="${rest.id}"]')`);
  check("«Cancelar» cancels it", Boolean(await waitFor(async () => (await paymentsOf(card.id)).find((p) => p.id === rest.id)?.status === "canceled")));
  const closed = await waitFor(async () => {
    const list = await (await fetch(`http://127.0.0.1:${process.env.FAKE_RESEND_PORT ?? 3999}/stripe-falso/sesiones`)).json();
    return list.find((session) => restPage.endsWith(session.id))?.status === "expired" || null;
  }, 15_000).catch(() => null);
  check("…and closes its Stripe page", closed === true);
  await C.go(`${APP}/pagar/${rest.token}`, 5000);
  check("the cancelled link says so", (await C.evaluate("document.body.textContent")).includes("ya no está activo"));

  // Written down: the rest by Zelle.
  await openCard(S, board.id, card.id);
  check("«Apuntar un pago»", (await S.press("Apuntar un pago")) === "ok");
  await sleep(500);
  await S.type(`#rec-amount-${card.id}`, "250");
  await S.evaluate(`(() => { const s = document.querySelector("#rec-method-${card.id}"); s.value = "Zelle"; s.dispatchEvent(new Event("change", { bubbles: true })); })()`);
  await S.press("Apuntar pago");
  const zelle = await waitFor(async () => (await paymentsOf(card.id)).find((p) => p.method === "offline") ?? null);
  check("a $250 Zelle, paid", zelle?.amount_cents === 25_000 && zelle.method_label === "Zelle" && zelle.status === "paid");
  await sleep(1500);
  check("the card: nothing left", (await total(S, "falta")) === "$0", String(await total(S, "falta")));
  await S.go(`${APP}/tableros/${board.id}`, 5000);
  check("board: «Pagado»", (await badge(S)) === "Pagado", String(await badge(S)));
  await S.shot("cobros-tablero.png");

  // A refund from Pagos (Stripe tells us): the deposit back.
  const refund = { id: "ch_pruebas", object: "charge", payment_intent: paidDeposit.payment_intent_id, amount: 10_000, amount_refunded: 10_000 };
  const hook = await sendConnectEvent(APP, "charge.refunded", refund, account);
  check("a signed Connect event is accepted", hook.ok, String(hook.status));
  check("the deposit shows as refunded", Boolean(await waitFor(async () => (await paymentsOf(card.id)).find((p) => p.id === deposit.id)?.status === "refunded")));
  await S.go(`${APP}/tableros/${board.id}`, 5000);
  check("board: «Falta $100» again", (await badge(S)) === "Falta $100", String(await badge(S)));
  const wrongAccount = await sendConnectEvent(APP, "charge.refunded", { ...refund, amount_refunded: 5000 }, `${FAKE_ACCOUNT_PREFIX}otra${stamp}`);
  check("an event of another account changes nothing", wrongAccount.ok && (await paymentsOf(card.id)).find((p) => p.id === deposit.id)?.refunded_cents === 10_000);
  const unsigned = await fetch(`${APP}/api/stripe/connect-webhook`, { method: "POST", body: "{}", headers: { "content-type": "application/json" } });
  check("an unsigned call is refused", unsigned.status === 400, String(unsigned.status));

  // The client page: what they paid in all their sessions.
  await S.go(`${APP}/clientes/${client.id}`, 6000);
  await S.shot("cobros-ficha.png");
  check("client page: $295 paid", (await S.evaluate(`document.querySelector("[data-client-paid]")?.textContent`)) === "$295", String(await S.evaluate(`document.querySelector("[data-client-paid]")?.textContent`)));

  // «Quitar» a written-down payment.
  await openCard(S, board.id, card.id);
  await S.press("Quitar", `document.querySelector('[data-payment-id="${zelle.id}"]')`);
  check("«Quitar» removes the Zelle", Boolean(await waitFor(async () => !(await paymentsOf(card.id)).some((p) => p.id === zelle.id))));

  // Nobody writes a Stripe payment or marks one paid through the API.
  const owner = await userClient(ownerEmail);
  const { error: forged } = await owner.from("payments").insert({ studio_id: studio.id, card_id: card.id, kind: "other", description: "x", amount_cents: 100, method: "stripe", status: "paid", paid_at: new Date().toISOString() });
  check("a member can't create a Stripe payment", Boolean(forged));
  const { data: marked } = await owner.from("payments").update({ note: "pagado" }).eq("id", rest.id).select("id");
  check("…nor change one", !marked?.length);

  // A member who only sees the boards; another studio.
  const { data: mate } = await admin.auth.admin.createUser({ email: `delivered+cobros-ayudante-${stamp}@resend.dev`, password: `Pw-${stamp}-9x`, email_confirm: true });
  users.push(mate.user.id);
  await admin.from("studio_members").insert({ user_id: mate.user.id, studio_id: studio.id, role: "assistant", permissions: ["boards.view", "clients.view"] });
  M = await browser("cobros-ayudante", { width: 1280 });
  await signInAs(M, `delivered+cobros-ayudante-${stamp}@resend.dev`);
  await openCard(M, board.id, card.id);
  check("without payments.view: no «Pagos» in the card", (await block(M)) === null);
  await M.go(`${APP}/tableros/${board.id}`, 5000);
  check("…and no marks on the board", (await badge(M)) === null);
  const { data: seen } = await (await userClient(`delivered+cobros-ayudante-${stamp}@resend.dev`)).from("payments").select("id");
  check("…nor through the API", !seen?.length);
  const { data: u2 } = await admin.auth.admin.createUser({ email: `delivered+cobros-vecina-${stamp}@resend.dev`, password: `Pw-${stamp}-9x`, email_confirm: true });
  users.push(u2.user.id);
  const { data: neighbour } = await admin.from("studios").insert({ name: `Vecina ${stamp}`, owner_id: u2.user.id }).select("id, modules").single();
  studios.push(neighbour.id);
  await admin.from("studio_members").insert({ user_id: u2.user.id, studio_id: neighbour.id, role: "owner" });
  await admin.from("studios").update({ modules: [...neighbour.modules, "payments"] }).eq("id", neighbour.id);
  const { data: theirs } = await (await userClient(`delivered+cobros-vecina-${stamp}@resend.dev`)).from("payments").select("id");
  check("another studio sees none of them", !theirs?.length);

  check("no errors in the browser", logs.length === 0, logs.join("\n"));
} catch (error) {
  fail();
  console.error(error);
} finally {
  S?.close();
  C?.close();
  M?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  for (const id of studios) await admin.from("studios").delete().eq("id", id);
  for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  finish();
}
