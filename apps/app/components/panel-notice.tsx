"use client";

import { Panel } from "@repo/design-system/components/hud/panel";
import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { cn } from "@repo/design-system/lib/utils";
import { CheckIcon, MessageSquareHeartIcon } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { answerNotice, dismissNotice } from "@/app/actions/notices";
import { MAX_ANSWER_TEXT, type PanelNoticeData } from "@/lib/notices";

/**
 * A card from Uphotox on the Panel (platform panel → Carteles): a poll, an
 * idea box or a button. «Ahora no» puts it off for some days.
 */
export const PanelNotice = ({
  notice,
  preview = false,
}: {
  readonly notice: PanelNoticeData;
  /** In the platform panel's editor: nothing is sent. */
  readonly preview?: boolean;
}) => {
  const [choices, setChoices] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [state, setState] = useState<"open" | "sent" | "hidden">("open");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (state === "hidden") {
    return null;
  }

  const toggle = (option: string) =>
    setChoices((current) => {
      if (current.includes(option)) {
        return current.filter((item) => item !== option);
      }

      return notice.multiple ? [...current, option] : [option];
    });

  const send = () => {
    if (preview) {
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await answerNotice({ noticeId: notice.id, choices, text });

      if ("error" in result) {
        setError(result.error);
        return;
      }

      setState("sent");
    });
  };

  const later = () => {
    if (preview) {
      return;
    }

    setState("hidden");
    startTransition(async () => {
      await dismissNotice(notice.id);
    });
  };

  return (
    <Panel
      className="flex flex-col gap-4 border-signal-ink/30 p-5"
      data-panel-notice={notice.id}
    >
      <div className="flex items-start gap-3">
        <MessageSquareHeartIcon className="mt-0.5 size-5 shrink-0 text-signal-ink" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="font-mono text-[10px] text-signal-ink uppercase tracking-[0.2em]">
            De Uphotox
          </p>
          <p className="font-bold text-base">{notice.title}</p>
          {notice.body && state === "open" && (
            <p className="max-w-prose text-muted-foreground text-sm">
              {notice.body}
            </p>
          )}
        </div>
      </div>

      {state === "sent" ? (
        <p className="flex items-center gap-2 text-sm" data-panel-notice-thanks>
          <CheckIcon className="size-4 text-signal-ink" />
          ¡Gracias! Lo leemos todo y nos ayuda a decidir qué hacemos después.
        </p>
      ) : (
        <>
          {notice.kind === "poll" && (
            <div className="flex flex-wrap gap-2">
              {notice.options.map((option) => (
                <button
                  aria-pressed={choices.includes(option)}
                  className={cn(
                    "border bg-background px-3 py-1.5 text-left text-sm transition-colors hover:border-primary",
                    choices.includes(option) &&
                      "border-primary bg-primary text-primary-foreground"
                  )}
                  data-notice-option={option}
                  key={option}
                  onClick={() => toggle(option)}
                  type="button"
                >
                  {option}
                </button>
              ))}
            </div>
          )}
          {notice.kind === "poll" && notice.allowOther && (
            <Input
              aria-label="Otra (escríbela)"
              className="max-w-xl"
              data-notice-other
              maxLength={MAX_ANSWER_TEXT}
              onChange={(event) => setText(event.target.value)}
              placeholder="Otra (escríbela)"
              value={text}
            />
          )}
          {notice.kind === "idea" && (
            <Textarea
              aria-label="Tu idea"
              className="max-w-2xl"
              data-notice-text
              maxLength={MAX_ANSWER_TEXT}
              onChange={(event) => setText(event.target.value)}
              placeholder="Me gustaría que Uphotox…"
              rows={3}
              value={text}
            />
          )}
          {error && <p className="text-destructive text-sm">{error}</p>}
          <div className="flex flex-wrap items-center gap-2">
            {notice.kind === "link" && notice.button ? (
              <Button asChild size="sm">
                <Link href={notice.button.href}>{notice.button.label}</Link>
              </Button>
            ) : (
              <Button
                data-notice-send
                disabled={pending}
                onClick={send}
                size="sm"
              >
                Enviar
              </Button>
            )}
            <Button
              data-notice-later
              disabled={pending}
              onClick={later}
              size="sm"
              variant="ghost"
            >
              Ahora no
            </Button>
          </div>
        </>
      )}
    </Panel>
  );
};
