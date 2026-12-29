import { createClient } from "@repo/database/server";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { userAgent } from "next/server";
import { isCalendarView, toDay, viewRange } from "@/lib/calendar";
import {
  loadAgenda,
  loadAgendaBoards,
  loadAgendaSettings,
  loadSessionTypes,
} from "@/lib/calendar-data";
import { loadTeam } from "@/lib/crm-data";
import { dayKey } from "@/lib/dates";
import { requireModule } from "@/lib/studio";
import { Header } from "../components/header";
import { AgendaView } from "./components/agenda-view";

export const metadata: Metadata = {
  title: "Agenda · Uphotox",
  description: "Las sesiones del estudio en mes, semana y día.",
};

interface AgendaPageProperties {
  readonly searchParams: Promise<{
    dia?: string;
    persona?: string;
    vista?: string;
  }>;
}

/** Agenda: the cards with a session date, plus blocks and events. */
const AgendaPage = async ({ searchParams }: AgendaPageProperties) => {
  const context = await requireModule("calendar", "calendar.view");
  const params = await searchParams;
  const { timeZone } = context.studio;
  const today = dayKey(new Date(), timeZone);
  // A week of seven columns does not fit a phone: it opens on the list.
  const phone =
    userAgent({ headers: await headers() }).device.type === "mobile";
  const fallback = phone ? "lista" : "semana";
  const view = isCalendarView(params.vista) ? params.vista : fallback;
  const day = toDay(params.dia) ?? today;
  const range = viewRange(view, day);
  const supabase = await createClient();
  const settings = await loadAgendaSettings(supabase, context.studio.id);
  const catalog = context.studio.modules.includes("catalog");

  const [items, team, boards, types] = await Promise.all([
    loadAgenda(supabase, {
      from: range.from,
      to: range.to,
      timeZone,
      sessionMinutes: settings.sessionMinutes,
    }),
    loadTeam(supabase),
    context.can("boards.view") ? loadAgendaBoards(supabase) : [],
    catalog ? loadSessionTypes(supabase) : [],
  ]);

  const person =
    params.persona && team.some((member) => member.id === params.persona)
      ? params.persona
      : null;

  return (
    <>
      <Header
        page="Agenda"
        tour="agenda"
        trail={[{ label: "Panel", href: "/" }]}
      />
      <AgendaView
        access={{
          createSessions:
            context.can("cards.create") &&
            context.can("boards.view") &&
            boards.length > 0,
          editCards: context.can("cards.edit"),
          manage: context.can("calendar.manage"),
          onlyAssigned: context.member.onlyAssigned,
          settings: context.can("settings.manage"),
          team: context.can("team.manage"),
        }}
        boards={boards}
        day={day}
        items={items}
        person={person}
        rules={settings.rules}
        sessionMinutes={settings.sessionMinutes}
        sessionTypes={types}
        team={team}
        today={today}
        userId={context.userId}
        view={view}
      />
    </>
  );
};

export default AgendaPage;
