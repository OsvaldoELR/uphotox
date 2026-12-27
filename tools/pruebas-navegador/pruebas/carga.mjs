// Loading feedback (17 dic 2026): a click never leaves the old screen frozen.
// On a slow connection (Chrome throttled), each main screen opened from the
// menu or a list shows at once the bar at the top, the menu icon turning
// into a spinner and the screen's skeleton (loading.tsx), then the real
// screen, after which the bar and the skeleton are gone. Moving between
// days in the Agenda keeps the calendar (only the bar runs). On a phone,
// tapping a menu link closes the menu so the loading screen is seen.
// Against a production build (next start, or --produccion) it also checks
// that the screen's own skeleton is the first one (Next prefetches it).
// Screenshots of each skeleton in capturas/carga-*.png. Temporary studio.
import { APP, admin, sleep, check, fail, finish, logs, browser, signInAs } from "../lib/entorno.mjs";

const stamp = Date.now();
const users = [];
const makeUser = async (tag) => {
  const email = `delivered+carga-${tag}-${stamp}@resend.dev`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: `Pw-${Math.random().toString(36).slice(2)}-9x`, email_confirm: true, user_metadata: { full_name: `Prueba ${tag}` } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email };
};

// What the page showed after the click, with the time it first appeared.
const WATCH = `(() => {
  const t0 = performance.now();
  const seen = { skeletons: [] };
  window.__seen = seen;
  const look = () => {
    const at = Math.round(performance.now() - t0);
    if (!seen.bar && document.querySelector('[data-testid="navigation-progress"][data-state="loading"]')) seen.bar = at;
    const skeleton = document.querySelector("[data-skeleton]")?.dataset.skeleton;
    if (skeleton && seen.skeletons.at(-1) !== skeleton) seen.skeletons.push(skeleton);
    if (!seen.skeleton && skeleton) seen.skeleton = at;
    if (!seen.spinner && document.querySelector('[data-sidebar="menu-button"] svg.animate-spin')) seen.spinner = at;
  };
  new MutationObserver(look).observe(document.body, { subtree: true, childList: true, attributes: true });
  return true;
})()`;
const SLOW = { offline: false, latency: 400, downloadThroughput: 32 * 1024, uploadThroughput: 64 * 1024 };
const FAST = { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 };

