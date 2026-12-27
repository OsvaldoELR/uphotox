"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import Link from "next/link";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useState,
  useTransition,
} from "react";
import { toast } from "sonner";
import {
  type CardPayment,
  type CardPaymentsData,
  cancelPaymentRequest,
  emailPaymentRequest,
  getCardPayments,
  recordPayment,
  removePayment,
  requestPayment,
} from "@/app/actions/payment-requests";
import { PaymentStatusChip } from "@/components/payment-chips";
import { useTimeZone } from "@/components/time-zone";
import { dayKey, formatInZone } from "@/lib/dates";
import {
  formatMoney,
  PAYMENT_KIND_LABEL,
  parseMoney,
  paymentDescription,
  paymentRequestMessage,
} from "@/lib/payments";
import { whatsappUrl } from "@/lib/whatsapp";
import type { BoardAccess } from "./types";

const EYEBROW =
  "font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]";
const SELECT =
  "h-9 w-full border border-input bg-transparent px-3 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring";

type Mode = "request" | "record" | null;

/** WhatsApp with the link written; without the client's number, WhatsApp asks to whom. */
const whatsappLink = (data: CardPaymentsData, payment: CardPayment) => {
  const message = paymentRequestMessage({
    amountCents: payment.amountCents,
    clientName: data.client.name,
    description: payment.description,
    studioName: data.studioName,
    url: payment.url ?? "",
  });
  return data.client.whatsapp
    ? whatsappUrl(data.client.whatsapp, message)
    : `https://wa.me/?text=${encodeURIComponent(message)}`;
};

const Totals = ({ data }: { readonly data: CardPaymentsData }) => {
  const { balance } = data;
  const cells = [
    ...(balance.totalCents === null
      ? []
      : [{ label: "Total", value: formatMoney(balance.totalCents) }]),
    { label: "Pagado", value: formatMoney(balance.paidCents) },
    ...(balance.dueCents === null
      ? []
      : [{ label: "Falta", value: formatMoney(balance.dueCents) }]),
  ];

  return (
    <dl className="grid grid-cols-3 border" data-testid="card-payments-totals">
      {cells.map((cell) => (
        <div
          className="grid gap-0.5 border-r p-2 last:border-r-0"
          key={cell.label}
        >
          <dt className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.16em]">
            {cell.label}
          </dt>
          <dd
            className="font-mono font-semibold tabular-nums"
            data-total={cell.label.toLowerCase()}
          >
            {cell.value}
          </dd>
        </div>
      ))}
    </dl>
  );
};

const PaymentRow = ({
  data,
  onChange,
  payment,
}: {
  readonly data: CardPaymentsData;
  readonly onChange: () => void;
  readonly payment: CardPayment;
}) => {
  const timeZone = useTimeZone();
  const [pending, startTransition] = useTransition();
  const run = (
    action: () => Promise<{ ok: true } | { error: string }>,
    done: string
  ) =>
    startTransition(async () => {
      const result = await action();

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(done);
      onChange();
    });
  const when = payment.paidAt ?? payment.createdAt;
  const how =
    payment.method === "offline" ? payment.methodLabel : "Enlace de pago";

  return (
    <li className="grid gap-2 border p-3" data-payment-id={payment.id}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="grid gap-0.5">
          <span className="font-medium text-sm">{payment.description}</span>
          <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.12em]">
            {how} ·{" "}
            {formatInZone(when, timeZone, { day: "numeric", month: "short" })}
            {payment.refundedCents > 0
              ? ` · devuelto ${formatMoney(payment.refundedCents)}`
              : ""}
          </span>
        </div>
        <span className="flex items-center gap-2">
          <span className="font-mono font-semibold tabular-nums">
            {formatMoney(payment.amountCents)}
          </span>
          <PaymentStatusChip status={payment.status} />
        </span>
      </div>
      {payment.url && data.canManage ? (
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => {
              navigator.clipboard
                .writeText(payment.url ?? "")
                .then(() => toast.success("Enlace copiado"))
                .catch(() => toast.error("No se pudo copiar"));
            }}
            size="sm"
            type="button"
            variant="outline"
          >
            Copiar enlace
          </Button>
          <Button asChild size="sm" variant="outline">
            <a
              href={whatsappLink(data, payment)}
              rel="noopener"
              target="_blank"
            >
              Enviar por WhatsApp
            </a>
          </Button>
          <Button
            disabled={pending || !data.client.email}
            onClick={() =>
              run(() => emailPaymentRequest(payment.id), "Correo enviado")
            }
            size="sm"
            title={data.client.email ? undefined : "El cliente no tiene correo"}
            type="button"
            variant="outline"
          >
            {payment.emailedAt ? "Reenviar por correo" : "Enviar por correo"}
          </Button>
          <Button
            disabled={pending}
            onClick={() =>
              run(() => cancelPaymentRequest(payment.id), "Pago cancelado")
            }
            size="sm"
            type="button"
            variant="ghost"
          >
            Cancelar
          </Button>
        </div>
      ) : null}
      {payment.method === "offline" && data.canManage ? (
        <div>
          <Button
            disabled={pending}
            onClick={() => run(() => removePayment(payment.id), "Pago quitado")}
            size="sm"
            type="button"
            variant="ghost"
          >
            Quitar
          </Button>
        </div>
      ) : null}
    </li>
  );
};

