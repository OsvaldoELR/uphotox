import "server-only";
import { env } from "@/env";

/**
 * Google Gemini, JSON answers only (the same provider as the Editor's
 * analysis steps). Used by «Crear con IA» (Ajustes → Catálogo).
 */

const GEMINI = "https://generativelanguage.googleapis.com/v1beta/models";

/** Fast vision model; follows a JSON schema. */
export const CATALOG_MODEL = "gemini-flash-latest";

const TIMEOUT_MS = 90_000;

export type GeminiPart =
  | { readonly text: string }
  | {
      readonly inlineData: {
        readonly data: string;
        readonly mimeType: string;
      };
    };

export interface GeminiJson {
  readonly inputTokens: number;
  readonly json: unknown;
  readonly outputTokens: number;
}

export const geminiAvailable = () => Boolean(env.GEMINI_API_KEY);

/**
 * One request; the model must answer JSON following `schema`. Throws on a
 * network or API error or a timeout; `json` is null when the answer is
 * not JSON.
 */
export const geminiJson = async ({
  instructions,
  parts,
  schema,
}: {
  readonly instructions: string;
  readonly parts: readonly GeminiPart[];
  readonly schema: unknown;
}): Promise<GeminiJson> => {
  if (!env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY missing");
  }

  const response = await fetch(`${GEMINI}/${CATALOG_MODEL}:generateContent`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": env.GEMINI_API_KEY,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: instructions }] },
      contents: [{ role: "user", parts }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: schema,
        temperature: 0.2,
      },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = (await response.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
    error?: { message?: string };
    usageMetadata?: {
      candidatesTokenCount?: number;
      promptTokenCount?: number;
      thoughtsTokenCount?: number;
    };
  };

  if (!response.ok) {
    throw new Error(
      `${CATALOG_MODEL} ${response.status}: ${body.error?.message}`
    );
  }

  const text = (body.candidates?.[0]?.content?.parts ?? [])
    .map((part) => part.text ?? "")
    .join("");
  const usage = body.usageMetadata ?? {};
  let json: unknown = null;

  // A broken answer still used (and billed) tokens: the caller logs them.
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }

  return {
    json,
    inputTokens: usage.promptTokenCount ?? 0,
    outputTokens:
      (usage.candidatesTokenCount ?? 0) + (usage.thoughtsTokenCount ?? 0),
  };
};
