"use client";

import { Switch } from "@repo/design-system/components/ui/switch";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { setCampaignEnabled } from "@/app/actions/campaigns";

/** On/off of an automatic campaign, saved at once. */
export const AutomationToggle = ({
  enabled: initial,
  id,
  name,
}: {
  readonly enabled: boolean;
  readonly id: number;
  readonly name: string;
}) => {
  const [enabled, setEnabled] = useState(initial);
  const [pending, startTransition] = useTransition();

  const change = (value: boolean) => {
    setEnabled(value);
    startTransition(async () => {
      const result = await setCampaignEnabled(id, value);

      if ("error" in result) {
        setEnabled(!value);
        toast.error(result.error);
        return;
      }

      toast.success(value ? `«${name}» encendida` : `«${name}» apagada`);
    });
  };

  return (
    <Switch
      aria-label={enabled ? `Apagar «${name}»` : `Encender «${name}»`}
      checked={enabled}
      disabled={pending}
      onCheckedChange={change}
    />
  );
};