const RequestForm = ({
  cardId,
  data,
  onDone,
}: {
  readonly cardId: number;
  readonly data: CardPaymentsData;
  readonly onDone: () => void;
}) => {
  const [kind, setKind] = useState(data.options[0]?.kind ?? "other");
  const [pending, startTransition] = useTransition();
  const option = data.options.find((entry) => entry.kind === kind);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const amountCents =
      option?.amountCents ?? parseMoney(String(form.get("amount") ?? ""));

    if (!amountCents) {
      toast.error("Escribe la cantidad, por ejemplo 150.");
      return;
    }

    startTransition(async () => {
      const result = await requestPayment({
        cardId,
        kind,
        amountCents,
        description: String(form.get("description") ?? ""),
      });

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success("Enlace de pago listo: mándalo al cliente");
      onDone();
    });
  };

  return (
    <form className="grid gap-3 border border-dashed p-3" onSubmit={submit}>
      <fieldset className="grid gap-2">
        <legend className="mb-1 font-medium text-sm">¿Qué le pides?</legend>
        {data.options.map((entry) => (
          <label className="flex items-center gap-2 text-sm" key={entry.kind}>
            <input
              checked={kind === entry.kind}
              name="kind"
              onChange={() => setKind(entry.kind)}
              type="radio"
              value={entry.kind}
            />
            {entry.kind === "other"
              ? "Otra cantidad"
              : `${PAYMENT_KIND_LABEL[entry.kind]} · ${formatMoney(entry.amountCents ?? 0)}`}
          </label>
        ))}
      </fieldset>
      {option?.amountCents ? null : (
        <div className="grid gap-1.5">
          <Label htmlFor={`pay-amount-${cardId}`}>Cantidad (USD)</Label>
          <Input
            id={`pay-amount-${cardId}`}
            inputMode="decimal"
            name="amount"
            placeholder="150"
            required
          />
        </div>
      )}
      <div className="grid gap-1.5">
        <Label htmlFor={`pay-description-${cardId}`}>Qué verá el cliente</Label>
        <Input
          id={`pay-description-${cardId}`}
          key={kind}
          maxLength={200}
          name="description"
          placeholder={paymentDescription(kind, data.sessionType)}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button disabled={pending} size="sm" type="submit">
          {pending ? "Creando…" : "Crear enlace de pago"}
        </Button>
        <Button onClick={onDone} size="sm" type="button" variant="ghost">
          Cancelar
        </Button>
      </div>
    </form>
  );
};

