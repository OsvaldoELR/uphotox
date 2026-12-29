import { Progress } from "@repo/design-system/components/ui/progress";
import { cn } from "@repo/design-system/lib/utils";
import { formatBytes, type StorageLevel, storageLevel } from "@/lib/delivery";

const NOTES: Record<StorageLevel, string | null> = {
  ok: null,
  warning: "Te queda poco espacio. Borra entregas que ya no necesites.",
  full: "No queda espacio: no se borra nada, pero no puedes subir más fotos hasta liberar sitio.",
};

/** How much of its storage the studio has used in deliveries. */
export const StorageMeter = ({
  className,
  limit,
  used,
}: {
  readonly className?: string;
  readonly limit: number;
  readonly used: number;
}) => {
  const level = storageLevel(used, limit);
  const note = NOTES[level];

  return (
    <div
      className={cn("grid gap-2", className)}
      data-level={level}
      data-storage-meter
    >
      <span className="flex items-baseline justify-between gap-3 font-mono text-[11px] uppercase tracking-[0.14em]">
        <span>Espacio</span>
        <span className="tabular-nums">
          {formatBytes(used)} de {formatBytes(limit)}
        </span>
      </span>
      <Progress
        aria-label="Espacio usado"
        value={Math.min(100, (used / limit) * 100)}
      />
      {note ? <p className="text-flare text-xs">{note}</p> : null}
    </div>
  );
};

const SHORT_NOTES: Record<StorageLevel, string | null> = {
  ok: null,
  warning: "Queda poco espacio",
  full: "Sin espacio para más fotos",
};

/** The same, small, for the foot of the menu (inside its link). */
export const SidebarStorage = ({
  limit,
  used,
}: {
  readonly limit: number;
  readonly used: number;
}) => {
  const level = storageLevel(used, limit);
  const note = SHORT_NOTES[level];

  return (
    <span
      className="grid w-full gap-1.5"
      data-level={level}
      data-sidebar-storage
    >
      <span className="flex items-baseline justify-between gap-2">
        <span>Espacio</span>
        <span className="tabular font-mono text-[11px] text-muted-foreground">
          {formatBytes(used)} de {formatBytes(limit)}
        </span>
      </span>
      <Progress
        aria-label="Espacio usado en tus entregas"
        className={cn(
          "h-1.5",
          note && "bg-flare/20 [&>[data-slot=progress-indicator]]:bg-flare"
        )}
        value={Math.min(100, (used / limit) * 100)}
      />
      {note ? <span className="text-flare text-xs">{note}</span> : null}
    </span>
  );
};
