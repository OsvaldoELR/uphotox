"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { useTransition } from "react";
import { toast } from "sonner";
import { openPlanPortal, startPlanCheckout } from "@/app/actions/billing";
import { type BillingInterval, PLAN, priceText } from "@/lib/billing";

const OPTIONS: readonly {
  readonly interval: BillingInterval;
  readonly note: string;
}[] = [
  { interval: "month", note: "Cancela cuando quieras" },
  { interval: "year", note: "2 meses gratis" },
];

/** Monthly or yearly: opens Stripe's checkout page. */
export const ChoosePlan = ({ trialing }: { readonly trialing: boolean }) => {
  const [pending, startTransition] = useTransition();

  const choose = (interval: BillingInterval) =>
    startTransition(async () => {
      const result = await startPlanCheckout(interval);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      window.location.assign(result.url);
    });

  return (
    <div className="grid gap-3" data-choose-plan>
      {OPTIONS.map((option) => (
        <button
          className={cn(
            "flex items-center justify-between gap-3 border bg-card px-4 py-3 text-left transition-colors hover:border-signal-ink/60 disabled:opacity-60",
            option.interval === "year" && "border-signal-ink/40"
          )}
          data-plan={option.interval}
          disabled={pending}
          key={option.interval}
          onClick={() => choose(option.interval)}
          type="button"
        >
          <span className="flex flex-col">
            <span className="font-bold font-mono text-sm uppercase tracking-wider">
              {option.interval === "month" ? "Mensual" : "Anual"}
            </span>
            <span className="text-muted-foreground text-xs">{option.note}</span>
          </span>
          <span className="tabular font-black font-mono text-lg">
            {priceText(option.interval)}
          </span>
        </button>
      ))}
      <p className="text-muted-foreground text-xs">
        {trialing
          ? "Pagas con tarjeta en la página segura de Stripe. No se te cobra hasta que acabe tu prueba gratis."
          : "Pagas con tarjeta en la página segura de Stripe."}{" "}
        Si tienes un código de promoción, ponlo allí. {PLAN.name} incluye todo y
        equipo sin límite.
      </p>
    </div>
  );
};

/** Stripe's portal: card, invoices, switch monthly/yearly, cancel. */
export const ManagePlan = ({ label }: { readonly label: string }) => {
  const [pending, startTransition] = useTransition();

  const open = () =>
    startTransition(async () => {
      const result = await openPlanPortal();

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      window.location.assign(result.url);
    });

  return (
    <Button className="w-full" disabled={pending} onClick={open} type="button">
      {pending ? "Abriendo..." : label}
    </Button>
  );
};
