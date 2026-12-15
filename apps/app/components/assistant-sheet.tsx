"use client";

import { Button } from "@repo/design-system/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@repo/design-system/components/ui/sheet";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { cn } from "@repo/design-system/lib/utils";
import {
  ArrowRightIcon,
  BookOpenIcon,
  LifeBuoyIcon,
  RotateCcwIcon,
  SendIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { MarkdownText } from "@/components/markdown-text";
import { appLink, MAX_QUESTION_CHARS, suggestionsFor } from "@/lib/assistant";
import { markdownLinks } from "@/lib/mini-markdown";

interface Message {
  /** Shown but never sent back (an error, a refusal of the caps). */
  readonly failed?: boolean;
  readonly role: "assistant" | "user";
  readonly text: string;
}

interface AssistantSheetProperties {
  readonly modules: readonly string[];
  readonly onOpenChange: (open: boolean) => void;
  readonly open: boolean;
  /** Per person: the conversation stays in this browser only. */
  readonly storageKey: string;
  readonly supportEmail: string;
}

const KEPT_MESSAGES = 30;

const readStored = (key: string): Message[] => {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? "[]") as unknown;
    return Array.isArray(stored)
      ? stored
          .filter(
            (item): item is Message =>
              typeof item?.text === "string" &&
              (item.role === "user" || item.role === "assistant")
          )
          .slice(-KEPT_MESSAGES)
      : [];
  } catch {
    return [];
  }
};

/** The answer's screens, once each, as «Llévame ahí» buttons. */
const answerLinks = (text: string, modules: readonly string[]) => {
  const seen = new Set<string>();

  return markdownLinks(text).flatMap(({ href }) => {
    const link = appLink(href, modules);

    if (!link || seen.has(link.href)) {
      return [];
    }

    seen.add(link.href);
    return [link];
  });
};

/**
 * One question to /api/assistant: the answer is written as it arrives
 * (`write`); a refusal or a failure is written as a failed message.
 * Returns the questions left this month when the server said.
 */
const askAssistant = async (
  body: {
    readonly history: readonly Pick<Message, "role" | "text">[];
    readonly pathname: string;
    readonly question: string;
  },
  write: (text: string, failed?: boolean) => void
): Promise<{ readonly left: number | null }> => {
  try {
    const response = await fetch("/api/assistant", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!(response.ok && response.body)) {
      const refusal = (await response.json().catch(() => null)) as {
        error?: string;
        quota?: string;
      } | null;
      write(
        refusal?.error ?? "No se pudo preguntar. Inténtalo de nuevo.",
        true
      );
      return { left: refusal?.quota === "month" ? 0 : null };
    }

    const left = Number(response.headers.get("x-assistant-left"));
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let answer = "";

    for (;;) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      answer += decoder.decode(value, { stream: true });
      write(answer);
    }

    answer += decoder.decode();
    write(answer || "No llegó ninguna respuesta. Inténtalo de nuevo.", !answer);
    return { left: Number.isFinite(left) ? left : null };
  } catch {
    write("Sin conexión. Revisa tu internet e inténtalo de nuevo.", true);
    return { left: null };
  }
};

/**
 * «Ayuda»: the help assistant's chat, in a side panel. Questions go to
 * /api/assistant with the conversation so far; the answer arrives piece by
 * piece. Only the app's own screens become links.
 */
