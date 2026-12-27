import { cn } from "@repo/design-system/lib/utils";
import { DELIVERY_STATE_LABELS, type DeliveryState } from "@/lib/delivery";

const TONES: Record<DeliveryState, string> = {
  draft: "text-muted-foreground",
  open: "border-signal-ink/30 text-signal-ink",
  expired: "border-flare/30 text-flare",
  purged: "text-muted-foreground",
};

export const DeliveryStateChip = ({
  className,
  downloaded = false,
  state,
}: {
  readonly className?: string;
  /** The client already downloaded: says so instead of «Enviada». */
  readonly downloaded?: boolean;
  readonly state: DeliveryState;
}) => (
  <span
    className={cn(
      "whitespace-nowrap border px-2 py-1 font-mono text-[10px] uppercase tracking-[0.16em]",
      TONES[state],
      state === "open" && downloaded && "border-signal-ink/60 bg-signal/15",
      className
    )}
    data-delivery-state={state}
  >
    {state === "open" && downloaded
      ? "Descargada"
      : DELIVERY_STATE_LABELS[state]}
  </span>
);
