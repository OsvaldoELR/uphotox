"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { useState, useTransition } from "react";
import { setTipsStopped } from "@/app/actions/tips";

interface StopTipsFormProperties {
  readonly stopped: boolean;
  readonly studioName: string;
  readonly token: string;
}

export const StopTipsForm = ({
  stopped: initial,
  studioName,
  token,
}: StopTipsFormProperties) => {
  const [stopped, setStopped] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const change = (value: boolean) => {
    setError(null);
    startTransition(async () => {
      const result = await setTipsStopped(token, value);

      if ("error" in result) {
        setError(result.error);
        return;
      }

      setStopped(value);
    });
  };

  return (
    <div className="grid gap-4" data-tips-stopped={stopped}>
      <h1 className="font-black font-mono text-2xl uppercase leading-tight">
        {stopped ? "Listo, no más consejos" : "¿Dejar de recibir los consejos?"}
      </h1>
      <p className="text-muted-foreground text-sm">
        {stopped
          ? `Ya no le mandaremos consejos a ${studioName}. Seguirás recibiendo los avisos de tu cuenta (tu plan, tus reservas, tus galerías).`
          : `Dejarás de recibir los consejos para empezar con Uphotox en ${studioName}. Los avisos de tu cuenta te seguirán llegando.`}
      </p>
      {error && <p className="text-destructive text-sm">{error}</p>}
      {stopped ? (
        <Button
          disabled={pending}
          onClick={() => change(false)}
          variant="outline"
        >
          Volver a recibirlos
        </Button>
      ) : (
        <Button disabled={pending} id="stop-tips" onClick={() => change(true)}>
          No quiero más consejos
        </Button>
      )}
    </div>
  );
};