export const AssistantSheet = ({
  modules,
  onOpenChange,
  open,
  storageKey,
  supportEmail,
}: AssistantSheetProperties) => {
  const pathname = usePathname();
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  const [available, setAvailable] = useState(true);
  const loaded = useRef(false);
  const bottom = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  // The conversation of this person in this browser, and the questions left.
  useEffect(() => {
    if (!open || loaded.current) {
      return;
    }

    loaded.current = true;
    setMessages(readStored(storageKey));
    fetch("/api/assistant", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((state: { available: boolean; left: number } | null) => {
        if (state) {
          setLeft(state.left);
          setAvailable(state.available);
        }
      })
      .catch(() => undefined);
  }, [open, storageKey]);

  useEffect(() => {
    if (loaded.current && !pending) {
      localStorage.setItem(
        storageKey,
        JSON.stringify(messages.slice(-KEPT_MESSAGES))
      );
    }
  }, [messages, pending, storageKey]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll on every new piece
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  const ask = async (text: string) => {
    const asked = text.trim();

    if (!asked || pending) {
      return;
    }

    const history = messages
      .filter((message) => !message.failed)
      .map(({ role, text: said }) => ({ role, text: said }));
    setQuestion("");
    setPending(true);
    setMessages((current) => [
      ...current,
      { role: "user", text: asked },
      { role: "assistant", text: "" },
    ]);

    const write = (said: string, failed = false) =>
      setMessages((current) => [
        ...current.slice(0, -1),
        { role: "assistant", text: said, ...(failed ? { failed } : {}) },
      ]);

    const outcome = await askAssistant(
      { question: asked, history, pathname },
      write
    );

    if (outcome.left !== null) {
      setLeft(outcome.left);
    }

    setPending(false);
    input.current?.focus();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    ask(question);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      ask(question);
    }
  };

  // A link in an answer takes you to the screen: the panel steps aside.
  const close = () => onOpenChange(false);

  const restart = () => {
    setMessages([]);
    localStorage.removeItem(storageKey);
    input.current?.focus();
  };

  const suggestions = suggestionsFor(pathname, modules);
  const support = `mailto:${supportEmail}?subject=${encodeURIComponent("Ayuda con Uphotox")}`;

  return (
    <Sheet onOpenChange={onOpenChange} open={open}>
      <SheetContent
        className="flex w-full flex-col gap-0 p-0 sm:max-w-md"
        data-assistant
      >
        <SheetHeader className="border-b">
          <SheetTitle className="font-black font-mono text-lg uppercase tracking-wide">
            Ayuda
          </SheetTitle>
          <SheetDescription>
            Pregunta cómo se hace cualquier cosa en Uphotox y te llevo a la
            pantalla.
          </SheetDescription>
        </SheetHeader>
        <div
          className="flex-1 overflow-y-auto px-4 py-4"
          data-assistant-messages
        >
          {messages.length === 0 ? (
            <div className="grid gap-3">
              <span className="font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]">
                Prueba a preguntar
              </span>
              {suggestions.map((suggestion) => (
                <button
                  className="border bg-card px-3 py-2.5 text-left text-sm transition-colors hover:border-signal-ink/40 hover:bg-signal/8 disabled:opacity-50"
                  data-assistant-suggestion
                  disabled={pending || !available}
                  key={suggestion}
                  onClick={() => ask(suggestion)}
                  type="button"
                >
                  {suggestion}
                </button>
              ))}
              <p className="text-muted-foreground text-xs leading-relaxed">
                Responde con lo que explica el manual de Uphotox y lo que tienes
                configurado. No ve tus clientes ni cambia nada.
              </p>
            </div>
          ) : (
            <ol className="grid gap-4">
              {messages.map((message, index) => {
                const last = index === messages.length - 1;
                const links =
                  message.role === "assistant" && !(last && pending)
                    ? answerLinks(message.text, modules)
                    : [];

                return (
                  <li
                    className={cn(
                      "grid gap-2",
                      message.role === "user" && "justify-items-end"
                    )}
                    data-assistant-message={message.role}
                    // biome-ignore lint/suspicious/noArrayIndexKey: a conversation only grows
                    key={index}
                  >
                    {message.role === "user" ? (
                      <p className="max-w-[85%] whitespace-pre-wrap border border-signal-ink/25 bg-signal/10 px-3 py-2 text-sm">
                        {message.text}
                      </p>
                    ) : (
                      <div
                        className={cn(
                          "border bg-card px-3 py-2.5",
                          message.failed && "border-destructive/40"
                        )}
                      >
                        {message.text ? (
                          <MarkdownText
                            modules={modules}
                            onLink={close}
                            source={message.text}
                          />
                        ) : (
                          <span className="animate-pulse font-mono text-muted-foreground text-xs uppercase tracking-[0.16em]">
                            Pensando…
                          </span>
                        )}
                      </div>
                    )}
                    {links.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {links.map((link) => (
                          <Button
                            asChild
                            data-assistant-go={link.href}
                            key={link.href}
                            size="sm"
                            variant="outline"
                          >
                            <Link href={link.href} onClick={close}>
                              Llévame ahí: {link.label}
                              <ArrowRightIcon />
                            </Link>
                          </Button>
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
          <div ref={bottom} />
        </div>

        <form className="grid gap-2 border-t p-4" onSubmit={submit}>
          {available ? (
            <>
              <Textarea
                aria-label="Tu pregunta"
                className="max-h-40 min-h-16 resize-none"
                data-assistant-input
                disabled={pending || left === 0}
                maxLength={MAX_QUESTION_CHARS}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={onKeyDown}
                placeholder={
                  left === 0
                    ? "Ya no quedan preguntas este mes."
                    : "Escribe tu pregunta…"
                }
                ref={input}
                value={question}
              />
              <div className="flex items-center justify-between gap-3">
                <span
                  className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.16em]"
                  data-assistant-left={left ?? ""}
                >
                  {left === null
                    ? " "
                    : `${left === 1 ? "Queda 1 pregunta" : `Quedan ${left} preguntas`} este mes`}
                </span>
                <Button
                  data-assistant-send
                  disabled={pending || !question.trim() || left === 0}
                  size="sm"
                  type="submit"
                >
                  Preguntar
                  <SendIcon />
                </Button>
              </div>
            </>
          ) : (
            <p className="text-muted-foreground text-sm">
              El asistente no está disponible ahora mismo. Mientras tanto,
              tienes todo en el centro de ayuda.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs">
            <a
              className="inline-flex items-center gap-1.5 text-signal-ink hover:underline"
              data-assistant-support
              href={support}
            >
              <LifeBuoyIcon className="size-3.5" />
              Hablar con soporte
            </a>
            <a
              className="inline-flex items-center gap-1.5 text-signal-ink hover:underline"
              href="/ayuda"
              rel="noopener"
              target="_blank"
            >
              <BookOpenIcon className="size-3.5" />
              Centro de ayuda
            </a>
            {messages.length > 0 && (
              <button
                className="ml-auto inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground disabled:opacity-50"
                data-assistant-restart
                disabled={pending}
                onClick={restart}
                type="button"
              >
                <RotateCcwIcon className="size-3.5" />
                Nueva conversación
              </button>
            )}
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
};
