// Sharing the booking form (phase 3, first part): QR code (downloaded and
// decoded), embed code pasted into another site (iframe allowed, grows with
// the form, scrolls the host page, a whole booking made inside it), and the
// headers. Temporary studio, deleted at the end.
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sharp, APP, admin, sleep, check, fail, finish, logs, browser, signInAs } from "../lib/entorno.mjs";

const jsQR = createRequire(import.meta.url)("jsqr");
const downloads = mkdtempSync(join(tmpdir(), "share-dl-"));

const decodePng = async (buffer) => {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { text: jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data ?? null, width: info.width, height: info.height };
};
const waitFile = async (ext) => { for (let i = 0; i < 40; i++) { const f = readdirSync(downloads).find((n) => n.endsWith(ext)); if (f) return join(downloads, f); await sleep(250); } return null; };

const stamp = Date.now();
const users = [];
let S; let H; let server;
try {
  const email = `delivered+compartir-${stamp}@resend.dev`;
  const password = `Pw-${Math.random().toString(36).slice(2)}-9x`;
  const { data: u } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  users.push(u.user.id);
  const { data: studio } = await admin.from("studios").insert({ name: `Estudio Compartir ${stamp}`, owner_id: u.user.id, whatsapp: "17865550000" }).select("id").single();
  await admin.from("studio_members").insert({ user_id: u.user.id, studio_id: studio.id, role: "owner" });
  const { data: board } = await admin.from("boards").insert({ studio_id: studio.id, name: "Sesiones" }).select("id").single();
  const { data: stage } = await admin.from("board_stages").insert({ board_id: board.id, studio_id: studio.id, name: "Solicitud", position: 1024, notify_client: false }).select("id").single();
  const { data: type } = await admin.from("session_types").insert({ studio_id: studio.id, name: "Smash Cake", position: 1 }).select("id").single();
  await admin.from("packages").insert({ studio_id: studio.id, session_type_id: type.id, name: "12 fotos", price: 485, photo_count: 12 });
  const slug = `compartir-${stamp}`;
  const { data: form } = await admin.from("booking_forms").insert({ studio_id: studio.id, slug, enabled: true, board_id: board.id, stage_id: stage.id, title: "Reserva tu sesión", email_required: false }).select("id").single();
  await admin.from("booking_questions").insert({ studio_id: studio.id, form_id: form.id, session_type_id: type.id, label: "¿Cómo se llama el niño o la niña?", kind: "text", required: true, role: "title", position: 1 });
  const formUrl = `${APP}/reservar/${slug}`;

  // --- Ajustes → Formulario → Compartir ------------------------------------------------
  S = await browser("owner", { isolation: false, downloads });
  await signInAs(S, email);
  await S.go(`${APP}/ajustes/formulario`, 9000);
  const text = (await S.text()).toUpperCase();
  check("«Compartir» block with QR and embed code", ["COMPARTIR", "CÓDIGO QR", "PONERLO EN TU WEB"].every((t) => text.includes(t)));
  check("QR image shown", (await S.evaluate(`(() => { const i = document.querySelector("[data-booking-qr]"); return Boolean(i && i.complete && i.naturalWidth > 0); })()`)) === true);
  const snippet = await S.evaluate(`document.querySelector("[data-booking-embed]").value`);
  check("embed code points at the form with ?embed=1", snippet.includes(`src="${formUrl}?embed=1"`), snippet.slice(0, 160));
  check("embed code checks Uphotox's origin", snippet.includes(`e.origin !== "${new URL(APP).origin}"`));
  await S.evaluate(`document.querySelector("[data-booking-qr]").scrollIntoView({ block: "center" }); true`); await sleep(500);
  await S.shot("share-01-ajustes.png");

  check("download PNG", (await S.press("PNG")) === "ok");
  const pngPath = await waitFile(".png");
  check("PNG file saved with its name", pngPath?.endsWith(`qr-reserva-${slug}.png`), pngPath ?? "none");
  if (pngPath) {
    const png = await decodePng(readFileSync(pngPath));
    check("PNG is 1200 px for printing", png.width === 1200 && png.height === 1200, `${png.width}x${png.height}`);
    check("PNG QR decodes to the form address", png.text === formUrl, png.text);
  }
  check("download SVG", (await S.press("SVG")) === "ok");
  const svgPath = await waitFile(".svg");
  if (svgPath) {
    const svg = await decodePng(await sharp(readFileSync(svgPath), { density: 300 }).png().toBuffer());
    check("SVG QR decodes to the form address", svg.text === formUrl, svg.text);
  } else check("SVG file saved", false);

  // --- Headers ------------------------------------------------------------------------
  const formHead = await fetch(formUrl, { redirect: "manual" });
  check("booking page can be framed (no X-Frame-Options)", !formHead.headers.get("x-frame-options"), formHead.headers.get("x-frame-options"));
  const signHead = await fetch(`${APP}/sign-in`, { redirect: "manual" });
  check("the rest of the app still can't be framed", signHead.headers.get("x-frame-options") === "SAMEORIGIN", signHead.headers.get("x-frame-options"));
  // Security headers (14 dec 2026): a nonce CSP on every page, framing only
  // for the booking form, no framework banner.
  const csp = (h) => h.headers.get("content-security-policy") ?? "";
  check("sign-in has a nonce CSP, framed only by the app", /script-src [^;]*'nonce-[^']+'[^;]*'strict-dynamic'/.test(csp(signHead)) && csp(signHead).includes("frame-ancestors 'self'"), csp(signHead).slice(0, 120));
  check("the booking form's CSP lets other websites frame it", csp(formHead).includes("frame-ancestors *"), csp(formHead).match(/frame-ancestors[^;]*/)?.[0]);
  const again = await fetch(`${APP}/sign-in`, { redirect: "manual" });
  check("a fresh nonce on every response", csp(again).match(/'nonce-[^']+'/)?.[0] !== csp(signHead).match(/'nonce-[^']+'/)?.[0]);
  check("no X-Powered-By, Permissions-Policy set", !signHead.headers.get("x-powered-by") && (signHead.headers.get("permissions-policy") ?? "").includes("camera=()"), `${signHead.headers.get("x-powered-by")} / ${signHead.headers.get("permissions-policy")}`);

  // --- The code pasted into another website ----------------------------------------------
  const host = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Web del estudio</title></head>
<body style="margin:0;font-family:sans-serif"><header style="height:1400px;background:#eee"><h1>Web del estudio</h1></header>
<main style="max-width:640px;margin:0 auto">${snippet}</main><footer id="pie" style="height:600px;background:#ddd">Pie de la web</footer></body></html>`;
  server = createServer((_, res) => { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); res.end(host); }).listen(8899, "127.0.0.1");
  H = await browser("host", { width: 390, height: 844, mobile: true, isolation: false, downloads });
  await H.go("http://127.0.0.1:8899/", 3000);
  await H.evaluate(`document.querySelector("iframe").scrollIntoView(); true`); await sleep(9000);
  let frame = await H.frameContext();
  check("form loads inside the other site", Boolean(frame?.url?.startsWith(`${formUrl}?embed=1`)), frame?.url);
  const inner = (expr) => H.evaluate(expr, frame.contextId);
  check("…and renders (not blocked)", ((await inner("document.body.innerText")) ?? "").toUpperCase().includes("RESERVA TU SESIÓN"));
  const height1 = await H.evaluate(`document.querySelector("iframe").getBoundingClientRect().height`);
  check("iframe takes the form's height (not the 900 px default)", height1 > 300 && Math.round(height1) !== 900, `${height1}`);
  check("footer is not fixed inside the iframe", (await inner(`getComputedStyle([...document.querySelectorAll("form > div")].pop()).position`)) !== "fixed");
  await H.shot("share-02-web.png");

  // Make a booking inside the iframe.
  const innerClick = (t) => inner(`(() => { const el = [...document.querySelectorAll("button")].find((b) => b.textContent.replace(/\\s+/g, " ").trim().includes(${JSON.stringify(t)})); if (!el) return "missing"; if (el.disabled) return "disabled"; el.click(); return "ok"; })()`);
  const innerType = (sel, v) => inner(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return "missing"; Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set.call(el, ${JSON.stringify(v)}); el.dispatchEvent(new Event("input", { bubbles: true })); return true; })()`);
  await H.evaluate("window.scrollTo(0, document.body.scrollHeight); true"); await sleep(600);
  check("pick «Smash Cake»", (await innerClick("Smash Cake")) === "ok"); await sleep(300);
  check("Continuar", (await innerClick("Continuar")) === "ok"); await sleep(2000);
  const top = await H.evaluate(`Math.round(document.querySelector("iframe").getBoundingClientRect().top)`);
  check("a new step brings the form's top into view on the host page", Math.abs(top) <= 5, `iframe top ${top}`);
  check("package step", (await innerClick("12 fotos")) === "ok"); await sleep(300);
  await innerClick("Continuar"); await sleep(1500);
  check("details: child's name", (await innerType("input[id^='q-']", "Mateo")) === true);
  await innerClick("Continuar"); await sleep(1500);
  await innerType("#booking-name", "Ana Prueba");
  await innerType("#booking-phone", "786 555 1234");
  await sleep(3500);
  const heightForm = await H.evaluate(`document.querySelector("iframe").getBoundingClientRect().height`);
  check("Enviar reserva", (await innerClick("Enviar reserva")) === "ok");
  await sleep(6000);
  check("«¡Reserva recibida!» inside the site", ((await inner("document.body.innerText")) ?? "").toUpperCase().includes("¡RESERVA RECIBIDA!"));
  const heightThanks = await H.evaluate(`document.querySelector("iframe").getBoundingClientRect().height`);
  check("iframe resizes for the thanks screen", Math.round(heightThanks) !== Math.round(heightForm) && heightThanks > 200, `${heightForm} → ${heightThanks}`);
  const { data: cards } = await admin.from("cards").select("title, source").eq("studio_id", studio.id);
  check("the booking made from the other site became a card", cards?.length === 1 && cards[0].source === "form" && cards[0].title.startsWith("Mateo"), JSON.stringify(cards));
  await H.shot("share-03-recibida.png");

  // --- The form on its own page keeps its fixed buttons -----------------------------------
  await H.go(formUrl, 8000);
  check("own page: footer still fixed", (await H.evaluate(`getComputedStyle([...document.querySelectorAll("form > div")].pop()).position`)) === "fixed");
} catch (error) {
  fail();
  console.log("ERROR", error.stack ?? error);
} finally {
  S?.close(); H?.close(); server?.close();
  console.log(`--- browser errors:\n${logs.join("\n") || "(none)"}`);
  for (const id of users) await admin.auth.admin.deleteUser(id);
  const { count } = await admin.from("studios").select("id", { count: "exact", head: true }).like("name", `%${stamp}`);
  console.log(`cleanup: users deleted, temp studios left: ${count}`);
  finish();
}
