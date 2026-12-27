"use client";

import { Button } from "@repo/design-system/components/ui/button";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  type CardDeliverySummary,
  createDelivery,
  getCardDelivery,
} from "@/app/actions/deliveries";
import { DeliveryStateChip } from "@/components/delivery-state-chip";
import { startNavigationProgress } from "@/components/navigation-progress";
import { useTimeZone } from "@/components/time-zone";
import { deadlineLabel } from "@/lib/delivery";
import type { BoardAccess } from "./types";

/** «24 fotos finales · hasta el 3 dic · la abrió». */
const summaryLine = (summary: CardDeliverySummary, timeZone: string) => {
  const parts = [
    `${summary.photos} ${summary.photos === 1 ? "foto final" : "fotos finales"}`,
  ];

  if (summary.state === "open" && summary.expiresAt) {
    parts.push(
      `hasta el ${deadlineLabel(summary.expiresAt, timeZone, "short")}`
    );
  }

  if (summary.state !== "draft" && !summary.downloaded) {
    parts.push(summary.viewed ? "abierta, sin descargar" : "sin abrir");
  }

  return parts.join(" · ");
};

const DeliveryBlock = ({
  canManage,
  cardId,
  storageReady,
}: {
  readonly canManage: boolean;
  readonly cardId: number;
  /** False while the photo storage (R2) is not configured. */
  readonly storageReady: boolean;
}) => {
  const router = useRouter();
  const timeZone = useTimeZone();
  const [pending, startTransition] = useTransition();
  // undefined = loading, null = the card has no delivery.
  const [summary, setSummary] = useState<CardDeliverySummary | null>();

  useEffect(() => {
    let active = true;
    setSummary(undefined);
    getCardDelivery(cardId).then((result) => {
      if (active) {
        setSummary(result);
      }
    });
    return () => {
      active = false;
    };
  }, [cardId]);

  const create = () => {
    startTransition(async () => {
      const result = await createDelivery(cardId);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      startNavigationProgress();
      router.push(`/entregas/${result.deliveryId}`);
    });
  };

  return (
    <div className="grid gap-2" data-card-delivery>
      <span className="font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]">
        Entrega
      </span>
      {summary === undefined && (
        <p className="text-muted-foreground text-sm">Cargando…</p>
      )}
      {summary && (
        <div className="flex flex-wrap items-center justify-between gap-3 border p-3">
          <span className="flex flex-wrap items-center gap-2">
            <DeliveryStateChip
              downloaded={summary.downloaded}
              state={summary.state}
            />
            <span className="font-mono text-[10px] text-muted-foreground uppercase tabular-nums tracking-[0.12em]">
              {summaryLine(summary, timeZone)}
            </span>
          </span>
          <Button asChild size="sm" variant="outline">
            <Link href={`/entregas/${summary.id}`}>Abrir entrega</Link>
          </Button>
        </div>
      )}
      {summary === null &&
        (canManage ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border border-dashed p-3">
            <p className="max-w-64 text-muted-foreground text-sm">
              {storageReady
                ? "Sube las fotos finales, en alta y sin comprimir."
                : "Falta conectar el almacenamiento de fotos."}
            </p>
            <Button
              disabled={pending || !storageReady}
              onClick={create}
              size="sm"
              variant="outline"
            >
              {pending ? "Creando…" : "Preparar entrega"}
            </Button>
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">Sin entrega.</p>
        ))}
    </div>
  );
};

/** The card's delivery (final photos): a way in, or «Preparar entrega». */
export const CardDelivery = ({
  access,
  cardId,
}: {
  readonly access: BoardAccess;
  readonly cardId: number;
}) =>
  access.canViewDeliveries ? (
    <DeliveryBlock
      canManage={access.canManageDeliveries}
      cardId={cardId}
      storageReady={access.galleriesReady}
    />
  ) : null;
