"use client";

import { PaymentStatusChip } from "@/components/payment-chips";
import { useTimeZone } from "@/components/time-zone";
import { formatInZone } from "@/lib/dates";
import { formatMoney } from "@/lib/payments";
import type { RecordPayments } from "./types";

const sectionLabel =
  "font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]";

/** What the client paid (and still owes asked) in all their sessions. */
export const ClientPayments = ({
  payments,
}: {
  readonly payments: RecordPayments;
}) => {
  const timeZone = useTimeZone();

  return (
    <section className="grid gap-3" data-client-payments>
      <span className={sectionLabel}>Pagos</span>
      <p className="text-sm">
        <span className="font-mono font-semibold tabular-nums" data-client-paid>
          {formatMoney(payments.paidCents)}
        </span>{" "}
        pagado
        {payments.pendingCents > 0 ? (
          <span className="text-muted-foreground">
            {" "}
            · {formatMoney(payments.pendingCents)} pedido sin pagar
          </span>
        ) : null}
      </p>
      {payments.list.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Sin pagos todavía. Se piden y se apuntan desde la tarjeta de cada
          sesión.
        </p>
      ) : (
        <ul className="grid gap-2">
          {payments.list.map((payment) => (
            <li
              className="flex flex-wrap items-start justify-between gap-2 border p-3"
              key={payment.id}
            >
              <div className="grid gap-0.5">
                <span className="text-sm">{payment.description}</span>
                <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.12em]">
                  {[
                    payment.cardTitle,
                    payment.how,
                    formatInZone(payment.at, timeZone, {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    }),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
              <span className="flex items-center gap-2">
                <span className="font-mono font-semibold tabular-nums">
                  {formatMoney(payment.amountCents)}
                </span>
                <PaymentStatusChip status={payment.status} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
