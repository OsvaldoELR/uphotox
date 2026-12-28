"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { CalendarDaysIcon } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import {
  type BookingSlotsResult,
  loadBookingSlots,
} from "@/app/actions/booking";
import { longDay, timeText } from "@/lib/calendar";
import { addDays, dayKey } from "@/lib/dates";

// --- Date and time -------------------------------------------------------------------------

const OFFLINE =
  "No se pudo cargar. Revisa tu conexión e inténtalo de nuevo en un momento.";

/** The part of the booking form this step reads. */
export interface DateStepForm {
  readonly schedule: "off" | "direct" | "request";
  readonly slug: string;
  readonly timeZone: string;
  /** Today in the studio's zone (from the server). */
  readonly today: string;
}

/** Days of free times asked for at a time (lib/booking-slots.ts). */
const SLOT_PAGE_DAYS = 14;

type SlotDays = readonly {
  readonly day: string;
  readonly starts: readonly number[];
}[];

/** «sábado, 20 de diciembre · 10:00». */
export const slotText = (start: number, timeZone: string) =>
  `${longDay(dayKey(start, timeZone))} · ${timeText(start, timeZone)}`;

export const DateStep = ({
  form,
  onPick,
  problem,
  selected,
  sessionTypeId,
}: {
  readonly form: DateStepForm;
  readonly onPick: (start: number) => void;
  readonly problem?: string;
  readonly selected: number | null;
  readonly sessionTypeId: number | null;
}) => {
  const [days, setDays] = useState<SlotDays>([]);
  const [next, setNext] = useState(form.today);
  const [mini, setMini] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, startLoading] = useTransition();

  const load = (from: string, append: boolean) => {
    if (!sessionTypeId) {
      return;
    }
    startLoading(async () => {
      let result: BookingSlotsResult;
      try {
        result = await loadBookingSlots({
          slug: form.slug,
          sessionTypeId,
          from,
        });
      } catch {
        result = { error: OFFLINE };
      }
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setError(null);
      setMini(result.mini);
      setDays((current) =>
        append ? [...current, ...result.days] : result.days
      );
      setNext(addDays(from, SLOT_PAGE_DAYS));
    });
  };

  // A new session type: its own times, from today.
  // biome-ignore lint/correctness/useExhaustiveDependencies: load only when the type changes.
  useEffect(() => {
    setDays([]);
    load(form.today, false);
  }, [sessionTypeId]);

  return (
    <section className="flex flex-col gap-5" data-booking-step="date">
      <div className="flex flex-col gap-1">
        <h2 className="font-bold font-mono text-lg uppercase tracking-wide">
          {form.schedule === "request"
            ? "¿Qué día y hora prefieres?"
            : "Elige el día y la hora"}
        </h2>
        <p className="text-muted-foreground text-sm">
          {form.schedule === "request"
            ? "Elige la que mejor te venga; el estudio te la confirma."
            : "Son las horas libres del estudio. La tuya se guarda al terminar."}
        </p>
      </div>
      {problem ? (
        <p className="text-destructive text-xs" role="alert">
          {problem}
        </p>
      ) : null}
      {error ? <p className="text-destructive text-sm">{error}</p> : null}
      {days.length === 0 && !loading && !error ? (
        <p className="flex items-center gap-2 border border-dashed p-4 text-muted-foreground text-sm">
          <CalendarDaysIcon className="size-4 shrink-0" />
          {mini
            ? "Ya no quedan horas libres para esta sesión."
            : "No quedan horas libres en estas fechas. Mira las siguientes."}
        </p>
      ) : null}
      {days.map((group) => (
        <div
          className="flex flex-col gap-2"
          data-slot-day={group.day}
          key={group.day}
        >
          <h3 className="font-mono font-semibold text-[11px] text-muted-foreground uppercase tracking-[0.16em] first-letter:uppercase">
            {longDay(group.day)}
          </h3>
          <div className="flex flex-wrap gap-2">
            {group.starts.map((start) => {
              const time = timeText(start, form.timeZone);
              return (
                <button
                  aria-pressed={selected === start}
                  className={cn(
                    "min-w-[4.5rem] border px-3 py-2 font-mono text-sm tabular-nums transition-colors",
                    selected === start
                      ? "border-signal-ink bg-signal text-foreground"
                      : "border-border bg-background hover:border-signal-ink/60"
                  )}
                  data-slot={time}
                  key={start}
                  onClick={() => onPick(start)}
                  type="button"
                >
                  {time}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {loading ? (
        <p className="text-muted-foreground text-sm">Buscando horas libres…</p>
      ) : null}
      {!(mini || loading) && sessionTypeId ? (
        <Button
          className="self-start"
          onClick={() => load(next, true)}
          type="button"
          variant="outline"
        >
          Ver más fechas
        </Button>
      ) : null}
    </section>
  );
};
