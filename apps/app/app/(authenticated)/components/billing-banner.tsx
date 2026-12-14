import Link from "next/link";
import type { BillingNotice } from "@/lib/billing";

const days = (count: number) => (count === 1 ? "1 día" : `${count} días`);

/**
 * A thin line on top of the app: days of free trial left, a failed payment
 * or a plan ending. Links to /plan (only the owner can act there).
 */
export const BillingBanner = ({
  notice,
  owner,
}: {
  readonly notice: BillingNotice;
  readonly owner: boolean;
}) => {
  if (!notice) {
    return null;
  }

  let text: string;
  let urgent = false;

  if (notice.kind === "trial") {
    urgent = notice.days <= 2;
    text =
      notice.days === 0
        ? "Tu prueba gratis termina hoy."
        : `Te quedan ${days(notice.days)} de prueba gratis.`;
  } else if (notice.kind === "past_due") {
    urgent = true;
    text = "No pudimos cobrar tu plan: actualiza tu tarjeta.";
  } else {
    text = `Tu plan está cancelado: termina en ${days(notice.days)}.`;
  }

  return (
    <div
      className={
        urgent
          ? "relative z-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-flare/40 border-b bg-flare/15 px-4 py-2 text-center text-sm"
          : "relative z-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b bg-signal/10 px-4 py-2 text-center text-sm"
      }
      data-billing-banner={notice.kind}
    >
      <span>{text}</span>
      {owner ? (
        <Link className="font-semibold text-signal-ink underline" href="/plan">
          {notice.kind === "trial" ? "Elegir mi plan" : "Ver mi plan"}
        </Link>
      ) : (
        <span className="text-muted-foreground">
          La dueña del estudio puede gestionarlo.
        </span>
      )}
    </div>
  );
};
