"use client";

import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { CheckIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { FirstStep } from "@/lib/first-steps";

const HIDDEN_KEY = "uphotox:primeros-pasos-oculto";

/** Panel: the owner's set-up list until it is done (or hidden). */
export const FirstSteps = ({
  steps,
}: {
  readonly steps: readonly FirstStep[];
}) => {
  // Shown on the server render; hidden after mount if the owner closed it.
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    setHidden(window.localStorage.getItem(HIDDEN_KEY) === "1");
  }, []);

  if (hidden) {
    return null;
  }

  const done = steps.filter((step) => step.done).length;

  return (
    <section
      className="flex flex-col gap-4"
      data-first-steps
      data-tour="first-steps"
    >
      <div className="flex items-center gap-4">
        <HudLabel align="start" className="flex-1">
          Primeros pasos · {done} de {steps.length}
        </HudLabel>
        <Button
          onClick={() => {
            window.localStorage.setItem(HIDDEN_KEY, "1");
            setHidden(true);
          }}
          size="sm"
          variant="ghost"
        >
          Ocultar
        </Button>
      </div>
      <ol className="grid gap-px border bg-border sm:grid-cols-2 lg:grid-cols-3">
        {steps.map((step) => (
          <li className="bg-card" key={step.id}>
            <Link
              className="flex h-full gap-3 p-4 transition-colors hover:bg-accent"
              data-step={step.id}
              data-step-done={step.done}
              href={step.href}
            >
              <span
                className={cn(
                  "mt-0.5 flex size-5 shrink-0 items-center justify-center border",
                  step.done
                    ? "border-signal-ink bg-signal text-foreground"
                    : "border-muted-foreground/40"
                )}
              >
                {step.done && <CheckIcon className="size-3.5" />}
              </span>
              <span className="flex flex-col gap-0.5">
                <span
                  className={cn(
                    "font-medium text-sm",
                    step.done && "text-muted-foreground line-through"
                  )}
                >
                  {step.title}
                  {step.optional && (
                    <span className="font-normal text-muted-foreground">
                      {" "}
                      (opcional)
                    </span>
                  )}
                </span>
                <span className="text-muted-foreground text-xs">
                  {step.text}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <p className="text-muted-foreground text-sm">
        ¿Prefieres que lo dejemos listo juntos?{" "}
        <Link
          className="text-signal-ink underline underline-offset-4"
          data-first-steps-call
          href="/llamada"
        >
          Agenda 15 minutos con Osvaldo
        </Link>
        .
      </p>
    </section>
  );
};
