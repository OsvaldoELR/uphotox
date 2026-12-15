import { longDay, timeText } from "./calendar";
import { dayKey, safeTimeZone } from "./dates";
import "server-only";

import { createAdminClient } from "@repo/database/admin";
import { BookingReceivedTemplate } from "@repo/email/templates/booking-received";
import { log } from "@repo/observability/log";
import { env } from "@/env";
import type { BookingAnswer } from "./booking";
import { isEmailEnabled, sendEmail } from "./email";
import { formatMoney } from "./gallery";
import { clientWhatsappDigits, whatsappUrl } from "./whatsapp";

/**
 * «Nueva reserva» to the studio's owner after a booking from the public
 * form. The client is never emailed (the thanks screen offers WhatsApp).
 * Errors are logged, never shown to the client.
 */
/** «sábado, 20 de diciembre · 10:00» in the studio's zone, or null. */
const whenText = (
  sessionAt: string | null,
  zone: string | null | undefined
) => {
  if (!sessionAt) {
    return null;
  }

  const timeZone = safeTimeZone(zone);
  return `${longDay(dayKey(sessionAt, timeZone))} · ${timeText(Date.parse(sessionAt), timeZone)}`;
};

export const notifyBookingReceived = async (input: {
  readonly answers: readonly BookingAnswer[];
  readonly cardId: number;
}) => {
  if (!isEmailEnabled()) {
    return;
  }

  try {
    const admin = createAdminClient();
    const { data: card } = await admin
      .from("cards")
      .select(
        "id, studio_id, board_id, title, session_at, session_pending, stage:board_stages!cards_stage_id_board_id_fkey(name), client:clients(full_name, email, phone), session_type:session_types!cards_session_type_fkey(name), package:packages!cards_package_fkey(name, price), card_extras(extra:extras!card_extras_extra_fkey(name, price)), studio:studios(name, timezone, owner:profiles!studios_owner_id_fkey(id, email))"
      )
      .eq("id", input.cardId)
      .single();

    const owner = card?.studio?.owner;

    if (!(card && owner?.email)) {
      return;
    }

    const extras = card.card_extras
      .map((row) => row.extra)
      .filter((extra) => extra !== null);
    const total =
      extras.length > 0
        ? formatMoney(
            Number(card.package?.price ?? 0) +
              extras.reduce((sum, extra) => sum + Number(extra.price), 0)
          )
        : null;
    const clientName = card.client?.full_name ?? "Un cliente";
    const digits = clientWhatsappDigits(card.client?.phone);
    const studioName = card.studio?.name ?? "";

    const result = await sendEmail({
      fromName: "Uphotox",
      to: owner.email,
      subject: `Nueva reserva · ${card.title}`,
      idempotencyKey: `booking-received/${card.id}/${owner.id}`,
      react: (
        <BookingReceivedTemplate
          answers={input.answers}
          cardTitle={card.title}
          cardUrl={`${env.NEXT_PUBLIC_APP_URL}/tableros/${card.board_id}?tarjeta=${card.id}`}
          clientEmail={card.client?.email ?? null}
          clientName={clientName}
          clientPhone={card.client?.phone ?? null}
          extras={extras.map(
            (extra) => `${extra.name} · ${formatMoney(Number(extra.price))}`
          )}
          packageLine={
            card.package
              ? `${card.package.name} · ${formatMoney(Number(card.package.price))}`
              : null
          }
          sessionPending={card.session_pending}
          sessionType={card.session_type?.name ?? ""}
          sessionWhen={whenText(card.session_at, card.studio?.timezone)}
          stageName={card.stage?.name ?? null}
          studioName={studioName}
          total={total}
          whatsappUrl={
            digits
              ? whatsappUrl(
                  digits,
                  `Hola ${clientName}, te escribimos de ${studioName} por tu reserva de ${card.session_type?.name ?? "sesión"}.`
                )
              : null
          }
        />
      ),
    });

    if (result.status !== "disabled") {
      await admin.from("card_events").insert({
        studio_id: card.studio_id,
        card_id: card.id,
        kind: result.status === "sent" ? "email_sent" : "email_failed",
        detail:
          result.status === "sent"
            ? `Equipo ${owner.email}`
            : `Equipo ${owner.email}: ${result.message}`.slice(0, 500),
      });
    }
  } catch (error) {
    log.error("Booking notification failed", {
      cardId: input.cardId,
      error: String(error),
    });
  }
};
