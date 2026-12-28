// Finding a client the studio already has while typing a new session's
// client (agenda and boards). The database narrows with a loose pattern and
// these rules decide, so «gomez» finds «Gómez» and «3055550199» finds
// «+1 (305) 555-0199».

export interface ClientMatch {
  readonly email: string | null;
  readonly id: number;
  readonly name: string;
  readonly phone: string | null;
}

/** Shorter than this, everything would match. */
export const MIN_CLIENT_QUERY = 2;
export const MAX_CLIENT_MATCHES = 6;
const MIN_PHONE_DIGITS = 4;

const MARKS = /\p{M}/gu;
const NOT_DIGIT = /\D/g;
const PHONE_LIKE = /^[\d\s()+.-]+$/;
const LIKE_SPECIAL = /[\\%_]/g;
const ACCENTABLE = /[aeiouncAEIOUNC]|[^\p{ASCII}]/gu;

export const plainText = (value: string) =>
  value.normalize("NFD").replace(MARKS, "").toLowerCase().trim();

/** The digits typed, when what was typed is a phone. */
export const phoneQuery = (query: string) => {
  const digits = query.replace(NOT_DIGIT, "");
  return PHONE_LIKE.test(query.trim()) && digits.length >= MIN_PHONE_DIGITS
    ? digits
    : null;
};

/** An ilike pattern that ignores accents: letters that may carry one match any. */
export const loosePattern = (query: string) =>
  `%${query
    .trim()
    .normalize("NFC")
    .replace(LIKE_SPECIAL, "\\$&")
    .replace(ACCENTABLE, "_")}%`;

/** The same for a phone stored with spaces, dashes or parentheses. */
export const phonePattern = (digits: string) => `%${[...digits].join("%")}%`;

/** Whether a client is what was typed (name, email or phone). */
export const matchesClient = (client: ClientMatch, query: string) => {
  const digits = phoneQuery(query);

  if (digits) {
    return (client.phone ?? "").replace(NOT_DIGIT, "").includes(digits);
  }

  const text = plainText(query);
  return (
    plainText(client.name).includes(text) ||
    (client.email ?? "").toLowerCase().includes(text)
  );
};

/** Names that start with it first, then alphabetical; without repeats. */
export const rankClients = (clients: readonly ClientMatch[], query: string) => {
  const text = plainText(query);
  const unique = new Map(clients.map((client) => [client.id, client]));
  const starts = (client: ClientMatch) =>
    plainText(client.name).startsWith(text) ? 0 : 1;

  return [...unique.values()]
    .filter((client) => matchesClient(client, query))
    .sort((a, b) => starts(a) - starts(b) || a.name.localeCompare(b.name, "es"))
    .slice(0, MAX_CLIENT_MATCHES);
};
