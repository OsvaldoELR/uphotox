import { cn } from "@repo/design-system/lib/utils";
import {
  type BadgeTone,
  PAYMENT_STATUS_LABEL,
  type PaymentStatus,
} from "@/lib/payments";

const STATUS_TONES: Record<PaymentStatus, string> = {
  pending: "border-flare/30 text-flare",
  paid: "border-signal-ink/40 bg-signal/15 text-signal-ink",
  canceled: "text-muted-foreground",
  refunded: "text-muted-foreground",
  partially_refunded: "text-muted-foreground",
  disputed: "border-destructive/40 text-destructive",
};

const CHIP =
  "whitespace-nowrap border px-2 py-1 font-mono text-[10px] uppercase tracking-[0.16em]";

/** One payment's state: «Sin pagar», «Pagado», «Devuelto»… */
export const PaymentStatusChip = ({
  className,
  status,
}: {
  readonly className?: string;
  readonly status: PaymentStatus;
}) => (
  <span
    className={cn(CHIP, STATUS_TONES[status], className)}
    data-payment-status={status}
  >
    {PAYMENT_STATUS_LABEL[status]}
  </span>
);

const BADGE_TONES: Record<BadgeTone, string> = {
  ok: "border-signal-ink/40 bg-signal/15 text-signal-ink",
  due: "border-flare/40 text-flare",
  warn: "border-destructive/40 text-destructive",
};

/** The board card's mark: «Pagado», «Falta $245», «Sin pagar». */
export const PaymentBadge = ({
  className,
  text,
  tone,
}: {
  readonly className?: string;
  readonly text: string;
  readonly tone: BadgeTone;
}) => (
  <span
    className={cn(
      CHIP,
      "px-1.5 py-0.5 tabular-nums",
      BADGE_TONES[tone],
      className
    )}
    data-payment-badge={tone}
  >
    {text}
  </span>
);
