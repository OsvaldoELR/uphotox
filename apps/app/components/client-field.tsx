"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { UserCheckIcon } from "lucide-react";
import {
  type KeyboardEventHandler,
  type Ref,
  useEffect,
  useId,
  useState,
} from "react";
import { searchClients } from "@/app/actions/clients";
import { type ClientMatch, MIN_CLIENT_QUERY } from "@/lib/client-search";

const WAIT_MS = 250;

/**
 * The client of a new session: type a name and choose someone the studio
 * already has (by name, phone or email), or keep typing to create a new one.
 */
export const ClientField = ({
  autoFocus,
  id,
  inputRef,
  name,
  onChange,
  onKeyDown,
  onNameChange,
  placeholder,
  selected,
}: {
  readonly autoFocus?: boolean;
  readonly id?: string;
  readonly inputRef?: Ref<HTMLInputElement>;
  /** What is typed (a new client's name while nobody is chosen). */
  readonly name: string;
  readonly onChange: (client: ClientMatch | null) => void;
  readonly onKeyDown?: KeyboardEventHandler<HTMLInputElement>;
  readonly onNameChange: (name: string) => void;
  readonly placeholder?: string;
  readonly selected: ClientMatch | null;
}) => {
  const listId = useId();
  const [matches, setMatches] = useState<readonly ClientMatch[]>([]);
  const query = selected ? "" : name.trim();

  useEffect(() => {
    if (query.length < MIN_CLIENT_QUERY) {
      setMatches([]);
      return;
    }

    let active = true;
    const timer = window.setTimeout(() => {
      searchClients(query)
        .then((found) => active && setMatches(found))
        .catch(() => active && setMatches([]));
    }, WAIT_MS);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  if (selected) {
    return (
      <div
        className="flex items-center justify-between gap-2 border border-signal-ink/40 bg-signal/10 px-3 py-2"
        data-client-selected={selected.id}
      >
        <span className="flex min-w-0 items-center gap-2">
          <UserCheckIcon
            aria-hidden
            className="size-4 shrink-0 text-signal-ink"
          />
          <span className="grid min-w-0">
            <span className="truncate font-medium text-sm">
              {selected.name}
            </span>
            <span className="truncate text-muted-foreground text-xs">
              {[selected.phone, selected.email].filter(Boolean).join(" · ") ||
                "Cliente del estudio"}
            </span>
          </span>
        </span>
        <Button
          onClick={() => onChange(null)}
          size="sm"
          type="button"
          variant="ghost"
        >
          Cambiar
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-1">
      <Input
        aria-controls={matches.length > 0 ? listId : undefined}
        aria-label="Nombre del cliente"
        autoComplete="off"
        autoFocus={autoFocus}
        id={id}
        maxLength={120}
        name="clientName"
        onChange={(event) => onNameChange(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        ref={inputRef}
        required
        value={name}
      />
      {matches.length > 0 ? (
        <div className="border bg-popover" data-client-matches id={listId}>
          <p className="px-3 pt-2 text-muted-foreground text-xs">
            Ya es cliente. Elígelo, o sigue escribiendo para crear uno nuevo:
          </p>
          <ul className="grid py-1">
            {matches.map((match) => (
              <li key={match.id}>
                <button
                  className="grid w-full px-3 py-1.5 text-left hover:bg-signal/10 focus-visible:bg-signal/10 focus-visible:outline-none"
                  data-client-match={match.id}
                  onClick={() => onChange(match)}
                  type="button"
                >
                  <span className="truncate text-sm">{match.name}</span>
                  <span className="truncate text-muted-foreground text-xs">
                    {[match.phone, match.email].filter(Boolean).join(" · ")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
};
