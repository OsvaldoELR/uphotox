"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { Switch } from "@repo/design-system/components/ui/switch";
import { PlusIcon, XIcon } from "lucide-react";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  saveAgendaSettings,
  saveSessionTypeDates,
  saveSessionTypeMinutes,
} from "@/app/actions/calendar";
import {
  type AgendaSessionType,
  type BookingDate,
  type HoursRange,
  MAX_RANGES,
  type SlotRules,
  WEEKDAYS,
} from "@/lib/calendar";

/** Monday first on screen (how a studio thinks of its week). */
const ORDER = [1, 2, 3, 4, 5, 6, 0];

const number = (text: string) => Math.round(Number(text) || 0);

/** A range being edited, with a key that survives typing. */
type EditableRange = HoursRange & { readonly id: number };

let nextId = 0;
const editable = (range: HoursRange): EditableRange => {
  nextId += 1;
  return { ...range, id: nextId };
};

export const AgendaSettingsForm = ({
  rules,
  sessionMinutes,
}: {
  readonly rules: SlotRules;
  readonly sessionMinutes: number;
}) => {
  const [hours, setHours] = useState<EditableRange[][]>(
    rules.hours.map((ranges) => ranges.map(editable))
  );
  const [values, setValues] = useState({
    sessionMinutes: String(sessionMinutes),
    bufferMinutes: String(rules.bufferMinutes),
    capacity: String(rules.capacity),
    minNoticeHours: String(rules.minNoticeHours),
    maxDays: String(rules.maxDays),
  });
  const [pending, startTransition] = useTransition();

  const setDay = (day: number, ranges: EditableRange[]) =>
    setHours(hours.map((current, index) => (index === day ? ranges : current)));

  const save = (event: FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await saveAgendaSettings({
        hours: hours.map((ranges) =>
          ranges.map(({ from, to }) => ({ from, to }))
        ),
        sessionMinutes: number(values.sessionMinutes),
        bufferMinutes: number(values.bufferMinutes),
        capacity: number(values.capacity),
        minNoticeHours: number(values.minNoticeHours),
        maxDays: number(values.maxDays),
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success("Horario guardado");
    });
  };

  const field = (
    key: keyof typeof values,
    label: string,
    unit: string,
    limits: { max: number; min: number }
  ) => (
    <div className="grid gap-2">
      <Label htmlFor={`agenda-${key}`}>{label}</Label>
      <div className="flex items-center gap-2">
        <Input
          className="w-24"
          id={`agenda-${key}`}
          inputMode="numeric"
          max={limits.max}
          min={limits.min}
          onChange={(event) =>
            setValues({ ...values, [key]: event.target.value })
          }
          type="number"
          value={values[key]}
        />
        <span className="text-muted-foreground text-sm">{unit}</span>
      </div>
    </div>
  );

  return (
    <form className="grid gap-6" data-agenda-settings onSubmit={save}>
      <fieldset className="grid gap-2" data-tour="agenda-hours">
        <legend className="mb-2 font-bold font-mono text-sm uppercase tracking-[0.12em]">
          Horario
        </legend>
        {ORDER.map((day) => {
          const ranges = hours[day] ?? [];
          const open = ranges.length > 0;
          return (
            <div
              className="grid gap-2 border-b pb-2 last:border-b-0 sm:grid-cols-[7.5rem_1fr]"
              data-weekday={day}
              key={day}
            >
              <div className="flex items-center gap-2">
                <Switch
                  aria-label={`Abierto el ${WEEKDAYS[day].toLowerCase()}`}
                  checked={open}
                  id={`open-${day}`}
                  onCheckedChange={(checked) =>
                    setDay(
                      day,
                      checked ? [editable({ from: "09:00", to: "18:00" })] : []
                    )
                  }
                />
                <Label className="cursor-pointer" htmlFor={`open-${day}`}>
                  {WEEKDAYS[day]}
                </Label>
              </div>
              {open ? (
                <div className="flex flex-wrap items-center gap-2">
                  {ranges.map((range, index) => (
                    <div className="flex items-center gap-1" key={range.id}>
                      <Input
                        aria-label={`${WEEKDAYS[day]}: abre`}
                        className="w-[8.75rem]"
                        onChange={(event) =>
                          setDay(
                            day,
                            ranges.map((item, at) =>
                              at === index
                                ? { ...item, from: event.target.value }
                                : item
                            )
                          )
                        }
                        step={900}
                        type="time"
                        value={range.from}
                      />
                      <span className="text-muted-foreground text-sm">a</span>
                      <Input
                        aria-label={`${WEEKDAYS[day]}: cierra`}
                        className="w-[8.75rem]"
                        onChange={(event) =>
                          setDay(
                            day,
                            ranges.map((item, at) =>
                              at === index
                                ? { ...item, to: event.target.value }
                                : item
                            )
                          )
                        }
                        step={900}
                        type="time"
                        value={range.to}
                      />
                      {ranges.length > 1 && (
                        <Button
                          aria-label="Quitar tramo"
                          onClick={() =>
                            setDay(
                              day,
                              ranges.filter((_, at) => at !== index)
                            )
                          }
                          size="icon"
                          type="button"
                          variant="ghost"
                        >
                          <XIcon />
                        </Button>
                      )}
                    </div>
                  ))}
                  {ranges.length < MAX_RANGES && (
                    <Button
                      onClick={() =>
                        setDay(day, [
                          ...ranges,
                          editable({ from: "16:00", to: "19:00" }),
                        ])
                      }
                      size="sm"
                      type="button"
                      variant="ghost"
                    >
                      <PlusIcon />
                      Tramo
                    </Button>
                  )}
                </div>
              ) : (
                <span className="self-center text-muted-foreground text-sm">
                  Cerrado
                </span>
              )}
            </div>
          );
        })}
      </fieldset>

      <fieldset
        className="grid gap-4 sm:grid-cols-2"
        data-tour="agenda-sessions"
      >
        <legend className="mb-2 font-bold font-mono text-sm uppercase tracking-[0.12em]">
          Sesiones
        </legend>
        {field("sessionMinutes", "Duración por defecto", "minutos", {
          min: 15,
          max: 600,
        })}
        {field("bufferMinutes", "Margen después de cada una", "minutos", {
          min: 0,
          max: 240,
        })}
        {field("capacity", "Sesiones a la vez", "salas o equipos", {
          min: 1,
          max: 10,
        })}
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2" data-tour="agenda-slots">
        <legend className="mb-1 font-bold font-mono text-sm uppercase tracking-[0.12em]">
          Huecos libres
        </legend>
        <p className="text-muted-foreground text-sm sm:col-span-2">
          Lo que «Buscar hueco» propone en la agenda.
        </p>
        {field("minNoticeHours", "Desde dentro de", "horas", {
          min: 0,
          max: 720,
        })}
        {field("maxDays", "Hasta", "días", { min: 1, max: 365 })}
      </fieldset>

      <Button className="justify-self-start" disabled={pending} type="submit">
        Guardar horario
      </Button>
    </form>
  );
};

