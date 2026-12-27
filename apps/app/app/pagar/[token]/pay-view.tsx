"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { CheckIcon, LockIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { startPayment } from "@/app/actions/pay";
import { StudioMark } from "@/components/studio-brand";

interface PayViewProperties {
  readonly amount: string;
  readonly clientName: string | null;
  readonly description: string;
  readonly logoUrl: string | null;
  /** Set once paid («27 de diciembre de 2026»). */
  readonly paidOn: string | null;
  /** Back from Stripe's page: the payment may take a moment to show. */
  readonly returning: boolean;
  readonly sessionTitle: string | null;
  readonly studioName: string;
  readonly token: string;
  readonly whatsappUrl: string | null;
}

const NAME_SPLIT = /\s+/;

/** The client's payment page: what, how much, and «Pagar». */
export const PayView = ({
  amount,
  clientName,
  description,
  logoUrl,
  paidOn,
  returning,
  sessionTitle,
  studioName,
  token,
  whatsappUrl,
}: PayViewProperties) => {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [checks, setChecks] = useState(0);
  const first = clientName?.trim().split(NAME_SPLIT)[0];
  const waiting = returning && !paidOn && checks < 6;

  // Back from Stripe before its notice arrived: look again a few times.
  useEffect(() => {
    if (!waiting) {
      return;
    }

    const timer = window.setTimeout(() => {
      setChecks((count) => count + 1);
      router.refresh();
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [router, waiting]);

  const pay = () => {
    setError(null);
    startTransition(async () => {
      const result = await startPayment(token);

      if ("url" in result) {
        window.location.assign(result.url);
        return;
      }

      if ("paid" in result) {
        router.refresh();
        return;
      }

      setError(result.error);
    });
  };

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-background px-5 py-12">
      <div className="grid w-full max-w-md gap-8">
        <div className="flex justify-center">
          <StudioMark logoUrl={logoUrl} size="lg" studioName={studioName} />
        </div>

        <section
          className="grid gap-6 border bg-card p-6 sm:p-8"
          data-pay-state={paidOn ? "paid" : "pending"}
          data-testid="pay-card"
        >
          <div className="grid gap-2">
            <span className="font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]">
              {paidOn ? "Pagado" : "Pago pendiente"}
            </span>
            <h1 className="text-balance font-semibold text-xl leading-snug">
              {first ? `${first}, ` : ""}
              {description.charAt(0).toLowerCase()}
              {description.slice(1)}
            </h1>
            {sessionTitle ? (
              <p className="text-muted-foreground text-sm">{sessionTitle}</p>
            ) : null}
          </div>

          <p
            className="font-black font-mono text-5xl tabular-nums tracking-tight"
            data-testid="pay-amount"
          >
            {amount}
          </p>

          {paidOn ? (
            <div className="grid gap-2 border-signal border-l-4 bg-signal/10 p-4">
              <p className="flex items-center gap-2 font-semibold">
                <CheckIcon aria-hidden className="size-5 text-signal-ink" />
                ¡Gracias! Tu pago está hecho.
              </p>
              <p className="text-muted-foreground text-sm">
                Pagado el {paidOn}. Stripe te manda el recibo por correo.
              </p>
            </div>
          ) : (
            <div className="grid gap-3">
              {waiting ? (
                <p aria-live="polite" className="text-sm">
                  Estamos confirmando tu pago…
                </p>
              ) : null}
              <Button
                className="h-12 text-base"
                disabled={pending || waiting}
                onClick={pay}
                size="lg"
              >
                {pending ? "Abriendo el pago…" : `Pagar ${amount}`}
              </Button>
              {error ? (
                <p className="text-destructive text-sm" role="alert">
                  {error}
                </p>
              ) : null}
              <p className="flex items-center justify-center gap-1.5 text-muted-foreground text-xs">
                <LockIcon aria-hidden className="size-3.5" />
                Pago seguro con Stripe: tarjeta, Apple Pay o Google Pay.
              </p>
            </div>
          )}
        </section>

        {whatsappUrl ? (
          <p className="text-center text-muted-foreground text-sm">
            ¿Dudas?{" "}
            <a
              className="text-signal-ink underline underline-offset-4"
              href={whatsappUrl}
              rel="noopener"
              target="_blank"
            >
              Escribe a {studioName} por WhatsApp
            </a>
          </p>
        ) : null}
      </div>
    </main>
  );
};