let S;
let M;
try {
  const owner = await makeUser("duena");
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Carga ${stamp}`, owner_id: owner.id }).select("id").single();
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stages } = await admin.from("board_stages").insert(["Agendado", "Sesión realizada", "Escogidas"].map((name, i) => ({ board_id: board.id, studio_id: studio.id, name, position: 1024 * (i + 1), notify_client: false }))).select("id");
  const { data: client } = await admin.from("clients").insert({ studio_id: studio.id, full_name: `Ana Carga ${stamp}` }).select("id").single();
  const { data: cards } = await admin.from("cards").insert([1, 2, 3, 4].map((n) => ({ studio_id: studio.id, board_id: board.id, stage_id: stages[n % 3].id, client_id: client.id, title: `Sesión ${n}`, position: 1024 * n }))).select("id");
  const { data: gallery } = await admin.from("galleries").insert({ studio_id: studio.id, card_id: cards[0].id, token: `carga${stamp}`.padEnd(40, "x"), extra_price: 20 }).select("id").single();
  // Entregas and Pagos are off for new studios.
  const { data: on } = await admin.from("studios").select("modules").eq("id", studio.id).single();
  await admin.from("studios").update({ modules: [...on.modules, "deliveries", "payments"] }).eq("id", studio.id);
  const { data: delivery } = await admin.from("deliveries").insert({ studio_id: studio.id, card_id: cards[0].id, token: `entrega${stamp}`.padEnd(40, "x") }).select("id").single();

  S = await browser("carga", { width: 1280 });
  await signInAs(S, owner.email);

  // Each screen: [name, where we start, link to click, text on the screen].
  const screens = [
    ["tableros", "/", '[data-sidebar="menu-button"][href="/tableros"]', "SESIONES"],
    ["tablero", "/tableros", `a[href="/tableros/${board.id}"]`, "AGENDADO"],
    ["clientes", "/", '[data-sidebar="menu-button"][href="/clientes"]', `ANA CARGA ${stamp}`],
    ["cliente", "/clientes", `a[href="/clientes/${client.id}"]`, `ANA CARGA ${stamp}`],
    ["galerias", "/", '[data-sidebar="menu-button"][href="/galerias"]', "SESIÓN 1"],
    ["galeria", "/galerias", `a[href="/galerias/${gallery.id}"]`, "SESIÓN 1"],
    ["entregas", "/", '[data-sidebar="menu-button"][href="/entregas"]', "SESIÓN 1"],
    ["entrega", "/entregas", `a[href="/entregas/${delivery.id}"]`, "SESIÓN 1"],
    ["pagos", "/", '[data-sidebar="menu-button"][href="/pagos"]', "COBROS SIN ACTIVAR"],
    ["agenda", "/", '[data-sidebar="menu-button"][href="/agenda"]', "HOY"],
    ["marketing", "/", '[data-sidebar="menu-button"][href="/campanas"]', "AUTOMATIZACIONES"],
    ["ajustes", "/", '[data-sidebar="menu-button"][href="/ajustes"]', "AJUSTES"],
    ["panel", "/clientes", '[data-tour="sidebar-nav"] [href="/"]', "HOLA"],
  ];
  // Compile every screen first (next dev), so the timings below are the
  // page's, not the compiler's.
  for (const [, start] of screens) await S.go(`${APP}${start}`, 4000);
  for (const path of ["/tableros", `/tableros/${board.id}`, "/clientes", `/clientes/${client.id}`, "/galerias", `/galerias/${gallery.id}`, "/entregas", `/entregas/${delivery.id}`, "/pagos", "/agenda", "/campanas", "/ajustes", "/"]) await S.go(`${APP}${path}`, 4000);

  // next dev shows its indicator and does not prefetch: there the parent
  // folder's skeleton comes first (a folder's loading.tsx wraps its children).
  const dev = await S.evaluate(`Boolean(document.querySelector("nextjs-portal"))`);
  for (const [name, start, link, text] of screens) {
    await S.send("Network.emulateNetworkConditions", FAST);
    await S.go(`${APP}${start}`, 4000);
    await S.evaluate(WATCH);
    await S.send("Network.emulateNetworkConditions", SLOW);
    const clicked = await S.evaluate(`(() => { const a = document.querySelector(${JSON.stringify(link)}); if (!a) return "missing"; a.click(); return "ok"; })()`);
    let shot = false;
    let done = false;
    for (let i = 0; i < 250 && !done; i++) {
      await sleep(100);
      if (!shot && (await S.evaluate(`document.querySelector("[data-skeleton]")?.dataset.skeleton === ${JSON.stringify(name)}`))) {
        await S.shot(`carga-${name}.png`);
        shot = true;
      }
      done = await S.evaluate(`!document.querySelector('[aria-busy="true"]') && document.body.innerText.toUpperCase().includes(${JSON.stringify(text)}) && location.pathname !== ${JSON.stringify(start)}`);
    }
    await S.send("Network.emulateNetworkConditions", FAST);
    await sleep(800);
    const seen = await S.evaluate("window.__seen");
    const bar = await S.evaluate(`document.querySelector('[data-testid="navigation-progress"]')?.dataset.state`);
    check(`${name}: click`, clicked === "ok", clicked);
    check(`${name}: the bar at the top within 300 ms`, seen?.bar !== undefined && seen.bar < 300, JSON.stringify(seen));
    check(`${name}: its own skeleton while it loads`, seen?.skeletons.includes(name), JSON.stringify(seen));
    if (!dev) check(`${name}: no other screen's skeleton first (prefetched)`, seen?.skeletons[0] === name, JSON.stringify(seen));
    if (link.includes("sidebar")) check(`${name}: the menu icon turns into a spinner`, seen?.spinner !== undefined, JSON.stringify(seen));
    check(`${name}: then the real screen, without skeleton or bar`, done && bar === "idle", `done=${done} bar=${bar}`);
  }

  // Agenda: «Siguiente» keeps the calendar on screen (no skeleton), bar runs.
  await S.go(`${APP}/agenda`, 5000);
  const range = await S.evaluate(`document.querySelector("[data-agenda-range]")?.textContent`);
  await S.evaluate(WATCH);
  await S.send("Network.emulateNetworkConditions", SLOW);
  await S.evaluate(`document.querySelector('a[aria-label="Siguiente"]').click(); true`);
  let moved = false;
  for (let i = 0; i < 100 && !moved; i++) {
    await sleep(100);
    moved = (await S.evaluate(`document.querySelector("[data-agenda-range]")?.textContent`)) !== range;
  }
  await S.send("Network.emulateNetworkConditions", FAST);
  const agendaSeen = await S.evaluate("window.__seen");
  check("agenda «Siguiente»: moves to the next period", moved);
  check("agenda «Siguiente»: the bar runs", agendaSeen?.bar !== undefined, JSON.stringify(agendaSeen));
  check("agenda «Siguiente»: the calendar stays (no skeleton)", agendaSeen?.skeleton === undefined, JSON.stringify(agendaSeen));

  // Phone: tapping «Clientes» in the menu closes the menu at once.
  M = await browser("carga-movil", { width: 390, height: 844, mobile: true, touch: true });
  await signInAs(M, owner.email);
  await M.go(`${APP}/`, 6000);
  await M.click('[data-tour="menu-button"]');
  await sleep(800);
  const open = () => M.evaluate(`Boolean(document.querySelector('[data-mobile="true"][data-state="open"], [data-slot="sheet-content"][data-state="open"]'))`);
  check("phone: the menu opens", await open());
  await M.send("Network.emulateNetworkConditions", SLOW);
  await M.click('[data-sidebar="menu-button"][href="/clientes"]');
  await sleep(500);
  check("phone: the menu closes as soon as a link is tapped", !(await open()));
  await M.shot("carga-movil.png");
  await M.send("Network.emulateNetworkConditions", FAST);
  let phoneDone = false;
  for (let i = 0; i < 100 && !phoneDone; i++) {
    await sleep(100);
    phoneDone = (await M.path()) === "/clientes" && !(await M.evaluate(`Boolean(document.querySelector('[aria-busy="true"]'))`));
  }
  check("phone: Clientes opens", phoneDone);
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close();
  M?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  const { data: studios } = await admin.from("studios").select("id").like("name", `%${stamp}`);
  for (const s of studios ?? []) await admin.from("studios").delete().eq("id", s.id);
  for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  finish();
}
