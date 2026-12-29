// The guides of Ajustes, the Marketing editor, Importar clientes and the
// Editor (added in v0.45.2): each one starts by itself the first time, walks
// its steps pointing at something visible, and is saved. Every screen on a
// computer and a few on a phone, three browsers at once. Temporary studio
// with every module on.
import { APP, admin, browser, check, fail, finish, logs, signInAs, sleep, waitFor } from "../lib/entorno.mjs";

const stamp = Date.now();
const users = [];
let studio;
const open = [];
const title = `document.querySelector(".driver-popover-title")?.textContent.trim() ?? null`;
const makeUser = async (tag) => {
  const email = `delivered+guias2-${tag}-${stamp}@resend.dev`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: `Pw-${stamp}-9x`, email_confirm: true });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email };
};
/** Walks a guide to its end; the titles, and any step out of the window. */
const walk = async (B) => {
  const titles = [];
  const hidden = [];
  for (let i = 0; i < 12; i++) {
    const now = await B.evaluate(title);
    if (!now) break;
    titles.push(now);
    await sleep(450);
    const fits = await B.evaluate(`(() => { const r = document.querySelector(".driver-popover")?.getBoundingClientRect(); return Boolean(r) && r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1; })()`);
    if (!fits) hidden.push(now);
    await B.evaluate(`document.querySelector(".driver-popover-next-btn")?.click(); true`);
    await waitFor(async () => (await B.evaluate(title)) !== now, 3000);
  }
  return { titles, hidden };
};
const screens = async (name, options, email, userId, list) => {
  const B = await browser(name, { guides: true, ...options });
  open.push(B);
  await signInAs(B, email);
  for (const [path, tour, first, steps] of list) {
    await B.go(`${APP}${path}`, 1500);
    const started = await waitFor(async () => (await B.evaluate(title)) === first || null, 25_000);
    const { titles, hidden } = started ? await walk(B) : { titles: [await B.evaluate(title)], hidden: [] };
    check(`${name} · ${path}: starts and shows its ${steps} steps`, Boolean(started) && titles.length === steps + 1, titles.join(" | "));
    check(`${name} · ${path}: every step fits the window`, hidden.length === 0, hidden.join(" | "));
    const saved = await waitFor(async () => (await admin.from("tours_seen").select("tour").eq("user_id", userId).eq("tour", tour)).data?.length || null, 10_000);
    check(`${name} · ${path}: saved`, Boolean(saved));
  }
};

try {
  const owner = await makeUser("duena");
  const mate = await makeUser("socia");
  const phone = await makeUser("movil");
  ({ data: studio } = await admin.from("studios").insert({ name: `Estudio Guías 2 ${stamp}`, owner_id: owner.id, modules: ["galleries", "editor", "campaigns", "crm", "catalog", "booking", "calendar", "assistant"] }).select("id").single());
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  const all = ["settings.manage", "campaigns.manage", "clients.view", "clients.manage", "cards.create", "boards.view", "galleries.view", "editor.access"];
  await admin.from("studio_members").insert([mate, phone].map((user) => ({ user_id: user.id, studio_id: studio.id, role: "assistant", permissions: all })));
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stage } = await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Agendado", position: 1, notify_client: false }).select("id").single();
  await admin.from("session_types").insert({ studio_id: studio.id, name: "Retrato", position: 1 });
  const { data: card } = await admin.from("cards").insert({ studio_id: studio.id, board_id: board.id, stage_id: stage.id, title: "Mateo", position: 1 }).select("id").single();
  const { data: gallery, error } = await admin.from("galleries").insert({ studio_id: studio.id, card_id: card.id, extra_price: 20, token: "g".repeat(20) + stamp + "x".repeat(8) }).select("id").single();
  if (error) throw error;

  await Promise.all([
    screens("ajustes", { width: 1280, height: 900 }, owner.email, owner.id, [
      ["/ajustes", "ajustes", "Los ajustes de tu estudio", 3],
      ["/ajustes/estudio", "ajustes-estudio", "Nombre del estudio", 3],
      ["/ajustes/marca", "ajustes-marca", "Tu logo", 3],
      ["/ajustes/agenda", "ajustes-agenda", "Tu horario", 4],
      ["/ajustes/canales", "ajustes-canales", "El correo", 3],
      ["/ajustes/galerias", "ajustes-galerias", "Precio por foto extra", 3],
    ]),
    screens("resto", { width: 1280, height: 900 }, mate.email, mate.id, [
      ["/ajustes/entrada", "ajustes-entrada", "¿Usas otro formulario?", 2],
      ["/ajustes/editor", "ajustes-editor", "Cómo edita la IA", 3],
      ["/campanas/nueva?plantilla=meses-y-cumple", "campana", "Cuándo sale", 5],
      ["/clientes/importar", "importar", "Trae los clientes que ya tienes", 4],
      ["/editor", "editor", "Limpieza de fondos con IA", 3],
      [`/galerias/${gallery.id}/limpieza`, "limpieza", "Esta galería", 2],
    ]),
    screens("móvil", { width: 390, height: 844, mobile: true, touch: true }, phone.email, phone.id, [
      ["/ajustes/agenda", "ajustes-agenda", "Tu horario", 4],
      ["/ajustes/marca", "ajustes-marca", "Tu logo", 3],
      ["/campanas/nueva?plantilla=temporada", "campana", "Para quién", 4],
    ]),
  ]);
  check("no errors in the browser", logs.length === 0, logs.join("\n"));
} catch (error) {
  fail();
  console.error(error);
} finally {
  for (const B of open) B.close();
  if (studio) await admin.from("studios").delete().eq("id", studio.id);
  for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  finish();
}