const RecordForm = ({
  cardId,
  data,
  onDone,
}: {
  readonly cardId: number;
  readonly data: CardPaymentsData;
  readonly onDone: () => void;
}) => {
  const timeZone = useTimeZone();
  const [pending, startTransition] = useTransition();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const amountCents = parseMoney(String(form.get("amount") ?? ""));

    if (!amountCents) {
      toast.error("Escribe la cantidad, por ejemplo 150.");
      return;
    }

    startTransition(async () => {
      const result = await recordPayment({
        cardId,
        amountCents,
        kind: String(form.get("kind")) as "deposit" | "balance" | "other",
        method: String(form.get("method") ?? ""),
        paidOn: String(form.get("paidOn") ?? ""),
        note: String(form.get("note") ?? ""),
      });

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success("Pago apuntado");
      onDone();
    });
  };

  return (
    <form className="grid gap-3 border border-dashed p-3" onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor={`rec-amount-${cardId}`}>Cantidad (USD)</Label>
          <Input
            id={`rec-amount-${cardId}`}
            inputMode="decimal"
            name="amount"
            placeholder="150"
            required
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={`rec-method-${cardId}`}>Cómo te pagó</Label>
          <select
            className={SELECT}
            defaultValue={data.methods[0]}
            id={`rec-method-${cardId}`}
            name="method"
          >
            {data.methods.map((method) => (
              <option key={method} value={method}>
                {method}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={`rec-kind-${cardId}`}>Es el…</Label>
          <select
            className={SELECT}
            defaultValue={data.balance.paidCents > 0 ? "balance" : "deposit"}
            id={`rec-kind-${cardId}`}
            name="kind"
          >
            <option value="deposit">Depósito</option>
            <option value="balance">Resto</option>
            <option value="other">Otro pago</option>
          </select>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={`rec-day-${cardId}`}>Día</Label>
          <Input
            defaultValue={dayKey(new Date(), timeZone)}
            id={`rec-day-${cardId}`}
            name="paidOn"
            required
            type="date"
          />
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`rec-note-${cardId}`}>Nota (opcional)</Label>
        <Input
          id={`rec-note-${cardId}`}
          maxLength={500}
          name="note"
          placeholder="Ej.: referencia del Zelle"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button disabled={pending} size="sm" type="submit">
          {pending ? "Apuntando…" : "Apuntar pago"}
        </Button>
        <Button onClick={onDone} size="sm" type="button" variant="ghost">
          Cancelar
        </Button>
      </div>
    </form>
  );
};

const PaymentsBlock = ({ cardId }: { readonly cardId: number }) => {
  // undefined = loading, null = no access.
  const [data, setData] = useState<CardPaymentsData | null>();
  const [mode, setMode] = useState<Mode>(null);
  const load = useCallback(
    () => getCardPayments(cardId).then((result) => setData(result)),
    [cardId]
  );

  useEffect(() => {
    let active = true;
    setData(undefined);
    setMode(null);
    getCardPayments(cardId).then((result) => {
      if (active) {
        setData(result);
      }
    });
    return () => {
      active = false;
    };
  }, [cardId]);

  if (data === null) {
    return null;
  }

  const done = () => {
    setMode(null);
    load();
  };
  const canRecord = Boolean(data?.offline && data.methods.length > 0);

  return (
    <div className="grid gap-2" data-card-payments>
      <span className={EYEBROW}>Pagos</span>
      {data === undefined ? (
        <p className="text-muted-foreground text-sm">Cargando…</p>
      ) : (
        <>
          <Totals data={data} />
          {data.payments.length > 0 ? (
            <ul className="grid gap-2">
              {data.payments.map((payment) => (
                <PaymentRow
                  data={data}
                  key={payment.id}
                  onChange={load}
                  payment={payment}
                />
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground text-sm">
              Todavía no hay pagos de esta sesión.
            </p>
          )}
          {data.canManage && mode === null ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                disabled={!data.cardReady}
                onClick={() => setMode("request")}
                size="sm"
                type="button"
                variant="outline"
              >
                Pedir un pago
              </Button>
              {canRecord ? (
                <Button
                  onClick={() => setMode("record")}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  Apuntar un pago
                </Button>
              ) : null}
              {data.cardReady ? null : (
                <p className="text-muted-foreground text-xs">
                  Para pedir pagos con tarjeta,{" "}
                  <Link
                    className="underline underline-offset-4"
                    href="/ajustes/pagos"
                  >
                    activa los cobros
                  </Link>
                  .
                </p>
              )}
            </div>
          ) : null}
          {mode === "request" ? (
            <RequestForm cardId={cardId} data={data} onDone={done} />
          ) : null}
          {mode === "record" ? (
            <RecordForm cardId={cardId} data={data} onDone={done} />
          ) : null}
        </>
      )}
    </div>
  );
};

/** The card's payments: total, paid, left, links and money written down. */
export const CardPayments = ({
  access,
  cardId,
}: {
  readonly access: BoardAccess;
  readonly cardId: number;
}) => (access.canViewPayments ? <PaymentsBlock cardId={cardId} /> : null);
