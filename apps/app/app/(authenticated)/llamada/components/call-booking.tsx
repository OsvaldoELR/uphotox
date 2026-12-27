"use client";

import { Panel } from "@repo/design-system/components/hud/panel";
import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { cn } from "@repo/design-system/lib/utils";
import { CalendarCheckIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { bookSetupCall, cancelSetupCall } from "@/app/actions/setup-call";

interface CallBookingProperties {
  readonly booked: {
    readonly how: string;
    readonly id: number;
    readonly when: string;
  } | null;
  readonly canBook: boolean;
  readonly days: readonly {
    readonly day: string;
    readonly label: string;
    readonly times: readonly {
      readonly label: string;
      readonly start: number;
    }[];
  }[];
  readonly enabled: boolean;
  readonly minutes: number;
  readonly whatsapp: string | null;
  readonly zoneNote: string;
}

export const CallBooking = ({
  booked,
  canBook,
  days,
  enabled,
  minutes,
  whatsapp,
  zoneNote,
}: CallBookingProperties) => {
  const router = useRouter();
  const [start, setStart] = useState<number | null>(null);
  const [phone, setPhone] = useState(whatsapp ? `+${whatsapp}` : "");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (action: () => Promise<{ ok: true } | { error: string }>) => {
    setError(null);
    startTransition(async () => {
      const result = await action();

      if ("error" in result) {
        setError(result.error);
        return;
      }

      setStart(null);
      router.refresh();
    });
  };

  if (booked) {
    return (
      <Panel className="grid max-w-2xl gap-4 p-6" data-call-booked>
        <p className="flex items-center gap-2 font-mono text-signal-ink text-xs uppercase tracking-[0.2em]">
          <CalendarCheckIcon className="size-4" /> Llamada agendada
        </p>
        <p className="font-black font-mono text-2xl first-letter:uppercase">
          {booked.when}
        </p>
        <p className="text-muted-foreground text-sm">{booked.how}</p>
        <p className="text-muted-foreground text-sm">
          Te mandamos un correo con la llamada para tu calendario. Si te sale
          algo, cancélala y agenda otra.
        </p>
        {error && <p className="text-destructive text-sm">{error}</p>}
        <div>
          <Button
            disabled={pending}
            onClick={() => run(() => cancelSetupCall(booked.id))}
            variant="outline"
          >
            Cancelar la llamada
          </Button>
        </div>
      </Panel>
    );
  }

  if (!canBook) {
    return (
      <p className="max-w-2xl border border-dashed px-4 py-8 text-muted-foreground text-sm">
        La llamada la agenda quien configura el estudio (la dueña o quien tenga
        el permiso de Ajustes).
      </p>
    );
  }

  if (!enabled || days.length === 0) {
    return (
      <p className="max-w-2xl border border-dashed px-4 py-8 text-muted-foreground text-sm">
        Ahora mismo no hay horas libres. Escríbenos a{" "}
        <a className="underline" href="mailto:osvaldo@upgradixagency.com">
          osvaldo@upgradixagency.com
        </a>{" "}
        y buscamos un hueco.
      </p>
    );
  }

  return (
    <div className="grid max-w-3xl gap-6">
      <section className="grid gap-4" data-call-slots>
        <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.2em]">
          {zoneNote}
        </p>
        {days.map((group) => (
          <div className="grid gap-2" key={group.day}>
            <p className="font-medium text-sm first-letter:uppercase">
              {group.label}
            </p>
            <div className="flex flex-wrap gap-2">
              {group.times.map((time) => (
                <button
                  aria-pressed={start === time.start}
                  className={cn(
                    "border px-3 py-1.5 font-mono text-xs tabular-nums transition-colors hover:border-signal",
                    start === time.start &&
                      "border-primary bg-primary text-primary-foreground"
                  )}
                  data-call-start={time.start}
                  key={time.start}
                  onClick={() => setStart(time.start)}
                  type="button"
                >
                  {time.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>

      <Panel className="grid gap-4 p-6">
        <div className="grid gap-2">
          <Label htmlFor="call-phone">
            Tu WhatsApp (por si te llamo por ahí)
          </Label>
          <Input
            id="call-phone"
            inputMode="tel"
            onChange={(event) => setPhone(event.target.value)}
            placeholder="+1 305 555 0100"
            value={phone}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="call-note">
            ¿Qué quieres que dejemos listo? (opcional)
          </Label>
          <Textarea
            id="call-note"
            maxLength={1000}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Mis paquetes, el formulario, pasar mis clientes…"
            rows={3}
            value={note}
          />
        </div>
        {error && <p className="text-destructive text-sm">{error}</p>}
        <div>
          <Button
            disabled={pending || start === null}
            id="call-book"
            onClick={() =>
              start !== null && run(() => bookSetupCall({ start, phone, note }))
            }
          >
            {start === null ? "Elige una hora" : `Agendar ${minutes} minutos`}
          </Button>
        </div>
      </Panel>
    </div>
  );
};