/** Minutes per session type, saved when the field loses focus. */
export const SessionLengths = ({
  defaultMinutes,
  types,
}: {
  readonly defaultMinutes: number;
  readonly types: readonly AgendaSessionType[];
}) => {
  const [pending, startTransition] = useTransition();

  if (types.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        Aún no tienes tipos de sesión (Ajustes → Ofertas).
      </p>
    );
  }

  const save = (type: AgendaSessionType, text: string) => {
    const minutes = text.trim() === "" ? null : Math.round(Number(text));
    if (minutes === type.minutes) {
      return;
    }
    startTransition(async () => {
      const result = await saveSessionTypeMinutes(type.id, minutes);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(`${type.name}: guardado`);
    });
  };

  return (
    <ul className="grid gap-2">
      {types.map((type) => (
        <li className="grid gap-2 border bg-card px-3 py-2" key={type.id}>
          <div className="flex items-center justify-between gap-3">
            <Label
              className="font-sans text-sm normal-case tracking-normal"
              htmlFor={`type-${type.id}`}
            >
              {type.name}
            </Label>
            <div className="flex items-center gap-2">
              <Input
                className="w-20"
                defaultValue={type.minutes ?? ""}
                disabled={pending}
                id={`type-${type.id}`}
                inputMode="numeric"
                max={600}
                min={15}
                onBlur={(event) => save(type, event.target.value)}
                placeholder={String(defaultMinutes)}
                type="number"
              />
              <span className="text-muted-foreground text-xs">min</span>
            </div>
          </div>
          <MiniDates type={type} />
        </li>
      ))}
    </ul>
  );
};

