"use client";

import { Panel } from "@repo/design-system/components/hud/panel";
import { Button } from "@repo/design-system/components/ui/button";
import { PlusIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { resubscribeClient } from "@/app/actions/campaigns";
import { StatusChip } from "@/components/client-status";
import {
  type TaskContext,
  TaskDialog,
  TaskList,
  type TaskView,
} from "@/components/tasks";
import { useTimeZone } from "@/components/time-zone";
import type { TeamMember, TimelineEntry } from "@/lib/crm-data";
import { formatInZone } from "@/lib/dates";
import { ClientDetails, ContactLinks, Sessions } from "./client-details";
import { ClientPayments } from "./client-payments";
import { ImportantDates } from "./important-dates";
import { TagsEditor } from "./tags-editor";
import { Timeline } from "./timeline";
import type { RecordAccess, RecordClient } from "./types";

const sectionLabel =
  "font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]";

const SINCE: Intl.DateTimeFormatOptions = { month: "long", year: "numeric" };

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const ClientTasks = ({
  context,
  tasks,
}: {
  readonly context: TaskContext;
  readonly tasks: readonly TaskView[];
}) => {
  const [creating, setCreating] = useState(false);
  const open = tasks.filter((task) => !task.doneAt);

  return (
    <section className="grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className={sectionLabel}>
          Tareas · {String(open.length).padStart(2, "0")}
        </span>
        <Button onClick={() => setCreating(true)} size="sm" variant="outline">
          <PlusIcon />
          Nuevo
        </Button>
      </div>
      {open.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Nada pendiente con este cliente. Las tareas hechas quedan en el
          historial.
        </p>
      ) : (
        <TaskList context={context} hideClient tasks={open} />
      )}
      <TaskDialog
        context={context}
        onOpenChange={setCreating}
        open={creating}
        task={null}
      />
    </section>
  );
};

const Unsubscribed = ({
  canManage,
  clientId,
}: {
  readonly canManage: boolean;
  readonly clientId: number;
}) => {
  const [pending, startTransition] = useTransition();

  const resubscribe = () => {
    startTransition(async () => {
      const result = await resubscribeClient(clientId);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success("Volverá a recibir campañas");
    });
  };

  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border border-flare/40 bg-flare/10 px-3 py-2 text-sm">
      Se dio de baja de las campañas: no le llegan promociones (los avisos de
      sus sesiones, sí).
      {canManage && (
        <button
          className="text-signal-ink text-xs underline disabled:opacity-50"
          disabled={pending}
          onClick={resubscribe}
          title="Solo si el cliente te lo pidió"
          type="button"
        >
          Me pidió volver a recibirlas
        </button>
      )}
    </p>
  );
};

interface ClientRecordProperties {
  readonly access: RecordAccess;
  readonly client: RecordClient;
  readonly now: string;
  readonly tagSuggestions: readonly string[];
  readonly tasks: readonly TaskView[];
  readonly team: readonly TeamMember[];
  readonly timeline: readonly TimelineEntry[];
}

export const ClientRecord = ({
  access,
  client,
  now,
  tagSuggestions,
  tasks,
  team,
  timeline,
}: ClientRecordProperties) => {
  const timeZone = useTimeZone();
  const sessionCount = client.sessions.length;
  const taskContext: TaskContext = {
    now,
    team,
    userId: access.userId,
    fixedClient: { id: client.id, name: client.fullName },
    cards: client.sessions.map((session) => ({
      id: session.id,
      title: session.title,
    })),
  };

  return (
    <div className="flex flex-1 flex-col gap-6 px-4 pt-4 pb-12 md:px-10">
      <Panel className="grid gap-4 p-5" data-tour="client-header">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="grid gap-2">
            <h1 className="font-black font-mono text-2xl uppercase leading-tight tracking-[-0.01em] md:text-3xl">
              {client.fullName}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-muted-foreground uppercase tracking-[0.14em]">
              {access.crm && <StatusChip status={client.status} />}
              <span>
                Desde {formatInZone(client.createdAt, timeZone, SINCE)}
              </span>
              <span>
                {sessionCount} {sessionCount === 1 ? "sesión" : "sesiones"}
              </span>
              {access.crm && client.value > 0 && (
                <span title="Paquetes y extras de sus tarjetas, a los precios actuales de Ofertas">
                  <span className="tabular font-bold text-foreground">
                    {money.format(client.value)}
                  </span>{" "}
                  en sesiones
                </span>
              )}
            </div>
          </div>
          <ContactLinks client={client} />
        </div>
        {access.marketing && client.unsubscribedAt && (
          <Unsubscribed canManage={access.canManage} clientId={client.id} />
        )}
        {access.crm && (
          <div data-tour="client-tags">
            <TagsEditor
              clientId={client.id}
              editable={access.canManage}
              suggestions={tagSuggestions}
              tags={client.tags}
            />
          </div>
        )}
      </Panel>

      {access.crm || access.marketing ? (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="grid gap-8">
            {access.marketing && (
              <div data-tour="client-tasks">
                <ClientTasks context={taskContext} tasks={tasks} />
              </div>
            )}
            {access.crm && (
              <div data-tour="client-timeline">
                <Timeline
                  canManage={access.canManage}
                  clientId={client.id}
                  entries={timeline}
                  userId={access.userId}
                />
              </div>
            )}
          </div>
          <div className="grid gap-8">
            {access.crm && (
              <div data-tour="client-dates">
                <ImportantDates
                  clientId={client.id}
                  editable={access.canManage}
                  people={client.people}
                />
              </div>
            )}
            <div data-tour="client-sessions">
              <Sessions client={client} />
            </div>
            {client.payments && <ClientPayments payments={client.payments} />}
            <div data-tour="client-details">
              <ClientDetails access={access} client={client} />
            </div>
          </div>
        </div>
      ) : (
        // Without the CRM: the client's data and sessions, as before v0.24.
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <div data-tour="client-sessions">
            <Sessions client={client} />
          </div>
          <div data-tour="client-details">
            <ClientDetails access={access} client={client} />
          </div>
          {client.payments && <ClientPayments payments={client.payments} />}
        </div>
      )}
    </div>
  );
};
