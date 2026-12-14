"use client";

import { Button } from "@repo/design-system/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@repo/design-system/components/ui/dialog";
import { Input } from "@repo/design-system/components/ui/input";
import { cn } from "@repo/design-system/lib/utils";
import { CopyIcon, ExternalLinkIcon } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  type FeedResult,
  type FeedScope,
  getCalendarFeed,
  renewCalendarFeed,
  setCalendarFeedScope,
} from "@/app/actions/calendar";
import { feedLinks } from "@/lib/ical";

const SCOPES: { id: FeedScope; label: string; hint: string }[] = [
  {
    id: "mine",
    label: "Mis citas",
    hint: "Las sesiones asignadas a ti, tus bloqueos y los del estudio.",
  },
  {
    id: "all",
    label: "Todo el estudio",
    hint: "Todas las sesiones y eventos del equipo.",
  },
];

/**
 * Each person's private calendar link (iCal): Google Calendar, Apple or
 * Outlook subscribe to it and show the agenda on the phone. One way only,
 * and Google refreshes it every few hours.
 */
export const CalendarLinkDialog = ({
  canSeeAll,
  onClose,
}: {
  readonly canSeeAll: boolean;
  readonly onClose: () => void;
}) => {
  const [feed, setFeed] = useState<FeedResult | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    startTransition(async () => setFeed(await getCalendarFeed()));
  }, []);

  const run = (action: () => Promise<FeedResult>, done: string) =>
    startTransition(async () => {
      const result = await action();
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      setFeed(result);
      toast.success(done);
    });

  const ready = feed && "token" in feed ? feed : null;
  const links = ready
    ? feedLinks(`${window.location.origin}/api/agenda/${ready.token}.ics`)
    : null;

  return (
    <Dialog onOpenChange={(open) => !open && onClose()} open>
      <DialogContent className="sm:max-w-lg" data-calendar-link>
        <DialogHeader>
          <DialogTitle>Ver la agenda en Google Calendar</DialogTitle>
          <DialogDescription>
            Tu enlace privado: añádelo una vez a Google Calendar, al Calendario
            del iPhone o a Outlook y verás tus citas de Uphotox en el móvil.
            Solo de ida: lo que cambies allí no vuelve aquí, y Google lo
            actualiza cada pocas horas.
          </DialogDescription>
        </DialogHeader>

        {feed && "error" in feed && (
          <p className="text-destructive text-sm">{feed.error}</p>
        )}

        {ready && links && (
          <div className="grid gap-4">
            {canSeeAll && (
              <div className="grid gap-2">
                <div className="flex gap-1.5">
                  {SCOPES.map((scope) => (
                    <button
                      aria-pressed={ready.scope === scope.id}
                      className={cn(
                        "border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors",
                        ready.scope === scope.id
                          ? "border-signal-ink/60 bg-signal/15 text-foreground"
                          : "bg-secondary/80 text-muted-foreground hover:text-foreground"
                      )}
                      data-scope={scope.id}
                      disabled={pending}
                      key={scope.id}
                      onClick={() =>
                        ready.scope !== scope.id &&
                        run(() => setCalendarFeedScope(scope.id), "Guardado")
                      }
                      type="button"
                    >
                      {scope.label}
                    </button>
                  ))}
                </div>
                <p className="text-muted-foreground text-xs">
                  {SCOPES.find((scope) => scope.id === ready.scope)?.hint}
                </p>
              </div>
            )}

            <div className="flex gap-2">
              <Input
                aria-label="Tu enlace de calendario"
                className="font-mono text-xs"
                data-feed-url
                readOnly
                value={links.https}
              />
              <Button
                aria-label="Copiar enlace"
                onClick={async () => {
                  await navigator.clipboard.writeText(links.https);
                  toast.success("Enlace copiado");
                }}
                size="icon"
                variant="outline"
              >
                <CopyIcon />
              </Button>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <a
                  href={links.google}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  <ExternalLinkIcon />
                  Añadir a Google Calendar
                </a>
              </Button>
              <Button asChild variant="outline">
                <a href={links.webcal}>iPhone o Outlook</a>
              </Button>
            </div>

            <div className="grid gap-1 border p-3 text-sm">
              <p className="text-muted-foreground">
                Quien tenga el enlace ve tu agenda. Si lo compartiste sin
                querer, cámbialo: el anterior deja de funcionar.
              </p>
              <Button
                className="justify-self-start"
                disabled={pending}
                onClick={() =>
                  run(renewCalendarFeed, "Enlace nuevo; vuelve a añadirlo")
                }
                size="sm"
                variant="ghost"
              >
                Cambiar el enlace
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
