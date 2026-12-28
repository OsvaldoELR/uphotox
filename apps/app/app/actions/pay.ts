"use server";

import { createAdminClient } from "@repo/database/admin";
import { log } from "@repo/observability/log";
import { after } from "next/server";
import { checkSlot } from "@/lib/booking-slots";
import { dayKey, safeTimeZone } from "@/lib/dates";
import { afterPayment } from "@/lib/payment-notify";
import {
  checkoutForPayment,
  keepBookingTime,
  type PaymentByToken,
  paymentByToken,
} from "@/lib/payment-requests";

// The client's «Pagar» on /pagar/<token> (no account: the token is the
// credential, so everything is read with the service role scoped to that
// payment). Opens Stripe's page on the studio's own account. A booking that
// waited too long may have lost its time: the client picks another one here.

export type PayResult =
  | { url: string }
  | { paid: true }
  | { taken: true }
  | { error: string };

const FAILED = "No se pudo abrir el pago. Inténtalo de nuevo.";

const open = async (payment: PaymentByToken): Promise<PayResult> => {
  const result = await checkoutForPayment(payment);

  if (!("paid" in result)) {
    return result;
  }

  const { received } = result;

  if (received) {
    after(() => afterPayment(received));
  }

  return { paid: true };
};

const logged = async (
  payment: PaymentByToken,
  run: () => Promise<PayResult>
): Promise<PayResult> => {
  try {
    return await run();
  } catch (error) {
    log.error("pay: could not open Stripe's page", {
      payment: payment.id,
      error: error instanceof Error ? error.message : String(error),
    });
    return { error: FAILED };
  }
};

export const startPayment = async (token: string): Promise<PayResult> => {
  const payment = await paymentByToken(token);
  return payment
    ? logged(payment, () => open(payment))
    : { error: "Este enlace no existe." };
};

/** Another free time for a booking that waits, and on to the payment. */
export const payWithNewTime = async (
  token: string,
  start: number
): Promise<PayResult> => {
  const payment = await paymentByToken(token);
  const card = payment?.card;

  if (
    !(
      payment?.open &&
      payment.status === "pending" &&
      card?.hold_until &&
      card.session_type_id &&
      Number.isSafeInteger(start)
    )
  ) {
    return {
      error: "Esta reserva ya no se puede cambiar. Escribe al estudio.",
    };
  }

  const { id, session_type_id: sessionTypeId } = card;
  const timeZone = safeTimeZone(payment.studio.timezone);

  return logged(payment, async () => {
    const free = await checkSlot(createAdminClient(), {
      day: dayKey(start, timeZone),
      sessionTypeId,
      start,
      studioId: payment.studio_id,
      timeZone,
    });

    if (
      !(free && (await keepBookingTime(id, { slot: { start, end: free.end } })))
    ) {
      return { taken: true };
    }

    return open(payment);
  });
};
