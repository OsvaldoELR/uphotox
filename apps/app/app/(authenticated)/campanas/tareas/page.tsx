import { createClient } from "@repo/database/server";
import type { Metadata } from "next";
import { upcomingMilestones } from "@/lib/crm";
import {
  loadDatedFamily,
  loadTasks,
  loadTeam,
  type TaskItem,
} from "@/lib/crm-data";
import { dayKey } from "@/lib/dates";
import { requireModule } from "@/lib/studio";
import { Header } from "../../components/header";
import { MarketingTabs } from "../components/marketing-tabs";
import { type TaskScope, TasksBoard, type UpcomingDate } from "./tasks-board";

export const metadata: Metadata = {
  title: "Tareas · Marketing · Uphotox",
  description: "Lo que hay que hacer hoy: llamadas, mensajes y recordatorios.",
};

const DAY_MS = 86_400_000;
/** Done tasks stay visible this long. */
const DONE_DAYS = 7;
/** How far ahead birthdays and baby milestones are shown. */
const UPCOMING_DAYS = 30;

interface TasksPageProperties {
  readonly searchParams: Promise<{ ver?: string }>;
}

/** Marketing → Tareas: every member's list (the team's with tasks.manage). */
const TasksPage = async ({ searchParams }: TasksPageProperties) => {
  const context = await requireModule("campaigns");
  const { ver } = await searchParams;
  const canSeeTeam = context.can("tasks.manage");
  const canSeeClients =
    context.can("clients.view") || context.can("boards.view");
  let scope: TaskScope = "mine";

  if (ver === "encargados") {
    scope = "handed";
  } else if (ver === "equipo" && canSeeTeam) {
    scope = "team";
  }

  const supabase = await createClient();
  const now = new Date();
  const doneSince = new Date(now.getTime() - DONE_DAYS * DAY_MS).toISOString();

  const [tasks, team, family, clients] = await Promise.all([
    loadTasks(supabase, {
      doneSince,
      assignedTo: scope === "mine" ? context.userId : undefined,
      handedBy: scope === "handed" ? context.userId : undefined,
    }),
    loadTeam(supabase),
    canSeeClients ? loadDatedFamily(supabase) : Promise.resolve([]),
    canSeeClients
      ? supabase
          .from("clients")
          .select("id, full_name")
          .order("full_name")
          .limit(1000)
      : Promise.resolve({ data: [] }),
  ]);

  const today = dayKey(now, context.studio.timeZone);
  const upcoming: UpcomingDate[] = upcomingMilestones(
    family,
    today,
    UPCOMING_DAYS
  ).map(({ person, milestone, expected }) => ({
    expected,
    personId: person.id,
    personName: person.name,
    relation: person.relation,
    clientId: person.clientId,
    clientName: person.clientName,
    milestone,
  }));

  const toView = (task: TaskItem) => ({
    id: task.id,
    title: task.title,
    notes: task.notes,
    dueAt: task.dueAt,
    doneAt: task.doneAt,
    assignedTo: task.assignedTo,
    client: task.client,
    card: task.card,
  });

  return (
    <>
      <Header
        page="Tareas"
        tour="tareas"
        trail={[
          { label: "Panel", href: "/" },
          ...(context.can("campaigns.manage")
            ? [{ label: "Marketing", href: "/campanas" }]
            : []),
        ]}
      />
      <MarketingTabs canManage={context.can("campaigns.manage")} />
      <TasksBoard
        canSeeTeam={canSeeTeam}
        context={{
          now: now.toISOString(),
          team,
          userId: context.userId,
          clients: canSeeClients
            ? (clients.data ?? []).map((client) => ({
                id: client.id,
                name: client.full_name,
              }))
            : undefined,
        }}
        scope={scope}
        tasks={tasks.map(toView)}
        upcoming={upcoming}
      />
    </>
  );
};

export default TasksPage;
