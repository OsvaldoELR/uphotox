import "server-only";

import type { createAdminClient } from "@repo/database/admin";
import type { createClient } from "@repo/database/server";
import {
  type AgendaBoard,
  type AgendaItem,
  type AgendaSessionType,
  type SlotRules,
  sessionEntry,
  sessionMinutes,
  toBookingDates,
  toWeekHours,
} from "./calendar";
import { addDays, dayStart } from "./dates";

// Agenda data, read as the member: RLS decides which cards they see (all,
// or only theirs with «Solo datos asignados»).

type Supabase =
  | Awaited<ReturnType<typeof createClient>>
  | ReturnType<typeof createAdminClient>;

export interface AgendaSettings {
  readonly rules: SlotRules;
  readonly sessionMinutes: number;
}

/** The studio's hours and booking rules. */
export const loadAgendaSettings = async (
  supabase: Supabase,
  studioId: number
): Promise<AgendaSettings> => {
  const { data } = await supabase
    .from("studios")
    .select(
      "calendar_hours, calendar_session_minutes, calendar_buffer_minutes, calendar_capacity, calendar_min_notice_hours, calendar_max_days"
    )
    .eq("id", studioId)
    .single();

  return {
    sessionMinutes: data?.calendar_session_minutes ?? 60,
    rules: {
      hours: toWeekHours(data?.calendar_hours),
      bufferMinutes: data?.calendar_buffer_minutes ?? 15,
      capacity: data?.calendar_capacity ?? 1,
      minNoticeHours: data?.calendar_min_notice_hours ?? 24,
      maxDays: data?.calendar_max_days ?? 90,
    },
  };
};

const SESSION_COLUMNS =
  "id, title, session_at, session_pending, hold_until, board_id, assigned_to, client:clients(full_name, phone), board:boards(name), stage:board_stages!cards_stage_id_board_id_fkey(name), session_type:session_types!cards_session_type_fkey(name, duration_minutes, booking_dates)";

/** Most entries read for one view (a busy month has a few hundred). */
const MAX_ROWS = 2000;

/**
 * Sessions, blocks and events that touch the days [from, to). Sessions
 * start up to a day before `from`, since a long one may cross midnight.
 */
export const loadAgenda = async (
  supabase: Supabase,
  input: {
    readonly from: string;
    readonly sessionMinutes: number;
    /** With the service role (public booking form): only this studio. */
    readonly studioId?: number;
    readonly timeZone: string;
    readonly to: string;
  }
): Promise<AgendaItem[]> => {
  const { from, to, timeZone } = input;
  const start = new Date(dayStart(from, timeZone)).toISOString();
  const end = new Date(dayStart(to, timeZone)).toISOString();
  const earlier = new Date(dayStart(addDays(from, -1), timeZone)).toISOString();

  let cardQuery = supabase
    .from("cards")
    .select(SESSION_COLUMNS)
    .gte("session_at", earlier)
    .lt("session_at", end)
    // A booking not paid in time is not a session: its time is free.
    .or(`hold_until.is.null,hold_until.gt.${new Date().toISOString()}`)
    .order("session_at")
    .limit(MAX_ROWS);
  let eventQuery = supabase
    .from("calendar_events")
    .select("id, kind, title, starts_at, ends_at, all_day, member_id, notes")
    .lt("starts_at", end)
    .gt("ends_at", start)
    .order("starts_at")
    .limit(MAX_ROWS);

  if (input.studioId !== undefined) {
    cardQuery = cardQuery.eq("studio_id", input.studioId);
    eventQuery = eventQuery.eq("studio_id", input.studioId);
  }

  const [cards, events] = await Promise.all([cardQuery, eventQuery]);

  const sessions: AgendaItem[] = (cards.data ?? []).flatMap((card) => {
    if (!card.session_at) {
      return [];
    }

    return [
      {
        ...sessionEntry(
          {
            id: card.id,
            title: card.title,
            boardId: card.board_id,
            assignedTo: card.assigned_to,
            sessionAt: card.session_at,
            minutes: sessionMinutes(
              card.session_type?.duration_minutes,
              input.sessionMinutes
            ),
          },
          timeZone
        ),
        // Mini sessions go back to back: no buffer after them.
        ...(card.session_type?.booking_dates ? { bufferMinutes: 0 } : {}),
        pending: card.session_pending || Boolean(card.hold_until),
        holdUntil: card.hold_until ?? undefined,
        clientName: card.client?.full_name ?? undefined,
        clientPhone: card.client?.phone ?? undefined,
        boardName: card.board?.name ?? undefined,
        stageName: card.stage?.name ?? undefined,
        typeName: card.session_type?.name ?? undefined,
        href: `/tableros/${card.board_id}?tarjeta=${card.id}`,
      },
    ];
  });

  const others: AgendaItem[] = (events.data ?? []).map((event) => ({
    kind: event.kind === "block" ? "block" : "event",
    id: event.id,
    title: event.title,
    start: Date.parse(event.starts_at),
    end: Date.parse(event.ends_at),
    allDay: event.all_day,
    memberId: event.member_id,
    boardId: null,
    notes: event.notes ?? undefined,
  }));

  return [...sessions, ...others].filter(
    (item) => item.end > Date.parse(start)
  );
};

/** Boards and their stages, for colours and «Nueva sesión». */
export const loadAgendaBoards = async (
  supabase: Supabase
): Promise<AgendaBoard[]> => {
  const { data } = await supabase
    .from("boards")
    .select("id, name, board_stages(id, name, position)")
    .order("created_at")
    .order("id");

  return (data ?? []).map((board) => ({
    id: board.id,
    name: board.name,
    stages: [...(board.board_stages ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((stage) => ({ id: stage.id, name: stage.name })),
  }));
};

/** Active session types with their length, for «Buscar hueco». */
export const loadSessionTypes = async (
  supabase: Supabase
): Promise<AgendaSessionType[]> => {
  const { data } = await supabase
    .from("session_types")
    .select("id, name, duration_minutes, booking_dates")
    .is("archived_at", null)
    .order("position")
    .order("id");

  return (data ?? []).map((type) => ({
    id: type.id,
    name: type.name,
    minutes: type.duration_minutes,
    dates: toBookingDates(type.booking_dates),
  }));
};
