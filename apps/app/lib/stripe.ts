import "server-only";

import type { createAdminClient } from "@repo/database/admin";
import { log } from "@repo/observability/log";
import Stripe from "stripe";
import { env } from "@/env";
import {
  type BillingInterval,
  type BillingRow,
  PLAN,
  statusFromStripe,
  stripeTrialEnd,
} from "./billing";

// Uphotox's own subscription, in Upgradix's Stripe account
// (docs/plan-lanzamiento.md, step 1). The studio is a Stripe Customer; the
// plan is one product with two prices found by lookup key (PLAN). Stripe is
// the source of truth: the webhook (app/api/stripe/webhook) and the return
// from Checkout both call syncSubscription, which reads the subscription
// fresh from Stripe and writes it on the studio.

type Admin = ReturnType<typeof createAdminClient>;

let client: Stripe | null = null;

/** The Stripe client, or null until STRIPE_SECRET_KEY is set. */
export const getStripe = () => {
  if (!env.STRIPE_SECRET_KEY) {
    return null;
  }

  // STRIPE_API_URL: the browser tests' fake Stripe (never set elsewhere).
  const api = env.STRIPE_API_URL ? new URL(env.STRIPE_API_URL) : null;
  client ??= new Stripe(env.STRIPE_SECRET_KEY, {
    appInfo: { name: "Uphotox", url: "https://app.uphotox.com" },
    ...(api
      ? {
          host: api.hostname,
          port: Number(api.port || (api.protocol === "https:" ? 443 : 80)),
          protocol: api.protocol === "https:" ? "https" : "http",
        }
      : {}),
  });
  return client;
};

/** Tags our Checkout sessions in the Stripe Dashboard. */
const INTEGRATION_ID = "uphotox_plan_qmzrtkwe";

const priceFor = async (stripe: Stripe, interval: BillingInterval) => {
  const { data } = await stripe.prices.list({
    lookup_keys: [PLAN.prices[interval].lookupKey],
    active: true,
    limit: 1,
  });
  return data[0] ?? null;
};

/** The studio's Customer, created the first time it chooses a plan. */
const ensureCustomer = async (
  admin: Admin,
  stripe: Stripe,
  studio: {
    readonly id: number;
    readonly name: string;
    readonly stripe_customer_id: string | null;
  },
  email: string | null
) => {
  if (studio.stripe_customer_id) {
    return studio.stripe_customer_id;
  }

  const customer = await stripe.customers.create(
    {
      name: studio.name,
      email: email ?? undefined,
      metadata: { studio_id: String(studio.id) },
    },
    { idempotencyKey: `uphotox-studio-customer-${studio.id}` }
  );
  const { error } = await admin
    .from("studios")
    .update({ stripe_customer_id: customer.id })
    .eq("id", studio.id)
    .is("stripe_customer_id", null);

  if (error) {
    throw new Error(error.message);
  }

  return customer.id;
};

/**
 * A Checkout page for the plan. During the free trial the first charge
 * waits until the trial ends. Promotion codes (the launch promo) are typed
 * on Stripe's page.
 */
export const createPlanCheckout = async (
  admin: Admin,
  input: {
    readonly appUrl: string;
    readonly email: string | null;
    readonly interval: BillingInterval;
    readonly studioId: number;
  }
): Promise<{ url: string } | { error: string }> => {
  const stripe = getStripe();

  if (!stripe) {
    return { error: "Los pagos todavía no están listos. Escríbenos." };
  }

  const { data: studio } = await admin
    .from("studios")
    .select(
      "id, name, stripe_customer_id, billing_status, trial_ends_at, current_period_end"
    )
    .eq("id", input.studioId)
    .single();

  if (!studio) {
    return { error: "No se encontró el estudio." };
  }

  if (["active", "past_due"].includes(studio.billing_status)) {
    return { error: "Ya tienes un plan. Gestiónalo desde «Mi plan»." };
  }

  const price = await priceFor(stripe, input.interval);

  if (!price) {
    log.error("Stripe: plan price missing", { interval: input.interval });
    return { error: "El plan no está configurado todavía. Escríbenos." };
  }

  const customer = await ensureCustomer(admin, stripe, studio, input.email);
  const trialEnd = stripeTrialEnd(studio as BillingRow);
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer,
    client_reference_id: String(studio.id),
    line_items: [{ price: price.id, quantity: 1 }],
    allow_promotion_codes: true,
    locale: "es",
    subscription_data: {
      metadata: { studio_id: String(studio.id) },
      ...(trialEnd ? { trial_end: trialEnd } : {}),
    },
    success_url: `${input.appUrl}/plan?pago={CHECKOUT_SESSION_ID}`,
    cancel_url: `${input.appUrl}/plan`,
    integration_identifier: INTEGRATION_ID,
  });

  return session.url ? { url: session.url } : { error: "Stripe no respondió." };
};

