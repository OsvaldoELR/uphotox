"use client";

import { Panel } from "@repo/design-system/components/hud/panel";
import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/design-system/components/ui/select";
import { cn } from "@repo/design-system/lib/utils";
import {
  ChevronRightIcon,
  FileUpIcon,
  SearchIcon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { StatusChip } from "@/components/client-status";
import { useTimeZone } from "@/components/time-zone";
import { normalizeText, phoneDigits } from "@/lib/client-import";
import { CLIENT_STATUSES, type ClientStatus, tagCatalog } from "@/lib/crm";
import { startOfDay } from "@/lib/dates";
import { formatShortDate } from "@/lib/session-date";
import { NewClientButton } from "./new-client";
import type { ClientListItem, ClientSession, ClientsAccess } from "./types";

const ALL_TAGS = "__all__";

type SortMode = "upcoming" | "recent" | "name";

const SORTS: { id: SortMode; label: string }[] = [
  { id: "upcoming", label: "Próxima sesión" },
  { id: "recent", label: "Recientes" },
  { id: "name", label: "A–Z" },
];

const NAME_SEPARATORS = /[\s@._-]+/;
const LETTER = /\p{L}/u;

// First letter of each word, skipping symbols: "Ana (ya existía)" → "AY".
const initials = (name: string) =>
  name
    .split(NAME_SEPARATORS)
    .map((part) => LETTER.exec(part)?.[0]?.toUpperCase())
    .filter(Boolean)
    .slice(0, 2)
    .join("");

/** Soonest session from today on, if any. */
const nextSession = (client: ClientListItem, from: number) =>
  client.sessions
    .filter(
      (session) => session.sessionAt && Date.parse(session.sessionAt) >= from
    )
    .sort((a, b) => (a.sessionAt ?? "").localeCompare(b.sessionAt ?? ""))[0];

const searchText = (client: ClientListItem) =>
  normalizeText(
    [
      client.fullName,
      client.email,
      ...client.peopleNames,
      ...client.tags,
      ...client.sessions.map((session) => session.title),
    ].join(" ")
  );

const sortClients = (
  clients: ClientListItem[],
  mode: SortMode,
  from: number
) => {
  if (mode === "name") {
    return [...clients].sort((a, b) =>
      a.fullName.localeCompare(b.fullName, "es")
    );
  }

  if (mode === "recent") {
    return clients;
  }

  // Upcoming first (soonest on top), then everyone else by recency.
  const next = new Map(
    clients.map((client) => [client.id, nextSession(client, from)?.sessionAt])
  );
  return [...clients].sort((a, b) => {
    const aNext = next.get(a.id);
    const bNext = next.get(b.id);

    if (aNext && bNext) {
      return aNext.localeCompare(bNext);
    }

    return Number(Boolean(bNext)) - Number(Boolean(aNext));
  });
};

const SessionSummary = ({
  session,
  upcoming,
}: {
  readonly session: ClientSession | undefined;
  readonly upcoming: boolean;
}) => {
  const timeZone = useTimeZone();
  if (!session) {
    return (
      <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.12em]">
        Sin sesiones
      </span>
    );
  }

  return (
    <>
      <span className="max-w-full truncate text-sm">{session.title}</span>
      <span className="max-w-full truncate font-mono text-[10px] text-muted-foreground uppercase tracking-[0.12em]">
        {session.sessionAt && (
          <span className={cn(upcoming && "font-bold text-foreground")}>
            {formatShortDate(session.sessionAt, timeZone)} ·{" "}
          </span>
        )}
        <span className="text-signal-ink">{session.stageName}</span>
      </span>
    </>
  );
};

interface ClientListProperties {
  readonly access: ClientsAccess;
  readonly clients: ClientListItem[];
}

