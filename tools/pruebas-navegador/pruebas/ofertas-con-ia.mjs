// Studio brand (Ajustes → Marca), end to end against a running app: upload a
// logo and a cover, pick a colour, then look at the public booking form and
// the client gallery as a client; storage and RLS rules; remove and reset.
// Temporary studios and files, deleted at the end.
import { join } from "node:path";
import { out, sharp, APP, admin, userClient, sleep, waitFor, check, fail, finish, logs, browser } from "../lib/entorno.mjs";

// «Crear con IA» end to end with the real model (29 nov 2026).
const stamp = Date.now();
const users = [];
const makeUser = async (tag) => {
  const email = `delivered+ia-${tag}-${stamp}@resend.dev`;
  const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `Prueba ${tag}` } });
  if (error) throw error;
  users.push(data.user.id);
  return { id: data.user.id, email, password };
};
const makeStudio = async (owner, name) => {
  const { data: studio } = await admin.from("studios").insert({ name, owner_id: owner.id, whatsapp: "17865550000" }).select("id").single();
  await admin.from("studio_members").insert({ user_id: owner.id, studio_id: studio.id, role: "owner" });
  return studio;
};
const PRICE_LIST = `PRECIOS 2026

SMASH CAKE
- $485: 12 fotos + libro 6x6, pastel incluido, 2 vestuarios
- $625: 20 fotos + libro 8x8, sesión de bañera, reel de video

EMBARAZADAS
- $375: 12 fotos editadas, 1 hora, estudio o exterior
- $455: 20 fotos editadas, hora y media, 2 sets
- $725: 24 fotos en libro 8x11 y una en canvas 16x20

🎄 MINI SESIONES DE NAVIDAD: 20 minutos en nuestro set navideño, 5 fotos digitales, $199. ¡Cupos limitados!

Extras: maquillaje $180 (cualquier sesión), decoración personalizada Smash Cake $200.
Para reservar se pide un depósito de $100. Cancelaciones con 7 días de antelación.`;

// A screenshot of a price post: only on the image, Retratos.
const shotFile = join(out, "ia-precios.png");
await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080"><rect width="1080" height="1080" fill="#f6e7ea"/><text x="80" y="200" font-size="84" font-family="Georgia" fill="#5a2a3a">RETRATOS</text><text x="80" y="330" font-size="52" font-family="Arial" fill="#333">Sesión individual de adultos</text><text x="80" y="470" font-size="60" font-family="Arial" fill="#333">$300 · 10 fotos editadas</text><text x="80" y="560" font-size="48" font-family="Arial" fill="#333">1 hora en estudio</text><text x="80" y="700" font-size="60" font-family="Arial" fill="#333">$450 · 18 fotos editadas</text><text x="80" y="790" font-size="48" font-family="Arial" fill="#333">1 hora y media, 2 cambios de ropa</text></svg>`)).png().toFile(shotFile);

