"use client";

import { Panel } from "@repo/design-system/components/hud/panel";
import { Button } from "@repo/design-system/components/ui/button";
import { Label } from "@repo/design-system/components/ui/label";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { cn } from "@repo/design-system/lib/utils";
import Link from "next/link";
import { useState, useTransition } from "react";
import { sendFeedback } from "@/app/actions/setup-call";
import { FEEDBACK_SCORES, MAX_FEEDBACK_TEXT } from "@/lib/tips";

export const FeedbackForm = ({
  source,
}: {
  readonly source: string | null;
}) => {
  const [score, setScore] = useState<number | null>(null);
  const [liked, setLiked] = useState("");
  const [missing, setMissing] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();

  if (sent) {
    return (
      <Panel className="grid max-w-2xl gap-3 p-6" data-feedback-sent>
        <p className="font-black font-mono text-2xl uppercase">¡Gracias!</p>
        <p className="text-muted-foreground text-sm">
          Ya me llegó. Si quieres que lo veamos juntos, agenda 15 minutos
          conmigo y lo dejamos listo.
        </p>
        <div>
          <Button asChild variant="outline">
            <Link href="/llamada">Agendar una llamada</Link>
          </Button>
        </div>
      </Panel>
    );
  }

  const submit = () => {
    if (score === null) {
      setError("Elige una nota del 1 al 5.");
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await sendFeedback({ score, liked, missing, source });

      if ("error" in result) {
        setError(result.error);
        return;
      }

      setSent(true);
    });
  };

  return (
    <Panel className="grid max-w-2xl gap-5 p-6">
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-medium text-sm">
          ¿Cuánto te está sirviendo para tu estudio?
        </legend>
        <div className="flex flex-wrap gap-2">
          {FEEDBACK_SCORES.map((item) => (
            <button
              aria-pressed={score === item.score}
              className={cn(
                "grid min-w-20 gap-0.5 border bg-background px-3 py-2 text-center transition-colors hover:border-primary",
                score === item.score &&
                  "border-primary bg-primary text-primary-foreground"
              )}
              data-score={item.score}
              key={item.score}
              onClick={() => setScore(item.score)}
              type="button"
            >
              <span className="font-black font-mono text-lg">{item.score}</span>
              <span className="text-[11px]">{item.label}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-2">
        <Label htmlFor="feedback-liked">
          ¿Qué es lo que más te ha gustado?
        </Label>
        <Textarea
          id="feedback-liked"
          maxLength={MAX_FEEDBACK_TEXT}
          onChange={(event) => setLiked(event.target.value)}
          rows={3}
          value={liked}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="feedback-missing">
          ¿Qué te ha costado, no se entiende o le falta?
        </Label>
        <Textarea
          id="feedback-missing"
          maxLength={MAX_FEEDBACK_TEXT}
          onChange={(event) => setMissing(event.target.value)}
          rows={3}
          value={missing}
        />
      </div>
      {error && <p className="text-destructive text-sm">{error}</p>}
      <div>
        <Button disabled={pending} id="feedback-send" onClick={submit}>
          Enviar mi opinión
        </Button>
      </div>
    </Panel>
  );
};