/** Stripe's page to change the card, see invoices, switch or cancel. */
export const createPortalSession = async (
  customer: string,
  returnUrl: string
) => {
  const stripe = getStripe();

  if (!stripe) {
    return null;
  }

  const session = await stripe.billingPortal.sessions.create({
    customer,
    return_url: returnUrl,
  });
  return session.url;
};

const idOf = (value: string | { id: string } | null | undefined) =>
  typeof value === "string" ? value : (value?.id ?? null);

/**
 * The promotion code the subscription was taken with, if any (its discounts
 * come expanded with their promotion code).
 */
const promoOf = async (stripe: Stripe, subscription: Stripe.Subscription) => {
  for (const entry of subscription.discounts ?? []) {
    const promo = typeof entry === "string" ? null : entry.promotion_code;

    if (typeof promo === "string") {
      return (await stripe.promotionCodes.retrieve(promo)).code;
    }

    if (promo) {
      return promo.code;
    }
  }

  return null;
};

/**
 * Reads the subscription from Stripe and writes its state on the studio of
 * its Customer (never trusts the event's copy). Returns the studio id, or
 * null when no studio has that Customer.
 */
export const syncSubscription = async (
  admin: Admin,
  subscriptionId: string
): Promise<number | null> => {
  const stripe = getStripe();

  if (!stripe) {
    return null;
  }

  const subscription = await stripe.subscriptions.retrieve(subscriptionId, {
    expand: ["discounts.promotion_code"],
  });
  const customer = idOf(subscription.customer);
  const { data: studio } = await admin
    .from("studios")
    .select("id, stripe_subscription_id, billing_status")
    .eq("stripe_customer_id", customer ?? "")
    .maybeSingle();

  if (!studio) {
    log.warn("Stripe: subscription of an unknown customer", {
      subscription: subscription.id,
      customer,
    });
    return null;
  }

  const status = statusFromStripe(subscription.status);

  // Checkout not finished, or the end of an old subscription replaced by a
  // newer one: nothing to change.
  if (
    !status ||
    (status === "canceled" &&
      studio.stripe_subscription_id &&
      studio.stripe_subscription_id !== subscription.id)
  ) {
    return studio.id;
  }

  const item = subscription.items.data[0];
  const periodEnd = item?.current_period_end
    ? new Date(item.current_period_end * 1000).toISOString()
    : null;
  const promo = await promoOf(stripe, subscription);
  const { error } = await admin
    .from("studios")
    .update({
      billing_status: status,
      stripe_subscription_id: subscription.id,
      billing_interval:
        item?.price.recurring?.interval === "year" ? "year" : "month",
      current_period_end: periodEnd,
      cancel_at_period_end:
        subscription.cancel_at_period_end || Boolean(subscription.cancel_at),
      ...(promo ? { billing_promo: promo.slice(0, 100) } : {}),
      billing_updated_at: new Date().toISOString(),
    })
    .eq("id", studio.id);

  if (error) {
    throw new Error(error.message);
  }

  return studio.id;
};

/**
 * Back from Checkout: syncs at once (the webhook may arrive later), only if
 * the session belongs to this studio's Customer.
 */
export const syncCheckoutSession = async (
  admin: Admin,
  sessionId: string,
  studio: { readonly id: number; readonly stripe_customer_id: string | null }
) => {
  const stripe = getStripe();

  if (!(stripe && studio.stripe_customer_id && sessionId.startsWith("cs_"))) {
    return false;
  }

  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (idOf(session.customer) !== studio.stripe_customer_id) {
      return false;
    }

    const subscription = idOf(session.subscription);

    if (subscription) {
      await syncSubscription(admin, subscription);
    }

    return session.status === "complete";
  } catch (error) {
    log.warn("Stripe: could not read the checkout session", {
      error: String(error),
    });
    return false;
  }
};
