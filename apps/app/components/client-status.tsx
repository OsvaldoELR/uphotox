import { cn } from "@repo/design-system/lib/utils";
import { CLIENT_STATUSES, type ClientStatus } from "@/lib/crm";

const STATUS_STYLES: Record<ClientStatus, string> = {
  lead: "border-flare/50 bg-flare/10",
  client: "border-signal-ink/50 bg-signal/15",
  repeat: "border-signal-ink/70 bg-signal/30",
  inactive: "border-border bg-secondary text-muted-foreground",
};

export const StatusChip = ({ status }: { readonly status: ClientStatus }) => {
  const entry = CLIENT_STATUSES.find((option) => option.id === status);

  return (
    <span
      className={cn(
        "inline-flex border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em]",
        STATUS_STYLES[status]
      )}
      title={entry?.hint}
    >
      {entry?.label ?? status}
    </span>
  );
};
