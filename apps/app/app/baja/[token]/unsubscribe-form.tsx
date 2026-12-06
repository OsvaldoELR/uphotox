"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { useState, useTransition } from "react";
import { setUnsubscribed } from "@/app/actions/unsubscribe";

interface UnsubscribeFormProperties {
  readonly email: string | null;
  readonly studioName: string;
  readonly token: string;
  readonly unsubscribed: boolean;
}

export const UnsubscribeForm = ({
  email,
  studioName,
  token,
  unsubscribed: initial,
}: UnsubscribeFormProperties) => {
  const [unsubscribed, setState] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const change = (value: boolean) => {
    setError(null);
    startTransition(async () => {
      const result = await setUnsubscribed(token, value);

      if ("error" in result) {
        setError(result.error);
        return;
      }

      setState(value);
    });
  };

  return (
    <div className="grid gap-4">
      <h1 className="font-black font-mono text-2xl uppercase leading-tight">
        {unsubscribed
          ? "Listo, no te escribiremos más"
          : "¿Dejar de recibir correos?"}
      </h1>
      <p className="text-muted-foreground text-sm">
        {unsubscribed
          ? `${studioName} ya no te enviará promociones ni novedades${email ? ` a ${email}` : ""}. Seguirás recibiendo los avisos de tus sesiones (por ejemplo, cuando tus fotos estén listas).`
          : `Dejarás de recibir las promociones y novedades de ${studioName}${email ? ` en ${email}` : ""}. Los avisos de tus sesiones te seguirán llegando.`}
      </p>
      {error && <p className="text-destructive text-sm">{error}</p>}
      {unsubscribed ? (
        <Button
          disabled={pending}
          onClick={() => change(false)}
          variant="outline"
        >
          Volver a recibirlos
        </Button>
      ) : (
        <Button disabled={pending} onClick={() => change(true)}>
          {pending ? "Un momento..." : "Darme de baja"}
        </Button>
      )}
    </div>
  );
};
