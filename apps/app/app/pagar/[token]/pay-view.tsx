"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { CheckIcon, LockIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import {
  type PayResult,
  payWithNewTime,
  startPayment,
} from "@/app/actions/pay";
import {
  DateStep,
  type DateStepForm,
} from "@/app/reservar/[slug]/components/date-step";
import { StudioMark } from "@/components/studio-brand";

/** The booking this deposit makes firm. */
export interface PayBooking {
  readonly policy: string | null;
  /** To pick another time if its own went to someone else. */
  readonly repick: {
    readonly form: DateStepForm;
    readonly sessionTypeId: number;
  } | null;
  /** held: its time waits. expired: it may be gone. none: already firm. */
  readonly state: "none" | "held" | "expired";
  readonly until: string | null;
  /** «sábado, 3 de enero a las 10:00». */
  readonly when: string | null;
}

interface PayViewProperties {
  readonly amount: string;
  readonly booking: PayBooking | null;
  readonly clientName: string | null;
  readonly description: string;
  readonly logoUrl: string | null;
  /** Set once paid («27 de diciembre de 2026»). */
  readonly paidOn: string | null;
  /** Stripe has an email to send the receipt to. */
  readonly receipt: boolean;
  /** Back from Stripe's page: the payment may take a moment to show. */
  readonly returning: boolean;
  readonly sessionTitle: string | null;
  readonly studioName: string;
  readonly token: string;
  readonly whatsappUrl: string | null;
}

const NAME_SPLIT = /\s+/;

/** Under the amount: the date the deposit secures, and until when. */
const BookingLine = ({ booking }: { readonly booking: PayBooking }) => {
  if (!booking.when) {
    return booking.state === "held" ? (
      <p className="text-sm">Tienes hasta el {booking.until} para pagarlo.</p>
    ) : null;
  }

  return (
    <div
      className="grid gap-1 border-signal border-l-4 bg-signal/5 px-4 py-3 text-sm"
      data-pay-booking={booking.state}
    >
      <p className="font-semibold first-letter:uppercase">{booking.when}</p>
      <p className="text-muted-foreground">
        {booking.state === "held"
          ? `Te guardamos esta fecha hasta el ${booking.until}. Con el depósito queda confirmada.`
          : "El plazo para guardarla terminó. Si sigue libre, la recuperas al pagar; si no, podrás elegir otra."}
      </p>
    </div>
  );
};

const paidText = (
  booking: PayBooking | null,
  paidOn: string,
  receipt: boolean
) =>
  [
    booking?.when
      ? `Tu sesión está confirmada: ${booking.when}.`
      : `Pagado el ${paidOn}.`,
    receipt ? "Stripe te manda el recibo por correo." : "",
  ]
    .filter(Boolean)
    .join(" ");

/** Its time was taken: why, when the picker below does not say it already. */
const takenText = (booking: PayBooking | null, tried: number | null) => {
  if (tried) {
    return "Esa hora se acaba de ocupar. Elige otra, por favor.";
  }

  return booking?.repick
    ? null
    : "Tu fecha ya no está libre. Escribe al estudio para elegir otra.";
};

const Repick = ({
  onPick,
  repick,
  selected,
}: {
  readonly onPick: (start: number) => void;
  readonly repick: NonNullable<PayBooking["repick"]>;
  readonly selected: number | null;
}) => (
  <div className="grid gap-4" data-pay-repick>
    <p className="border border-flare/40 bg-flare/10 px-4 py-3 text-sm">
      Tu fecha ya no está libre. Elige otra y sigue con el depósito.
    </p>
    <DateStep
      form={repick.form}
      onPick={onPick}
      selected={selected}
      sessionTypeId={repick.sessionTypeId}
    />
  </div>
);

/** The client's payment page: what, how much, and «Pagar». */
export const PayView = ({
  amount,
  booking,
  clientName,
  description,
  logoUrl,
  paidOn,
  receipt,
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
  // Its time went to someone else: choose another, then pay.
  const [taken, setTaken] = useState(false);
  const [slot, setSlot] = useState<number | null>(null);
  const repick = taken ? (booking?.repick ?? null) : null;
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
    if (repick && !slot) {
      setError("Elige el día y la hora.");
      return;
    }

    setError(null);
    startTransition(async () => {
      const result: PayResult = slot
        ? await payWithNewTime(token, slot)
        : await startPayment(token);

      if ("url" in result) {
        window.location.assign(result.url);
        return;
      }

      if ("paid" in result) {
        router.refresh();
        return;
      }

      if ("taken" in result) {
        setTaken(true);
        setSlot(null);
        setError(takenText(booking, slot));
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

          {booking && !paidOn && !taken ? (
            <BookingLine booking={booking} />
          ) : null}

          {repick ? (
            <Repick
              onPick={(start) => {
                setSlot(start);
                setError(null);
              }}
              repick={repick}
              selected={slot}
            />
          ) : null}

          {paidOn ? (
            <div className="grid gap-2 border-signal border-l-4 bg-signal/10 p-4">
              <p className="flex items-center gap-2 font-semibold">
                <CheckIcon aria-hidden className="size-5 text-signal-ink" />
                ¡Gracias! Tu pago está hecho.
              </p>
              <p className="text-muted-foreground text-sm">
                {paidText(booking, paidOn, receipt)}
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

        {booking?.policy ? (
          <p className="whitespace-pre-line text-muted-foreground text-xs">
            {booking.policy}
          </p>
        ) : null}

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
