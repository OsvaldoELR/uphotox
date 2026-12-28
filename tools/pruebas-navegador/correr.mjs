// Runs the browser tests one after another and prints a summary.
//
//   node correr.mjs                    all, against http://localhost:3000
//   node correr.mjs buscador marca     only those (file names in pruebas/)
//   node correr.mjs --produccion       all, against https://app.uphotox.com
//   node correr.mjs --sin-ia           skip the one that calls Gemini (~$0.01)
//   node correr.mjs --con-correo       let emails really go out (Resend quota)
//
// Locally the app must be the one `node servidor.mjs` starts: its Resend is
// a fake one, so no test spends the Resend quota (100 a day on the free
// plan, shared with the studios' real emails). Without it, or against
// production, the run stops unless --con-correo says real emails are fine.
// recuperar-contrasena (Supabase sends that email) only runs with it.
//
// Each test's full output goes to capturas/registros/<name>.txt.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith("--")));
const wanted = args.filter((a) => !a.startsWith("--")).map((a) => a.replace(/\.mjs$/, ""));

/** Order of the full run: quick, independent ones first. */
const ORDER = [
  "buscador", "tableros", "guias", "version-nueva", "agenda", "agenda-importar", "equipo", "crm", "campanas", "modulos", "suscripcion", "web", "telefono-cliente", "zona-horaria-al-crear", "recuperar-contrasena", "fechas",
  "ajustes", "marca", "ofertas", "ofertas-en-lista", "tipos-de-sesion", "ofertas-con-ia",
  "preguntas-por-paquete", "arrastrar-preguntas", "reserva", "reserva-fecha", "compartir", "galeria", "galeria-borrado", "entregas", "entrega-cliente", "entrega-descargas", "entrega-temas",
];
const available = readdirSync(join(here, "pruebas")).filter((f) => f.endsWith(".mjs")).map((f) => f.slice(0, -4));
const unknown = wanted.filter((name) => !available.includes(name));
if (unknown.length) {
  console.log(`No existe: ${unknown.join(", ")}. Hay: ${available.join(", ")}`);
  process.exit(1);
}
let tests = wanted.length ? wanted : [...ORDER.filter((n) => available.includes(n)), ...available.filter((n) => !ORDER.includes(n))];
if (flags.has("--sin-ia")) tests = tests.filter((n) => n !== "ofertas-con-ia");

const APP = flags.has("--produccion") ? "https://app.uphotox.com" : (process.env.APP_URL ?? "http://localhost:3000");

// Emails: only through the fake Resend of servidor.mjs, unless --con-correo.
const realEmail = flags.has("--con-correo");
/** Tests whose emails no fake can catch (Supabase sends them). */
const SENDS_REAL_EMAIL = ["recuperar-contrasena"];
if (!realEmail) {
  const marker = join(here, "capturas", ".servidor-pruebas");
  const local = /^http:\/\/(localhost|127\.0\.0\.1)/.test(APP);
  let fakeUp = false;
  if (local && existsSync(marker)) {
    const { fakeResend } = JSON.parse(readFileSync(marker, "utf8"));
    fakeUp = await fetch(`http://127.0.0.1:${fakeResend}/`).then((r) => r.ok).catch(() => false);
  }
  if (!fakeUp) {
    console.log(
      local
        ? "El servidor de pruebas no está en marcha: arráncalo con «node servidor.mjs» (Resend falso) o añade --con-correo para enviar correos de verdad."
        : "Contra producción los correos salen de verdad (gastan la cuota de Resend): añade --con-correo si es lo que quieres."
    );
    process.exit(1);
  }
  const skipped = tests.filter((n) => SENDS_REAL_EMAIL.includes(n));
  tests = tests.filter((n) => !SENDS_REAL_EMAIL.includes(n));
  if (skipped.length) console.log(`Sin --con-correo no corre: ${skipped.join(", ")}`);
}
const logDir = join(here, "capturas", "registros");
mkdirSync(logDir, { recursive: true });

const run = (name) =>
  new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(process.execPath, [join(here, "pruebas", `${name}.mjs`)], { env: { ...process.env, APP_URL: APP } });
    let output = "";
    child.stdout.on("data", (d) => { output += d; });
    child.stderr.on("data", (d) => { output += d; });
    child.on("close", (code) => {
      writeFileSync(join(logDir, `${name}.txt`), output);
      const lines = output.split(/\r?\n/);
      const pass = lines.filter((l) => l.startsWith("PASS")).length;
      const failed = lines.filter((l) => l.startsWith("FAIL") || l.startsWith("ERROR"));
      const errorsAt = lines.findIndex((l) => l.startsWith("--- browser errors"));
      const browserErrors = errorsAt === -1 ? [] : lines.slice(errorsAt + 1).filter((l) => l.startsWith("["));
      resolve({ name, code, pass, failed, browserErrors, seconds: Math.round((Date.now() - started) / 1000) });
    });
  });

console.log(`Pruebas del navegador contra ${APP} (${tests.length})\n`);
const results = [];
for (const name of tests) {
  const r = await run(name);
  results.push(r);
  const ok = r.code === 0 && r.failed.length === 0;
  const notes = [`${r.pass} ok`, r.failed.length ? `${r.failed.length} mal` : "", r.browserErrors.length ? `${r.browserErrors.length} errores del navegador` : ""].filter(Boolean).join(", ");
  console.log(`${ok ? "BIEN" : "MAL "}  ${name.padEnd(24)} ${notes}  (${r.seconds} s)`);
}

const bad = results.filter((r) => r.code !== 0 || r.failed.length);
const noisy = results.filter((r) => r.browserErrors.length);
for (const r of bad) {
  console.log(`\n--- ${r.name} (registro completo: capturas/registros/${r.name}.txt)`);
  for (const line of r.failed) console.log(`  ${line.slice(0, 300)}`);
}
for (const r of noisy) {
  console.log(`\n--- errores del navegador en ${r.name}`);
  for (const line of r.browserErrors.slice(0, 5)) console.log(`  ${line.slice(0, 300)}`);
}
const total = results.reduce((n, r) => n + r.pass, 0);
console.log(`\n${bad.length ? `${bad.length} de ${results.length} pruebas con fallos` : `Todo bien: ${results.length} pruebas, ${total} comprobaciones`}${noisy.length ? ` · ${noisy.length} con errores del navegador` : ""}`);
process.exit(bad.length ? 1 : 0);
