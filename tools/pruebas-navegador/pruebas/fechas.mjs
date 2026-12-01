
import { APP, admin, sleep, check, fail, finish, logs, browser } from "../lib/entorno.mjs";

const stamp = Date.now();
const email = `delivered+fechas-${stamp}@resend.dev`;
const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
const { data: u, error: ue } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: "Dueña Fechas" } });
if (ue) throw ue;
let S, C;
try {
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Fechas ${stamp}`, owner_id: u.user.id, full_gallery_price: 100 }).select("id").single();
  await admin.from("studio_members").insert({ user_id: u.user.id, studio_id: studio.id, role: "owner" });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stage } = await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Agendado", position: 1024, notify_client: false }).select("id").single();
  const { data: client } = await admin.from("clients").insert({ studio_id: studio.id, full_name: "Ana Fechas", email: `delivered+fechas-cliente-${stamp}@resend.dev` }).select("id").single();
  // 20:00 on 27 Nov in Miami = 01:00 on 28 Nov UTC. A future year so it is the «next session».
  const session = "2027-11-28T01:00:00.000Z";
  const { data: card } = await admin.from("cards").insert({ studio_id: studio.id, board_id: board.id, stage_id: stage.id, client_id: client.id, title: "Ana · Fechas", position: 1024, session_at: session }).select("id").single();
  // Open gallery whose link ends at 02:00 UTC on 26 Jan 2028 = 21:00 on 25 Jan in Miami;
  // sent 23:30 local on 26 Nov (04:30 UTC on 27 Nov); full gallery asked/delivered at night too.
  await admin.from("galleries").insert({ studio_id: studio.id, card_id: card.id, token: `fechas${stamp}`.padEnd(40, "x"), extra_price: 20, status: "submitted", sent_at: "2027-11-27T04:30:00Z", submitted_at: "2027-11-28T03:00:00Z", expires_at: "2028-01-26T02:00:00Z", full_gallery_requested_at: "2027-11-28T03:10:00Z" });
  const { data: gallery } = await admin.from("galleries").select("id, token").eq("card_id", card.id).single();
  const { data: openGallery } = await admin.from("galleries").insert({ studio_id: studio.id, card_id: (await admin.from("cards").insert({ studio_id: studio.id, board_id: board.id, stage_id: stage.id, client_id: client.id, title: "Ana · Abierta", position: 2048 }).select("id").single()).data.id, token: `abierta${stamp}`.padEnd(40, "x"), extra_price: 20, status: "open", sent_at: "2027-11-27T04:30:00Z", expires_at: "2028-01-26T02:00:00Z" }).select("id").single();
  await admin.from("gallery_photos").insert({ studio_id: studio.id, gallery_id: openGallery.id, file_name: "IMG_0001.jpg", bytes: 1000, width: 1200, height: 800, uploaded_at: new Date().toISOString() });
  await admin.from("studio_integrations").insert({ studio_id: studio.id, provider: "webhook", token: `fechas-${stamp}-${Math.random().toString(36).slice(2)}`.padEnd(48, "x"), enabled: true, board_id: board.id, stage_id: stage.id, last_received_at: "2027-11-28T01:00:00Z" });

  S = await browser("studio");
  await S.go(`${APP}/sign-in`, 7000);
  await S.type("#email", email); await S.type("#password", password);
  await S.evaluate(`document.querySelector("form").requestSubmit(); true`); await sleep(7000);

  const pages = [
    ["board tile", `/tableros/${board.id}`, (t) => /27 nov, 20:00/i.test(t) && !/28 nov/i.test(t)],
    ["clients list (next session)", "/clientes", (t) => /27 nov 2027/i.test(t) && !/28 nov/i.test(t)],
    ["studio gallery (confirmed / asked)", `/galerias/${gallery.id}`, (t) => t.includes("27 de noviembre") && !t.includes("28 de noviembre") && !/28 nov/i.test(t)],
    ["galleries list", "/galerias", (t) => !/28 nov|26 ene/i.test(t) && /27 nov/i.test(t) && /25 ene/i.test(t)],
    ["Ajustes · last client received", "/ajustes/entrada", (t) => /último cliente recibido: 27 nov 2027, 20:00/i.test(t)],
  ];
  for (const [label, path, ok] of pages) {
    const before = logs.length;
    await S.go(`${APP}${path}`, 8000);
    const text = await S.text();
    const dates = [...new Set(text.match(/\b\d{1,2}(?: de)? (?:nov|dic|ene)[a-z]*\.?(?:,? (?:de )?\d{4})?(?:,? \d{1,2}:\d{2})?/gi) ?? [])];
    const received = (text.match(/último cliente recibido[^\n]*/i) ?? [""])[0];
    check(`${label}: local dates`, ok(text), [...dates, received].filter(Boolean).join(" | "));
    const errors = logs.slice(before).filter((l) => l.includes("418") || l.includes("ydrat"));
    check(`${label}: no hydration error`, errors.length === 0, errors[0] ?? "");
  }
  await S.go(`${APP}/galerias/${gallery.id}`, 7000);
  await S.shot("dates-studio-gallery.png");

  C = await browser("client");
  await C.go(`${APP}/sign-in`, 3000);
  await C.evaluate(`localStorage.setItem("uphotox:gallery-tour:v1", "1"); true`);
  const before = logs.length;
  await C.go(`${APP}/g/${`abierta${stamp}`.padEnd(40, "x")}`, 8000);
  const text = await C.text();
  check("client page: «Hasta el 25 ene»", /hasta el 25 ene/i.test(text), (text.match(/hasta el [^\n]*/i) ?? [""])[0]);
  const errors = logs.slice(before).filter((l) => l.includes("418") || l.includes("ydrat"));
  check("client page: no hydration error", errors.length === 0, errors[0] ?? "");

  // The card's date field reads and saves the studio's wall clock.
  await S.go(`${APP}/tableros/${board.id}?tarjeta=${card.id}`, 8000);
  check("card date field shows 20:00 on 27 Nov (studio time)", (await S.evaluate(`document.querySelector("#card-session")?.value`)) === "2027-11-27T20:00", await S.evaluate(`document.querySelector("#card-session")?.value`));
  await S.evaluate(`[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Guardar")?.click(); true`);
  await sleep(4000);
  const { data: afterSave } = await admin.from("cards").select("session_at").eq("id", card.id).single();
  check("saving without touching it keeps the same instant", Date.parse(afterSave.session_at) === Date.parse(session), afterSave.session_at);
  // Type a new time: 10:30 on 1 Dec, studio time → 15:30 UTC.
  await S.go(`${APP}/tableros/${board.id}?tarjeta=${card.id}`, 8000);
  await S.type("#card-session", "2027-12-01T10:30");
  await S.evaluate(`[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Guardar")?.click(); true`);
  await sleep(4000);
  const { data: typed } = await admin.from("cards").select("session_at").eq("id", card.id).single();
  check("a typed time is the studio's (10:30 Miami = 15:30 UTC)", Date.parse(typed.session_at) === Date.parse("2027-12-01T15:30:00Z"), typed.session_at);

  // Changing the zone in Ajustes.
  await S.go(`${APP}/ajustes/estudio`, 8000);
  console.log("  DEBUG estudio:", await S.evaluate("location.pathname"), JSON.stringify((await S.text()).slice(0, 300)));
  check("Ajustes shows the zone", (await S.text()).includes("Miami / Nueva York (hora del Este)"));
  await S.evaluate(`document.querySelector("#studio-timezone").focus(); true`);
  await S.key("ArrowDown"); await sleep(1500);
  for (let i = 0; i < 25; i++) {
    const active = await S.evaluate(`document.activeElement?.textContent?.trim()`);
    if (active === "España (península)") break;
    await S.key("ArrowDown"); await sleep(200);
  }
  await S.key("Enter"); await sleep(800);
  console.log("  zone picked on screen:", await S.evaluate(`document.querySelector("#studio-timezone")?.textContent`));
  await S.evaluate(`document.querySelector("#studio-name").form.requestSubmit(); true`);
  await sleep(4000);
  const { data: zoned } = await admin.from("studios").select("timezone").eq("id", studio.id).single();
  check("zone saved", zoned.timezone === "Europe/Madrid", zoned.timezone);
  await S.go(`${APP}/tableros/${board.id}`, 8000);
  const boardText = await S.text();
  check("board now shows Madrid time (1 dic, 16:30)", /1 dic, 16:30/i.test(boardText), (boardText.match(/d{1,2} (?:nov|dic), d{2}:d{2}/i) ?? [""])[0]);
  const { error: badZone } = await admin.from("studios").update({ timezone: "Marte/Base" }).eq("id", studio.id);
  check("database refuses an unknown zone", badZone?.code === "22023", badZone?.code);
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close(); C?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  await admin.auth.admin.deleteUser(u.user.id);
  finish();
}
