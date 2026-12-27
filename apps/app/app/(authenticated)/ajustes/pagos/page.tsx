import { createAdminClient } from "@repo/database/admin";
import { createClient } from "@repo/database/server";
import type { Metadata } from "next";
import { env } from "@/env";
import {
  type AccountSnapshot,
  onboardingProgress,
  toDepositMode,
  toPaymentsStatus,
} from "@/lib/payments";
import { syncPaymentsStatus } from "@/lib/stripe-connect";
import { requireModule } from "@/lib/studio";
import { SectionShell } from "../section-shell";
import { PaymentRules } from "./payment-rules";
import { PaymentsSettings } from "./payments-settings";

export const metadata: Metadata = {
  title: "Pagos · Ajustes · Uphotox",
  description: "Activa los cobros con tarjeta de tu estudio.",
};

const PaymentsSettingsPage = async () => {
  const context = await requireModule("payments", "settings.manage");
  const owner = context.member.role === "owner";
  const admin = createAdminClient();
  const supabase = await createClient();
  const catalog = context.studio.modules.includes("catalog");
  const [{ data: studio }, { data: rules }, { data: types }] =
    await Promise.all([
      admin
        .from("studios")
        .select("stripe_account_id, payments_status")
        .eq("id", context.studio.id)
        .single(),
      supabase
        .from("studios")
        .select(
          "offline_payments, payment_methods, deposit_mode, deposit_amount"
        )
        .eq("id", context.studio.id)
        .single(),
      catalog
        ? supabase
            .from("session_types")
            .select("id, name, deposit_mode, deposit_amount")
            .is("archived_at", null)
            .order("position")
        : Promise.resolve({ data: [] }),
    ]);

  const accountId = studio?.stripe_account_id ?? null;
  let status = toPaymentsStatus(studio?.payments_status);
  let snapshot: AccountSnapshot | null = null;

  // Stripe is the source of truth: read it fresh while the owner looks.
  if (owner && accountId) {
    const synced = await syncPaymentsStatus(
      admin,
      context.studio.id,
      accountId
    );
    snapshot = synced.snapshot;
    status = synced.status ?? status;
  }

  return (
    <SectionShell
      intro="Cobra a tus clientes con tarjeta, Apple Pay o Google Pay. El dinero va directo a tu banco, Uphotox no se queda nada y no tienes que entrar en Stripe: todo se ve aquí."
      title="Pagos"
      tour="ajustes-pagos"
    >
      <PaymentsSettings
        hasAccount={Boolean(accountId)}
        owner={owner}
        progress={onboardingProgress(snapshot)}
        ready={Boolean(
          env.STRIPE_SECRET_KEY && env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
        )}
        status={status}
      />
      {rules ? (
        <PaymentRules
          depositAmount={rules.deposit_amount}
          depositMode={toDepositMode(rules.deposit_mode)}
          methods={rules.payment_methods}
          offline={rules.offline_payments}
          types={(types ?? []).map((type) => ({
            id: type.id,
            name: type.name,
            mode: type.deposit_mode,
            amount: type.deposit_amount,
          }))}
        />
      ) : null}
    </SectionShell>
  );
};

export default PaymentsSettingsPage;
