"use client";

import { cn } from "@repo/design-system/lib/utils";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { updateDeliveryDays } from "@/app/actions/deliveries";
import { DELIVERY_DAYS } from "@/lib/delivery";

const LABELS: Record<(typeof DELIVERY_DAYS)[number], string> = {
  30: "30 días",
  90: "90 días",
  365: "1 año",
};

/** How long a delivery stays open after it is sent; saved at once. */
export const DeliveryDaysForm = ({ days }: { readonly days: number }) => {
  const [pending, startTransition] = useTransition();
  const [current, setCurrent] = useOptimistic(days);

  const choose = (value: number) => {
    startTransition(async () => {
      setCurrent(value);
      const result = await updateDeliveryDays(value);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success("Ajustes de entregas guardados");
    });
  };

  return (
    <fieldset className="grid gap-3" disabled={pending}>
      <legend className="mb-3 font-bold font-mono text-sm uppercase tracking-[0.12em]">
        Tiempo para descargar
      </legend>
      <div className="flex flex-wrap gap-2">
        {DELIVERY_DAYS.map((option) => (
          <button
            aria-pressed={current === option}
            className={cn(
              "border px-4 py-2 font-mono text-xs uppercase tracking-[0.12em] transition-colors",
              current === option
                ? "border-signal-ink bg-signal/15 text-signal-ink"
                : "bg-card text-muted-foreground hover:bg-accent"
            )}
            key={option}
            onClick={() => choose(option)}
            type="button"
          >
            {LABELS[option]}
          </button>
        ))}
      </div>
      <p className="text-muted-foreground text-xs">
        Desde que envías la entrega. Cuanto más tiempo, más espacio ocupan tus
        entregas.
      </p>
    </fieldset>
  );
};