export const ClientList = ({ access, clients }: ClientListProperties) => {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortMode>("upcoming");
  const [status, setStatus] = useState<ClientStatus | null>(null);
  const [tag, setTag] = useState(ALL_TAGS);
  const timeZone = useTimeZone();
  // Start of today in the studio's zone (same on the server and here).
  const from = useMemo(() => startOfDay(new Date(), timeZone), [timeZone]);

  const indexed = useMemo(
    () =>
      clients.map((client) => ({
        client,
        text: searchText(client),
        digits: phoneDigits(client.phone ?? ""),
      })),
    [clients]
  );

  const visible = useMemo(() => {
    const words = normalizeText(query).split(" ").filter(Boolean);
    const digits = phoneDigits(query);
    const matches = indexed
      .filter(
        (entry) =>
          (!status || entry.client.status === status) &&
          (tag === ALL_TAGS ||
            entry.client.tags.some(
              (name) => name.toLowerCase() === tag.toLowerCase()
            )) &&
          (words.every((word) => entry.text.includes(word)) ||
            (digits.length >= 3 && entry.digits.includes(digits)))
      )
      .map((entry) => entry.client);

    return sortClients(matches, sort, from);
  }, [indexed, query, sort, from, status, tag]);

  const tags = useMemo(
    () => tagCatalog(clients.flatMap((client) => client.tags)),
    [clients]
  );

  const statusCounts = useMemo(() => {
    const counts = new Map<ClientStatus, number>();
    for (const client of clients) {
      counts.set(client.status, (counts.get(client.status) ?? 0) + 1);
    }
    return counts;
  }, [clients]);

  const upcomingCount = useMemo(
    () => clients.filter((client) => nextSession(client, from)).length,
    [clients, from]
  );

  if (clients.length === 0) {
    return (
      <Panel className="flex flex-col items-center gap-3 border-dashed px-6 py-16 text-center">
        <UsersIcon className="size-8 text-signal-ink/60" />
        <p className="font-bold font-mono text-xs uppercase tracking-[0.25em]">
          Todavía no hay clientes
        </p>
        <p className="max-w-sm text-muted-foreground text-sm">
          Añade a quien te escribe pidiendo precios, o importa los clientes que
          ya tienen su sesión agendada y aparecerán en el tablero, en la etapa
          que elijas.
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {access.canManage && <NewClientButton />}
          {access.canImport && (
            <Button asChild variant="outline">
              <Link href="/clientes/importar">
                <FileUpIcon />
                Importar CSV
              </Link>
            </Button>
          )}
        </div>
      </Panel>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1" data-tour="client-search">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Buscar clientes"
            className="pl-9"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Nombre, teléfono, correo, hijo/a o etiqueta…"
            type="search"
            value={query}
          />
        </div>
        {access.crm && tags.length > 0 && (
          <Select onValueChange={setTag} value={tag}>
            <SelectTrigger aria-label="Filtrar por etiqueta" className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_TAGS}>Todas las etiquetas</SelectItem>
              {tags.map((option) => (
                <SelectItem key={option.name} value={option.name}>
                  {option.name} · {option.count}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {access.canImport && (
          <Button asChild data-tour="client-import" variant="outline">
            <Link href="/clientes/importar">
              <FileUpIcon />
              Importar CSV
            </Link>
          </Button>
        )}
        {access.canManage && <NewClientButton />}
      </div>

      <div
        className={cn(
          "flex flex-wrap items-center gap-2",
          !access.crm && "hidden"
        )}
        data-tour="client-status"
      >
        {[
          { id: null, label: "Todos", count: clients.length },
          ...CLIENT_STATUSES.map((option) => ({
            id: option.id,
            label: option.label,
            count: statusCounts.get(option.id) ?? 0,
          })),
        ].map((option) => (
          <button
            aria-pressed={status === option.id}
            className={cn(
              "border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors",
              status === option.id
                ? "border-signal-ink/60 bg-signal/15 text-foreground"
                : "bg-secondary/80 text-muted-foreground hover:text-foreground"
            )}
            key={option.label}
            onClick={() => setStatus(option.id)}
            type="button"
          >
            {option.label} · <span className="tabular">{option.count}</span>
          </button>
        ))}
      </div>

      <div
        className="flex flex-wrap items-center gap-2"
        data-tour="client-sort"
      >
        {SORTS.map((option) => (
          <button
            aria-pressed={sort === option.id}
            className={cn(
              "border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors",
              sort === option.id
                ? "border-signal-ink/60 bg-signal/15 text-foreground"
                : "bg-secondary/80 text-muted-foreground hover:text-foreground"
            )}
            key={option.id}
            onClick={() => setSort(option.id)}
            type="button"
          >
            {option.label}
          </button>
        ))}
        <span
          className="ml-auto font-mono text-[10px] text-muted-foreground uppercase tracking-[0.16em]"
          suppressHydrationWarning
        >
          <span className="tabular font-bold text-signal-ink">
            {String(upcomingCount).padStart(2, "0")}
          </span>{" "}
          con sesión próxima
        </span>
      </div>

      {visible.length > 0 ? (
        <ul className="divide-y border bg-card" data-tour="client-list">
          {visible.map((client) => {
            const upcoming = nextSession(client, from);
            const featured = upcoming ?? client.sessions[0];
            const contact = [client.phone, client.email]
              .filter(Boolean)
              .join(" · ");

            return (
              <li key={client.id}>
                <Link
                  className="flex w-full items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-accent"
                  href={`/clientes/${client.id}`}
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-signal/15 font-bold font-mono text-signal-ink text-xs">
                    {initials(client.fullName)}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate font-medium text-sm">
                        {client.fullName}
                      </span>
                      {access.crm && <StatusChip status={client.status} />}
                    </span>
                    <span className="truncate text-muted-foreground text-xs">
                      {contact || "Sin datos de contacto"}
                    </span>
                    {access.crm && client.tags.length > 0 && (
                      <span className="truncate font-mono text-[10px] text-flare uppercase tracking-[0.12em]">
                        {client.tags.join(" · ")}
                      </span>
                    )}
                    <span className="mt-1 flex min-w-0 flex-col sm:hidden">
                      <SessionSummary
                        session={featured}
                        upcoming={Boolean(upcoming)}
                      />
                    </span>
                  </span>
                  <span className="hidden w-64 min-w-0 shrink-0 flex-col items-end gap-0.5 text-right sm:flex">
                    <SessionSummary
                      session={featured}
                      upcoming={Boolean(upcoming)}
                    />
                  </span>
                  <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <Panel className="px-6 py-10 text-center text-muted-foreground text-sm">
          {query ? `Nadie coincide con «${query}».` : "Nadie con ese filtro."}
        </Panel>
      )}
    </>
  );
};
