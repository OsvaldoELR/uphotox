"use client";

import { Label } from "@repo/design-system/components/ui/label";
import { cn } from "@repo/design-system/lib/utils";
import { TriangleAlertIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { teamClashes } from "@/app/actions/calendar";
import { useTimeZone } from "@/components/time-zone";
import { byPhotographer, type Clash, timeText } from "@/lib/calendar";
import { zonedTimeToIso } from "@/lib/dates";
import type { TeamMember } from "./types";

const WAIT_MS = 250;

/** «Newborn de Leo» de 11:00 a 12:00. */
const clashText = (clash: Clash, timeZone: string) =>
  clash.allDay
    ? `«${clash.title}» todo el día`
    : `«${clash.title}» de ${timeText(clash.start, timeZone)} a ${timeText(clash.end, timeZone)}`;

/**
 * «¿Quién hace la sesión?»: one button per person, photographers first, and
 * who already has something at that time (a warning: the studio decides).
 */
export const WhoPicker = ({
  canAddPeople,
  minutes,
  onChange,
  team,
  userId,
  value,
  when,
}: {
  readonly canAddPeople: boolean;
  /** How long a session lasts, to know what overlaps. */
  readonly minutes: number;
  readonly onChange: (memberId: string) => void;
  readonly team: readonly TeamMember[];
  readonly userId: string;
  /** Empty = nobody yet. */
  readonly value: string;
  readonly when: { readonly day: string; readonly time: string };
}) => {
  const timeZone = useTimeZone();
  const [clashes, setClashes] = useState<readonly Clash[]>([]);
  const start =
    when.day && when.time
      ? zonedTimeToIso(`${when.day}T${when.time}`, timeZone)
      : null;

  useEffect(() => {
    if (!start) {
      setClashes([]);
      return;
    }

    let active = true;
    const timer = window.setTimeout(() => {
      teamClashes({ start, minutes })
        .then((found) => active && setClashes(found))
        .catch(() => active && setClashes([]));
    }, WAIT_MS);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [start, minutes]);

  const studio = clashes.find((clash) => clash.memberId === null);
  const own = clashes.find((clash) => clash.memberId === value);
  const chosen = team.find((member) => member.id === value);
  const options = [
    ...byPhotographer(team).map((member) => ({
      id: member.id,
      label: member.id === userId ? `${member.name} (tú)` : member.name,
    })),
    { id: "", label: "Sin asignar" },
  ];

  return (
    <fieldset className="grid gap-2" data-who-picker>
      <Label asChild>
        <legend className="mb-2">¿Quién hace la sesión?</legend>
      </Label>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const busy =
            option.id !== "" &&
            clashes.some((clash) => clash.memberId === option.id);

          return (
            <label
              className={cn(
                "flex cursor-pointer items-center gap-1.5 border px-3 py-2 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                value === option.id
                  ? "border-signal-ink bg-signal/15 font-medium"
                  : "bg-background hover:border-signal-ink/60"
              )}
              data-busy={busy || undefined}
              data-who={option.id || "nadie"}
              key={option.id || "nadie"}
            >
              <input
                checked={value === option.id}
                className="sr-only"
                name="agenda-who"
                onChange={() => onChange(option.id)}
                type="radio"
                value={option.id}
              />
              {option.label}
              {busy ? (
                <span className="font-mono text-[10px] text-flare uppercase tracking-[0.12em]">
                  Ocupada
                </span>
              ) : null}
            </label>
          );
        })}
      </div>
      {own || studio ? (
        <p
          className="flex items-start gap-2 border border-flare/40 bg-flare/10 px-3 py-2 text-sm"
          data-who-clash
        >
          <TriangleAlertIcon
            aria-hidden
            className="mt-0.5 size-4 shrink-0 text-flare"
          />
          <span>
            {own && chosen
              ? `${chosen.name} ya tiene ${clashText(own, timeZone)}. `
              : ""}
            {studio
              ? `El estudio está bloqueado: ${clashText(studio, timeZone)}. `
              : ""}
            Puedes crearla igualmente.
          </span>
        </p>
      ) : null}
      {team.length === 1 && canAddPeople ? (
        <p className="text-muted-foreground text-xs">
          Solo estás tú en el equipo. Añade a tus fotógrafas en{" "}
          <Link className="underline underline-offset-4" href="/equipo">
            Equipo
          </Link>{" "}
          para elegir quién hace cada sesión.
        </p>
      ) : null}
    </fieldset>
  );
};
