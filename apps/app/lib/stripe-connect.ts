import "server-only";

import type { createAdminClient } from "@repo/database/admin";
import { log } from "@repo/observability/log";
import type Stripe from "stripe";
import {
  type AccountSnapshot,
  accountPrefill,
  CONNECT_LOCALE,
  type PaymentsStatus,
  paymentsStatus,
} from "./payments";
import { getStripe } from "./stripe";

// The studio's own Stripe account (docs/plan-pagos.md §6, checked in the
// sandbox on 27 dic 2026): Accounts v2 with no Stripe Dashboard, Stripe
// collects the fees and owns the losses (and so collects the requirements:
// Uphotox can never write the SSN, ITIN or bank). Everything the studio
// sees is an embedded component, opened with an Account Session (v1 works
// with v2 accounts). Only server code after checking the member calls this.

type Admin = ReturnType<typeof createAdminClient>;

const INCLUDE: Stripe.V2.Core.AccountRetrieveParams.Include[] = [
  "configuration.merchant",
  "requirements",
];

/** The fields our rules read (lib/payments.ts). */
export const snapshotOf = (
  account: Stripe.V2.Core.Account
): AccountSnapshot => ({
  cardPayments:
    account.configuration?.merchant?.capabilities?.card_payments?.status ??
    null,
  requirements: (account.requirements?.entries ?? []).map((entry) => ({
    awaitingFrom: entry.awaiting_action_from,
    field: entry.description,
  })),
});

export interface StudioForAccount {
  readonly email: string | null;
  readonly id: number;
  readonly name: string;
  readonly slug: string | null;
  readonly whatsapp: string | null;
}

/**
 * Creates the studio's account (once: the idempotency key is per studio, so
 * a double click or a retry gets the same one) and stores its id.
 */
export const createStudioAccount = async (
  admin: Admin,
  studio: StudioForAccount,
  appUrl: string
) => {
  const stripe = getStripe();

  if (!stripe) {
    return { error: "Los cobros no están listos todavía." } as const;
  }

  const prefill = accountPrefill({ ...studio, appUrl });
  const account = await stripe.v2.core.accounts.create(
    {
      contact_email: prefill.email ?? undefined,
      display_name: prefill.displayName,
      dashboard: "none",
      identity: { country: "us" },
      configuration: {
        merchant: {
          mcc: prefill.mcc,
          capabilities: { card_payments: { requested: true } },
          ...(prefill.phone ? { support: { phone: prefill.phone } } : {}),
        },
      },
      defaults: {
        currency: "usd",
        locales: [CONNECT_LOCALE],
        responsibilities: {
          fees_collector: "stripe",
          losses_collector: "stripe",
        },
        profile: {
          business_url: prefill.businessUrl,
          product_description: prefill.productDescription,
        },
      },
      metadata: { studio_id: String(studio.id) },
      include: INCLUDE,
    },
    { idempotencyKey: `uphotox-connect-studio-${studio.id}` }
  );

  // Only while it has none: two tabs racing keep the first account.
  const { error } = await admin
    .from("studios")
    .update({
      stripe_account_id: account.id,
      payments_status: paymentsStatus(snapshotOf(account)),
      payments_checked_at: new Date().toISOString(),
    })
    .eq("id", studio.id)
    .is("stripe_account_id", null);

  if (error) {
    log.error("connect: could not store the account", {
      studio: studio.id,
      error: error.message,
    });
    return { error: "No se pudo guardar tu cuenta de cobros." } as const;
  }

  return { accountId: account.id } as const;
};

/**
 * Reads the account from Stripe and stores its status. Stripe is the source
 * of truth; this runs when the studio opens Pagos or closes the onboarding.
 */
export const syncPaymentsStatus = async (
  admin: Admin,
  studioId: number,
  accountId: string
): Promise<{
  readonly snapshot: AccountSnapshot | null;
  readonly status: PaymentsStatus | null;
}> => {
  const stripe = getStripe();

  if (!stripe) {
    return { snapshot: null, status: null };
  }

  try {
    const account = await stripe.v2.core.accounts.retrieve(accountId, {
      include: INCLUDE,
    });
    const snapshot = snapshotOf(account);
    const status = paymentsStatus(snapshot);

    await admin
      .from("studios")
      .update({
        payments_status: status,
        payments_checked_at: new Date().toISOString(),
      })
      .eq("id", studioId)
      .eq("stripe_account_id", accountId);

    return { snapshot, status };
  } catch (error) {
    log.error("connect: could not read the account", {
      studio: studioId,
      error: error instanceof Error ? error.message : String(error),
    });
    return { snapshot: null, status: null };
  }
};

/** What a member may do inside the embedded components. */
export interface SessionScope {
  /** Refunds and disputes (payments.manage). */
  readonly manage: boolean;
  /** Balance, payouts, bank, business details, documents: the owner. */
  readonly owner: boolean;
}

/** A short-lived secret for the embedded components of this member. */
export const accountSessionSecret = async (
  accountId: string,
  scope: SessionScope
) => {
  const stripe = getStripe();

  if (!stripe) {
    return null;
  }

  const payments = {
    enabled: true,
    features: {
      refund_management: scope.manage,
      dispute_management: scope.manage,
      capture_payments: false,
    },
  };
  const session = await stripe.accountSessions.create({
    account: accountId,
    components: {
      payments,
      payment_details: payments,
      disputes_list: payments,
      ...(scope.owner
        ? {
            account_onboarding: {
              enabled: true,
              features: { external_account_collection: true },
            },
            account_management: {
              enabled: true,
              features: { external_account_collection: true },
            },
            notification_banner: {
              enabled: true,
              features: { external_account_collection: true },
            },
            balances: {
              enabled: true,
              features: {
                instant_payouts: true,
                standard_payouts: true,
                edit_payout_schedule: false,
                external_account_collection: true,
              },
            },
            payouts: {
              enabled: true,
              features: {
                instant_payouts: true,
                standard_payouts: true,
                edit_payout_schedule: false,
                external_account_collection: true,
              },
            },
            documents: { enabled: true },
          }
        : {}),
    },
  });

  return session.client_secret;
};
