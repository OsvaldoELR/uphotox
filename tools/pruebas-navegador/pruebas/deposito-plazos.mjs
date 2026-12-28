// The deadlines of the deposit when booking (phase 5c): one reminder in the
// morning while the time is held, never two; past the deadline the time is
// free for others and the card stays; paying late gets the same time back if
// nobody took it, or picks another first; the studio can give 24 hours more
// or confirm without a deposit; Marketing follows up on the unpaid ones.
// Needs servidor.mjs (fake Stripe and Resend).
import { APP, admin, browser, check, env, fail, finish, logs, signInAs, sleep, waitFor } from "../lib/entorno.mjs";
import { at, book, cardOf, HOUR, mails, makeStudio, onStripe, openCard, pay, pressPay, setHold, wednesday } from "../lib/deposito.mjs";

const stamp = Date.now();
const mail = (who) => `delivered+plazo-${who}-${stamp}@resend.dev`;
const cron = () => fetch(`${APP}/api/cron/campaigns`, { headers: { authorization: `Bearer ${env.CRON_SECRET}` } });
let s; let S; let C;

try {
  s = await makeStudio("plazos", stamp, { deposit_enabled: true });
  C = await browser("plazos-cliente", { width: 420, height: 900 });
  S = await browser("plazos", { width: 1280 });
  await signInAs(S, s.email);

  await book(C, s.slug, { time: "11:00", name: "Carla Plazo", email: mail("carla") });
  const carla = await cardOf(s.studio.id, "Carla Plazo");
  const deposit = carla.payments[0];

  // The daily job: only once, and not to someone who booked a moment ago.
  await cron();
  const reminders = () => mails(mail("carla")).filter((m) => m.subject.startsWith("Tu fecha sigue guardada"));
  check("no reminder right after booking", reminders().length === 0);
  await admin.from("payments").update({ created_at: new Date(Date.now() - 5 * HOUR).toISOString() }).eq("id", deposit.id);
  await cron();
  await cron();
  check("one reminder the next morning, not two", reminders().length === 1, String(reminders().length));

  // Past the deadline.
  await setHold(carla.id, -26 * HOUR);
  await openCard(S, s.board.id, carla.id);
  check("card: not paid in time, still there", (await S.evaluate(`document.querySelector('[data-hold-notice="expired"]')?.textContent ?? ""`)).includes("su fecha quedó libre"));
  await S.go(`${APP}/agenda?vista=semana&dia=${wednesday}`, 4000);
  check("agenda: no longer there", (await S.evaluate(`Boolean(document.querySelector('[data-entry-id="${carla.id}"]'))`)) === false);

  // Late, but nobody took it: the same time comes back while she pays.
  await C.go(`${APP}/pagar/${deposit.token}`, 3000);
  await pressPay(C, () => onStripe(C));
  const back = await cardOf(s.studio.id, "Carla Plazo");
  check("late and free: held again while paying", Date.parse(back.hold_until) > Date.now() + 30 * 60_000 && new Date(back.session_at).toISOString() === at(wednesday, "11:00"));

  // She leaves; someone else books that time.
  await setHold(carla.id, -26 * HOUR);
  const other = await book(C, s.slug, { time: "11:00", name: "Dora Rápida", phone: "786 555 0103", email: mail("dora") });
  check("the time is offered again and taken by another client", other.sent);
  await C.go(`${APP}/pagar/${deposit.token}`, 3000);
  await pressPay(C, () => C.evaluate(`Boolean(document.querySelector("[data-pay-repick]"))`));
  const slots = await waitFor(async () => {
    const list = await C.evaluate(`[...document.querySelectorAll('[data-pay-repick] [data-slot-day="${wednesday}"] [data-slot]')].map((b) => b.dataset.slot)`);
    return list.length ? list : null;
  });
  await C.shot("deposito-otra-hora.png");
  check("taken: she picks another time before paying", Boolean(slots) && !slots.includes("11:00") && slots.includes("15:00"), JSON.stringify(slots));
  check("…nothing was charged", (await cardOf(s.studio.id, "Carla Plazo")).payments[0].status === "pending");
  await C.click(`[data-pay-repick] [data-slot-day="${wednesday}"] [data-slot="15:00"]`);
  await sleep(300);
  check("…and pays for the new one", Boolean(await pay(C)));
  const moved = await cardOf(s.studio.id, "Carla Plazo");
  check("firm at the new time", moved.hold_until === null && new Date(moved.session_at).toISOString() === at(wednesday, "15:00"), JSON.stringify(moved));

  // The studio decides.
  const dora = await cardOf(s.studio.id, "Dora Rápida");
  await setHold(dora.id, HOUR);
  await openCard(S, s.board.id, dora.id);
  await waitFor(async () => (await S.press("Darle 24 horas más")) === "ok");
  check("«Darle 24 horas más»", Boolean(await waitFor(async () => Date.parse((await cardOf(s.studio.id, "Dora Rápida")).hold_until) > Date.now() + 23 * HOUR)));

  // Marketing: the ones that ran out, once.
  const { data: campaign, error } = await admin.from("email_campaigns").insert({ studio_id: s.studio.id, kind: "automation", name: "Sin pagar", trigger: { type: "unpaid", daysAfter: 1 }, enabled: true, send_email: false, task_title: "Escribir a {nombre}" }).select("id").single();
  if (error) throw error;
  await setHold(dora.id, -26 * HOUR);
  await cron();
  await cron();
  const { data: tasks } = await admin.from("tasks").select("title, card_id").eq("campaign_id", campaign.id);
  check("«Prereserva sin pagar»: one task about it", tasks?.length === 1 && tasks[0].card_id === dora.id && tasks[0].title === "Escribir a Dora", JSON.stringify(tasks));

  await openCard(S, s.board.id, dora.id);
  await waitFor(async () => (await S.press("Confirmar sin depósito")) === "ok");
  check("«Confirmar sin depósito»", Boolean(await waitFor(async () => (await cardOf(s.studio.id, "Dora Rápida")).hold_until === null)));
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
