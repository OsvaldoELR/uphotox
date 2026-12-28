// Shared set-up of the deposit-when-booking tests (deposito.mjs and
// deposito-plazos.mjs): a studio with the form open, a $100 deposit and a
// fake Stripe account (acct_pruebas…, servidor.mjs), and a client who books.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { APP, admin, out, sleep, waitFor } from "./entorno.mjs";
import { FAKE_ACCOUNT_PREFIX } from "./stripe-local.mjs";

const ZONE = "America/New_York";
export const HOUR = 3_600_000;
const dayOf = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONE }).format(date);
export const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const offset = (day) => new Intl.DateTimeFormat("en-US", { timeZone: ZONE, timeZoneName: "longOffset" }).formatToParts(new Date(`${day}T12:00:00Z`)).find((p) => p.type === "timeZoneName").value.replace("GMT", "") || "+00:00";
export const at = (day, time) => new Date(`${day}T${time}:00${offset(day)}`).toISOString();
/** A Wednesday some days ahead (open by default, outside the 24 h notice). */
export const wednesday = (() => {
  let day = addDays(dayOf(new Date()), 3);
  while (new Date(`${day}T00:00:00Z`).getUTCDay() !== 3) day = addDays(day, 1);
  return day;
})();

export const mails = (to) => {
  const box = join(out, "correos.jsonl");
  return existsSync(box) ? readFileSync(box, "utf8").split("\n").filter((line) => line.includes(to)).map((line) => JSON.parse(line)) : [];
};

export const makeStudio = async (tag, stamp, form = {}) => {
  const email = `delivered+${tag}-${stamp}@resend.dev`;
  const { data: u, error } = await admin.auth.admin.createUser({ email, password: `Pw-${stamp}-9x`, email_confirm: true, user_metadata: { full_name: "Dueña Depósito" } });
  if (error) throw error;
  const { data: studio, error: failed } = await admin.from("studios").insert({ name: `Estudio Depósito ${stamp}`, owner_id: u.user.id, whatsapp: "13055550123", modules: ["galleries", "campaigns", "crm", "catalog", "booking", "calendar", "payments"], stripe_account_id: `${FAKE_ACCOUNT_PREFIX}${tag.replace(/\W/g, "")}${stamp}`, payments_status: "active", deposit_mode: "fixed", deposit_amount: 100 }).select("id").single();
  if (failed) throw failed;
  await admin.from("studio_members").insert({ user_id: u.user.id, studio_id: studio.id, role: "owner" });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stage } = await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Agendado", position: 1024, notify_client: false }).select("id").single();
  const { data: type } = await admin.from("session_types").insert({ studio_id: studio.id, name: "Retrato", position: 1, duration_minutes: 60 }).select("id").single();
  await admin.from("packages").insert({ studio_id: studio.id, session_type_id: type.id, name: "Básico", price: 345, position: 1 });
  const slug = `deposito-${tag.slice(-6).replace(/\W/g, "")}-${stamp}`.slice(0, 40);
  const { data: row, error: noForm } = await admin.from("booking_forms").insert({ studio_id: studio.id, slug, enabled: true, board_id: board.id, stage_id: stage.id, title: "Reserva", email_required: false, schedule_mode: "direct" }).select("id").single();
  if (noForm) throw noForm;
  if (Object.keys(form).length) await admin.from("booking_forms").update(form).eq("id", row.id);
  return { email, userId: u.user.id, studio, board, stage, type, slug, formId: row.id };
};

/** The whole form up to «Enviar reserva»; returns what the contact step said. */
export const book = async (C, slug, { time, name, email = "", phone = "786 555 0101" }) => {
  await C.go(`${APP}/reservar/${slug}`, 3000);
  await waitFor(async () => (await C.press("Retrato")) === "ok");
  await C.exact("Continuar");
  await waitFor(async () => (await C.press("Básico")) === "ok");
  await C.exact("Continuar");
  const offered = await waitFor(async () => {
    const list = await C.evaluate(`[...document.querySelectorAll('[data-slot-day="${wednesday}"] [data-slot]')].map((b) => b.dataset.slot)`);
    return list.length ? list : null;
  });
  if (!offered?.includes(time)) return { offered, sent: false };
  await C.click(`[data-slot-day="${wednesday}"] [data-slot="${time}"]`);
  await sleep(300);
  await C.exact("Continuar");
  await waitFor(() => C.evaluate(`Boolean(document.querySelector("#booking-name"))`));
  await C.type("#booking-name", name);
  await C.type("#booking-phone", phone);
  if (email) await C.type("#booking-email", email);
  const note = await C.evaluate(`document.querySelector("[data-deposit-note]")?.textContent ?? null`);
  await C.exact("Enviar reserva");
  const title = await waitFor(() => C.evaluate(`[...document.querySelectorAll("h1")].map((h) => h.textContent).find((t) => /recibida|solicitud/.test(t)) ?? null`), 25_000);
  return { offered, note, title, sent: Boolean(title) };
};

export const cardOf = async (studioId, name) => (await admin.from("cards").select("id, session_at, hold_until, client:clients!inner(full_name, email), payments:payments!payments_card_id_studio_id_fkey(id, status, kind, amount_cents, token, method)").eq("studio_id", studioId).eq("client.full_name", name).maybeSingle()).data;
export const setHold = (id, ms) => admin.from("cards").update({ hold_until: new Date(Date.now() + ms).toISOString() }).eq("id", id);
export const openCard = async (S, board, card) => {
  await S.go(`${APP}/tableros/${board}?tarjeta=${card}`, 3000);
  await waitFor(() => S.evaluate(`Boolean(document.querySelector("#card-title"))`));
  await sleep(800);
};
/**
 * Presses «Pagar» until `done`: right after loading, the page may not listen
 * yet (while it opens Stripe the button is off, so it is never sent twice).
 */
export const pressPay = (C, done) =>
  waitFor(async () => {
    const result = await done();
    if (result) return result;
    await C.press("Pagar $");
    await sleep(800);
    return done();
  }, 30_000);
export const onStripe = async (C) => (await C.evaluate("location.href")).includes("/pagar-falso/");
/** «Pagar» on the payment page → the fake Stripe page → back. */
export const pay = async (C) => {
  await pressPay(C, () => onStripe(C));
  await C.press("Pagar con tarjeta");
  return waitFor(async () => (await C.evaluate(`document.querySelector('[data-testid="pay-card"]')?.dataset.payState`)) === "paid" || null);
};
