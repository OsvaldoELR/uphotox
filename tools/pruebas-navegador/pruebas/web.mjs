// Uphotox's public website (docs/plan-lanzamiento.md, step 2): the landing
// (/inicio, which uphotox.com shows at «/»), with the trial and price, its
// sign-up links to the app, the FAQ, and the terms and privacy pages; on
// the uphotox.com host every other path goes to app.uphotox.com. A new
// studio's owner sees «Primeros pasos» on the Panel, each step marked done
// as it is set up, and can hide it. Temporary studio (14 dec 2026).
// The landing carries the one-minute video (public/video, served on the
// uphotox.com host too).
import http from "node:http";
import { APP, admin, sleep, check, fail, finish, logs, browser } from "../lib/entorno.mjs";

const stamp = Date.now();
const users = [];

/** A request to the local app as if it came to another host. */
const asHost = (host, path) =>
  new Promise((resolve, reject) => {
    const url = new URL(path, APP);
    const request = http.request({ hostname: url.hostname, port: url.port, path: url.pathname + url.search, headers: { host } }, (response) => {
      let body = "";
      response.on("data", (chunk) => { body += chunk; });
      response.on("end", () => resolve({ status: response.statusCode, location: response.headers.location ?? "", body }));
    });
    request.on("error", reject);
    request.end();
  });

let W;
let S;
try {
  // 1. The landing.
  W = await browser("visita", { width: 1280 });
  await W.go(`${APP}/inicio`, 10_000);
  let text = await W.text();
  check("landing: what it is, the trial and the price", text.toUpperCase().includes("TU ESTUDIO DE FOTOS, DE LA RESERVA A LA ENTREGA") && text.includes("Sin tarjeta") && text.includes("$19") && text.includes("$190 al año"));
  check("landing: the session crosses the board (4 stages, 4 events)", (await W.evaluate(`document.querySelectorAll(".journey-stage").length`)) === 4 && (await W.evaluate(`document.querySelectorAll(".journey-event").length`)) === 4);
  const signUps = await W.evaluate(`[...document.querySelectorAll("a")].filter((a) => a.href.endsWith("/sign-up")).length`);
  check("landing: «Probar gratis» links go to sign-up", signUps >= 3, String(signUps));
  const video = JSON.parse(await W.evaluate(`JSON.stringify((() => { const v = document.querySelector("#video video"); return v && { src: v.querySelector("source")?.getAttribute("src"), poster: v.getAttribute("poster"), track: v.querySelector("track[kind=captions]")?.getAttribute("src"), controls: v.controls, autoplay: v.autoplay, hero: [...document.querySelectorAll("a")].some((a) => a.getAttribute("href") === "#video") }; })())`));
  check("landing: the one-minute video, with poster, captions track and controls (no autoplay)", video?.src === "/video/uphotox-presentacion.mp4" && video.poster === "/video/uphotox-presentacion.jpg" && video.track === "/video/uphotox-presentacion.vtt" && video.controls && !video.autoplay, JSON.stringify(video));
  check("landing: «Ver el video» in the hero jumps to it", video?.hero === true);
  check("landing: FAQ and contact email", (await W.evaluate(`document.querySelectorAll("details").length`)) === 6 && text.includes("@"));
  check("landing: footer links to terms and privacy", (await W.evaluate(`["/terminos", "/privacidad"].every((h) => document.querySelector('footer a[href="' + h + '"]'))`)) === true);
  await W.go(`${APP}/terminos`, 8000);
  text = await W.text();
  check("terms: company, trial, price, Florida", text.includes("Upgradix LLC") && text.includes("7 días") && text.includes("$19 al mes") && text.includes("Florida"));
  await W.go(`${APP}/privacidad`, 8000);
  text = await W.text();
  check("privacy: providers, cookies, Google Limited Use", text.includes("Supabase") && text.includes("Stripe") && text.toLowerCase().includes("cookies") && text.includes("Limited Use"));
  check("public pages need no session (no redirect to sign-in)", (await W.path()) === "/privacidad");

  // 2. The uphotox.com host.
  const home = await asHost("uphotox.com", "/");
  check("uphotox.com/ shows the landing", home.status === 200 && home.body.includes("journey"), `${home.status}`);
  const legal = await asHost("uphotox.com", "/terminos");
  check("uphotox.com/terminos stays", legal.status === 200, `${legal.status}`);
  const login = await asHost("uphotox.com", "/sign-in");
  check("uphotox.com/sign-in goes to app.uphotox.com", [307, 308].includes(login.status) && login.location === "https://app.uphotox.com/sign-in", `${login.status} ${login.location}`);
  for (const file of ["/video/uphotox-presentacion.mp4", "/video/uphotox-presentacion.jpg", "/video/uphotox-presentacion.vtt"]) {
    const asset = await asHost("uphotox.com", file);
    check(`uphotox.com${file} is served there (not sent to the app host)`, asset.status === 200, `${asset.status} ${asset.location}`);
  }
  const www = await asHost("www.uphotox.com", "/terminos");
  check("www.uphotox.com goes to uphotox.com", www.status === 308 && www.location === "https://uphotox.com/terminos", `${www.status} ${www.location}`);
  const app = await asHost("localhost:3000", "/");
  check("the app's own host is untouched («/» still asks to sign in)", [307, 308].includes(app.status) && app.location.includes("/sign-in"), `${app.status} ${app.location}`);

  // 3. «Primeros pasos» for a new studio's owner.
  const email = `delivered+web-${stamp}@resend.dev`;
  const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
  const { data: created } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: "Prueba Web" } });
  users.push(created.user.id);
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Web ${stamp}`, owner_id: created.user.id }).select("id").single();
  await admin.from("studio_members").insert({ user_id: created.user.id, studio_id: studio.id, role: "owner" });
  S = await browser("owner", { width: 1280 });
  await S.go(`${APP}/sign-in`, 8000);
  await S.type("#email", email); await S.type("#password", password);
  await S.evaluate(`document.querySelector("form").requestSubmit(); true`); await sleep(7000);
  await S.go(`${APP}/`, 8000);
  const steps = async () => S.evaluate(`JSON.stringify([...document.querySelectorAll("[data-step]")].map((a) => a.dataset.step + ":" + a.dataset.stepDone))`);
  check("Panel: «Primeros pasos» with 7 steps, none done", (await steps()) === JSON.stringify(["whatsapp:false", "brand:false", "offers:false", "form:false", "board:false", "team:false", "plan:false"]), await steps());
  await admin.from("studios").update({ whatsapp: "17865550000" }).eq("id", studio.id);
  await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" });
  await S.go(`${APP}/`, 8000);
  check("steps get marked as they are done", (await steps()).includes("whatsapp:true") && (await steps()).includes("board:true"), await steps());
  await S.exact("Ocultar"); await sleep(500);
  await S.go(`${APP}/`, 8000); await sleep(1500);
  check("«Ocultar» keeps it hidden", (await S.evaluate(`document.querySelectorAll("[data-first-steps]").length`)) === 0);
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  W?.close();
  S?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  for (const id of users) await admin.auth.admin.deleteUser(id).catch(() => {});
  const { count } = await admin.from("studios").select("id", { count: "exact", head: true }).like("name", `%${stamp}`);
  console.log(`cleanup: users deleted, temp studios left: ${count}`);
  finish();
}
