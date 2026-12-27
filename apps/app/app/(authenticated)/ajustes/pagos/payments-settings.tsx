"use client";

import { Panel } from "@repo/design-system/components/hud/panel";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import {
  ConnectAccountManagement,
  ConnectAccountOnboarding,
  ConnectNotificationBanner,
} from "@stripe/react-connect-js";
import {
  CheckCircle2Icon,
  CircleIcon,
  ClipboardListIcon,
  CreditCardIcon,
  LoaderCircleIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  activatePayments,
  refreshPaymentsStatus,
} from "@/app/actions/payments";
import { StripeConnect } from "@/components/stripe-connect";
import {
  ONBOARDING_STEPS,
  type OnboardingStepId,
  PAYMENTS_CHECKLIST,
  PAYMENTS_STATUS_TEXT,
  type PaymentsStatus,
} from "@/lib/payments";

interface PaymentsSettingsProperties {
  readonly hasAccount: boolean;
  readonly owner: boolean;
  readonly progress: Record<OnboardingStepId, boolean>;
  /** Stripe keys set on this deployment. */
  readonly ready: boolean;
  readonly status: PaymentsStatus;
}

const Checklist = () => (
  <Panel
    className="grid gap-4 p-5"
    data-testid="payments-checklist"
    data-tour="payments-checklist"
  >
    <div className="flex items-center gap-3">
      <span className="flex size-9 items-center justify-center rounded-full border bg-secondary">
        <ClipboardListIcon className="size-4 text-signal-ink" />
      </span>
      <div>
        <p className="font-bold font-mono text-sm uppercase tracking-[0.12em]">
          Antes de empezar
        </p>
        <p className="text-muted-foreground text-sm">
          Ten esto a mano y el alta te llevará unos 5 minutos.
        </p>
      </div>
    </div>
    <ul className="grid gap-3 sm:grid-cols-2">
      {PAYMENTS_CHECKLIST.map((entry) => (
        <li className="flex gap-2 border p-3" key={entry.item}>
          <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-signal-ink" />
          <span className="grid gap-0.5">
            <span className="font-medium text-sm">{entry.item}</span>
            <span className="text-muted-foreground text-xs">{entry.note}</span>
          </span>
        </li>
      ))}
    </ul>
    <p className="text-muted-foreground text-xs">
      Estos datos los escribes directamente en Stripe: Uphotox nunca ve ni
      guarda tu SSN, tu banco ni tus documentos. Stripe los pide por ley para
      verificar a quien cobra con tarjeta.
    </p>
  </Panel>
);

const Steps = ({
  progress,
}: {
  readonly progress: PaymentsSettingsProperties["progress"];
}) => (
  <ol
    className="grid gap-3 md:grid-cols-4"
    data-testid="payments-steps"
    data-tour="payments-steps"
  >
    {ONBOARDING_STEPS.map((step, index) => {
      const done = progress[step.id];
      const Icon = done ? CheckCircle2Icon : CircleIcon;
      return (
        <li
          className={cn(
            "grid gap-1 border p-3",
            done && "border-signal-ink/50 bg-signal/10"
          )}
          data-done={done}
          key={step.id}
        >
          <span className="flex items-center gap-2 font-medium text-sm">
            <Icon
              className={cn(
                "size-4",
                done ? "text-signal-ink" : "text-muted-foreground"
              )}
            />
            {index + 1}. {step.title}
          </span>
          <span className="text-muted-foreground text-xs">{step.detail}</span>
        </li>
      );
    })}
  </ol>
);

const StatusLine = ({ status }: { readonly status: PaymentsStatus }) => {
  const text = PAYMENTS_STATUS_TEXT[status];
  return (
    <div
      className={cn(
        "flex items-start gap-3 border p-4",
        status === "active" && "border-signal-ink/60 bg-signal/15",
        status === "incomplete" && "border-flare/40 bg-flare/10"
      )}
      data-status={status}
      data-testid="payments-status"
    >
      <CreditCardIcon className="mt-0.5 size-5 shrink-0 text-signal-ink" />
      <div className="grid gap-1">
        <p className="font-medium">{text.title}</p>
        <p className="text-muted-foreground text-sm">{text.detail}</p>
      </div>
    </div>
  );
};

export const PaymentsSettings = ({
  hasAccount,
  owner,
  progress,
  ready,
  status,
}: PaymentsSettingsProperties) => {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // Open right away after «Activar cobros» or while something is missing.
  const [onboarding, setOnboarding] = useState(status === "incomplete");

  if (!owner) {
    return (
      <Panel className="p-5 text-muted-foreground text-sm">
        Solo la dueña del estudio puede activar los cobros y ver el saldo.
        {status === "active" ? (
          <>
            {" "}
            Los cobros a los clientes están en{" "}
            <Link className="text-signal-ink underline" href="/pagos">
              Pagos
            </Link>
            .
          </>
        ) : null}
      </Panel>
    );
  }

  if (!ready) {
    return (
      <Panel className="p-5 text-muted-foreground text-sm">
        Los cobros todavía no están listos en Uphotox. Vuelve en unos días.
      </Panel>
    );
  }

  const activate = () =>
    startTransition(async () => {
      const result = await activatePayments();

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      setOnboarding(true);
      router.refresh();
    });

  const finished = () =>
    startTransition(async () => {
      const { status: next } = await refreshPaymentsStatus();
      setOnboarding(next === "incomplete");
      router.refresh();
    });

  return (
    <div className="grid max-w-4xl gap-6">
      <StatusLine status={status} />
      {status === "active" ? null : <Checklist />}
      <Steps progress={progress} />

      {hasAccount ? null : (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            data-tour="payments-activate"
            disabled={pending}
            onClick={activate}
            type="button"
          >
            {pending ? (
              <LoaderCircleIcon className="size-4 animate-spin motion-reduce:animate-none" />
            ) : (
              <CreditCardIcon className="size-4" />
            )}
            Activar cobros
          </Button>
          <span className="text-muted-foreground text-xs">
            Se abre el alta de Stripe aquí mismo. Puedes dejarla a medias y
            seguir otro día.
          </span>
        </div>
      )}

      {hasAccount ? (
        <StripeConnect>
          <div className="grid gap-6">
            <ConnectNotificationBanner />
            {onboarding ? (
              <Panel className="p-4" data-testid="payments-onboarding">
                <ConnectAccountOnboarding
                  collectionOptions={{
                    fields: "eventually_due",
                    futureRequirements: "include",
                  }}
                  onExit={finished}
                />
              </Panel>
            ) : (
              <>
                {status === "incomplete" ? (
                  <Button
                    className="w-fit"
                    onClick={() => setOnboarding(true)}
                    type="button"
                  >
                    Seguir con el alta
                  </Button>
                ) : null}
                <Panel className="grid gap-3 p-4">
                  <p className="font-bold font-mono text-sm uppercase tracking-[0.12em]">
                    Datos del negocio y del banco
                  </p>
                  <ConnectAccountManagement />
                </Panel>
                {status === "active" ? (
                  <Link
                    className="text-signal-ink text-sm underline"
                    href="/pagos"
                  >
                    Ver el saldo y los cobros en Pagos
                  </Link>
                ) : null}
              </>
            )}
          </div>
        </StripeConnect>
      ) : null}
    </div>
  );
};
