// A fake Stripe for the browser tests (servidor.mjs). The app's Stripe SDK
// talks to it (STRIPE_API_URL). It answers the calls about the test studios'
// accounts (acct_pruebas…: an active connected account, Checkout sessions on
// it, a page that «pays» them and sends the signed Connect event to the app)
// and passes every other call to api.stripe.com unchanged, so the tests that
// use the real sandbox (pagos.mjs, suscripcion.mjs) keep working.
//
//   GET  /pagar-falso/<session>                   Stripe's page: amount, «Pagar con tarjeta», «Volver»
//   GET  /pagar-falso/<session>/pagar             pays it, sends checkout.session.completed, back to the app
//   GET  /pagar-falso/<session>/pagar?sin-aviso   pays it without the event (the app reads it on return)
//   GET  /stripe-falso/sesiones            what was created (for the tests)
import { createHmac, randomBytes } from "node:crypto";
import { FAKE_ACCOUNT_PREFIX, LOCAL_CONNECT_WEBHOOK_SECRET } from "./stripe-local.mjs";

const sessions = new Map();
const id = (prefix) => `${prefix}_${randomBytes(12).toString("hex")}`;
const now = () => Math.floor(Date.now() / 1000);

/** Stripe's form encoding back to an object (a[b][0][c]=1 → {a:{b:[{c:"1"}]}}). */
const parseForm = (body) => {
  const out = {};
  for (const [key, value] of new URLSearchParams(body)) {
    const parts = key.replace(/\]/g, "").split("[");
    let node = out;
    parts.forEach((part, index) => {
      const last = index === parts.length - 1;
      const nextIsIndex = /^\d+$/.test(parts[index + 1] ?? "");
      if (last) node[part] = value;
      else node = node[part] ??= nextIsIndex ? [] : {};
    });
  }
  return out;
};

const json = (response, status, body) => {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
};

/** A Stripe-signed event to the app's Connect webhook. */
export const sendConnectEvent = async (appUrl, type, object, account) => {
  const payload = JSON.stringify({ id: id("evt_pruebas"), object: "event", type, account, api_version: "2026-11-18.endive", created: now(), livemode: false, data: { object } });
  const t = now();
  const signature = createHmac("sha256", LOCAL_CONNECT_WEBHOOK_SECRET).update(`${t}.${payload}`).digest("hex");
  return fetch(`${appUrl}/api/stripe/connect-webhook`, { method: "POST", body: payload, headers: { "content-type": "application/json", "stripe-signature": `t=${t},v1=${signature}` } });
};

const fakeAccount = (accountId) => ({
  id: accountId,
  object: "v2.core.account",
  dashboard: "none",
  configuration: { merchant: { capabilities: { card_payments: { status: "active" } }, mcc: "7221" } },
  requirements: { entries: [] },
  metadata: {},
});

const passThrough = async (request, body, response) => {
  const headers = {};
  for (const [name, value] of Object.entries(request.headers)) {
    if (!["host", "connection", "content-length", "accept-encoding"].includes(name)) headers[name] = value;
  }
  try {
    const answer = await fetch(`https://api.stripe.com${request.url}`, { method: request.method, headers, body: ["GET", "HEAD"].includes(request.method) ? undefined : body });
    const text = await answer.text();
    const out = {};
    answer.headers.forEach((value, name) => {
      if (!["content-encoding", "content-length", "transfer-encoding", "connection"].includes(name)) out[name] = value;
    });
    response.writeHead(answer.status, out);
    response.end(text);
  } catch (error) {
    json(response, 502, { error: { message: `stripe-falso: ${error.message}` } });
  }
};

/** Handles the request when it is Stripe's; false otherwise. */
export const handleStripe = async ({ request, body, response, appUrl, fakeUrl }) => {
  const url = new URL(request.url, fakeUrl);
  const path = url.pathname;

  if (request.method === "GET" && path === "/stripe-falso/sesiones") {
    json(response, 200, [...sessions.values()]);
    return true;
  }

  if (request.method === "GET" && path.startsWith("/pagar-falso/")) {
    const [, , sessionId, action] = path.split("/");
    const session = sessions.get(sessionId);
    if (!session) {
      json(response, 404, { error: "no such session" });
      return true;
    }
    if (action !== "pagar") {
      const amount = (session.amount_total / 100).toFixed(2);
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(`<!doctype html><title>Stripe (falso)</title><main data-stripe-falso="${session.status}"><h1>${session.description}</h1><p>$${amount}</p><a href="/pagar-falso/${session.id}/pagar">Pagar con tarjeta</a> · <a href="/pagar-falso/${session.id}/pagar?sin-aviso">Pagar sin aviso</a> · <a href="${session.cancel_url}">Volver</a></main>`);
      return true;
    }
    if (session.status === "open") {
      Object.assign(session, { status: "complete", payment_status: "paid", payment_intent: id("pi_pruebas") });
      if (!url.searchParams.has("sin-aviso")) await sendConnectEvent(appUrl, "checkout.session.completed", session, session.__account);
    }
    response.writeHead(303, { location: session.success_url.replace("{CHECKOUT_SESSION_ID}", session.id) });
    response.end();
    return true;
  }

  if (!(path.startsWith("/v1/") || path.startsWith("/v2/"))) {
    return false;
  }

  const account = request.headers["stripe-account"];
  const v2Account = path.match(/^\/v2\/core\/accounts\/(acct_[\w]+)$/)?.[1];

  if (v2Account?.startsWith(FAKE_ACCOUNT_PREFIX) && request.method === "GET") {
    json(response, 200, fakeAccount(v2Account));
    return true;
  }

  if (!account?.startsWith(FAKE_ACCOUNT_PREFIX)) {
    await passThrough(request, body, response);
    return true;
  }

  if (request.method === "POST" && path === "/v1/checkout/sessions") {
    const form = parseForm(body);
    const item = form.line_items?.[0]?.price_data ?? {};
    const session = {
      id: id("cs_test_pruebas"),
      object: "checkout.session",
      mode: form.mode,
      status: "open",
      payment_status: "unpaid",
      amount_total: Number(item.unit_amount),
      currency: item.currency,
      customer_email: form.customer_email ?? null,
      client_reference_id: form.client_reference_id ?? null,
      description: item.product_data?.name ?? null,
      metadata: form.metadata ?? {},
      expires_at: Number(form.expires_at),
      success_url: form.success_url,
      cancel_url: form.cancel_url,
      payment_intent: null,
      livemode: false,
    };
    session.url = `${fakeUrl}/pagar-falso/${session.id}`;
    Object.defineProperty(session, "__account", { value: account, enumerable: false });
    sessions.set(session.id, session);
    json(response, 200, session);
    return true;
  }

  const match = path.match(/^\/v1\/checkout\/sessions\/(cs_[\w]+)(\/expire)?$/);
  const session = match && sessions.get(match[1]);

  if (session && request.method === "GET") {
    json(response, 200, session);
    return true;
  }

  if (session && request.method === "POST" && match[2]) {
    if (session.status !== "open") {
      json(response, 400, { error: { type: "invalid_request_error", message: "Only Checkout Sessions with a status in [\"open\"] can be expired." } });
      return true;
    }
    session.status = "expired";
    json(response, 200, session);
    return true;
  }

  json(response, 404, { error: { type: "invalid_request_error", message: `stripe-falso: ${request.method} ${path} no está simulado` } });
  return true;
};
