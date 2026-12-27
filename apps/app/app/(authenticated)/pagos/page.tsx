import { createAdminClient } from "@repo/database/admin";
import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import { Panel } from "@repo/design-system/components/hud/panel";
import type { Metadata } from "next";
import Link from "next/link";
import { env } from "@/env";
import { PAYMENTS_STATUS_TEXT, toPaymentsStatus } from "@/lib/payments";
import { syncPaymentsStatus } from "@/lib/stripe-connect";
import { requireModule } from "@/lib/studio";
import { Header } from "../components/header";
import { PaymentsDashboard } from "./payments-dashboard";

export const metadata: Metadata = {
  title: "Pagos · Uphotox",
  description: "Saldo, transferencias y cobros del estudio.",
};

const PaymentsPage = async () => {
  const context = await requireModule("payments", "payments.view");
  const owner = context.member.role === "owner";
  const admin = createAdminClient();
  const { data: studio } = await admin
    .from("studios")
    .select("stripe_account_id, payments_status")
    .eq("id", context.studio.id)
    .single();
  const accountId = studio?.stripe_account_id ?? null;
  let status = toPaymentsStatus(studio?.payments_status);

  if (owner && accountId && status !== "active") {
    status =
      (await syncPaymentsStatus(admin, context.studio.id, accountId)).status ??
      status;
  }

  const ready = Boolean(
    env.STRIPE_SECRET_KEY && env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
  );

  return (
    <>
      <Header
        page="Pagos"
        tour="pagos"
        trail={[{ label: "Panel", href: "/" }]}
      />
      <div className="flex flex-1 flex-col gap-6 px-4 pt-4 pb-12 md:px-10">
        <div className="flex flex-col gap-2">
          <HudLabel align="start">Pagos</HudLabel>
          <p className="max-w-prose text-muted-foreground text-sm">
            Lo que cobras a tus clientes con tarjeta. El dinero llega solo a tu
            banco cada día.
          </p>
        </div>
        {accountId && ready ? (
          <PaymentsDashboard
            manage={owner || context.can("payments.manage")}
            owner={owner}
            status={status}
          />
        ) : (
          <Panel
            className="grid max-w-2xl gap-2 p-5 text-sm"
            data-testid="payments-empty"
          >
            <p className="font-medium">{PAYMENTS_STATUS_TEXT.none.title}</p>
            {owner ? (
              <p className="text-muted-foreground">
                {PAYMENTS_STATUS_TEXT.none.detail}{" "}
                <Link
                  className="text-signal-ink underline"
                  href="/ajustes/pagos"
                >
                  Activar cobros
                </Link>
              </p>
            ) : (
              <p className="text-muted-foreground">
                La dueña del estudio todavía no ha activado los cobros.
              </p>
            )}
          </Panel>
        )}
      </div>
    </>
  );
};

export default PaymentsPage;
