"use client";

import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import { Panel } from "@repo/design-system/components/hud/panel";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { CakeIcon, ListChecksIcon, PlusIcon } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  type TaskContext,
  TaskDialog,
  type TaskDraft,
  TaskList,
  type TaskView,
} from "@/components/tasks";
import { useTimeZone } from "@/components/time-zone";
import {
  type Milestone,
  relationLabel,
  TASK_BUCKETS,
  type TaskBucket,
  taskBucket,
} from "@/lib/crm";
import { formatInZone, zonedTimeToIso } from "@/lib/dates";

export type TaskScope = "mine" | "handed" | "team";

export interface UpcomingDate {
  readonly clientId: number;
  readonly clientName: string;
  /** A baby on the way: the date is the due date. */
  readonly expected: boolean;
  readonly milestone: Milestone;
  readonly personId: number;
  readonly personName: string;
  readonly relation: string;
}

const SCOPES: { id: TaskScope; label: string; href: string }[] = [
  { id: "mine", label: "Míos", href: "/campanas/tareas" },
  {
    id: "handed",
    label: "Encargados a otros",
    href: "/campanas/tareas?ver=encargados",
  },
  { id: "team", label: "Todo el equipo", href: "/campanas/tareas?ver=equipo" },
];

const EMPTY_TEXT: Record<TaskScope, string> = {
  mine: "No tienes nada pendiente. Las automatizaciones crean tareas solas; también puedes crear una a mano.",
  handed: "No has encargado tareas a nadie del equipo.",
  team: "El equipo no tiene tareas pendientes.",
};

const DAY_MONTH: Intl.DateTimeFormatOptions = {
  weekday: "short",
  day: "numeric",
  month: "short",
};

/** «Hoy», «Mañana», «En 12 días». */
const inDaysText = (days: number) => {
  if (days === 0) {
    return "Hoy";
  }

  return days === 1 ? "Mañana" : `En ${days} días`;
};

