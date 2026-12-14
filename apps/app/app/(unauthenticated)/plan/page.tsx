import { signOut } from "@repo/auth/actions";
import { auth } from "@repo/auth/server";
import { createAdminClient } from "@repo/database/admin";
import { Button } from "@repo/design-system/components/ui/button";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  billingLabel,
  billingOpen,
  daysLeft,
  PUBLIC_GRACE_DAYS,
  priceText,
} from "@/lib/billing";
import { formatInZone } from "@/lib/dates";
import { publicPageMetadata } from "@/lib/metadata";
import { syncCheckoutSession } from "@/lib/stripe";
import { getStudioContext } from "@/lib/studio";
import { AuthHeader } from "../components/auth-header";
import { ChoosePlan, ManagePlan } from "./plan-actions";

export const metadata: Metadata = publicPageMetadata({
  title: "Tu plan",
  description: "Tu suscripción a Uphotox.",
});

const DAY: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "long",
  year: "numeric",
};

const DAY_MS = 86_400_000;

const INCLUDED = [
  "Formulario de reserva con tu marca",
  "Tableros con avisos automáticos al cliente",
  "Ofertas y paquetes (también con IA)",
  "CRM: fichas, fechas importantes e historial",
  "Marketing: automatizaciones y envíos de correo",
  "Galerías para que tus clientes elijan sus fotos",
  "Equipo sin límite, con permisos por persona",
];

interface PlanBilling {
  readonly cancelAtPeriodEnd: boolean;
  readonly currentPeriodEnd: string | null;
  readonly hasCustomer: boolean;
  readonly interval: string | null;
  readonly open: boolean;
  readonly status: string;
  readonly trialEndsAt: string | null;
}

/**
 * The studio's subscription, read fresh with the admin client (scoped to
 * the member's studio). Back from Stripe (`pago` = the Checkout session)
 * it syncs first: the webhook may come a moment later.
 */
const loadBilling = async (studioId: number, pago: string | undefined) => {
  const admin = createAdminClient();
  const read = async () =>
    (
      await admin
        .from("studios")
        .select(
          "billing_status, trial_ends_at, current_period_end, cancel_at_period_end, billing_interval, stripe_customer_id"
        )
        .eq("id", studioId)
        .single()
    ).data;
  const before = await read();

  if (!before) {
    redirect("/");
  }

  const paid = pago
    ? await syncCheckoutSession(admin, pago, {
        id: studioId,
        stripe_customer_id: before.stripe_customer_id,
      })
    : false;
  const row = paid ? ((await read()) ?? before) : before;
  const billing: PlanBilling = {
    status: row.billing_status,
    open: billingOpen(row),
    trialEndsAt: row.trial_ends_at,
    currentPeriodEnd: row.current_period_end,
    cancelAtPeriodEnd: row.cancel_at_period_end,
    interval: row.billing_interval,
    hasCustomer: Boolean(row.stripe_customer_id),
  };

  return { billing, paid };
};

/** The sentence under the title, by state. */
const describePlan = (
  billing: PlanBilling,
  {
    day,
    name,
    paid,
  }: {
    readonly day: (value: string | null) => string;
    readonly name: string;
    readonly paid: boolean;
  }
) => {
  if (paid || (billing.status === "active" && !billing.cancelAtPeriodEnd)) {
    const price = billing.interval
      ? ` (${priceText(billing.interval === "year" ? "year" : "month")})`
      : "";
    return `${name} tiene el plan activo${price}. Próximo cobro: ${day(billing.currentPeriodEnd)}.`;
  }

  if (billing.status === "active") {
    return `Tu plan está cancelado y termina el ${day(billing.currentPeriodEnd)}. Hasta entonces todo sigue igual.`;
  }

  if (billing.status === "past_due") {
    return "No pudimos cobrar tu último pago. Stripe lo volverá a intentar; actualiza tu tarjeta para no perder el acceso.";
  }

  if (billing.status === "comp") {
    return `${name} usa Uphotox de cortesía: no tienes que pagar nada.`;
  }

  if (billing.open) {
    const left = daysLeft({
      billing_status: billing.status,
      trial_ends_at: billing.trialEndsAt,
      current_period_end: billing.currentPeriodEnd,
    });
    const days = left === 1 ? "queda 1 día" : `quedan ${left} días`;
    return `Te ${days} de prueba gratis (hasta el ${day(billing.trialEndsAt)}). Elige tu plan cuando quieras: no se te cobra hasta que acabe la prueba.`;
  }

  return billing.status === "trialing"
    ? "Tu prueba gratis terminó. Elige tu plan para volver a entrar: todo lo que hiciste sigue guardado."
    : "Tu plan terminó. Elige un plan para volver a entrar: todo lo que hiciste sigue guardado.";
};

