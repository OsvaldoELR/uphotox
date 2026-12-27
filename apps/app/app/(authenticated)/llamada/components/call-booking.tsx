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
import type { SlotDay } from "@/lib/setup-call";

interface CallBookingProperties {
  readonly booked: {
    readonly how: string;
    readonly id: number;
    readonly when: string;
  } | null;
  readonly canBook: boolean;
  readonly days: readonly SlotDay[];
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
  const [day, setDay] = useState(days[0]?.day ?? "");
  const [phone, setPhone] = useState(whatsapp ? `+${whatsapp}` : "");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const selected = days.find((item) => item.day === day) ?? days[0];
  const chosenTime = selected?.times.find((time) => time.start === start);
  const chosen =
    selected && chosenTime
      ? { day: selected.short, time: chosenTime.label }
      : null;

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
      <Panel className="grid gap-5 p-6" data-call-slots>
        <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.2em]">
          {zoneNote}
        </p>
        <div className="flex flex-wrap gap-2">
          {days.map((item) => (
            <button
              aria-pressed={item.day === day}
              className={cn(
                "grid min-w-16 gap-0.5 border bg-background px-3 py-2 text-center transition-colors hover:border-primary",
                item.day === day &&
                  "border-primary bg-primary text-primary-foreground"
              )}
              data-call-day={item.day}
              key={item.day}
              onClick={() => {
                setDay(item.day);
                setStart(null);
              }}
              title={item.label}
              type="button"
            >
              <span className="font-medium text-sm capitalize">
                {item.short}
              </span>
            </button>
          ))}
        </div>
        {selected && (
          <div className="grid gap-4">
            <p className="font-medium text-sm first-letter:uppercase">
              {selected.label}
            </p>
            {[
              { title: "Mañana", afternoon: false },
              { title: "Tarde", afternoon: true },
            ].map((part) => {
              const times = selected.times.filter(
                (time) => time.afternoon === part.afternoon
              );

              return times.length > 0 ? (
                <div className="grid gap-2" key={part.title}>
                  <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.2em]">
                    {part.title}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {times.map((time) => (
                      <button
                        aria-pressed={start === time.start}
                        className={cn(
                          "min-w-24 border bg-background px-3 py-2 text-sm tabular-nums transition-colors hover:border-primary",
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
              ) : null;
            })}
          </div>
        )}
      </Panel>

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
            {chosen
              ? `Agendar · ${chosen.day} · ${chosen.time}`
              : `Elige una hora (${minutes} minutos)`}
          </Button>
        </div>
      </Panel>
    </div>
  );
};
