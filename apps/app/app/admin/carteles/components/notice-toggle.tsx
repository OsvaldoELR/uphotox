"use client";

import { Switch } from "@repo/design-system/components/ui/switch";
import { useTransition } from "react";
import { toast } from "sonner";
import { setNoticeEnabled } from "../actions";

/** On/off straight from the list. */
export const NoticeToggle = ({
  enabled,
  id,
}: {
  readonly enabled: boolean;
  readonly id: number;
}) => {
  const [pending, startTransition] = useTransition();

  return (
    <Switch
      aria-label={enabled ? "Apagar el cartel" : "Encender el cartel"}
      checked={enabled}
      data-notice-toggle={id}
      disabled={pending}
      onCheckedChange={(on) =>
        startTransition(async () => {
          const result = await setNoticeEnabled(id, on);

          if ("error" in result) {
            toast.error(result.error);
          }
        })
      }
    />
  );
};
