import { z } from "zod";

// Form tools (Make, Zapier, n8n…) send unmapped fields as "" or null.
const blankToUndefined = (value: unknown) =>
  value === "" || value === null ? undefined : value;

const optionalText = (max: number) =>
  z.preprocess(blankToUndefined, z.string().trim().max(max).optional());

// Names and titles are one line: a line break or other control character
// from a public form must not reach the card, emails or the calendar feed.
const oneLine = (value: string) =>
  value
    // biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are exactly what this removes
    .replace(/[\u0000-\u001f\u007f\s]+/g, " ")
    .trim();

const optionalLine = (max: number) =>
  z.preprocess(
    blankToUndefined,
    z.string().transform(oneLine).pipe(z.string().max(max)).optional()
  );

const answerValue = z.preprocess(
  (value) => (Array.isArray(value) ? value.join(", ") : value),
  z.union([z.string(), z.number(), z.boolean()]).transform(String)
);

/**
 * Body accepted by POST /webhooks/clients/:token. Only `name` is required.
 * `answers` takes either [{ question, answer }] or { "Question": "Answer" }.
 */
export const inboundClientSchema = z.object({
  name: z
    .string({ error: "Falta el nombre del cliente (name)." })
    .transform(oneLine)
    .pipe(z.string().min(1, "Falta el nombre del cliente (name).").max(120)),
  email: z.preprocess(
    blankToUndefined,
    z.email("El correo (email) no es válido.").max(320).optional()
  ),
  phone: optionalLine(40),
  title: optionalLine(120),
  session_at: z.preprocess(
    blankToUndefined,
    z.iso
      .datetime({
        offset: true,
        error:
          "session_at debe ser una fecha ISO 8601, p. ej. 2026-11-02T10:00:00Z.",
      })
      .optional()
  ),
  notes: optionalText(4000),
  answers: z.preprocess(
    blankToUndefined,
    z
      .union([
        z
          .array(
            z.object({
              question: z.string().trim().max(300),
              answer: z.preprocess(blankToUndefined, answerValue.optional()),
            })
          )
          .max(60),
        z.record(
          z.string().max(300),
          z.preprocess(blankToUndefined, answerValue.optional())
        ),
      ])
      .optional()
  ),
  external_id: optionalText(200),
});

export type InboundClient = z.output<typeof inboundClientSchema>;

const toPairs = (answers: InboundClient["answers"]) => {
  if (!answers) {
    return [];
  }

  const pairs = Array.isArray(answers)
    ? answers.map((item) => [item.question, item.answer] as const)
    : Object.entries(answers);

  return pairs.filter(
    (pair): pair is readonly [string, string] =>
      Boolean(pair[0]) && pair[1] !== undefined && pair[1] !== ""
  );
};

/** Card notes: free notes first, then every form answer, one per line. */
export const composeNotes = (payload: InboundClient, receivedAt: Date) => {
  const lines: string[] = [];

  if (payload.notes) {
    lines.push(payload.notes, "");
  }

  const pairs = toPairs(payload.answers);

  if (pairs.length > 0) {
    lines.push("Respuestas del formulario:");
    for (const [question, answer] of pairs) {
      lines.push(`• ${question}: ${answer}`);
    }
    lines.push("");
  }

  lines.push(`Recibido automáticamente el ${receivedAt.toISOString()}.`);

  return lines.join("\n").slice(0, 5000);
};

// Tokens are base64url, 32–64 chars (same rule as the database check).
const TOKEN_PATTERN = /^[\w-]{32,64}$/;

export const isWellFormedToken = (token: string) => TOKEN_PATTERN.test(token);

/** A studios row's subscription columns, as selected. */
export interface StudioBilling {
  readonly billing_status: string;
  readonly current_period_end: string | null;
  readonly trial_ends_at: string | null;
}

/** Days a closed studio's public entry points keep working (as in the app). */
const PUBLIC_GRACE_MS = 7 * 86_400_000;

/**
 * Whether the studio's subscription still lets clients in: the same rule as
 * billingPublicOpen in apps/app/lib/billing.ts (trial or paid period over
 * more than 7 days ago = closed; paying and courtesy studios never close).
 */
export const acceptsClients = (row: StudioBilling, now = Date.now()) => {
  let end: string | null;

  switch (row.billing_status) {
    case "active":
    case "past_due":
    case "comp":
      return true;
    case "trialing":
      end = row.trial_ends_at;
      break;
    case "canceled":
      end = row.current_period_end;
      break;
    default:
      return false;
  }

  const time = end ? new Date(end).getTime() : Number.NaN;
  return time + PUBLIC_GRACE_MS > now;
};
