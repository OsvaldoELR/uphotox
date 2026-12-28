"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/app/actions/boards";
import { confirmCardSession, extendCardHold } from "@/app/actions/cards";
import type { CardHold } from "@/lib/booking-deposit";
import type { BoardCard } from "./types";

const noticeText = (hold: CardHold, dated: boolean) => {
  if (hold.state === "held") {
    return dated
      ? `Prereserva: su fecha está guardada hasta el ${hold.until}. Se confirma sola cuando pague el depósito.`
      : `Prereserva: tiene hasta el ${hold.until} para pagar el depósito. Se confirma sola al pagarlo.`;
  }

  return dated
    ? `No pagó el depósito a tiempo (hasta el ${hold.until}) y su fecha quedó libre. Escríbele: su enlace sigue sirviendo. Si acuerdan otra fecha, cámbiala aquí abajo y queda confirmada.`
    : `No pagó el depósito a tiempo (hasta el ${hold.until}). Escríbele: su enlace sigue sirviendo.`;
};

/** A booking from the form that waits for its deposit. */
export const HoldNotice = ({
  card,
  readOnly,
}: {
  readonly card: Pick<BoardCard, "hold" | "id" | "session_at">;
  readonly readOnly: boolean;
}) => {
  const { hold, id: cardId } = card;
  const [pending, startTransition] = useTransition();
  const run = (action: () => Promise<ActionResult>, done: string) =>
    startTransition(async () => {
      const result = await action();

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(done);
    });

  if (!hold) {
    return null;
  }

  return (
    <div
      className="grid gap-3 border border-flare/40 bg-flare/10 p-3"
      data-hold-notice={hold.state}
    >
      <p className="text-sm">{noticeText(hold, Boolean(card.session_at))}</p>
      {readOnly ? null : (
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={pending}
            onClick={() =>
              run(() => confirmCardSession(cardId), "Reserva confirmada")
            }
            size="sm"
            type="button"
            variant="outline"
          >
            Confirmar sin depósito
          </Button>
          <Button
            disabled={pending}
            onClick={() =>
              run(() => extendCardHold(cardId), "Tiene 24 horas más")
            }
            size="sm"
            type="button"
            variant="ghost"
          >
            Darle 24 horas más
          </Button>
        </div>
      )}
    </div>
  );
};
