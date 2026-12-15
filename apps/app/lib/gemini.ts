import "server-only";
import { env } from "@/env";

/**
 * Google Gemini (the same provider as the Editor's analysis steps). JSON
 * answers for «Crear con IA» (Ajustes → Ofertas); streamed text for the help
 * assistant («Ayuda», lib/assistant.ts).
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

const LINE_BREAK = /\r?\n/;

export interface GeminiTurn {
  readonly parts: readonly { readonly text: string }[];
  readonly role: "model" | "user";
}

export interface GeminiStreamResult {
  /** Part of the input read from Gemini's implicit cache. */
  readonly cachedTokens: number;
  readonly finishReason: string | null;
  readonly inputTokens: number;
  /** The model that answered (the alias resolves to a version). */
  readonly model: string;
  readonly outputTokens: number;
}

/**
 * A text answer streamed piece by piece to `onText`. `instructions` go first
 * and must stay identical between requests: Gemini caches a repeated prefix
 * by itself and bills it at the cached rate. Throws on a network or API
 * error or a timeout (the usage so far is lost then).
 */
export const geminiStream = async ({
  contents,
  instructions,
  maxOutputTokens,
  onText,
  signal,
}: {
  readonly contents: readonly GeminiTurn[];
  readonly instructions: string;
  readonly maxOutputTokens: number;
  readonly onText: (text: string) => void;
  readonly signal?: AbortSignal;
}): Promise<GeminiStreamResult> => {
  if (!env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY missing");
  }

  // The browser tests point it at a fake Gemini (tools/pruebas-navegador).
  const base = env.GEMINI_ASSISTANT_URL ?? GEMINI;
  const response = await fetch(
    `${base}/${CATALOG_MODEL}:streamGenerateContent?alt=sse`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instructions }] },
        contents,
        generationConfig: {
          maxOutputTokens,
          temperature: 0.3,
          thinkingConfig: { thinkingLevel: "low" },
        },
      }),
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)])
        : AbortSignal.timeout(TIMEOUT_MS),
    }
  );

  if (!(response.ok && response.body)) {
    const body = (await response.json().catch(() => null)) as {
      error?: { message?: string };
    } | null;
    throw new Error(
      `${CATALOG_MODEL} ${response.status}: ${body?.error?.message}`
    );
  }

  let usage: {
    cachedContentTokenCount?: number;
    candidatesTokenCount?: number;
    promptTokenCount?: number;
    thoughtsTokenCount?: number;
  } = {};
  let model: string = CATALOG_MODEL;
  let finishReason: string | null = null;
  let buffer = "";
  const decoder = new TextDecoder();

  const handle = (line: string) => {
    if (!line.startsWith("data:")) {
      return;
    }

    let chunk: {
      candidates?: {
        content?: { parts?: { text?: string; thought?: boolean }[] };
        finishReason?: string;
      }[];
      modelVersion?: string;
      usageMetadata?: typeof usage;
    };

    try {
      chunk = JSON.parse(line.slice(5));
    } catch {
      return;
    }

    const candidate = chunk.candidates?.[0];
    const text = (candidate?.content?.parts ?? [])
      .filter((part) => !part.thought)
      .map((part) => part.text ?? "")
      .join("");

    if (text) {
      onText(text);
    }

    finishReason = candidate?.finishReason ?? finishReason;
    model = chunk.modelVersion ?? model;
    usage = chunk.usageMetadata ?? usage;
  };

  for await (const piece of response.body as unknown as AsyncIterable<Uint8Array>) {
    buffer += decoder.decode(piece, { stream: true });
    const lines = buffer.split(LINE_BREAK);
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      handle(line);
    }
  }

  handle(buffer);

  return {
    model,
    finishReason,
    inputTokens: usage.promptTokenCount ?? 0,
    cachedTokens: usage.cachedContentTokenCount ?? 0,
    outputTokens:
      (usage.candidatesTokenCount ?? 0) + (usage.thoughtsTokenCount ?? 0),
  };
};
