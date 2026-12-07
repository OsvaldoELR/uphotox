// Platform announcements (CLAUDE.md «Platform panel»): a platform admin
// creates an announcement in /admin/anuncios, limited to a temporary studio
// (so no real studio ever shows it during the test). The client gallery and
// the booking form of that studio show the scrolling bar with the text and
// the link; the form embedded in the studio's website does not. A click goes
// through /a/<id>, is counted and lands on the link with UTM tags. The
// visitor can hide the bar for the visit. Switched off from the list, it
// disappears and its link stops working; deleting it from its page removes it.
// Temporary studio and platform admin (7 dec 2026).
import { APP, admin, sleep, waitFor, check, fail, finish, logs, browser } from "../lib/entorno.mjs";

const stamp = Date.now();
const users = [];
const makeUser = async (tag) => {
  const email = `delivered+anuncio-${tag}-${stamp}@resend.dev`;
  const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `Prueba ${tag}` } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email, password };
};
const signIn = async (B, email, password) => {
  await B.go(`${APP}/sign-in`, 8000);
  await B.type("#email", email); await B.type("#password", password);
  await B.evaluate(`document.querySelector("form").requestSubmit(); true`); await sleep(7000);
};
const bar = (B) => B.evaluate(`(() => { const el = document.querySelector("[data-announcement-bar]"); if (!el) return null; const a = el.querySelector("a"); return { text: el.textContent, href: a?.getAttribute("href") ?? null, target: a?.getAttribute("target") ?? null }; })()`);
const message = `Automatiza tu negocio como este estudio ${stamp}`;

