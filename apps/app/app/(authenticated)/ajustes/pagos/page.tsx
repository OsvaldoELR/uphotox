import { createAdminClient } from "@repo/database/admin";
import type { Metadata } from "next";
import { env } from "@/env";
import {
  type AccountSnapshot,
  onboardingProgress,
  toPaymentsStatus,
} from "@/lib/payments";
import { syncPaymentsStatus } from "@/lib/stripe-connect";
import { requireModule } from "@/lib/studio";
import { SectionShell } from "../section-shell";
import { PaymentsSettings } from "./payments-settings";

export const metadata: Metadata = {
  title: "Pagos · Ajustes · Uphotox",
  description: "Activa los cobros con tarjeta de tu estudio.",
};

const PaymentsSettingsPage = async () => {
  const context = await requireModule("payments", "settings.manage");
  const owner = context.member.role === "owner";
  const admin = createAdminClient();
  const { data: studio } = await admin
    .from("studios")
    .select("stripe_account_id, payments_status")
    .eq("id", context.studio.id)
    .single();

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
    </SectionShell>
  );
};

export default PaymentsSettingsPage;
