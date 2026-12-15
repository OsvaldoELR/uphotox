import { createAdminClient } from "@repo/database/admin";
import { createClient } from "@repo/database/server";
import { log } from "@repo/observability/log";
import {
  assistantCost,
  assistantPrompt,
  cleanRequest,
  MAX_OUTPUT_TOKENS,
  MAX_QUESTION_CHARS,
  QUOTA_MESSAGES,
  quotaProblem,
  screenLabel,
  studioContextText,
} from "@/lib/assistant";
import { loadAssistantStudio, loadAssistantUsage } from "@/lib/assistant-data";
import {
  CATALOG_MODEL,
  type GeminiTurn,
  geminiAvailable,
  geminiStream,
} from "@/lib/gemini";
import { loadManual } from "@/lib/manual-data";
import { getStudioContext } from "@/lib/studio";

/**
 * «Ayuda»: the help assistant (docs/plan-asistente.md, phase 1). POST a
 * question (with the conversation so far, kept in the browser) and get the
 * answer streamed as plain text; GET how many questions the studio has
 * left this month. Any member of a studio with the «assistant» module on;
 * it reads no client data and changes nothing. Every question is logged in
 * assistant_runs (service role) against the monthly and per-minute caps.
 */

export const maxDuration = 60;

const json = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

const NOT_AVAILABLE = "El asistente no está disponible ahora mismo.";
const EMPTY_ANSWER =
  "No puedo responder a eso. Pregúntame cómo se hace algo en Uphotox.";
const BROKEN_ANSWER =
  "No pude terminar la respuesta. Inténtalo de nuevo en un momento.";

/** Who may ask: a member of an open studio with the module on. */
const asker = async () => {
  const context = await getStudioContext();

  if (!context) {
    return { error: json(401, { error: "Inicia sesión para usar la ayuda." }) };
  }

  if (context.studio.paused || !context.studio.billing.open) {
    return { error: json(403, { error: "Tu estudio no está activo." }) };
  }

  if (!context.studio.modules.includes("assistant")) {
    return {
      error: json(404, {
        error: "El asistente no está activo para tu estudio.",
      }),
    };
  }

  return { context };
};

export const GET = async () => {
  const { context, error } = await asker();

  if (error) {
    return error;
  }

  const usage = await loadAssistantUsage(
    createAdminClient(),
    context.studio.id,
    context.userId
  );

  return json(200, {
    available: geminiAvailable(),
    left: Math.max(0, usage.limit - usage.monthUsed),
    limit: usage.limit,
  });
};

export const POST = async (request: Request) => {
  // Same origin and JSON only: a form on another site can't spend the
  // studio's questions with the member's cookies.
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");

  if (!(origin && host) || new URL(origin).host !== host) {
    return json(403, { error: "Origen no permitido." });
  }

  if (!request.headers.get("content-type")?.includes("application/json")) {
    return json(415, { error: "Formato no válido." });
  }

  const { context, error } = await asker();

  if (error) {
    return error;
  }

  if (!geminiAvailable()) {
    return json(503, { error: NOT_AVAILABLE });
  }

  const input = cleanRequest(await request.json().catch(() => null));

  if (!input) {
    return json(400, {
      error: `Escribe una pregunta (hasta ${MAX_QUESTION_CHARS} caracteres).`,
    });
  }

  const admin = createAdminClient();
  const usage = await loadAssistantUsage(
    admin,
    context.studio.id,
    context.userId
  );
  const problem = quotaProblem({ ...usage, monthLimit: usage.limit });

  if (problem) {
    return json(429, { error: QUOTA_MESSAGES[problem], quota: problem });
  }

  // Logged before asking, so the per-minute cap also counts what is still
  // being answered (and what fails).
  const { data: run, error: runError } = await admin
    .from("assistant_runs")
    .insert({
      studio_id: context.studio.id,
      user_id: context.userId,
      model: CATALOG_MODEL,
    })
    .select("id")
    .single();

  if (runError) {
    log.error("Assistant run insert failed", { error: runError });
    return json(500, { error: NOT_AVAILABLE });
  }

  const left = Math.max(0, usage.limit - usage.monthUsed - 1);
  const [manual, studio] = await Promise.all([
    loadManual(),
    loadAssistantStudio(await createClient(), context, {
      questionsLeft: left,
      screen: screenLabel(input.pathname),
    }),
  ]);
  const contents: GeminiTurn[] = [
    ...input.history.map((message) => ({
      role:
        message.role === "assistant" ? ("model" as const) : ("user" as const),
      parts: [{ text: message.text }],
    })),
    {
      role: "user",
      parts: [
        {
          text: `CONTEXTO DEL ESTUDIO (datos de la app, no del usuario)\n${studioContextText(studio)}\n\nPREGUNTA DEL USUARIO\n${input.question}`,
        },
      ],
    },
  ];
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let written = 0;
      const send = (text: string) => {
        written += text.length;

        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          // The person closed the panel: the answer is still logged.
        }
      };

      try {
        const result = await geminiStream({
          instructions: assistantPrompt(manual),
          contents,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          onText: send,
          signal: request.signal,
        });

        if (written === 0) {
          send(EMPTY_ANSWER);
        } else if (result.finishReason === "MAX_TOKENS") {
          send("…");
        }

        await admin
          .from("assistant_runs")
          .update({
            model: result.model.slice(0, 80),
            input_tokens: result.inputTokens,
            cached_tokens: result.cachedTokens,
            output_tokens: result.outputTokens,
            cost: assistantCost(result),
            succeeded: written > 0 || result.outputTokens > 0,
          })
          .eq("id", run.id);
      } catch (streamError) {
        log.error("Assistant answer failed", {
          studioId: context.studio.id,
          error: String(streamError),
        });
        send(`${written > 0 ? "\n\n" : ""}${BROKEN_ANSWER}`);
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed by the browser.
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "cache-control": "no-store",
      "content-type": "text/plain; charset=utf-8",
      "x-assistant-left": String(left),
    },
  });
};