let P;
let C;
let platformAdmin;
try {
  const owner = await makeUser("duena");
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Anuncios ${stamp}`, owner_id: owner.id }).select("id").single();
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stage } = await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Agendado", position: 1024, notify_client: false }).select("id").single();
  const { data: client } = await admin.from("clients").insert({ studio_id: studio.id, full_name: `Ana Anuncios ${stamp}` }).select("id").single();
  const { data: card } = await admin.from("cards").insert({ studio_id: studio.id, board_id: board.id, stage_id: stage.id, client_id: client.id, title: "Sesión de Teo", position: 1024 }).select("id").single();
  const token = `anuncio${stamp}`.padEnd(40, "x");
  const { data: gallery } = await admin.from("galleries").insert({ studio_id: studio.id, card_id: card.id, token, extra_price: 20, status: "open", sent_at: new Date().toISOString(), expires_at: new Date(Date.now() + 30 * 864e5).toISOString() }).select("id").single();
  // Rows only (no files in R2): enough for the page to show the gallery.
  await admin.from("gallery_photos").insert([1, 2].map((n) => ({ studio_id: studio.id, gallery_id: gallery.id, file_name: `DSC000${n}.jpg`, bytes: 1000, width: 3, height: 2, uploaded_at: new Date().toISOString() })));
  const { data: type } = await admin.from("session_types").insert({ studio_id: studio.id, name: "Newborn" }).select("id").single();
  await admin.from("packages").insert({ studio_id: studio.id, session_type_id: type.id, name: "Básico", price: 300 });
  const slug = `anuncios-${stamp}`;
  await admin.from("booking_forms").insert({ studio_id: studio.id, slug, enabled: true, board_id: board.id, stage_id: stage.id });

  // 1. The platform admin creates it, only for the temporary studio.
  platformAdmin = await makeUser("plataforma");
  await admin.from("platform_admins").insert({ user_id: platformAdmin.id });
  P = await browser("plataforma", { width: 1280 });
  await signIn(P, platformAdmin.email, platformAdmin.password);
  await P.go(`${APP}/admin/anuncios`, 8000);
  check("menu: «Anuncios» in the platform panel", (await P.text()).toUpperCase().includes("ANUNCIOS"));
  await P.go(`${APP}/admin/anuncios/nuevo`, 8000);
  await P.click("#audience-all"); await sleep(500);
  check("«Todos los estudios» off shows the studio list", (await P.click(`#audience-${studio.id}`)) === "ok");
  await sleep(400);
  await P.type("#announcement-message", message);
  await P.type("#announcement-link", "upgradixagency.com");
  await P.type("#announcement-label", "Conoce Upgradix");
  await sleep(500);
  const preview = await bar(P);
  check("editor: live preview of the bar", preview?.text.includes(message) && preview.text.includes("Conoce Upgradix"), preview?.text);
  await P.press("Crear anuncio"); await sleep(4000);
  const row = await waitFor(async () => (await admin.from("platform_announcements").select("*").eq("message", message).maybeSingle()).data);
  check("saved: only that studio, both pages, https link", JSON.stringify(row?.studio_ids) === JSON.stringify([studio.id]) && row.placements.length === 2 && row.link_url === "https://upgradixagency.com/" && row.link_label === "Conoce Upgradix" && row.enabled, JSON.stringify(row));
  check("back on the list, marked «Activo»", (await P.path()) === "/admin/anuncios" && (await P.text()).toUpperCase().includes("ACTIVO"), await P.path());

  // 2. The client pages of that studio.
  C = await browser("cliente", { width: 1280 });
  await C.go(`${APP}/g/${token}`, 9000);
  let shown = await bar(C);
  check("gallery: the bar with the text", shown?.text.includes(message), JSON.stringify(shown));
  check("gallery: the link counts the click in a new tab", shown?.href === `/a/${row.id}?p=gallery` && shown.target === "_blank", JSON.stringify(shown));
  check("gallery still shows its photos below", (await C.evaluate(`document.querySelectorAll("img").length`)) >= 2);
  await C.go(`${APP}/reservar/${slug}`, 9000);
  shown = await bar(C);
  check("booking form: the bar", shown?.text.includes(message) && shown.href === `/a/${row.id}?p=booking`, JSON.stringify(shown));
  await C.go(`${APP}/reservar/${slug}?embed=1`, 9000);
  check("booking form inside the studio's website: no bar", (await bar(C)) === null);

  // 3. A click: counted, then to the link with UTM tags.
  const click = await fetch(`${APP}/a/${row.id}?p=gallery`, { redirect: "manual" });
  const location = click.headers.get("location") ?? "";
  check("click redirects to the link with UTM tags", click.status === 302 && location.startsWith("https://upgradixagency.com/") && location.includes("utm_source=uphotox") && location.includes("utm_medium=gallery") && location.includes(`utm_campaign=anuncio-${row.id}`), `${click.status} ${location}`);
  const counted = await waitFor(async () => (await admin.from("platform_announcements").select("clicks").eq("id", row.id).single()).data.clicks === 1);
  check("the click is counted", counted === true);
  check("a made-up id is not found", (await fetch(`${APP}/a/999999999`, { redirect: "manual" })).status === 404);

  // 4. The visitor hides it for the visit.
  await C.go(`${APP}/g/${token}`, 9000);
  check("«Ocultar anuncio» hides it", (await C.clickLabel("Ocultar anuncio")) === "ok" && (await sleep(400), (await bar(C)) === null));
  await C.go(`${APP}/g/${token}`, 9000);
  check("still hidden after reloading", (await bar(C)) === null);

  // 5. Off from the list: gone everywhere, and its link stops.
  await P.go(`${APP}/admin/anuncios`, 8000);
  check("list: switched off", (await P.click('button[aria-label="Apagar el anuncio"]')) === "ok");
  const off = await waitFor(async () => (await admin.from("platform_announcements").select("enabled").eq("id", row.id).single()).data.enabled === false);
  check("saved as off", off === true);
  const fresh = await browser("cliente-nuevo", { width: 1280 });
  await fresh.go(`${APP}/g/${token}`, 9000);
  check("gallery without the bar once it is off", (await bar(fresh)) === null);
  fresh.close();
  check("its link stops working", (await fetch(`${APP}/a/${row.id}`, { redirect: "manual" })).status === 404);

  // 6. Delete it from its page.
  await P.go(`${APP}/admin/anuncios/${row.id}`, 8000);
  check("edit page shows the text and the clicks", (await P.evaluate(`document.querySelector("#announcement-message")?.value`)) === message && (await P.text()).toUpperCase().includes("1 CLIC"));
  await P.press("Borrar"); await sleep(800);
  await P.press("Borrar", 'document.querySelector("[role=alertdialog]")'); await sleep(4000);
  const gone = await waitFor(async () => !(await admin.from("platform_announcements").select("id").eq("id", row.id).maybeSingle()).data);
  check("deleted", gone === true);
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  C?.close();
  P?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  await admin.from("platform_announcements").delete().eq("message", message);
  if (platformAdmin) await admin.from("platform_admins").delete().eq("user_id", platformAdmin.id);
  const { data: studios } = await admin.from("studios").select("id").like("name", `%${stamp}`);
  for (const s of studios ?? []) await admin.from("studios").delete().eq("id", s.id);
  for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  finish();
}
