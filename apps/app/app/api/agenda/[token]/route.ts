import { createAdminClient } from "@repo/database/admin";
import { z } from "zod";
import { env } from "@/env";
import { sessionEntry, sessionMinutes } from "@/lib/calendar";
import { addDays, dayKey } from "@/lib/dates";
import { buildCalendar, type IcalEvent } from "@/lib/ical";
import { moduleAvailable } from "@/lib/permissions";

/**
 * A member's private agenda link (GET /api/agenda/<token>.ics), which
 * Google Calendar, Apple Calendar or Outlook read every few hours. Public
 * in proxy.ts: the token is the credential. Read with the service role, so
 * this repeats the rules RLS applies in the app: the studio open with the
 * Agenda on, the member with calendar.view, and only their own sessions
 * when they see only what is assigned to them.
 */

/** How far back and ahead the file goes. */
const PAST_DAYS = 60;
const AHEAD_DAYS = 365;
const MAX_ROWS = 2000;
const ICS_SUFFIX = /\.ics$/i;
const TRAILING_SLASHES = /\/+$/;

type Admin = ReturnType<typeof createAdminClient>;

const notFound = () => new Response("Enlace no válido", { status: 404 });

const FEED_COLUMNS =
  "user_id, studio_id, scope, member:studio_members!calendar_feeds_user_id_studio_id_fkey(role, permissions, only_assigned), studio:studios(name, timezone, modules, suspended_at, billing_status, trial_ends_at, current_period_end, calendar_session_minutes)";

const SESSION_COLUMNS =
  "id, title, session_at, board_id, assigned_to, client:clients(full_name, phone), stage:board_stages!cards_stage_id_board_id_fkey(name), session_type:session_types!cards_session_type_fkey(name, duration_minutes)";

/** The feed behind a token, when its owner may still see the agenda. */
const loadFeed = async (admin: Admin, token: string) => {
  const { data: feed } = await admin
    .from("calendar_feeds")
    .select(FEED_COLUMNS)
    .eq("token", token)
    .maybeSingle();

  const member = feed?.member;
  const studio = feed?.studio;

  if (!(feed && member && studio && moduleAvailable(studio, "calendar"))) {
    return null;
  }

  const owner = member.role === "owner";
  const can = (permission: string) =>
    owner || member.permissions.includes(permission);

  if (!can("calendar.view")) {
    return null;
  }

  return {
    userId: feed.user_id,
    studioId: feed.studio_id,
    studio,
    seesCards: can("boards.view"),
    everyone: feed.scope === "all" && (owner || !member.only_assigned),
  };
};

type Feed = NonNullable<Awaited<ReturnType<typeof loadFeed>>>;

const feedWindow = () => {
  const now = Date.now();
  return {
    now,
    from: new Date(now - PAST_DAYS * 86_400_000).toISOString(),
    to: new Date(now + AHEAD_DAYS * 86_400_000).toISOString(),
  };
};

const sessionEvents = async (
  admin: Admin,
  feed: Feed,
  range: { readonly from: string; readonly to: string }
): Promise<IcalEvent[]> => {
  if (!feed.seesCards) {
    return [];
  }

  let query = admin
    .from("cards")
    .select(SESSION_COLUMNS)
    .eq("studio_id", feed.studioId)
    .gte("session_at", range.from)
    .lt("session_at", range.to)
    .or(`hold_until.is.null,hold_until.gt.${new Date().toISOString()}`)
    .order("session_at")
    .limit(MAX_ROWS);

  if (!feed.everyone) {
    query = query.eq("assigned_to", feed.userId);
  }

  const { data } = await query;
  const timeZone = feed.studio.timezone;
  const appUrl = env.NEXT_PUBLIC_APP_URL.replace(TRAILING_SLASHES, "");

  return (data ?? []).flatMap((card) => {
    if (!card.session_at) {
      return [];
    }

    const entry = sessionEntry(
      {
        id: card.id,
        title: card.title,
        boardId: card.board_id,
        assignedTo: card.assigned_to,
        sessionAt: card.session_at,
        minutes: sessionMinutes(
          card.session_type?.duration_minutes,
          feed.studio.calendar_session_minutes
        ),
      },
      timeZone
    );
    const client = card.client?.full_name;
    const day = dayKey(card.session_at, timeZone);

    return [
      {
        uid: `card-${card.id}@uphotox.com`,
        summary:
          client && client !== card.title
            ? `${card.title} · ${client}`
            : card.title,
        start: entry.start,
        end: entry.end,
        allDay: entry.allDay,
        startDay: day,
        endDay: addDays(day, 1),
        description: [
          card.session_type?.name,
          card.stage?.name ? `Etapa: ${card.stage.name}` : null,
          card.client?.phone ? `Teléfono: ${card.client.phone}` : null,
        ]
          .filter(Boolean)
          .join("\n"),
        url: `${appUrl}/tableros/${card.board_id}?tarjeta=${card.id}`,
      },
    ];
  });
};

const agendaEvents = async (
  admin: Admin,
  feed: Feed,
  range: { readonly from: string; readonly to: string }
): Promise<IcalEvent[]> => {
  let query = admin
    .from("calendar_events")
    .select("id, kind, title, starts_at, ends_at, all_day, member_id, notes")
    .eq("studio_id", feed.studioId)
    .lt("starts_at", range.to)
    .gt("ends_at", range.from)
    .order("starts_at")
    .limit(MAX_ROWS);

  if (!feed.everyone) {
    query = query.or(`member_id.is.null,member_id.eq.${feed.userId}`);
  }

  const { data } = await query;
  const timeZone = feed.studio.timezone;

  return (data ?? []).map((event) => {
    const start = Date.parse(event.starts_at);
    const end = Date.parse(event.ends_at);

    return {
      uid: `agenda-${event.id}@uphotox.com`,
      summary:
        event.kind === "block" ? `Bloqueado: ${event.title}` : event.title,
      start,
      end,
      allDay: event.all_day,
      startDay: dayKey(start, timeZone),
      endDay: dayKey(end, timeZone),
      description: event.notes ?? undefined,
    };
  });
};

export const GET = async (
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) => {
  const token = z
    .uuid()
    .safeParse((await params).token.replace(ICS_SUFFIX, ""));

  if (!token.success) {
    return notFound();
  }

  const admin = createAdminClient();
  const feed = await loadFeed(admin, token.data);

  if (!feed) {
    return notFound();
  }

  const range = feedWindow();
  const [sessions, others] = await Promise.all([
    sessionEvents(admin, feed, range),
    agendaEvents(admin, feed, range),
  ]);

  return new Response(
    buildCalendar({
      name: `${feed.studio.name} · Uphotox`,
      now: range.now,
      timeZone: feed.studio.timezone,
      events: [...sessions, ...others],
    }),
    {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'inline; filename="agenda.ics"',
        "Cache-Control": "private, max-age=900",
      },
    }
  );
};
