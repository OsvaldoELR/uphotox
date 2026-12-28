// The deposit when booking (phase 5c of docs/plan-pagos.md): off by default,
// Ajustes → Formulario turns it on (hold hours, reminder, policy). The form
// saves the booking first: the client, the card and a held time; then the
// deposit is a second step, paid there or later from the email. Paid = firm
// on the board and the agenda, and both sides get their email. A client who
// pays by Zelle is confirmed too and the link stops. Needs servidor.mjs
// (fake Stripe and Resend). The deadlines are in deposito-plazos.mjs.
import { APP, admin, browser, check, fail, finish, logs, signInAs, waitFor } from "../lib/entorno.mjs";
import { at, book, cardOf, HOUR, mails, makeStudio, openCard, pay, wednesday } from "../lib/deposito.mjs";

const stamp = Date.now();
const anaMail = `delivered+dep-ana-${stamp}@resend.dev`;
let s; let S; let C;

try {
  s = await makeStudio("deposito", stamp);
  C = await browser("deposito-cliente", { width: 420, height: 900 });
  const plain = await book(C, s.slug, { time: "09:00", name: "Pau Sin Depósito" });
  const pau = await cardOf(s.studio.id, "Pau Sin Depósito");
  check("off by default: books as always, nothing to pay", plain.title?.includes("Reserva recibida") && plain.note === null && pau.hold_until === null && pau.payments.length === 0, plain.title);

  S = await browser("deposito", { width: 1280 });
  await signInAs(S, s.email);
  await S.go(`${APP}/ajustes/formulario`, 4000);
  await waitFor(() => S.evaluate(`Boolean(document.querySelector("#booking-deposit"))`));
  await S.click("#booking-deposit");
  await waitFor(() => S.evaluate(`Boolean(document.querySelector("#booking-policy"))`));
  check("Ajustes: 24 hours unless changed", (await S.evaluate(`document.querySelector("#booking-hold").value`)) === "24");
  await S.type("#booking-policy", "No se devuelve con menos de 48 horas.");
  await S.evaluate(`document.querySelector("[data-booking-deposit]").scrollIntoView({ block: "center" })`);
  await S.shot("deposito-ajustes.png");
  await S.evaluate(`[...document.querySelector("#booking-deposit").closest("form").querySelectorAll('button[type="submit"]')].at(-1).click(); true`);
  const saved = await waitFor(async () => {
    const { data } = await admin.from("booking_forms").select("deposit_enabled, deposit_hold_hours, deposit_reminder, deposit_policy").eq("id", s.formId).single();
    return data.deposit_enabled ? data : null;
  });
  check("Ajustes saves it", saved?.deposit_hold_hours === 24 && saved.deposit_reminder && saved.deposit_policy.includes("48 horas"), JSON.stringify(saved));

  // Ana: the booking is saved before any payment.
  const first = await book(C, s.slug, { time: "11:00", name: "Ana Depósito", email: anaMail, phone: "786 555 0104" });
  check("the form says nothing is paid now", first.note?.includes("Ahora no pagas nada") && first.note.includes("$100"), first.note);
  check("then: the request is in", first.title?.includes("¡Ya tenemos tu solicitud!"), first.title);
  const ana = await cardOf(s.studio.id, "Ana Depósito");
  const hours = (Date.parse(ana.hold_until) - Date.now()) / HOUR;
  check("client and card saved, time held 24 h, $100 asked", new Date(ana.session_at).toISOString() === at(wednesday, "11:00") && hours > 23.8 && hours < 24.1 && ana.payments[0]?.amount_cents === 10_000 && ana.payments[0].status === "pending", JSON.stringify(ana));
  const offer = await C.evaluate(`document.querySelector("[data-deposit-offer]")?.textContent ?? ""`);
  check("step two: amount, policy and the way to pay later", offer.includes("$100") && offer.includes("48 horas") && offer.includes("por correo"), offer);
  await C.shot("deposito-gracias.png");
  const link = await waitFor(() => mails(anaMail).find((mail) => mail.subject.startsWith("Asegura tu fecha")) ?? null);
  check("the client gets the link by email", link?.links.some((href) => href.includes(`/pagar/${ana.payments[0].token}`)), JSON.stringify(link?.subject));
  check("the owner: «Nueva prereserva»", Boolean(await waitFor(() => mails(s.email).find((mail) => mail.subject.startsWith("Nueva prereserva")) ?? null)));

  // Nobody else can take it meanwhile.
  await S.go(`${APP}/agenda?vista=semana&dia=${wednesday}`, 4000);
  check("agenda: held, dashed", (await S.evaluate(`document.querySelector('[data-entry-id="${ana.id}"]')?.className ?? ""`)).includes("border-dashed"));
  await S.go(`${APP}/tableros/${s.board.id}`, 3500);
  check("board: «Prereserva»", (await S.evaluate(`document.querySelector('[data-card-hold="held"]')?.textContent ?? ""`)).startsWith("Prereserva · hasta el"));

  // She pays from the last screen.
  await C.press("Pagar el depósito");
  await waitFor(() => C.evaluate(`Boolean(document.querySelector("[data-pay-booking]"))`));
  await C.shot("deposito-pagar.png");
  check("pays there and then", Boolean(await pay(C)));
  check("…and reads that it is confirmed", (await C.evaluate("document.body.textContent")).includes("Tu sesión está confirmada"));
  const firm = await cardOf(s.studio.id, "Ana Depósito");
  check("paid: the booking is firm", firm.hold_until === null && firm.payments[0].status === "paid");
  check("«Tu reserva está confirmada» to the client", Boolean(await waitFor(() => mails(anaMail).find((mail) => mail.subject.startsWith("Tu reserva está confirmada")) ?? null)));
  check("«Pago recibido» to the owner", Boolean(await waitFor(() => mails(s.email).find((mail) => mail.subject.startsWith("Pago recibido")) ?? null)));
  await S.go(`${APP}/tableros/${s.board.id}`, 3500);
  check("board: no longer waiting", (await S.evaluate(`document.querySelectorAll("[data-card-hold]").length`)) === 0);

  // Bea has no email: the link is on the screen. She pays by Zelle.
  const second = await book(C, s.slug, { time: "14:00", name: "Bea Zelle", phone: "786 555 0102" });
  check("a held time is not offered to others", second.sent && !second.offered.includes("11:00"), JSON.stringify(second.offered));
  const bea = await cardOf(s.studio.id, "Bea Zelle");
  check("without email the link is on the screen", (await C.evaluate(`document.querySelector("[data-deposit-offer]").textContent`)).includes(`/pagar/${bea.payments[0].token}`));
  await openCard(S, s.board.id, bea.id);
  await S.evaluate(`document.querySelector("[data-hold-notice]")?.scrollIntoView({ block: "center" })`);
  await S.shot("deposito-tarjeta.png");
  await waitFor(async () => (await S.press("Apuntar un pago")) === "ok");
  await waitFor(() => S.evaluate(`Boolean(document.querySelector("#rec-amount-${bea.id}"))`));
  await S.type(`#rec-amount-${bea.id}`, "100");
  await S.press("Apuntar pago");
  const zelle = await waitFor(async () => {
    const now = await cardOf(s.studio.id, "Bea Zelle");
    return now.hold_until === null && now.payments.some((p) => p.status === "canceled") ? now : null;
  });
  check("paid outside: firm, and the link no longer charges", Boolean(zelle), JSON.stringify(zelle?.payments));
  check("no errors in the browser", logs.length === 0, logs.join("\n"));
} catch (error) {
  fail();
  console.error(error);
} finally {
  S?.close();
  C?.close();
  if (s) {
    await admin.from("studios").delete().eq("id", s.studio.id);
    await admin.auth.admin.deleteUser(s.userId).catch(() => {});
  }
  finish();
}
