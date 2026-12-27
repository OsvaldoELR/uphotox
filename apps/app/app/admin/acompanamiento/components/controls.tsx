"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Switch } from "@repo/design-system/components/ui/switch";
import { SendIcon } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import {
  sendTipNow,
  setCallStatus,
  setStudioTips,
  setTipEnabled,
} from "../actions";

type Result = { ok: true } | { error: string };

const useAction = () => {
  const [pending, startTransition] = useTransition();
  const run = (action: () => Promise<Result>, done?: string) =>
    startTransition(async () => {
      const result = await action();

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      if (done) {
        toast.success(done);
      }
    });

  return { pending, run };
};

/** A tip on/off straight from the list. */
export const TipToggle = ({
  enabled,
  id,
}: {
  readonly enabled: boolean;
  readonly id: number;
}) => {
  const { pending, run } = useAction();

  return (
    <Switch
      aria-label={enabled ? "Apagar el consejo" : "Encender el consejo"}
      checked={enabled}
      disabled={pending}
      onCheckedChange={(on) => run(() => setTipEnabled(id, on))}
    />
  );
};

/** A new studio's row: its tip of the day now, and tips on/off. */
export const StudioTipControls = ({
  stopped,
  studioId,
}: {
  readonly stopped: boolean;
  readonly studioId: number;
}) => {
  const { pending, run } = useAction();

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        data-send-now={studioId}
        disabled={pending || stopped}
        onClick={() => run(() => sendTipNow(studioId), "Consejo enviado.")}
        size="sm"
        title="Le manda ahora el consejo que le toca hoy"
        variant="outline"
      >
        <SendIcon className="size-3.5" /> El de hoy
      </Button>
      <span className="flex items-center gap-2 text-muted-foreground text-xs">
        <Switch
          aria-label={stopped ? "Reanudar sus consejos" : "Parar sus consejos"}
          checked={!stopped}
          data-tips-switch={studioId}
          disabled={pending}
          onCheckedChange={(on) => run(() => setStudioTips(studioId, !on))}
        />
        Consejos
      </span>
    </div>
  );
};

/** After a call: done, or canceled from here (no emails). */
export const CallStatusButtons = ({ callId }: { readonly callId: number }) => {
  const { pending, run } = useAction();

  return (
    <div className="flex gap-2">
      <Button
        disabled={pending}
        onClick={() => run(() => setCallStatus(callId, "done"))}
        size="sm"
        variant="outline"
      >
        Hecha
      </Button>
      <Button
        disabled={pending}
        onClick={() => run(() => setCallStatus(callId, "canceled"))}
        size="sm"
        variant="ghost"
      >
        Cancelar
      </Button>
    </div>
  );
};
