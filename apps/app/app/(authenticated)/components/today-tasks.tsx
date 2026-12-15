"use client";

import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import { Button } from "@repo/design-system/components/ui/button";
import Link from "next/link";
import { type TaskContext, TaskList, type TaskView } from "@/components/tasks";

/**
 * Panel: the member's open tasks due today or overdue (Marketing → Tareas),
 * most of them made by the studio's automations.
 */
export const TodayTasks = ({
  context,
  tasks,
}: {
  readonly context: TaskContext;
  readonly tasks: readonly TaskView[];
}) => (
  <section
    className="flex flex-col gap-4"
    data-today-tasks
    data-tour="today-tasks"
  >
    <div className="flex items-center gap-4">
      <HudLabel align="start" className="flex-1">
        Tus tareas de hoy · {String(tasks.length).padStart(2, "0")}
      </HudLabel>
      <Button asChild size="sm" variant="outline">
        <Link href="/campanas/tareas">Ver todas</Link>
      </Button>
    </div>
    {tasks.length === 0 ? (
      <p className="text-muted-foreground text-sm">Nada pendiente para hoy.</p>
    ) : (
      <TaskList context={context} tasks={tasks} />
    )}
  </section>
);
