import { createAdminClient } from "@repo/database/admin";
import { log } from "@repo/observability/log";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { GalleryUnavailable } from "@/app/g/[token]/components/gallery-unavailable";
import { BrandStyle } from "@/components/studio-brand";
import { UpdateNotice } from "@/components/update-notice";
import { holdState, momentText } from "@/lib/booking-deposit";
import { studioBrand } from "@/lib/brand-assets";
import { dayKey, formatInZone, safeTimeZone } from "@/lib/dates";
import { afterPayment } from "@/lib/payment-notify";
import {
  applyCheckoutSession,
  type PaymentByToken,
  paymentByToken,
  studioFormOf,
} from "@/lib/payment-requests";
import { formatMoney } from "@/lib/payments";
import { getStripe } from "@/lib/stripe";
import { whatsappUrl } from "@/lib/whatsapp";
import { type PayBooking, PayView } from "./pay-view";

// Never cached: the state changes when the client pays.
export const dynamic = "force-dynamic";

interface PayPageProperties {
  readonly params: Promise<{ token: string }>;
  /** ?pago=<Checkout Session>: back from Stripe's page. */
  readonly searchParams: Promise<{ pago?: string }>;
}

/** Studio-branded and kept out of search engines. */
export const generateMetadata = async ({
  params,
}: PayPageProperties): Promise<Metadata> => {
  const payment = await paymentByToken((await params).token);
  const title = payment
    ? `${payment.description} · ${payment.studio.name}`
    : "Pago no disponible";

  return {
    title: { absolute: title },
    description: payment
      ? `${formatMoney(payment.amount_cents)}, con tarjeta, Apple Pay o Google Pay.`
      : "Este enlace no existe.",
    robots: { index: false, follow: false },
    openGraph: { type: "website", title, siteName: payment?.studio.name },
  };
};

/**
 * Back from Stripe: read the session at once (the webhook may come a few
 * seconds later; both apply it only once).
 */
const syncReturn = async (payment: PaymentByToken, sessionId: string) => {
  const stripe = getStripe();
  const account = payment.studio.stripe_account_id;

  if (
    !(stripe && account) ||
    payment.status !== "pending" ||
    sessionId !== payment.checkout_session_id
  ) {
    return false;
  }

  try {
    const session = await stripe.checkout.sessions.retrieve(
      sessionId,
      {},
      { stripeAccount: account }
    );
    const received = await applyCheckoutSession(session, account);

    if (received) {
      after(() => afterPayment(received));
      return true;
    }
  } catch (error) {
    log.error("pay: could not read the session on return", {
      payment: payment.id,
      error: error instanceof Error ? error.message : String(error),
    });
  }

  return false;
};

/**
 * A deposit of a booking: its date, whether its time is still held, the
 * policy, and what is needed to pick another time if it was taken.
 */
const bookingOf = async (
  payment: PaymentByToken,
  timeZone: string
): Promise<PayBooking | null> => {
  const { card } = payment;

  if (!card || payment.kind !== "deposit") {
    return null;
  }

  const state = holdState(card.hold_until, Date.now());
  const form = await studioFormOf(createAdminClient(), payment.studio_id);

  return {
    policy: form?.deposit_policy ?? null,
    state,
    until: card.hold_until ? momentText(card.hold_until, timeZone) : null,
    when: card.session_at ? momentText(card.session_at, timeZone) : null,
    repick:
      form && state !== "none" && card.session_type_id
        ? {
            form: {
              schedule: "direct",
              slug: form.slug,
              timeZone,
              today: dayKey(new Date(), timeZone),
            },
            sessionTypeId: card.session_type_id,
          }
        : null,
  };
};

const PayPage = async ({ params, searchParams }: PayPageProperties) => {
  const { token } = await params;
  const { pago } = await searchParams;
  let payment = await paymentByToken(token);

  if (!payment) {
    notFound();
  }

  if (pago && (await syncReturn(payment, pago))) {
    payment = (await paymentByToken(token)) ?? payment;
  }

  const { studio } = payment;
  const brand = studioBrand(studio);
  const clientName = payment.client?.full_name ?? null;
  const whatsapp = studio.whatsapp
    ? whatsappUrl(
        studio.whatsapp,
        `Hola ${studio.name}${clientName ? `, soy ${clientName}` : ""}. Te escribo por el pago «${payment.description}».`
      )
    : null;
  const unavailable = (title: string, message: string) => (
    <>
      <BrandStyle color={brand.color} />
      <GalleryUnavailable
        logoUrl={brand.logoUrl}
        message={message}
        studioName={studio.name}
        title={title}
        whatsappUrl={whatsapp}
      />
    </>
  );

  if (!payment.open && payment.status === "pending") {
    return unavailable(
      "Este pago no está disponible",
      "Ahora mismo no se puede pagar con tarjeta. Escribe al estudio y te ayuda."
    );
  }

  if (payment.status === "canceled") {
    return unavailable(
      "Este enlace ya no está activo",
      "El estudio canceló este pago. Si crees que es un error, escríbele."
    );
  }

  if (["refunded", "partially_refunded", "disputed"].includes(payment.status)) {
    return unavailable(
      "Este pago ya está cerrado",
      "Se pagó y luego se devolvió o se revisó con el banco. Si tienes dudas, escribe al estudio."
    );
  }

  const timeZone = safeTimeZone(studio.timezone);

  return (
    <>
      <BrandStyle color={brand.color} />
      <PayView
        amount={formatMoney(payment.amount_cents)}
        booking={await bookingOf(payment, timeZone)}
        clientName={clientName}
        description={payment.description}
        logoUrl={brand.logoUrl}
        paidOn={
          payment.paid_at
            ? formatInZone(payment.paid_at, timeZone, {
                day: "numeric",
                month: "long",
                year: "numeric",
              })
            : null
        }
        receipt={Boolean(payment.client?.email)}
        returning={Boolean(pago)}
        sessionTitle={payment.card?.title ?? null}
        studioName={studio.name}
        token={token}
        whatsappUrl={whatsapp}
      />
      <UpdateNotice audience="client" />
    </>
  );
};

export default PayPage;
