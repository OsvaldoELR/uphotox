"use client";

import { Panel } from "@repo/design-system/components/hud/panel";
import { cn } from "@repo/design-system/lib/utils";
import {
  ConnectDisputesList,
  ConnectDocuments,
  ConnectNotificationBanner,
  ConnectPayments,
  ConnectPayouts,
} from "@stripe/react-connect-js";
import Link from "next/link";
import { useState } from "react";
import { StripeConnect } from "@/components/stripe-connect";
import { PAYMENTS_STATUS_TEXT, type PaymentsStatus } from "@/lib/payments";

type Tab = "summary" | "payments" | "disputes" | "documents";

const TABS: readonly {
  readonly id: Tab;
  readonly label: string;
  readonly owner: boolean;
}[] = [
  { id: "summary", label: "Saldo", owner: true },
  { id: "payments", label: "Cobros", owner: false },
  { id: "disputes", label: "Disputas", owner: false },
  { id: "documents", label: "Documentos", owner: true },
];

/**
 * Stripe's embedded components in tabs. The owner sees the balance, payouts
 * to the bank and documents; members with payments.view only the payments
 * and disputes (refunds and answers with payments.manage, set on the server
 * in the Account Session).
 */
export const PaymentsDashboard = ({
  manage,
  owner,
  status,
}: {
  readonly manage: boolean;
  readonly owner: boolean;
  readonly status: PaymentsStatus;
}) => {
  const tabs = TABS.filter((tab) => owner || !tab.owner);
  const [tab, setTab] = useState<Tab>(tabs[0]?.id ?? "payments");

  return (
    <StripeConnect>
      <div className="grid max-w-5xl gap-6" data-testid="payments-dashboard">
        {status === "active" ? null : (
          <Panel className="grid gap-1 p-4 text-sm" data-status={status}>
            <p className="font-medium">{PAYMENTS_STATUS_TEXT[status].title}</p>
            <p className="text-muted-foreground">
              {PAYMENTS_STATUS_TEXT[status].detail}{" "}
              {owner ? (
                <Link
                  className="text-signal-ink underline"
                  href="/ajustes/pagos"
                >
                  Ir a Ajustes → Pagos
                </Link>
              ) : null}
            </p>
          </Panel>
        )}
        {owner ? <ConnectNotificationBanner /> : null}

        <div
          className="flex flex-wrap gap-2"
          data-tour="payments-tabs"
          role="tablist"
        >
          {tabs.map((item) => (
            <button
              aria-selected={tab === item.id}
              className={cn(
                "border px-3 py-1.5 font-mono text-xs uppercase tracking-[0.12em]",
                tab === item.id
                  ? "border-signal-ink/60 bg-signal/15"
                  : "bg-secondary text-muted-foreground hover:text-foreground"
              )}
              key={item.id}
              onClick={() => setTab(item.id)}
              role="tab"
              type="button"
            >
              {item.label}
            </button>
          ))}
        </div>

        <Panel className="grid gap-6 p-4" role="tabpanel">
          {/* Payouts already shows the balance on top of the transfers. */}
          {tab === "summary" ? <ConnectPayouts /> : null}
          {tab === "payments" ? <ConnectPayments /> : null}
          {tab === "disputes" ? <ConnectDisputesList /> : null}
          {tab === "documents" ? <ConnectDocuments /> : null}
          {tab !== "summary" && tab !== "documents" && !manage ? (
            <p className="text-muted-foreground text-xs">
              Para devolver un cobro o responder una disputa hace falta el
              permiso «Pedir pagos, devolverlos y responder disputas».
            </p>
          ) : null}
        </Panel>
      </div>
    </StripeConnect>
  );
};