type EditableDate = BookingDate & { readonly id: number };

const editableDate = (date: BookingDate): EditableDate => {
  nextId += 1;
  return { ...date, id: nextId };
};

/**
 * Mini sessions: the type is offered only on these days and hours, back to
 * back (Navidad, Día de las Madres…). Without dates, the studio hours.
 */
const MiniDates = ({ type }: { readonly type: AgendaSessionType }) => {
  const [dates, setDates] = useState<EditableDate[] | null>(
    type.dates ? type.dates.map(editableDate) : null
  );
  const [pending, startTransition] = useTransition();

  const save = (next: EditableDate[] | null) =>
    startTransition(async () => {
      const result = await saveSessionTypeDates(
        type.id,
        next ? next.map(({ day, from, to }) => ({ day, from, to })) : null
      );
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      if (!next) {
        setDates(null);
      }
      toast.success(
        next
          ? `${type.name}: fechas guardadas`
          : `${type.name}: vuelve al horario del estudio`
      );
    });

  if (!dates) {
    return (
      <Button
        className="h-auto justify-self-start whitespace-normal py-1.5 text-left"
        data-mini-open={type.id}
        onClick={() =>
          setDates([editableDate({ day: "", from: "10:00", to: "13:00" })])
        }
        size="sm"
        type="button"
        variant="ghost"
      >
        <PlusIcon />
        Mini sesiones: fechas concretas
      </Button>
    );
  }

  const change = (id: number, field: keyof BookingDate, value: string) =>
    setDates(
      dates.map((date) => (date.id === id ? { ...date, [field]: value } : date))
    );

  return (
    <div className="grid gap-2 border-t pt-2" data-mini-dates={type.id}>
      <p className="text-muted-foreground text-xs">
        Solo se ofrece estos días, en turnos seguidos de su duración (sin
        margen). Fuera de ellos no se puede reservar.
      </p>
      {dates.map((date) => (
        <div className="flex flex-wrap items-center gap-1" key={date.id}>
          <Input
            aria-label="Día"
            className="w-40"
            onChange={(event) => change(date.id, "day", event.target.value)}
            type="date"
            value={date.day}
          />
          <Input
            aria-label="Desde"
            className="w-[8.75rem]"
            onChange={(event) => change(date.id, "from", event.target.value)}
            step={300}
            type="time"
            value={date.from}
          />
          <span className="text-muted-foreground text-sm">a</span>
          <Input
            aria-label="Hasta"
            className="w-[8.75rem]"
            onChange={(event) => change(date.id, "to", event.target.value)}
            step={300}
            type="time"
            value={date.to}
          />
          <Button
            aria-label="Quitar fecha"
            onClick={() =>
              setDates(dates.filter((item) => item.id !== date.id))
            }
            size="icon"
            type="button"
            variant="ghost"
          >
            <XIcon />
          </Button>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          onClick={() =>
            setDates([
              ...dates,
              editableDate({
                day: dates.at(-1)?.day ?? "",
                from: dates.at(-1)?.from ?? "10:00",
                to: dates.at(-1)?.to ?? "13:00",
              }),
            ])
          }
          size="sm"
          type="button"
          variant="ghost"
        >
          <PlusIcon />
          Fecha
        </Button>
        <Button
          disabled={pending || dates.length === 0}
          onClick={() => save(dates)}
          size="sm"
          type="button"
          variant="outline"
        >
          Guardar fechas
        </Button>
        <Button
          disabled={pending}
          onClick={() => (type.dates ? save(null) : setDates(null))}
          size="sm"
          type="button"
          variant="ghost"
        >
          Usar el horario del estudio
        </Button>
      </div>
    </div>
  );
};
