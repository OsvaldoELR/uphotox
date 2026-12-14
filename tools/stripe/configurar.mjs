// Prepares Upgradix's Stripe account (sandbox or live) for Uphotox's
// subscription: the «Uphotox» product with its monthly and yearly prices
// (lookup keys of apps/app/lib/billing.ts) and the customer portal (card,
// invoices, switch monthly/yearly, cancel at the end of the period).
// Safe to run again: it only creates what is missing.
//
//   node tools/stripe/configurar.mjs                 (key from apps/app/.env.local)
//   node tools/stripe/configurar.mjs --webhook https://app.uphotox.com/api/stripe/webhook
//
// --webhook also creates the webhook endpoint and prints its signing
// secret once (put it in STRIPE_WEBHOOK_SECRET on Vercel).
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, "..", "..", "apps", "app");
const require = createRequire(join(app, "package.json"));
const Stripe = require("stripe");

const env = Object.fromEntries(
  readFileSync(join(app, ".env.local"), "utf8")
    .split(/\r?\n/)
    .filter((line) => /^[A-Z_]+=/.test(line))
    .map((line) => {
      const at = line.indexOf("=");
      return [line.slice(0, at), line.slice(at + 1).replace(/^"|"$/g, "")];
    })
);
const key = process.env.STRIPE_SECRET_KEY ?? env.STRIPE_SECRET_KEY;

if (!key) {
  console.error("Falta STRIPE_SECRET_KEY (en apps/app/.env.local o en el entorno).");
  process.exit(1);
}

const stripe = new Stripe(key);
const mode = key.includes("_live_") ? "REAL (live)" : "pruebas (sandbox)";
console.log(`Stripe en modo ${mode}`);

const PRICES = [
  { lookup: "uphotox_mensual", amount: 1900, interval: "month", nickname: "Mensual" },
  { lookup: "uphotox_anual", amount: 19_000, interval: "year", nickname: "Anual" },
];

// 1. Product and prices.
const existing = await stripe.prices.list({
  lookup_keys: PRICES.map((p) => p.lookup),
  active: true,
  expand: ["data.product"],
});
let product = existing.data[0]?.product ?? null;

if (!product) {
  const found = await stripe.products.list({ active: true, limit: 100 });
  product = found.data.find((p) => p.metadata?.uphotox === "plan") ?? null;
}

if (!product) {
  product = await stripe.products.create({
    name: "Uphotox",
    description: "Todo Uphotox para tu estudio: reservas, tableros, CRM, marketing y galerías. Equipo sin límite.",
    metadata: { uphotox: "plan" },
  });
  console.log(`Producto creado: ${product.id}`);
} else {
  console.log(`Producto: ${product.id}`);
}

const prices = {};

for (const spec of PRICES) {
  const have = existing.data.find((p) => p.lookup_key === spec.lookup);

  if (have) {
    prices[spec.interval] = have.id;
    console.log(`Precio ${spec.nickname}: ${have.id} ($${have.unit_amount / 100})`);
    continue;
  }

  const price = await stripe.prices.create({
    product: product.id,
    currency: "usd",
    unit_amount: spec.amount,
    recurring: { interval: spec.interval },
    lookup_key: spec.lookup,
    nickname: spec.nickname,
  });
  prices[spec.interval] = price.id;
  console.log(`Precio ${spec.nickname} creado: ${price.id} ($${spec.amount / 100})`);
}

// 2. Customer portal.
const portal = {
  business_profile: {
    headline: "Uphotox · tu plan",
  },
  features: {
    customer_update: { enabled: true, allowed_updates: ["email", "name", "address"] },
    invoice_history: { enabled: true },
    payment_method_update: { enabled: true },
    subscription_cancel: {
      enabled: true,
      mode: "at_period_end",
      cancellation_reason: {
        enabled: true,
        options: ["too_expensive", "missing_features", "switched_service", "unused", "other"],
      },
    },
    subscription_update: {
      enabled: true,
      default_allowed_updates: ["price"],
      proration_behavior: "create_prorations",
      products: [{ product: product.id, prices: [prices.month, prices.year] }],
    },
  },
  default_return_url: "https://app.uphotox.com/plan",
};
const configs = await stripe.billingPortal.configurations.list({ is_default: true, limit: 1 });

if (configs.data[0]) {
  await stripe.billingPortal.configurations.update(configs.data[0].id, portal);
  console.log(`Portal de cliente actualizado: ${configs.data[0].id}`);
} else {
  const created = await stripe.billingPortal.configurations.create(portal);
  console.log(`Portal de cliente creado: ${created.id}`);
}

// 3. Webhook (optional).
const at = process.argv.indexOf("--webhook");

if (at !== -1) {
  const url = process.argv[at + 1];
  const events = [
    "checkout.session.completed",
    "checkout.session.async_payment_succeeded",
    "customer.subscription.created",
    "customer.subscription.updated",
    "customer.subscription.deleted",
    "customer.subscription.paused",
    "customer.subscription.resumed",
    "invoice.paid",
    "invoice.payment_failed",
    "charge.dispute.created",
    "charge.refunded",
    "radar.early_fraud_warning.created",
  ];
  const endpoints = await stripe.webhookEndpoints.list({ limit: 100 });
  const same = endpoints.data.find((e) => e.url === url);

  if (same) {
    await stripe.webhookEndpoints.update(same.id, { enabled_events: events });
    console.log(`Webhook ya existía (${same.id}); eventos actualizados. Su secreto está en el panel de Stripe.`);
  } else {
    const endpoint = await stripe.webhookEndpoints.create({ url, enabled_events: events, description: "Uphotox: suscripciones" });
    console.log(`Webhook creado: ${endpoint.id}`);
    console.log(`STRIPE_WEBHOOK_SECRET=${endpoint.secret}`);
    console.log("Guárdalo en Vercel (uphotox-app) y no lo compartas.");
  }
}

console.log("Listo.");
