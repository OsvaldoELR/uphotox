// Shared harness for the browser tests: Supabase clients, a headless Chrome
// driven over the DevTools protocol, and PASS/FAIL bookkeeping.
//
// Each test imports what it needs from here, creates its own temporary
// studio and users (emails only to delivered+…@resend.dev) and deletes them
// at the end. They run against APP_URL (default http://localhost:3000) and
// the Supabase project in apps/app/.env.local.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const repo = resolve(here, "../../..");
/** Screenshots and generated test images (git-ignored). */
export const out = join(here, "..", "capturas");
mkdirSync(out, { recursive: true });

/** Packages of the app (supabase-js, sharp…), resolved from apps/app. */
export const require = createRequire(join(repo, "apps/app/package.json"));
const { createClient } = require("@supabase/supabase-js");
export const sharp = require("sharp");

export const env = Object.fromEntries(
  readFileSync(join(repo, "apps/app/.env.local"), "utf8")
    .split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")];
    })
);

export const APP = process.env.APP_URL ?? "http://localhost:3000";
export const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

/**
 * A one-time sign-in link's token for that user, made with the service role.
 * Signing in with a password needs a captcha once Turnstile is on in Supabase
 * Auth, which a headless Chrome can't solve; verifying a link does not.
 */
export const magicToken = async (email) => {
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (error) throw error;
  return data.properties.hashed_token;
};

/** A browser-less Supabase client, signed in when given an email. */
export const userClient = async (email) => {
  const client = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  if (email) {
    const { error } = await client.auth.verifyOtp({ type: "magiclink", token_hash: await magicToken(email) });
    if (error) throw error;
  }
  return client;
};

/**
 * Signs the browser in as that user through the app's own /auth/confirm
 * (the route the emailed links use), then waits on the page it lands on.
 */
export const signInAs = async (B, email, base = APP) => {
  const token = await magicToken(email);
  await B.go(`${base}/auth/confirm?token_hash=${encodeURIComponent(token)}&type=magiclink&next=/`, 9000);
};

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- Temporary folders ------------------------------------------------------------
// Each Chrome gets its own profile in the system temp folder (tens of MB once
// it has loaded the app), and some tests a downloads folder. They go when the
// browser closes and, for whatever is still open, when the test exits: after
// finish(), an uncaught error or Ctrl+C. Folders left by a run that was killed
// outright are swept when the next test starts.
/** These folders, plus share-dl-* from before tempDir() existed. */
const TEMP = /^(uphotox-.+|share-dl)-[A-Za-z0-9]{6}$/;
/** Longer than any test, so a test running alongside keeps its folders. */
const STALE_MS = 2 * 60 * 60 * 1000;
/** Folder → the Chrome using it (null for plain folders). */
const temps = new Map();
const RM = { recursive: true, force: true, maxRetries: 10, retryDelay: 100 };

/** A temporary folder for this test (uphotox-<name>-XXXXXX), deleted when it ends. */
export const tempDir = (name) => {
  const dir = mkdtempSync(join(tmpdir(), `uphotox-${name}-`));
  temps.set(dir, null);
  return dir;
};

process.on("exit", () => {
  for (const [dir, proc] of temps) {
    if (proc && !proc.killed) proc.kill();
    try {
      rmSync(dir, RM);
    } catch {}
  }
});
// Without these, Ctrl+C ends the process without the "exit" event.
process.once("SIGINT", () => process.exit(130));
process.once("SIGTERM", () => process.exit(143));

for (const name of readdirSync(tmpdir())) {
  if (!TEMP.test(name)) continue;
  const dir = join(tmpdir(), name);
  try {
    if (Date.now() - statSync(dir).mtimeMs > STALE_MS) rmSync(dir, RM);
  } catch {}
}

/** Polls until fn returns something truthy (or the time runs out). */
export const waitFor = async (fn, ms = 20_000) => {
  const end = Date.now() + ms;
  let v;
  while (Date.now() < end) {
    v = await fn();
    if (v) return v;
    await sleep(700);
  }
  return v;
};

// --- Results --------------------------------------------------------------------

let failures = 0;
/** Browser exceptions and console errors, printed at the end. */
export const logs = [];