let S;
try {
  const owner = await makeUser("duena");
  const studio = await makeStudio(owner, `Estudio IA ${stamp}`);
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Solicitud recibida", position: 1024, notify_client: false });
  const { data: smash } = await admin.from("session_types").insert({ studio_id: studio.id, name: "Smash Cake", position: 1 }).select("id").single();
  await admin.from("packages").insert({ studio_id: studio.id, session_type_id: smash.id, name: "12 fotos + libro 6x6", price: 485, photo_count: 12 });

  S = await browser("owner");
  await S.go(`${APP}/sign-in`, 8000);
  await S.type("#email", owner.email); await S.type("#password", owner.password);
  await S.evaluate(`document.querySelector("form").requestSubmit(); true`); await sleep(7000);
  await S.go(`${APP}/ajustes/ofertas`, 9000);
  check("«Crear con IA» button", (await S.click("[data-catalog-ai]")) === "ok"); await sleep(1200);
  check("«Proponer» off until there is something", (await S.evaluate(`document.querySelector("[data-ai-propose]").disabled`)) === true);
  await S.type("#ai-text", PRICE_LIST);
  check("screenshot chosen", (await S.upload("input[data-ai-images]", shotFile)) === "ok"); await sleep(1200);
  check("its preview shows", (await S.evaluate(`Boolean([...document.querySelectorAll('[role="dialog"] img')].find((i) => i.alt === "Captura 1" && i.complete && i.naturalWidth > 0))`)) === true);
  await S.shot("ia-01-entrada.png");
  const t0 = Date.now();
  check("«Proponer»", (await S.click("[data-ai-propose]")) === "ok");
  const got = await waitFor(async () => (await S.evaluate(`document.querySelectorAll("[data-ai-type]").length`)) > 0, 120000);
  console.log(`  model answered in ${Math.round((Date.now() - t0) / 1000)} s`);
  console.log("  run:", JSON.stringify((await admin.from("catalog_ai_runs").select("images, input_tokens, output_tokens, succeeded").eq("studio_id", studio.id)).data));
  check("review shown", got === true, (await S.text()).slice(0, 300));
  const review = await S.evaluate(`[...document.querySelectorAll("[data-ai-type]")].map((s) => ({ key: s.dataset.aiType, name: s.querySelector("label span").textContent, own: s.textContent.includes("Ya tienes esta sesión"), entries: [...s.querySelectorAll("[data-ai-entry]")].map((e) => ({ key: e.dataset.aiEntry, text: e.textContent.slice(0, 90), exists: e.textContent.includes("Ya lo tienes"), on: e.querySelector('button[role="checkbox"]').getAttribute("aria-checked") })) }))`);
  console.log(JSON.stringify(review, null, 1).slice(0, 4000));
  const find = (re) => review.find((t) => re.test(t.name.toLowerCase()));
  const smashR = find(/smash/); const emb = find(/embaraz/); const nav = find(/navidad/); const ret = find(/retrato/);
  check("Smash Cake recognised as the studio's own", smashR?.own === true);
  check("its $485 package marked «Ya lo tienes» and not ticked", smashR?.entries.some((e) => e.text.includes("$485") && e.exists && e.on === "false"));
  check("Embarazadas, Navidad proposed from the text", Boolean(emb && nav));
  check("Retratos read from the screenshot ($300 and $450)", Boolean(ret) && ret.entries.some((e) => e.text.includes("$300")) && ret.entries.some((e) => e.text.includes("$450")));
  check("Embarazadas $725 with book 8×11 and canvas 16×20", emb?.entries.some((e) => e.text.includes("$725") && /libro 8×11/i.test(e.text) && /canvas 16×20/i.test(e.text)));
  const dialogText = await S.evaluate(`document.querySelector('[role="dialog"]').textContent`);
  check("extras proposed", /maquillaje/i.test(dialogText) && /\+\$180/.test(dialogText));
  check("conditions proposed as a consent", /Casilla de aceptación/.test(dialogText) && /100/.test(dialogText));
  check("no contact questions", !/whatsapp|tel[eé]fono|correo/i.test([...review.flatMap((t) => t.entries.map((e) => e.text))].join(" ")));
  await S.shot("ia-02-revision.png");

  // Leave Retratos out, and one Embarazadas package.
  await S.click(`#ai-${ret.key}`); await sleep(300);
  const embOff = emb.entries.find((e) => e.text.includes("$455"));
  if (embOff) { await S.click(`#ai-${embOff.key}`); await sleep(300); }
  check("Retratos' rows disabled once unticked", (await S.evaluate(`[...document.querySelectorAll('[data-ai-type="${ret.key}"] [data-ai-entry] button[role="checkbox"]')].every((b) => b.disabled)`)) === true);
  const button = await S.evaluate(`document.querySelector("[data-ai-apply]").textContent`);
  console.log("  apply button:", button);
  check("button says what will be added", /Añadir \d+ tipos? de sesión/.test(button) && button.includes("paquetes"));
  await S.click("[data-ai-apply]");
  await waitFor(async () => (await S.evaluate(`!document.querySelector('[role="dialog"]')`)) === true, 30000);
  await sleep(1500);
  const { data: types } = await admin.from("session_types").select("id, name, description").eq("studio_id", studio.id).order("position");
  const { data: pkgs } = await admin.from("packages").select("name, price, photo_count, session_type_id, products:package_products(kind, size_short, size_long)").eq("studio_id", studio.id);
  const { data: extras } = await admin.from("extras").select("name, price, session_type_id").eq("studio_id", studio.id);
  const { data: form } = await admin.from("booking_forms").select("id, enabled").eq("studio_id", studio.id).maybeSingle();
  const { data: qs } = await admin.from("booking_questions").select("label, kind, session_type_id, role, help").eq("studio_id", studio.id);
  console.log("  types:", types.map((t) => t.name).join(", "), "| packages:", pkgs.length, "| extras:", extras.map((e) => e.name).join(", "), "| questions:", qs.length);
  check("types added (Retratos left out), Smash Cake not repeated", types.filter((t) => /smash/i.test(t.name)).length === 1 && types.some((t) => /embaraz/i.test(t.name)) && types.some((t) => /navidad/i.test(t.name)) && !types.some((t) => /retrato/i.test(t.name)));
  check("Smash Cake's $485 not duplicated", pkgs.filter((p) => p.session_type_id === smash.id && p.price === 485).length === 1);
  check("Smash Cake gets the $625 package", pkgs.some((p) => p.session_type_id === smash.id && p.price === 625));
  const embId = types.find((t) => /embaraz/i.test(t.name))?.id;
  check("Embarazadas without the unticked $455", !pkgs.some((p) => p.session_type_id === embId && p.price === 455) && pkgs.some((p) => p.session_type_id === embId && p.price === 725 && p.products.length === 2));
  const navType = types.find((t) => /navidad/i.test(t.name));
  const { data: navPkgs } = await admin.from("packages").select("description").eq("session_type_id", navType?.id ?? 0);
  // The model puts the promo in the session's text or in its package's.
  check("Navidad keeps what it includes (set, 20 minutes)", /set|20 min/i.test(`${navType?.description ?? ""} ${navPkgs?.map((p) => p.description).join(" ")}`));
  check("extras added, decoration tied to Smash Cake", extras.some((e) => /maquillaje/i.test(e.name) && e.price === 180) && extras.some((e) => /decoraci/i.test(e.name) && e.session_type_id === smash.id));
  check("booking form created, off", form?.enabled === false);
  check("questions in the form, one title per list at most", qs.length > 0 && [...new Set(qs.map((q) => q.session_type_id))].every((id) => qs.filter((q) => q.session_type_id === id && q.role === "title").length <= 1));
  check("consent with the conditions", qs.some((q) => q.kind === "consent" && /100/.test(q.help ?? "")));
  const { data: runs } = await admin.from("catalog_ai_runs").select("succeeded, images, input_tokens, output_tokens").eq("studio_id", studio.id);
  check("run logged with its tokens", runs.length === 1 && runs[0].succeeded && runs[0].images === 1 && runs[0].input_tokens > 0 && runs[0].output_tokens > 0, JSON.stringify(runs));
  await S.go(`${APP}/ajustes/ofertas`, 7000);
  await S.shot("ia-03-catalogo.png");

  // Daily cap.
  await admin.from("catalog_ai_runs").insert(Array.from({ length: 19 }, () => ({ studio_id: studio.id, model: "test", succeeded: true })));
  await S.click("[data-catalog-ai]"); await sleep(1200);
  await S.type("#ai-text", "Bodas $1800");
  await S.click("[data-ai-propose]"); await sleep(4000);
  check("21st run of the day refused", (await S.text()).includes("Hoy ya usaste la IA 20 veces"));
  const { count: after } = await admin.from("catalog_ai_runs").select("id", { count: "exact", head: true }).eq("studio_id", studio.id);
  check("…without calling the model", after === 20);

  // A member without settings.manage does not see the form editor data; RLS on runs.
  const helper = await makeUser("ayudante");
  await admin.from("studio_members").insert({ user_id: helper.id, studio_id: studio.id, role: "assistant", permissions: ["cards.view"] });
  const H = await userClient(helper.email, helper.password);
  const { data: hRuns } = await H.from("catalog_ai_runs").select("id");
  check("member without Ajustes cannot read the runs", (hRuns ?? []).length === 0);
  const O = await userClient(owner.email, owner.password);
  const { error: oIns } = await O.from("catalog_ai_runs").insert({ studio_id: studio.id, model: "x", succeeded: true });
  check("nobody but the server writes runs", Boolean(oIns), oIns?.code);
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  for (const id of users) await admin.auth.admin.deleteUser(id);
  const { count } = await admin.from("studios").select("id", { count: "exact", head: true }).like("name", `%${stamp}`);
  console.log(`cleanup: users deleted, temp studios left: ${count}`);
  finish();
}
