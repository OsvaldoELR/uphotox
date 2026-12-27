// The app for the browser tests: `next dev -p 3000` with a fake Resend, so
// the tests never spend the Resend quota (free plan: 100 emails a day,
// shared with the real studios' emails).
//
//   node servidor.mjs        starts it; Ctrl+C stops it (and Next's tree)
//
// The Resend SDK sends to RESEND_BASE_URL when it is set: here that is a
// small local server that answers like Resend (an id per email) and writes
// each email to capturas/correos.jsonl (to, subject, from, its links), so the app works
// exactly as with real email (sends marked «sent», notices recorded…) but
// nothing leaves the machine. Supabase's own emails (password reset) still
// go through Supabase. While it runs, capturas/.servidor-pruebas exists:
// correr.mjs checks it before running against localhost.
//
// The help assistant («Ayuda») asks Gemini at GEMINI_ASSISTANT_URL: here the
// same server answers it with a fixed streamed answer and writes what it was
// asked (prompt sizes, the studio context, the question) to
// capturas/gemini.jsonl, so the tests spend no AI.
//
// Stripe's webhooks get local secrets (STRIPE_WEBHOOK_SECRET and
// STRIPE_CONNECT_WEBHOOK_SECRET from lib/stripe-local.mjs), so a test can
// sign a Stripe event itself and send it (Stripe cannot reach localhost).
// The app's Stripe SDK goes through the same server (STRIPE_API_URL): it
// fakes the test studios' connected accounts and their Checkout pages, and
// passes the rest to Stripe (lib/stripe-falso.mjs).
//
// «Descargar todas» (ENTREGAS_URL) points to lib/entregas-local.mjs, where
// pruebas/entrega-descargas.mjs runs the ZIP service.
import { spawn } from "node:child_process";
import { LOCAL_ZIP_TOKEN, LOCAL_ZIP_URL } from "./lib/entregas-local.mjs";
import { handleStripe } from "./lib/stripe-falso.mjs";
import { LOCAL_CONNECT_WEBHOOK_SECRET, LOCAL_WEBHOOK_SECRET } from "./lib/stripe-local.mjs";
import { randomUUID } from "node:crypto";
import { appendFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, "..", "..", "apps", "app");
const out = join(here, "capturas");
const marker = join(out, ".servidor-pruebas");
const mailbox = join(out, "correos.jsonl");
const geminiLog = join(out, "gemini.jsonl");
const FAKE_PORT = Number(process.env.FAKE_RESEND_PORT ?? 3999);
const APP_PORT = Number(process.env.APP_PORT ?? 3000);

mkdirSync(out, { recursive: true });

const record = (email) =>
  appendFileSync(
    mailbox,
    `${JSON.stringify({ at: new Date().toISOString(), from: email.from, to: email.to, subject: email.subject, cc: email.cc, replyTo: email.reply_to, attachments: email.attachments?.map((file) => file.filename), links: [...(email.html ?? "").matchAll(/href="([^"]+)"/g)].map((match) => match[1].replaceAll("&amp;", "&")) })}\n`
  );

// The assistant's answer, in pieces like Gemini's server-sent events.
const FAKE_ANSWER = [
  "Para que tus clientes elijan día y hora, ve a ",
  "[Ajustes → Formulario de reserva](/ajustes/formulario) y en «Fecha y hora» ",
  "elige **Reserva directa**.\n\n1. Pon tu horario en [Ajustes → Agenda](/ajustes/agenda).\n",
  "2. Enciende el formulario.\n\nEsto no es un enlace: [fuera](https://ejemplo.com).",
];

const answerGemini = (request, payload, response) => {
  const last = payload?.contents?.at(-1)?.parts?.[0]?.text ?? "";
  appendFileSync(
    geminiLog,
    `${JSON.stringify({
      at: new Date().toISOString(),
      url: request.url,
      instructions: payload?.systemInstruction?.parts?.[0]?.text?.length ?? 0,
      turns: payload?.contents?.length ?? 0,
      last,
    })}\n`
  );
  response.writeHead(200, { "content-type": "text/event-stream" });
  FAKE_ANSWER.forEach((text, index) => {
    const done = index === FAKE_ANSWER.length - 1;
    const chunk = {
      candidates: [{ content: { role: "model", parts: [{ text }] }, ...(done ? { finishReason: "STOP" } : {}) }],
      modelVersion: "fake-gemini",
      ...(done ? { usageMetadata: { promptTokenCount: 30_000, cachedContentTokenCount: 28_000, candidatesTokenCount: 120 } } : {}),
    };
    response.write(`data: ${JSON.stringify(chunk)}\r\n\r\n`);
  });
  response.end();
};

// What the app calls: POST /emails and POST /emails/batch (Resend) and
// POST /gemini/<model>:streamGenerateContent (the assistant). Anything else
// gets an empty success.
const fake = http.createServer((request, response) => {
  let body = "";
  request.on("data", (chunk) => {
    body += chunk;
  });
  request.on("end", async () => {
    if (await handleStripe({ request, body, response, appUrl: `http://localhost:${APP_PORT}`, fakeUrl: `http://127.0.0.1:${FAKE_PORT}` })) {
      return;
    }
    let payload = null;
    try {
      payload = body ? JSON.parse(body) : null;
    } catch {}
    if (request.method === "POST" && request.url?.startsWith("/gemini/")) {
      answerGemini(request, payload, response);
      return;
    }
    let answer = {};
    if (request.method === "POST" && request.url?.startsWith("/emails/batch") && Array.isArray(payload)) {
      for (const email of payload) record(email);
      answer = { data: payload.map(() => ({ id: randomUUID() })) };
    } else if (request.method === "POST" && request.url?.startsWith("/emails") && payload) {
      record(payload);
      answer = { id: randomUUID() };
    }
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify(answer));
  });
});

await new Promise((resolve) => fake.listen(FAKE_PORT, "127.0.0.1", resolve));
console.log(`Resend, Gemini y Stripe (cuentas de prueba) falsos en http://127.0.0.1:${FAKE_PORT} (capturas/correos.jsonl, capturas/gemini.jsonl)`);

const next = spawn("npx", ["next", "dev", "-p", String(APP_PORT)], {
  cwd: app,
  env: {
    ...process.env,
    RESEND_BASE_URL: `http://127.0.0.1:${FAKE_PORT}`,
    GEMINI_ASSISTANT_URL: `http://127.0.0.1:${FAKE_PORT}/gemini`,
    STRIPE_WEBHOOK_SECRET: LOCAL_WEBHOOK_SECRET,
    ENTREGAS_URL: LOCAL_ZIP_URL,
    ENTREGAS_TOKEN: LOCAL_ZIP_TOKEN,
    STRIPE_CONNECT_WEBHOOK_SECRET: LOCAL_CONNECT_WEBHOOK_SECRET,
    STRIPE_API_URL: `http://127.0.0.1:${FAKE_PORT}`,
  },
  shell: true,
  stdio: "inherit",
});
writeFileSync(marker, JSON.stringify({ pid: process.pid, fakeResend: FAKE_PORT, app: APP_PORT }));

let stopping = false;
const stop = () => {
  if (stopping) return;
  stopping = true;
  rmSync(marker, { force: true });
  fake.close();
  if (process.platform === "win32") {
    spawn("taskkill", ["/PID", String(next.pid), "/T", "/F"], { stdio: "ignore" }).on("close", () => process.exit(0));
  } else {
    next.kill("SIGTERM");
    process.exit(0);
  }
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
next.on("close", () => {
  rmSync(marker, { force: true });
  fake.close();
  process.exit(0);
});
