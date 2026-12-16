/**
 * The Stripe webhook secret of the local test app (servidor.mjs passes it
 * to `next dev`; suscripcion.mjs signs its events with it). Not a real
 * secret: it only opens the webhook of the app running on this machine.
 */
export const LOCAL_WEBHOOK_SECRET = "whsec_pruebas_locales_uphotox";
