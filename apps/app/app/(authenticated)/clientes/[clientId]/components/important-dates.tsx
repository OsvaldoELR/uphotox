"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@repo/design-system/components/ui/alert-dialog";
import { Button } from "@repo/design-system/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@repo/design-system/components/ui/dialog";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/design-system/components/ui/select";
import { PencilIcon, PlusIcon } from "lucide-react";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteClientPerson, saveClientPerson } from "@/app/actions/crm";
import { useTimeZone } from "@/components/time-zone";
import { RELATIONS, type Relation, relationLabel } from "@/lib/crm";
import { formatInZone, zonedTimeToIso } from "@/lib/dates";
import type { RecordPerson } from "./types";

const sectionLabel =
  "font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]";

const DAY: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
};

/** A plain «YYYY-MM-DD» shown as «12 ene 2027» (noon avoids zone shifts). */
const useDayText = () => {
  const timeZone = useTimeZone();
  return (day: string) =>
    formatInZone(
      zonedTimeToIso(`${day}T12:00`, timeZone) ?? day,
      timeZone,
      DAY
    );
};

const PersonForm = ({
  clientId,
  onDone,
  person,
}: {
  readonly clientId: number;
  readonly onDone: () => void;
  readonly person: RecordPerson | null;
}) => {
  const [pending, startTransition] = useTransition();
  const [relation, setRelation] = useState<Relation>(
    (person?.relation as Relation | undefined) ?? "child"
  );

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);

    startTransition(async () => {
      const result = await saveClientPerson(clientId, person?.id ?? null, {
        name: String(data.get("name") ?? ""),
        relation,
        birthDate: String(data.get("birthDate") ?? ""),
      });

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(person ? "Guardado" : "Fecha añadida");
      onDone();
    });
  };

  const remove = () => {
    if (!person) {
      return;
    }

    startTransition(async () => {
      const result = await deleteClientPerson(clientId, person.id);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(`${person.name} quitado`);
      onDone();
    });
  };

  return (
    <form className="grid gap-4" onSubmit={submit}>
      <div className="grid gap-2">
        <Label htmlFor="person-name">De quién (nombre)</Label>
        <Input
          autoFocus
          defaultValue={person?.name ?? ""}
          id="person-name"
          maxLength={80}
          name="name"
          required
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="person-relation">Quién es</Label>
          <Select
            onValueChange={(value) => setRelation(value as Relation)}
            value={relation}
          >
            <SelectTrigger className="w-full" id="person-relation">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RELATIONS.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="person-birth">
            {relation === "expected"
              ? "Fecha prevista de parto"
              : "Fecha de nacimiento"}
          </Label>
          <Input
            defaultValue={person?.birthDate ?? ""}
            id="person-birth"
            max="2100-12-31"
            min="1900-01-01"
            name="birthDate"
            type="date"
          />
        </div>
      </div>
      <p className="text-muted-foreground text-xs">
        Con la fecha, Uphotox calcula la edad y tus automatizaciones de
        Marketing escriben o te crean una tarea cuando se acercan los 3, 6, 9 y
        12 meses, cada cumpleaños o la fecha prevista de parto. El formulario de
        reserva las rellena solo si sus preguntas lo indican. Cuando nazca el
        bebé, cámbialo a «Hijo/a» con su fecha real.
      </p>
      <div className="flex items-center justify-between gap-3">
        {person ? (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button disabled={pending} type="button" variant="ghost">
                Quitar
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>¿Quitar a {person.name}?</AlertDialogTitle>
                <AlertDialogDescription>
                  Solo se quita de las fechas importantes del cliente.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={remove}>Quitar</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : (
          <span />
        )}
        <Button disabled={pending} type="submit">
          {pending ? "Guardando..." : "Guardar"}
        </Button>
      </div>
    </form>
  );
};

const inDays = (days: number) => (days === 1 ? "1 día" : `${days} días`);

/** «Cumple 6 meses el 10 dic · en 6 días», «Nace en 35 días». */
const nextText = (person: RecordPerson, dayText: (day: string) => string) => {
  const next = person.next;

  if (!next) {
    return "";
  }

  if (person.relation === "expected") {
    return next.inDays === 0
      ? "Fecha prevista: hoy"
      : `Nace en ${inDays(next.inDays)}`;
  }

  return next.inDays === 0
    ? `Hoy cumple ${next.label}`
    : `Cumple ${next.label} el ${dayText(next.date)} · en ${inDays(next.inDays)}`;
};

interface ImportantDatesProperties {
  readonly clientId: number;
  readonly editable: boolean;
  readonly people: readonly RecordPerson[];
}

/**
 * «Fechas importantes» of a client (client_people): children's birthdays and
 * a baby's due date, which Marketing's automations run on.
 */
export const ImportantDates = ({
  clientId,
  editable,
  people,
}: ImportantDatesProperties) => {
  // undefined = closed, null = new person.
  const [editing, setEditing] = useState<RecordPerson | null | undefined>(
    undefined
  );
  const dayText = useDayText();

  return (
    <section className="grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className={sectionLabel}>Fechas importantes</span>
        {editable && (
          <Button onClick={() => setEditing(null)} size="sm" variant="outline">
            <PlusIcon />
            Añadir
          </Button>
        )}
      </div>
      {people.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Ninguna todavía. Cumpleaños de los niños y fecha prevista de parto:
          las rellena el formulario de reserva (si sus preguntas lo indican) o
          las añades aquí.
        </p>
      ) : (
        <ul className="grid gap-2">
          {people.map((person) => (
            <li
              className="corner-notch flex items-start gap-3 border bg-popover p-3 [--notch:8px]"
              key={person.id}
            >
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-medium text-sm">
                  {person.name}
                  {person.age && (
                    <span className="font-normal text-muted-foreground">
                      {" "}
                      · {person.age}
                    </span>
                  )}
                </span>
                <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.12em]">
                  {relationLabel(person.relation)}
                  {person.birthDate &&
                    (person.relation === "expected"
                      ? ` · fecha prevista ${dayText(person.birthDate)}`
                      : ` · nació el ${dayText(person.birthDate)}`)}
                </span>
                {person.next && (
                  <span className="font-mono text-[10px] text-signal-ink uppercase tracking-[0.12em]">
                    {nextText(person, dayText)}
                  </span>
                )}
              </div>
              {editable && (
                <Button
                  aria-label={`Editar a ${person.name}`}
                  onClick={() => setEditing(person)}
                  size="icon"
                  variant="ghost"
                >
                  <PencilIcon />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <Dialog
        onOpenChange={(open) => !open && setEditing(undefined)}
        open={editing !== undefined}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editing
                ? `Editar a ${editing.name}`
                : "Añadir una fecha importante"}
            </DialogTitle>
            <DialogDescription>
              El nacimiento de un hijo/a, la fecha prevista de parto o el
              cumpleaños de quien se fotografía.
            </DialogDescription>
          </DialogHeader>
          {editing !== undefined && (
            <PersonForm
              clientId={clientId}
              key={editing?.id ?? "new"}
              onDone={() => setEditing(undefined)}
              person={editing}
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
};
