"use client";

import { Switch } from "@repo/design-system/components/ui/switch";
import { useTransition } from "react";
import { toast } from "sonner";
import { setAnnouncementEnabled } from "../actions";

/** On/off straight from the list. */
export const AnnouncementToggle = ({
  enabled,
  id,
}: {
  readonly enabled: boolean;
  readonly id: number;
}) => {
  const [pending, startTransition] = useTransition();

  return (
    <Switch
      aria-label={enabled ? "Apagar el anuncio" : "Encender el anuncio"}
      checked={enabled}
      disabled={pending}
      onCheckedChange={(on) =>
        startTransition(async () => {
          const result = await setAnnouncementEnabled(id, on);

          if ("error" in result) {
            toast.error(result.error);
          }
        })
      }
    />
  );
};
