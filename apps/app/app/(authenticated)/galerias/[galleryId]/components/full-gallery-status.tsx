"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { useTransition } from "react";
import { toast } from "sonner";
import { setFullGalleryStatus } from "@/app/actions/galleries";
import { useTimeZone } from "@/components/time-zone";
import { formatInZone } from "@/lib/dates";

const sectionLabel =
  "font-bold font-mono text-sm uppercase tracking-[0.12em] flex items-baseline gap-2";

const chip =
  "border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.16em]";

const DAY: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };

/** In the studio's time zone (same text on the server and in the browser). */
const DateText = ({ iso }: { readonly iso: string }) => {
  const timeZone = useTimeZone();
  return <span>{formatInZone(iso, timeZone, DAY)}</span>;
};

/**
 * Whether the client asked for the full unedited gallery, and whether the
 * studio delivered it. The client asks from their page («La quiero»); the
 * studio can also mark it when the ask came by WhatsApp.
 */
export const FullGalleryStatus = ({
  canManage,
  deliveredAt,
  galleryId,
  offered,
  requestedAt,
  submitted,
}: {
  readonly canManage: boolean;
  readonly deliveredAt: string | null;
  readonly galleryId: number;
  /** The studio offers it (Ajustes → Galerías). */
  readonly offered: boolean;
  readonly requestedAt: string | null;
  /** The client confirmed: the offer is on their page. */
  readonly submitted: boolean;
}) => {
  const [pending, startTransition] = useTransition();

  // Shown once the client could ask, or when someone asked anyway.
  if (!(requestedAt || (offered && submitted))) {
    return null;
  }

  const set = (status: "none" | "requested" | "delivered", done: string) => {
    startTransition(async () => {
      const result = await setFullGalleryStatus(galleryId, status);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(done);
    });
  };

  let state = (
    <p className="text-muted-foreground text-sm">
      El cliente no ha pedido la galería completa sin editar.
    </p>
  );

  if (deliveredAt) {
    state = (
      <span className={cn(chip, "border-signal-ink/40 text-signal-ink")}>
        Entregada el <DateText iso={deliveredAt} />
      </span>
    );
  } else if (requestedAt) {
    state = (
      <span className={cn(chip, "border-flare/40 text-flare")}>
        Pedida el <DateText iso={requestedAt} /> · por entregar
      </span>
    );
  }

  return (
    <section className="grid gap-3">
      <h2 className={sectionLabel}>Galería completa</h2>
      <div className="flex flex-wrap items-center gap-3 border bg-card p-4">
        {state}
        {canManage ? (
          <div className="ml-auto flex flex-wrap gap-2">
            {requestedAt ? null : (
              <Button
                disabled={pending}
                onClick={() =>
                  set(
                    "requested",
                    "Anotado: el cliente quiere la galería completa"
                  )
                }
                size="sm"
                variant="outline"
              >
                Marcar como pedida
              </Button>
            )}
            {requestedAt && !deliveredAt ? (
              <>
                <Button
                  disabled={pending}
                  onClick={() => set("delivered", "Galería completa entregada")}
                  size="sm"
                >
                  Marcar como entregada
                </Button>
                <Button
                  disabled={pending}
                  onClick={() => set("none", "Petición quitada")}
                  size="sm"
                  variant="ghost"
                >
                  Quitar
                </Button>
              </>
            ) : null}
            {deliveredAt ? (
              <Button
                disabled={pending}
                onClick={() => set("requested", "Entrega deshecha")}
                size="sm"
                variant="ghost"
              >
                Deshacer entrega
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
};
