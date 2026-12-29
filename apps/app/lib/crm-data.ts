import "server-only";

import type { createClient } from "@repo/database/server";
import {
  CARD_EVENT_COLUMNS,
  type CardHistoryEntry,
  toCardHistoryEntry,
} from "./card-history";
import { compareTasks } from "./crm";
import { dayKey, zonedTimeToIso } from "./dates";

// Data of the CRM pages, read as the member (RLS decides what they see).

type Supabase = Awaited<ReturnType<typeof createClient>>;

export interface TeamMember {
  readonly id: string;
  readonly name: string;
  readonly role: string;
}

export const loadTeam = async (supabase: Supabase): Promise<TeamMember[]> => {
  const { data } = await supabase
    .from("studio_members")
    .select("user_id, role, profiles(full_name, email)");

  return (data ?? [])
    .map((member) => ({
      id: member.user_id,
      name:
        member.profiles?.full_name ?? member.profiles?.email ?? "Sin nombre",
      role: member.role,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
};

export interface TaskItem {
  readonly assignedTo: string | null;
  readonly card: {
    readonly boardId: number;
    readonly id: number;
    readonly title: string;
  } | null;
  readonly client: { readonly id: number; readonly name: string } | null;
  readonly createdBy: string | null;
  readonly doneAt: string | null;
  readonly doneBy: string | null;
  readonly dueAt: string | null;
  readonly id: number;
  readonly notes: string | null;
  readonly title: string;
}

const TASK_COLUMNS =
  "id, title, notes, due_at, done_at, done_by, assigned_to, created_by, client:clients!tasks_client_id_studio_id_fkey(id, full_name), card:cards!tasks_card_id_studio_id_fkey(id, title, board_id)";

interface TaskFilter {
  /** Only this member's (assigned to them). */
  readonly assignedTo?: string;
  readonly clientId?: number;
  /** Done tasks are included when done after this instant. */
  readonly doneSince?: string;
  /** Only the ones this member handed to someone else (or left unassigned). */
  readonly handedBy?: string;
}

/** Open tasks plus the ones done since `doneSince`, in «Hoy» order. */
export const loadTasks = async (
  supabase: Supabase,
  filter: TaskFilter
): Promise<TaskItem[]> => {
  let query = supabase.from("tasks").select(TASK_COLUMNS).limit(500);

  if (filter.clientId) {
    query = query.eq("client_id", filter.clientId);
  }

  if (filter.assignedTo) {
    query = query.eq("assigned_to", filter.assignedTo);
  }

  if (filter.handedBy) {
    query = query.eq("created_by", filter.handedBy);
  }

  query = filter.doneSince
    ? query.or(`done_at.is.null,done_at.gte.${filter.doneSince}`)
    : query.is("done_at", null);

  const { data } = await query;

  return (data ?? [])
    .filter((task) => !filter.handedBy || task.assigned_to !== filter.handedBy)
    .map((task) => ({
      id: task.id,
      title: task.title,
      notes: task.notes,
      dueAt: task.due_at,
      doneAt: task.done_at,
      doneBy: task.done_by,
      assignedTo: task.assigned_to,
      createdBy: task.created_by,
      client: task.client
        ? { id: task.client.id, name: task.client.full_name }
        : null,
      card: task.card
        ? {
            id: task.card.id,
            title: task.card.title,
            boardId: task.card.board_id,
          }
        : null,
    }))
    .sort(compareTasks);
};

/** First instant of tomorrow in the studio's zone. */
export const startOfTomorrow = (now: Date, timeZone: string) => {
  const [year, month, day] = dayKey(now, timeZone).split("-").map(Number) as [
    number,
    number,
    number,
  ];
  const next = new Date(Date.UTC(year, month - 1, day + 1))
    .toISOString()
    .slice(0, 10);
  return zonedTimeToIso(`${next}T00:00`, timeZone) ?? now.toISOString();
};

/** The member's open tasks due today or earlier (sidebar badge). */
export const countDueTasks = async (
  supabase: Supabase,
  userId: string,
  timeZone: string
) => {
  const { count } = await supabase
    .from("tasks")
    .select("id", { count: "exact", head: true })
    .eq("assigned_to", userId)
    .is("done_at", null)
    .lt("due_at", startOfTomorrow(new Date(), timeZone));

  return count ?? 0;
};

export interface FamilyMember {
  readonly birthDate: string | null;
  readonly clientId: number;
  readonly clientName: string;
  readonly id: number;
  readonly name: string;
  readonly relation: string;
}

/** Everyone with a birth date, with their client (for upcoming dates). */
export const loadDatedFamily = async (
  supabase: Supabase
): Promise<FamilyMember[]> => {
  const { data } = await supabase
    .from("client_people")
    .select(
      "id, name, relation, birth_date, client:clients!client_people_client_id_studio_id_fkey(id, full_name)"
    )
    .not("birth_date", "is", null)
    .limit(1000);

  return (data ?? []).flatMap((person) =>
    person.client
      ? [
          {
            id: person.id,
            name: person.name,
            relation: person.relation,
            birthDate: person.birth_date,
            clientId: person.client.id,
            clientName: person.client.full_name,
          },
        ]
      : []
  );
};

// --- Client timeline ---------------------------------------------------------

export type TimelineEntry =
  | {
      readonly at: string;
      readonly authorId: string | null;
      readonly authorName: string | null;
      readonly body: string;
      readonly id: number;
      readonly kind: string;
      readonly type: "activity";
    }
  | {
      readonly at: string;
      readonly card: {
        readonly boardId: number;
        readonly id: number;
        readonly title: string;
      };
      readonly event: CardHistoryEntry;
      readonly type: "card";
    }
  | {
      readonly at: string;
      readonly by: string | null;
      readonly id: number;
      readonly title: string;
      readonly type: "task";
    }
  | {
      readonly at: string;
      readonly id: number;
      readonly subject: string | null;
      readonly type: "campaign";
    }
  | { readonly at: string; readonly type: "created" };

/**
 * The client's timeline, newest first: what the team wrote, the history of
 * their cards (created, moved, emails, gallery) and finished follow-ups.
 */
export const loadTimeline = async (
  supabase: Supabase,
  client: {
    readonly cards: readonly {
      readonly boardId: number;
      readonly id: number;
      readonly title: string;
    }[];
    readonly createdAt: string;
    readonly id: number;
  },
  doneTasks: readonly TaskItem[],
  team: readonly TeamMember[]
): Promise<TimelineEntry[]> => {
  const cardIds = client.cards.map((card) => card.id);
  const [activities, events, campaigns] = await Promise.all([
    supabase
      .from("client_activities")
      .select(
        "id, kind, body, occurred_at, author_id, author:profiles!client_activities_author_id_fkey(full_name, email)"
      )
      .eq("client_id", client.id)
      .order("occurred_at", { ascending: false })
      .limit(200),
    cardIds.length
      ? supabase
          .from("card_events")
          .select(CARD_EVENT_COLUMNS)
          .in("card_id", cardIds)
          .order("id", { ascending: false })
          .limit(300)
      : Promise.resolve({ data: [] }),
    supabase
      .from("email_campaign_sends")
      .select("id, subject, sent_at")
      .eq("client_id", client.id)
      .eq("status", "sent")
      .order("id", { ascending: false })
      .limit(100),
  ]);
  const cards = new Map(client.cards.map((card) => [card.id, card]));
  const memberName = (id: string | null) =>
    team.find((member) => member.id === id)?.name ?? null;

  const entries: TimelineEntry[] = [
    ...(activities.data ?? []).map((activity) => ({
      type: "activity" as const,
      id: activity.id,
      at: activity.occurred_at,
      kind: activity.kind,
      body: activity.body,
      authorId: activity.author_id,
      authorName: activity.author?.full_name ?? activity.author?.email ?? null,
    })),
    ...(events.data ?? []).flatMap((event) => {
      const card = cards.get(event.card_id);
      return card
        ? [
            {
              type: "card" as const,
              at: event.created_at,
              event: toCardHistoryEntry(event),
              card: { boardId: card.boardId, id: card.id, title: card.title },
            },
          ]
        : [];
    }),
    ...doneTasks.flatMap((task) =>
      task.doneAt
        ? [
            {
              type: "task" as const,
              id: task.id,
              at: task.doneAt,
              title: task.title,
              by: memberName(task.doneBy),
            },
          ]
        : []
    ),
    ...(campaigns.data ?? []).flatMap((send) =>
      send.sent_at
        ? [
            {
              type: "campaign" as const,
              id: send.id,
              at: send.sent_at,
              subject: send.subject,
            },
          ]
        : []
    ),
    { type: "created", at: client.createdAt },
  ];

  return entries.sort((a, b) => b.at.localeCompare(a.at));
};
