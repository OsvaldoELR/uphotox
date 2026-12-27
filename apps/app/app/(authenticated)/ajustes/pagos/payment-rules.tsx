"use client";

import { Panel } from "@repo/design-system/components/hud/panel";
import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { Switch } from "@repo/design-system/components/ui/switch";
import { XIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";
import { savePaymentRules } from "@/app/actions/payments";
import { cleanPaymentMethods } from "@/lib/payments";

const EYEBROW =
  "font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]";
const SELECT =
  "h-9 border border-input bg-transparent px-3 text-sm shadow-xs focus-visible:outline-2 focus-visible:outline-ring";

export interface PaymentRulesProperties {
  readonly depositAmount: number | null;
  readonly depositMode: "off" | "fixed" | "percent";
  readonly methods: readonly string[];
  readonly offline: boolean;
  /** Active session types (Ofertas), empty without the catalog. */
  readonly types: readonly {
    readonly amount: number | null;
    readonly id: number;
    readonly mode: string;
    readonly name: string;
  }[];
}

const amountOf = (value: string) => {
  const number = Number(value.replace(",", "."));
  return value.trim() && Number.isFinite(number) ? number : null;
};

const AmountField = ({
  id,
  mode,
  onChange,
  value,
}: {
  readonly id: string;
  readonly mode: string;
  readonly onChange: (value: string) => void;
  readonly value: string;
}) =>
  mode === "fixed" || mode === "percent" ? (
    <div className="flex items-center gap-2">
      {mode === "fixed" ? <span className="text-sm">$</span> : null}
      <Input
        aria-label={mode === "fixed" ? "Cantidad en dólares" : "Porcentaje"}
        className="w-24"
        id={id}
        inputMode="decimal"
        onChange={(event) => onChange(event.target.value)}
        value={value}
      />
      {mode === "percent" ? (
        <span className="text-muted-foreground text-sm">
          % del paquete y sus extras
        </span>
      ) : null}
    </div>
  ) : null;

/** The deposit (studio and per type) and the payments outside Uphotox. */
export const PaymentRules = (initial: PaymentRulesProperties) => {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [mode, setMode] = useState<string>(initial.depositMode);
  const [amount, setAmount] = useState(
    initial.depositAmount === null ? "" : String(initial.depositAmount)
  );
  const [types, setTypes] = useState(
    initial.types.map((type) => ({
      ...type,
      value: type.amount === null ? "" : String(type.amount),
    }))
  );
  const [offline, setOffline] = useState(initial.offline);
  const [methods, setMethods] = useState<string[]>([...initial.methods]);
  const [newMethod, setNewMethod] = useState("");

  const addMethod = () => {
    setMethods((list) => cleanPaymentMethods([...list, newMethod]));
    setNewMethod("");
  };

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await savePaymentRules({
        depositMode: mode,
        depositAmount: amountOf(amount),
        offline,
        methods,
        types: types.map((type) => ({
          id: type.id,
          mode: type.mode,
          amount: amountOf(type.value),
        })),
      });

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success("Ajustes de pagos guardados");
      router.refresh();
    });
  };

  return (
    <form className="grid gap-6" data-testid="payment-rules" onSubmit={save}>
      <Panel className="grid gap-4 p-5">
        <div className="grid gap-1">
          <span className={EYEBROW}>Depósito</span>
          <p className="text-muted-foreground text-sm">
            Lo que pides para reservar la fecha. Sale como primera opción en
            «Pedir un pago» de cada tarjeta.
          </p>
        </div>
        <fieldset className="grid gap-2">
          <legend className="sr-only">Depósito del estudio</legend>
          {[
            { value: "off", label: "Sin depósito" },
            { value: "fixed", label: "Una cantidad fija" },
            { value: "percent", label: "Un porcentaje del paquete" },
          ].map((option) => (
            <label
              className="flex items-center gap-2 text-sm"
              key={option.value}
            >
              <input
                checked={mode === option.value}
                name="deposit-mode"
                onChange={() => setMode(option.value)}
                type="radio"
                value={option.value}
              />
              {option.label}
            </label>
          ))}
        </fieldset>
        <AmountField
          id="deposit-amount"
          mode={mode}
          onChange={setAmount}
          value={amount}
        />

        {types.length > 0 ? (
          <div className="grid gap-2 border-t pt-4">
            <span className="font-medium text-sm">Por tipo de sesión</span>
            <ul className="grid gap-3">
              {types.map((type, index) => (
                <li
                  className="grid gap-2 sm:grid-cols-[minmax(0,12rem)_auto_1fr] sm:items-center"
                  data-session-type={type.id}
                  key={type.id}
                >
                  <Label htmlFor={`type-deposit-${type.id}`}>{type.name}</Label>
                  <select
                    className={SELECT}
                    id={`type-deposit-${type.id}`}
                    onChange={(event) =>
                      setTypes((list) =>
                        list.map((entry, i) =>
                          i === index
                            ? { ...entry, mode: event.target.value }
                            : entry
                        )
                      )
                    }
                    value={type.mode}
                  >
                    <option value="studio">El del estudio</option>
                    <option value="off">Sin depósito</option>
                    <option value="fixed">Cantidad fija</option>
                    <option value="percent">Porcentaje</option>
                  </select>
                  <AmountField
                    id={`type-amount-${type.id}`}
                    mode={type.mode}
                    onChange={(value) =>
                      setTypes((list) =>
                        list.map((entry, i) =>
                          i === index ? { ...entry, value } : entry
                        )
                      )
                    }
                    value={type.value}
                  />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Panel>

      <Panel className="grid gap-4 p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="grid gap-1">
            <span className={EYEBROW}>Pagos fuera de Uphotox</span>
            <p className="text-muted-foreground text-sm">
              Apunta en la tarjeta lo que te pagan en efectivo, por Zelle o
              Venmo, para que «lo que falta» cuadre siempre.
            </p>
          </div>
          <Switch
            aria-label="Apuntar pagos fuera de Uphotox"
            checked={offline}
            onCheckedChange={setOffline}
          />
        </div>
        {offline ? (
          <div className="grid gap-3">
            <ul className="flex flex-wrap gap-2" data-testid="payment-methods">
              {methods.map((method) => (
                <li
                  className="flex items-center gap-1 border py-1 pr-1 pl-2 text-sm"
                  key={method}
                >
                  {method}
                  <button
                    aria-label={`Quitar ${method}`}
                    className="p-1 text-muted-foreground hover:text-foreground"
                    onClick={() =>
                      setMethods((list) =>
                        list.filter((entry) => entry !== method)
                      )
                    }
                    type="button"
                  >
                    <XIcon className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <Input
                aria-label="Otra forma de pago"
                className="max-w-56"
                maxLength={40}
                onChange={(event) => setNewMethod(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addMethod();
                  }
                }}
                placeholder="Otra, por ejemplo PayPal"
                value={newMethod}
              />
              <Button
                disabled={!newMethod.trim() || methods.length >= 12}
                onClick={addMethod}
                type="button"
                variant="outline"
              >
                Añadir
              </Button>
            </div>
          </div>
        ) : null}
      </Panel>

      <div>
        <Button disabled={pending} type="submit">
          {pending ? "Guardando…" : "Guardar"}
        </Button>
      </div>
    </form>
  );
};
