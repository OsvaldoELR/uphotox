"use client";

import { Button } from "@repo/design-system/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@repo/design-system/components/ui/dialog";
import { Label } from "@repo/design-system/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/design-system/components/ui/select";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { findFreeSlots, type SlotsResult } from "@/app/actions/calendar";
import { useTimeZone } from "@/components/time-zone";
import {
  type AgendaSessionType,
  longDay,
  sessionMinutes,
  timeText,
} from "@/lib/calendar";
import { addDays } from "@/lib/dates";

/** Days looked at per page. */
const PAGE_DAYS = 14;
const DURATIONS = [30, 45, 60, 90, 120, 180];

/**
 * «Buscar hueco»: free start times for a session, to answer a client on
 * WhatsApp. Picking one opens «Nueva sesión» at that time.
 */
export const SlotFinder = ({
  onClose,
  onPick,
  sessionMinutes: studioMinutes,
  sessionTypes,
  settings,
  today,
}: {
  readonly onClose: () => void;
  readonly onPick: (start: { day: string; time: string }) => void;
  readonly sessionMinutes: number;
  readonly sessionTypes: readonly AgendaSessionType[];
  readonly settings: boolean;
  readonly today: string;
}) => {
  const timeZone = useTimeZone();
  const [choice, setChoice] = useState(
    sessionTypes[0] ? `type:${sessionTypes[0].id}` : `min:${studioMinutes}`
  );
  const [from, setFrom] = useState(today);
  const [result, setResult] = useState<SlotsResult | null>(null);
  const [pending, startTransition] = useTransition();

  const sessionTypeId = choice.startsWith("type:")
    ? Number(choice.slice(5))
    : null;
  const minutes = choice.startsWith("type:")
    ? sessionMinutes(
        sessionTypes.find((type) => `type:${type.id}` === choice)?.minutes,
        studioMinutes
      )
    : Number(choice.slice(4));

  useEffect(() => {
    startTransition(async () => {
      setResult(
        await findFreeSlots({ from, days: PAGE_DAYS, minutes, sessionTypeId })
      );
    });
  }, [from, minutes, sessionTypeId]);

  return (
    <Dialog onOpenChange={(open) => !open && onClose()} open>
      <DialogContent className="sm:max-w-lg" data-slot-finder>
        <DialogHeader>
          <DialogTitle>Buscar hueco</DialogTitle>
          <DialogDescription>
            Horas libres según el horario del estudio, las sesiones (con su
            margen) y los días bloqueados. Elige una para crear la sesión.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-2">
          <Label htmlFor="slot-length">Sesión</Label>
          <Select onValueChange={setChoice} value={choice}>
            <SelectTrigger className="w-full" id="slot-length">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sessionTypes.map((type) => (
                <SelectItem key={type.id} value={`type:${type.id}`}>
                  {type.name} · {sessionMinutes(type.minutes, studioMinutes)}{" "}
                  min
                </SelectItem>
              ))}
              {DURATIONS.map((value) => (
                <SelectItem key={value} value={`min:${value}`}>
                  {value} minutos
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid max-h-[50dvh] gap-4 overflow-y-auto pr-1">
          {result && "error" in result && (
            <p className="text-destructive text-sm">{result.error}</p>
          )}
          {result && "days" in result && result.days.length === 0 && (
            <p className="text-muted-foreground text-sm">
              No queda ningún hueco del {longDay(from)} al{" "}
              {longDay(addDays(from, PAGE_DAYS - 1))}.
            </p>
          )}
          {result &&
            "days" in result &&
            result.days.map((group) => (
              <section
                className="grid gap-2"
                data-slot-day={group.day}
                key={group.day}
              >
                <h3 className="font-bold font-mono text-[11px] text-muted-foreground uppercase tracking-[0.16em] first-letter:uppercase">
                  {longDay(group.day)}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {group.starts.map((start) => {
                    const time = timeText(start, timeZone);
                    return (
                      <button
                        className="border border-signal-ink/35 bg-signal/8 px-2.5 py-1 font-mono text-xs tabular-nums transition-colors hover:bg-signal/25"
                        data-slot={time}
                        key={start}
                        onClick={() => onPick({ day: group.day, time })}
                        type="button"
                      >
                        {time}
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            <Button
              disabled={pending || from <= today}
              onClick={() => setFrom(addDays(from, -PAGE_DAYS))}
              size="sm"
              variant="ghost"
            >
              Antes
            </Button>
            <Button
              disabled={pending}
              onClick={() => setFrom(addDays(from, PAGE_DAYS))}
              size="sm"
              variant="outline"
            >
              Siguientes 14 días
            </Button>
          </div>
          {settings && (
            <Link
              className="font-mono text-[10px] text-signal-ink uppercase tracking-[0.14em] hover:underline"
              href="/ajustes/agenda"
            >
              Cambiar el horario
            </Link>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
