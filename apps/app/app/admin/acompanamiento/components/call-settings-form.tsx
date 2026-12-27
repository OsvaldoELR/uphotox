"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { Switch } from "@repo/design-system/components/ui/switch";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { WEEKDAYS } from "@/lib/calendar";
import { TIME_ZONES } from "@/lib/dates";
import { saveCallSettings } from "../actions";

interface CallSettingsFormProperties {
  readonly calendarLinked: boolean;
  readonly initial: {
    readonly enabled: boolean;
    readonly hours: readonly (readonly { from: string; to: string }[])[];
    readonly maxDays: number;
    readonly meetingUrl: string | null;
    readonly minNoticeHours: number;
    readonly minutes: number;
    readonly notifyEmails: readonly string[];
    readonly timeZone: string;
  };
}

const field = "grid gap-1.5";
const EMAIL_SEPARATORS = /[,\s]+/;

/** One range per day (empty = no calls that day). */
export const CallSettingsForm = ({
  calendarLinked,
  initial,
}: CallSettingsFormProperties) => {
  const [enabled, setEnabled] = useState(initial.enabled);
  const [hours, setHours] = useState(
    initial.hours.map((ranges) => ({
      from: ranges[0]?.from ?? "",
      to: ranges[0]?.to ?? "",
    }))
  );
  const [timeZone, setTimeZone] = useState(initial.timeZone);
  const [minutes, setMinutes] = useState(String(initial.minutes));
  const [notice, setNotice] = useState(String(initial.minNoticeHours));
  const [maxDays, setMaxDays] = useState(String(initial.maxDays));
  const [meetingUrl, setMeetingUrl] = useState(initial.meetingUrl ?? "");
  const [emails, setEmails] = useState(initial.notifyEmails.join(", "));
  const [pending, startTransition] = useTransition();

  const setDay = (index: number, key: "from" | "to", value: string) =>
    setHours((current) =>
      current.map((day, at) => (at === index ? { ...day, [key]: value } : day))
    );

  const save = () =>
    startTransition(async () => {
      const result = await saveCallSettings({
        enabled,
        hours: hours.map((day) => (day.from && day.to ? [day] : [])),
        timeZone,
        minutes: Number(minutes),
        minNoticeHours: Number(notice),
        maxDays: Number(maxDays),
        meetingUrl,
        notifyEmails: emails
          .split(EMAIL_SEPARATORS)
          .map((email) => email.trim())
          .filter(Boolean),
      });

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success("Guardado.");
    });

  return (
    <div className="grid gap-6">
      <div className="flex items-center gap-3">
        <Switch
          checked={enabled}
          id="call-enabled"
          onCheckedChange={setEnabled}
        />
        <Label htmlFor="call-enabled">Se pueden agendar llamadas</Label>
      </div>

      <div className="grid gap-2">
        <p className="font-medium text-sm">Horario (vacío = ese día no)</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {WEEKDAYS.map((name, index) => (
            <div className="flex items-center gap-2" key={name}>
              <span className="w-24 text-muted-foreground text-sm">{name}</span>
              <Input
                aria-label={`${name}, desde`}
                className="w-28"
                onChange={(event) => setDay(index, "from", event.target.value)}
                type="time"
                value={hours[index]?.from ?? ""}
              />
              <span className="text-muted-foreground">–</span>
              <Input
                aria-label={`${name}, hasta`}
                className="w-28"
                onChange={(event) => setDay(index, "to", event.target.value)}
                type="time"
                value={hours[index]?.to ?? ""}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className={field}>
          <Label htmlFor="call-zone">Zona horaria</Label>
          <select
            className="h-9 border bg-transparent px-2 text-sm"
            id="call-zone"
            onChange={(event) => setTimeZone(event.target.value)}
            value={timeZone}
          >
            {TIME_ZONES.map((zone) => (
              <option key={zone.id} value={zone.id}>
                {zone.label}
              </option>
            ))}
          </select>
        </div>
        <div className={field}>
          <Label htmlFor="call-minutes">Minutos</Label>
          <Input
            id="call-minutes"
            max={60}
            min={10}
            onChange={(event) => setMinutes(event.target.value)}
            type="number"
            value={minutes}
          />
        </div>
        <div className={field}>
          <Label htmlFor="call-notice">Aviso mínimo (horas)</Label>
          <Input
            id="call-notice"
            max={168}
            min={0}
            onChange={(event) => setNotice(event.target.value)}
            type="number"
            value={notice}
          />
        </div>
        <div className={field}>
          <Label htmlFor="call-days">Días que se ofrecen</Label>
          <Input
            id="call-days"
            max={60}
            min={1}
            onChange={(event) => setMaxDays(event.target.value)}
            type="number"
            value={maxDays}
          />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className={field}>
          <Label htmlFor="call-url">Enlace de la videollamada (opcional)</Label>
          <Input
            id="call-url"
            onChange={(event) => setMeetingUrl(event.target.value)}
            placeholder="https://meet.google.com/… (vacío = por WhatsApp)"
            value={meetingUrl}
          />
        </div>
        <div className={field}>
          <Label htmlFor="call-emails">
            Avisos a (el primero, y copia al resto)
          </Label>
          <Input
            id="call-emails"
            onChange={(event) => setEmails(event.target.value)}
            value={emails}
          />
        </div>
      </div>

      <p className="text-muted-foreground text-xs">
        {calendarLinked
          ? "Tu Google Calendar está conectado: las horas ocupadas no se ofrecen."
          : "Para que no se ofrezcan las horas ocupadas de tu Google Calendar, pon su «dirección secreta en formato iCal» en PLATFORM_CALENDAR_ICS_URL (Vercel)."}
      </p>

      <div>
        <Button disabled={pending} onClick={save}>
          Guardar el horario
        </Button>
      </div>
    </div>
  );
};