interface PlanPageProperties {
  readonly searchParams: Promise<{ pago?: string }>;
}

/**
 * Uphotox's subscription. requireStudio() sends a studio here when its
 * trial or plan has ended; the trial notice links here too.
 */
const PlanPage = async ({ searchParams }: PlanPageProperties) => {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const { pago } = await searchParams;
  const context = await getStudioContext();

  if (!context) {
    redirect("/onboarding");
  }

  if (context.studio.paused) {
    redirect("/estudio-pausado");
  }

  const { name, timeZone } = context.studio;
  const { billing, paid } = await loadBilling(context.studio.id, pago);
  const owner = context.member.role === "owner";
  const day = (value: string | null) =>
    value ? formatInZone(value, timeZone, DAY) : "";
  const closedSince =
    billing.status === "trialing"
      ? billing.trialEndsAt
      : billing.currentPeriodEnd;
  const publicUntil = closedSince
    ? new Date(new Date(closedSince).getTime() + PUBLIC_GRACE_DAYS * DAY_MS)
    : null;
  const canChoose = ["trialing", "canceled"].includes(billing.status);
  const canManage =
    billing.hasCustomer &&
    ["active", "past_due", "canceled"].includes(billing.status);
  const description = describePlan(billing, { day, name, paid });

  return (
    <>
      <AuthHeader
        description={description}
        title={paid ? "¡Gracias! Plan activo" : "Tu plan de Uphotox"}
      />
      <p
        className="font-mono text-[10px] text-signal-ink uppercase tracking-[0.2em]"
        data-billing-status={billing.status}
      >
        Estado · {billingLabel(billing.status)}
      </p>

      {!billing.open && publicUntil && publicUntil.getTime() > Date.now() && (
        <p className="border border-flare/40 bg-flare/10 px-4 py-3 text-sm">
          Tu formulario de reserva y tus galerías siguen abiertos para tus
          clientes hasta el {formatInZone(publicUntil, timeZone, DAY)}.
        </p>
      )}

      {owner && canChoose && (
        <ChoosePlan trialing={billing.status === "trialing" && billing.open} />
      )}

      {owner && canManage && (
        <ManagePlan
          label={
            billing.status === "past_due"
              ? "Actualizar mi tarjeta"
              : "Gestionar mi plan (tarjeta, facturas, cancelar)"
          }
        />
      )}

      {!(owner || billing.open) && (
        <p className="text-muted-foreground text-sm">
          Pide a la dueña del estudio que elija el plan para volver a entrar.
        </p>
      )}

      {canChoose && (
        <ul className="grid gap-1 text-muted-foreground text-xs">
          {INCLUDED.map((item) => (
            <li key={item}>· {item}</li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-2">
        {billing.open && (
          <Button asChild variant="outline">
            <Link href="/">Volver a Uphotox</Link>
          </Button>
        )}
        <form action={signOut}>
          <Button className="w-full" type="submit" variant="ghost">
            Cerrar sesión
          </Button>
        </form>
      </div>
    </>
  );
};

export default PlanPage;