export const check = (label, ok, extra = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${extra ? `  (${extra})` : ""}`);
};
/** Counts a failure that is not a check (an exception in the test). */
export const fail = () => {
  failures++;
};
/** What the Content-Security-Policy blocked: each one fails the test. */
export const cspViolations = [];

/** Prints the result and exits (code 1 when something failed). */
export const finish = () => {
  if (cspViolations.length) {
    failures += cspViolations.length;
    console.log(`FAIL  the Content-Security-Policy blocked ${cspViolations.length} thing(s):\n${cspViolations.join("\n")}`);
  }
  console.log(failures ? `${failures} FAILED` : "ALL PASSED");
  process.exit(failures ? 1 : 0);
};

// --- Browser ----------------------------------------------------------------------

const CHROME = process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
if (!existsSync(CHROME)) {
  console.log(`Chrome not found at ${CHROME} (set CHROME_PATH).`);
  process.exit(1);
}

/**
 * A headless Chrome tab. Options: size, `mobile` (phone metrics), `touch`
 * (touch events, for drag tests), `timezone` (default America/New_York or
 * TZ_OVERRIDE), `isolation: false` (lets the test reach into a cross-origin
 * iframe), `downloads` (folder for downloaded files), `guides` (let the
 * app's first-visit guides start by themselves; off by default so they do
 * not cover what the tests click) and `userAgent` (e.g. a phone's, for code
 * that reads it).
 */
export const browser = async (
  name,
  {
    width = 1280,
    height = 900,
    mobile = false,
    touch = false,
    timezone = process.env.TZ_OVERRIDE ?? "America/New_York",
    isolation = true,
    downloads = null,
    guides = false,
    userAgent = null,
  } = {}
) => {
  const flags = isolation ? [] : ["--disable-site-isolation-trials", "--disable-features=IsolateOrigins,site-per-process"];
  const profile = tempDir(name);
  const proc = spawn(CHROME, ["--headless=new", "--disable-gpu", ...flags, "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"]);
  temps.set(profile, proc);
  let target;
  for (let i = 0; i < 200 && !target; i++) {
    await sleep(200);
    try {
      // Port 0: Chrome takes a free one and writes it in its profile. A
      // random one could be another test's, and we would drive its browser.
      const port = readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0];
      target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
    } catch {}
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));
  let id = 0;
  const pending = new Map();
  let current = "about:blank";
  const responses = new Map();
  const failed = [];
  const imageUrls = new Map();
  ws.addEventListener("message", (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      pending.get(m.id)(m);
      pending.delete(m.id);
    }
    if (m.method === "Runtime.exceptionThrown") logs.push(`[${name}] at ${current} ${m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text}`.slice(0, 600));
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") logs.push(`[${name}] at ${current} console.error ${m.params.args.map((a) => a.value ?? a.description).join(" ")}`.slice(0, 1500));
    if (m.method === "Log.entryAdded" && /Content Security Policy/i.test(m.params.entry.text)) cspViolations.push(`[${name}] at ${current} ${m.params.entry.text}`.slice(0, 600));
    if (m.method === "Network.responseReceived" && m.params.type === "Document") responses.set(new URL(m.params.response.url).pathname, m.params.response.headers);
    if (m.method === "Network.requestWillBeSent" && m.params.type === "Image") imageUrls.set(m.params.requestId, m.params.request.url.split("?")[0].slice(0, 160));
    if (m.method === "Network.loadingFailed" && m.params.type === "Image") failed.push(`${m.params.errorText} ${m.params.blockedReason ?? ""} ${imageUrls.get(m.params.requestId) ?? ""}`.trim());
  });
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      id += 1;
      pending.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression, contextId) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true, ...(contextId ? { contextId } : {}) })).result?.result?.value;
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Log.enable");
  await send("DOM.enable");
  if (downloads) await send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: downloads });
  await send("Emulation.setTimezoneOverride", { timezoneId: timezone });
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
  if (touch) await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  if (userAgent) await send("Emulation.setUserAgentOverride", { userAgent });
  // The app's guides (components/tour) skip automated browsers and this flag.
  await send("Page.addScriptToEvaluateOnNewDocument", {
    source: guides
      ? "Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });"
      : "try { localStorage.setItem('uphotox:guias', 'off'); } catch {}",
  });

  /** Centre of the n-th element matching sel, in viewport pixels. */
  const center = (sel, n) => evaluate(`(() => { const el = document.querySelectorAll(${JSON.stringify(sel)})[${n}]; if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  const scrollTo = (sel) => evaluate(`(() => { document.querySelector(${JSON.stringify(sel)})?.scrollIntoView({ block: "center" }); return true; })()`);
  /** The first button or link whose text is exactly `text`. */
  const exact = (text, scope = "document") => evaluate(`(() => { const el = [...${scope}.querySelectorAll("button, a")].find((b) => b.textContent.trim() === ${JSON.stringify(text)}); if (!el) return "missing"; if (el.disabled) return "disabled"; el.click(); return "ok"; })()`);

  return {
    responses,
    failed,
    send,
    evaluate,
    center,
    scrollTo,
    go: async (url, wait = 6000) => {
      current = url;
      await send("Page.navigate", { url });
      await sleep(wait);
    },
    /** Sets an input's value the way React notices. */
    type: (sel, v) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return "missing"; Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set.call(el, ${JSON.stringify(v)}); el.dispatchEvent(new Event("input", { bubbles: true })); return true; })()`),
    /** A button or link whose text contains `text` (option cards have nested spans). */
    press: (text, scope = "document") => evaluate(`(() => { const el = [...${scope}.querySelectorAll("button, a")].find((b) => b.textContent.replace(/\\s+/g, " ").trim().includes(${JSON.stringify(text)})); if (!el) return "missing"; if (el.disabled) return "disabled"; el.click(); return "ok"; })()`),
    exact,
    clickText: exact,
    clickLabel: (label) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(`[aria-label="${label}"]`)}); if (!el) return "missing"; el.click(); return "ok"; })()`),
    click: (sel) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return "missing"; el.click(); return "ok"; })()`),
    /** Real pointer events at the element (Radix Select opens on pointerdown). */
    clickAt: async (expression) => {
      await evaluate(`(() => { const el = ${expression}; el?.scrollIntoView({ block: "center" }); return true; })()`);
      await sleep(500);
      const box = await evaluate(`(() => { const el = ${expression}; if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
      if (!box) return "missing";
      for (const type of ["mouseMoved", "mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: box.x, y: box.y, button: "left", clickCount: 1, pointerType: "mouse" });
      return "ok";
    },
    key: async (key) => {
      const codes = { Enter: 13, ArrowDown: 40, ArrowUp: 38, " ": 32, Escape: 27, Tab: 9 };
      const base = codes[key] ? { key, code: key === " " ? "Space" : key, windowsVirtualKeyCode: codes[key] } : { key, text: key };
      await send("Input.dispatchKeyEvent", { type: "keyDown", ...base });
      await send("Input.dispatchKeyEvent", { type: "keyUp", ...base });
    },
    /** Puts a file into an <input type="file">. */
    upload: async (sel, file) => {
      const {
        result: { root },
      } = await send("DOM.getDocument", { depth: 1 });
      const { result } = await send("DOM.querySelector", { nodeId: root.nodeId, selector: sel });
      if (!result?.nodeId) return "missing";
      await send("DOM.setFileInputFiles", { nodeId: result.nodeId, files: [file] });
      return "ok";
    },
    /** An execution context inside the (cross-origin) iframe; needs isolation: false. */
    frameContext: async () => {
      const { result } = await send("Page.getFrameTree");
      const child = result.frameTree.childFrames?.[0]?.frame;
      if (!child) return null;
      const world = await send("Page.createIsolatedWorld", { frameId: child.id, worldName: "test" });
      return { contextId: world.result.executionContextId, url: child.url };
    },
    text: () => evaluate("document.body.innerText"),
    path: () => evaluate("location.pathname"),
    /** Waits until every gallery photo (from R2) is decoded or failed. */
    images: async () => {
      const count = `(() => { const imgs = [...document.querySelectorAll("img")].filter((i) => i.src.includes("r2.cloudflarestorage.com")); return { total: imgs.length, done: imgs.filter((i) => i.complete).length, ok: imgs.filter((i) => i.complete && i.naturalWidth > 0).length }; })()`;
      for (let i = 0; i < 20; i++) {
        const r = await evaluate(count);
        if (r.total > 0 && r.done === r.total) return r;
        await sleep(1000);
      }
      return evaluate(count);
    },
    shot: async (file) => {
      const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
      writeFileSync(join(out, file), Buffer.from(r.result.data, "base64"));
    },
    /** Closes Chrome and deletes its profile once it has exited. */
    close: () => {
      ws.close();
      proc.once("exit", () => rm(profile, RM).then(() => temps.delete(profile), () => {}));
      proc.kill();
    },
  };
};

/** Radix Select: focus the trigger, arrow down to the option, Enter. */
export const pick = async (B, trigger, option) => {
  await B.evaluate(`document.querySelector(${JSON.stringify(trigger)}).focus(); true`);
  await B.key("ArrowDown");
  await sleep(1200);
  for (let i = 0; i < 25; i++) {
    const active = await B.evaluate("document.activeElement?.textContent?.trim()");
    if (active === option) break;
    await B.key("ArrowDown");
    await sleep(200);
  }
  await B.key("Enter");
  await sleep(800);
  return B.evaluate(`document.querySelector(${JSON.stringify(trigger)})?.textContent`);
};

/** Image check, run in the page: loaded and with its natural size. */
export const imageLoaded = (sel) => `(() => { const img = document.querySelector(${JSON.stringify(sel)}); return img ? { src: img.getAttribute("src"), ok: img.complete && img.naturalWidth > 0, w: img.naturalWidth } : null; })()`;
/** A CSS variable on :root, run in the page. */
export const rootVar = (name) => `getComputedStyle(document.documentElement).getPropertyValue(${JSON.stringify(name)}).trim()`;
