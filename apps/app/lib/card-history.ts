/** One line of a card's history (card_events), shown in the card and on the client's timeline. */
export interface CardHistoryEntry {
  readonly actor: string | null;
  readonly at: string;
  readonly detail: string | null;
  readonly from: string | null;
  readonly id: number;
  readonly kind:
    | "created"
    | "moved"
    | "email_sent"
    | "email_failed"
    | "gallery_sent"
    | "gallery_submitted"
    | "gallery_reopened"
    | "full_gallery_requested"
    | "full_gallery_delivered"
    | "delivery_sent"
    | "delivery_extended"
    | "delivery_downloaded"
    | "payment_requested"
    | "payment_received"
    | "payment_refunded";
  readonly to: string | null;
}

/** What happened, in Spanish («Ana la movió de «Agendado» a «Editando»»). */
export const describeCardEvent = (event: CardHistoryEntry) => {
  const who = event.actor ?? "Alguien";

  switch (event.kind) {
    case "created":
      return `${who} la creó en «${event.to ?? "—"}»`;
    case "moved":
      // No actor: moved by the system (e.g. the client confirming photos).
      return event.actor
        ? `${who} la movió de «${event.from ?? "—"}» a «${event.to ?? "—"}»`
        : `Pasó de «${event.from ?? "—"}» a «${event.to ?? "—"}»`;
    case "email_sent":
      return `Correo enviado · ${event.detail ?? ""}`;
    case "email_failed":
      return `Correo fallido · ${event.detail ?? ""}`;
    case "gallery_sent":
      return `${who} envió la galería al cliente`;
    case "gallery_submitted":
      return `El cliente confirmó su selección · ${event.detail ?? ""}`;
    case "full_gallery_requested":
      // No actor: the client asked from the gallery page.
      return event.actor
        ? `${who} anotó que el cliente quiere la galería completa`
        : "El cliente pidió la galería completa sin editar";
    case "full_gallery_delivered":
      return `${who} entregó la galería completa`;
    case "delivery_sent":
      return `${who} envió las fotos finales al cliente`;
    case "delivery_extended":
      return `${who} alargó el plazo para descargar las fotos finales`;
    // The amounts stay in Pagos (payments.view): the history shows what.
    case "payment_requested":
      return `${who} pidió un pago · ${event.detail ?? ""}`;
    case "payment_received":
      // No actor: the client paid the link.
      return event.actor
        ? `${who} apuntó un pago · ${event.detail ?? ""}`
        : `El cliente pagó · ${event.detail ?? ""}`;
    case "payment_refunded":
      return `Pago devuelto · ${event.detail ?? ""}`;
    case "delivery_downloaded":
      // No actor: the client, from the delivery page.
      return "El cliente empezó a descargar sus fotos finales";
    default:
      return `${who} reabrió la selección`;
  }
};

/** Columns to select from card_events for CardHistoryEntry. */
export const CARD_EVENT_COLUMNS =
  "id, card_id, kind, detail, created_at, actor:profiles!card_events_actor_id_fkey(full_name, email), from:board_stages!card_events_from_stage_id_fkey(name), to:board_stages!card_events_to_stage_id_fkey(name)";

export const toCardHistoryEntry = (event: {
  readonly actor: { full_name: string | null; email: string | null } | null;
  readonly created_at: string;
  readonly detail: string | null;
  readonly from: { name: string } | null;
  readonly id: number;
  readonly kind: string;
  readonly to: { name: string } | null;
}): CardHistoryEntry => ({
  id: event.id,
  kind: event.kind as CardHistoryEntry["kind"],
  detail: event.detail,
  at: event.created_at,
  actor: event.actor?.full_name ?? event.actor?.email ?? null,
  from: event.from?.name ?? null,
  to: event.to?.name ?? null,
});
