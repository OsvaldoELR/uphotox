"use server";

import { log } from "@repo/observability/log";
import { checkoutForPayment, paymentByToken } from "@/lib/payment-requests";

// The client's «Pagar» on /pagar/<token> (no account: the token is the
// credential, so everything is read with the service role scoped to that
// payment). Opens Stripe's page on the studio's own account.

export const startPayment = async (
  token: string
): Promise<{ url: string } | { paid: true } | { error: string }> => {
  const payment = await paymentByToken(token);

  if (!payment) {
    return { error: "Este enlace no existe." };
  }

  try {
    return await checkoutForPayment(payment);
  } catch (error) {
    log.error("pay: could not open Stripe's page", {
      payment: payment.id,
      error: error instanceof Error ? error.message : String(error),
    });
    return { error: "No se pudo abrir el pago. Inténtalo de nuevo." };
  }
};
