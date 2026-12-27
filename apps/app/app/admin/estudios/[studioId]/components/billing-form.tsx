"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Checkbox } from "@repo/design-system/components/ui/checkbox";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { updateStudioBilling } from "@/app/admin/actions";
import { billingLabel, billingOpen, daysLeft, priceText } from "@/lib/billing";
import { formatDay } from "@/lib/platform-format";

interface BillingFormProperties {
  readonly billing: {
    readonly cancelAtPeriodEnd: boolean;
    readonly currentPeriodEnd: string | null;
    readonly customerId: string | null;
    readonly interval: string | null;
    readonly promo: string | null;
    readonly status: string;
    readonly trialEndsAt: string | null;
  };
  readonly studioId: number;
}

const meta =
  "font-mono text-[10px] text-muted-foreground uppercase tracking-[0.16em]";

/** «YYYY-MM-DD» N days from now (UTC, like the rest of the panel). */
const inDays = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

/** Platform panel: the studio's Uphotox subscription, trial and courtesy. */
export const BillingForm = ({ billing, studioId }: BillingFormProperties) => {
  const [pending, startTransition] = useTransition();
  const [until, setUntil] = useState(inDays(7));
  const [notify, setNotify] = useState(true);
  const paying = billing.status === "active" || billing.status === "past_due";
  const row = {
    billing_status: billing.status,
    trial_ends_at: billing.trialEndsAt,
    current_period_end: billing.currentPeriodEnd,
  };
  const left = daysLeft(row);

  const save = (status: "trialing" | "comp") =>
    startTransition(async () => {
      const result = await updateStudioBilling({
        studioId,
        status,
        trialEndsOn: status === "trialing" ? until : null,
        notify: status === "trialing" && notify,
      });

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(
        status === "comp" ? "Ahora es de cortesía" : `Prueba hasta el ${until}`
      );
    });

  return (
    <div className="grid gap-5 border bg-card p-5" data-billing-form>
      <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-4">
        <div className="grid gap-1">
          <dt className={meta}>Estado</dt>
          <dd
            className="font-medium text-sm"
            data-billing-status={billing.status}
          >
            {billingLabel(billing.status)}
            {billing.status === "trialing" &&
              (billingOpen(row) ? ` · ${left} días` : " · vencida")}
          </dd>
        </div>
        {billing.trialEndsAt && billing.status === "trialing" && (
          <div className="grid gap-1">
            <dt className={meta}>Fin de la prueba</dt>
            <dd className="text-sm">{formatDay(billing.trialEndsAt)}</dd>
          </div>
        )}
        {billing.interval && paying && (
          <div className="grid gap-1">
            <dt className={meta}>Plan</dt>
            <dd className="text-sm">
              {priceText(billing.interval === "year" ? "year" : "month")}
              {billing.cancelAtPeriodEnd ? " · cancelado" : ""}
            </dd>
          </div>
        )}
        {billing.currentPeriodEnd && (
          <div className="grid gap-1">
            <dt className={meta}>
              {billing.status === "canceled" ? "Terminó" : "Próximo cobro"}
            </dt>
            <dd className="text-sm">{formatDay(billing.currentPeriodEnd)}</dd>
          </div>
        )}
        {billing.promo && (
          <div className="grid gap-1">
            <dt className={meta}>Código promo</dt>
            <dd className="font-mono text-sm">{billing.promo}</dd>
          </div>
        )}
        {billing.customerId && (
          <div className="grid gap-1">
            <dt className={meta}>Stripe</dt>
            <dd className="text-sm">
              <a
                className="text-signal-ink underline"
                href={`https://dashboard.stripe.com/customers/${billing.customerId}`}
                rel="noopener"
                target="_blank"
              >
                Ver cliente
              </a>
            </dd>
          </div>
        )}
      </dl>

      {paying ? (
        <p className="text-muted-foreground text-xs">
          Paga con Stripe: los cambios de plan, reembolsos y cancelaciones se
          hacen en Stripe.
        </p>
      ) : (
        <div className="flex flex-wrap items-end gap-3">
          <div className="grid gap-2">
            <Label htmlFor="trial-until">Prueba gratis hasta</Label>
            <Input
              className="w-44"
              id="trial-until"
              min={inDays(0)}
              onChange={(event) => setUntil(event.target.value)}
              type="date"
              value={until}
            />
          </div>
          <Button
            disabled={pending || !until}
            onClick={() => save("trialing")}
            type="button"
            variant="outline"
          >
            {billing.status === "trialing"
              ? "Cambiar la prueba"
              : "Poner en prueba"}
          </Button>
          <label
            className="flex items-center gap-2 pb-2 text-sm"
            htmlFor="trial-notify"
          >
            <Checkbox
              checked={notify}
              id="trial-notify"
              onCheckedChange={(value) => setNotify(value === true)}
            />
            Si le doy más días, avisarle por correo (y pedirle su opinión)
          </label>
          {billing.status !== "comp" && (
            <Button
              disabled={pending}
              onClick={() => save("comp")}
              type="button"
            >
              Dar cortesía (gratis)
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