const UpcomingDates = ({
  onPropose,
  upcoming,
}: {
  readonly onPropose: (date: UpcomingDate) => void;
  readonly upcoming: readonly UpcomingDate[];
}) => {
  const timeZone = useTimeZone();

  return (
    <Panel className="grid gap-4 p-4">
      <div className="flex items-center gap-2">
        <CakeIcon className="size-4 text-signal-ink" />
        <HudLabel align="start">Próximas fechas · 30 días</HudLabel>
      </div>
      {upcoming.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Nadie cumple años ni meses ni nace en los próximos 30 días. Las fechas
          salen de las fechas importantes de cada cliente (en su ficha).
        </p>
      ) : (
        <ul className="grid gap-2">
          {upcoming.map((date) => (
            <li
              className="corner-notch grid gap-1 border bg-popover p-3 [--notch:8px]"
              key={date.personId}
            >
              {date.expected ? (
                <span className="text-sm">
                  <span className="font-medium">{date.personName}</span>:{" "}
                  <span className="font-semibold text-signal-ink">
                    fecha prevista de parto
                  </span>
                </span>
              ) : (
                <span className="text-sm">
                  <span className="font-medium">{date.personName}</span> cumple{" "}
                  <span className="font-semibold text-signal-ink">
                    {date.milestone.label}
                  </span>
                </span>
              )}
              <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.12em]">
                {inDaysText(date.milestone.inDays)} ·{" "}
                {formatInZone(
                  zonedTimeToIso(`${date.milestone.date}T12:00`, timeZone) ??
                    date.milestone.date,
                  timeZone,
                  DAY_MONTH
                )}{" "}
                · {relationLabel(date.relation)} de{" "}
                <Link
                  className="text-signal-ink hover:underline"
                  href={`/clientes/${date.clientId}`}
                >
                  {date.clientName}
                </Link>
              </span>
              <Button
                className="mt-1 justify-self-start"
                onClick={() => onPropose(date)}
                size="sm"
                variant="outline"
              >
                Crear tarea
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
};

interface TasksBoardProperties {
  readonly canSeeTeam: boolean;
  readonly context: TaskContext;
  readonly scope: TaskScope;
  readonly tasks: readonly TaskView[];
  readonly upcoming: readonly UpcomingDate[];
}

export const TasksBoard = ({
  canSeeTeam,
  context,
  scope,
  tasks,
  upcoming,
}: TasksBoardProperties) => {
  const timeZone = useTimeZone();
  const [creating, setCreating] = useState<TaskDraft | null>(null);
  const now = Date.parse(context.now);

  const groups = useMemo(() => {
    const byBucket = new Map<TaskBucket, TaskView[]>();

    for (const task of tasks) {
      const bucket = taskBucket(task, now, timeZone);
      byBucket.set(bucket, [...(byBucket.get(bucket) ?? []), task]);
    }

    return TASK_BUCKETS.map((bucket) => ({
      ...bucket,
      tasks: byBucket.get(bucket.id) ?? [],
    })).filter((group) => group.tasks.length > 0);
  }, [tasks, now, timeZone]);

  const pending = tasks.filter((task) => !task.doneAt).length;
  const showUpcoming = context.clients !== undefined;

  return (
    <div className="flex flex-1 flex-col gap-6 px-4 pt-4 pb-12 md:px-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <HudLabel align="start">
            Tareas · {String(pending).padStart(2, "0")} pendientes
          </HudLabel>
          <p className="max-w-prose text-muted-foreground text-sm">
            Llamadas, mensajes y recordatorios con fecha y responsable. Las
            crean tus automatizaciones (o tú a mano); al marcarlas como hechas
            quedan en la ficha del cliente.
          </p>
        </div>
        <Button data-tour="tasks-new" onClick={() => setCreating({})}>
          <PlusIcon />
          Nueva tarea
        </Button>
      </div>

      <div
        className="flex flex-wrap items-center gap-2"
        data-tour="tasks-scope"
      >
        {SCOPES.filter((option) => option.id !== "team" || canSeeTeam).map(
          (option) => (
            <Link
              aria-current={scope === option.id ? "page" : undefined}
              className={cn(
                "border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors",
                scope === option.id
                  ? "border-signal-ink/60 bg-signal/15 text-foreground"
                  : "bg-secondary/80 text-muted-foreground hover:text-foreground"
              )}
              href={option.href}
              key={option.id}
            >
              {option.label}
            </Link>
          )
        )}
      </div>

      <div
        className={cn(
          "grid items-start gap-6",
          showUpcoming && "lg:grid-cols-[minmax(0,1fr)_20rem]"
        )}
      >
        <div className="grid gap-6" data-tour="tasks-groups">
          {groups.length === 0 ? (
            <Panel className="flex flex-col items-center gap-3 border-dashed px-6 py-14 text-center">
              <ListChecksIcon className="size-8 text-signal-ink/60" />
              <p className="max-w-sm text-muted-foreground text-sm">
                {EMPTY_TEXT[scope]}
              </p>
            </Panel>
          ) : (
            groups.map((group) => (
              <section className="grid gap-2" key={group.id}>
                <span
                  className={cn(
                    "font-mono text-[10px] uppercase tracking-[0.3em]",
                    group.id === "overdue"
                      ? "text-destructive"
                      : "text-signal-ink"
                  )}
                >
                  {group.label} · {String(group.tasks.length).padStart(2, "0")}
                  {group.id === "done" && " · últimos 7 días"}
                </span>
                <TaskList context={context} tasks={group.tasks} />
              </section>
            ))
          )}
        </div>
        {showUpcoming && (
          <UpcomingDates
            onPropose={(date) =>
              setCreating({
                clientId: date.clientId,
                title: date.expected
                  ? `Proponer sesión newborn: ${date.personName} nace pronto`
                  : `Proponer sesión: ${date.personName} cumple ${date.milestone.label}`,
              })
            }
            upcoming={upcoming}
          />
        )}
      </div>

      <TaskDialog
        context={context}
        draft={creating ?? undefined}
        onOpenChange={(open) => !open && setCreating(null)}
        open={creating !== null}
        task={null}
      />
    </div>
  );
};
