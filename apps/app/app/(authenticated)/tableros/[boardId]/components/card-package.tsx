"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Checkbox } from "@repo/design-system/components/ui/checkbox";
import { Label } from "@repo/design-system/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/design-system/components/ui/select";
import { SparklesIcon } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { UpdateCardInput } from "@/app/actions/cards";
import {
  type CardCatalogChoice,
  type Catalog,
  choiceTotal,
  extraOptions,
  packageOptions,
  packageSummary,
  recognizeFromNotes,
  sessionTypeOptions,
  suggestionFor,
} from "@/lib/catalog";
import { formatMoney } from "@/lib/gallery";

const NONE = "none";

/** Names of what a choice adds, for the suggestion line. */
const describeChoice = (catalog: Catalog, choice: CardCatalogChoice) => {
  const type = catalog.sessionTypes.find(
    (entry) => entry.id === choice.sessionTypeId
  );
  const pkg = catalog.packages.find((entry) => entry.id === choice.packageId);
  const extras = catalog.extras.filter((entry) =>
    choice.extraIds.includes(entry.id)
  );

  return [
    type?.name,
    pkg && `${pkg.name} (${packageSummary(pkg)})`,
    ...extras.map((extra) => `+ ${extra.name} (${formatMoney(extra.price)})`),
  ]
    .filter(Boolean)
    .join(" · ");
};

/** The value the form sends to updateCard (see card-sheet.tsx). */
export const readCatalogFields = (
  data: FormData
): UpdateCardInput["catalog"] => {
  if (!data.has("catalogSessionType")) {
    return;
  }

  const id = (name: string) => {
    const value = Number(data.get(name));
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  };

  return {
    sessionTypeId: id("catalogSessionType"),
    packageId: id("catalogPackage"),
    extraIds: String(data.get("catalogExtras") ?? "")
      .split(",")
      .map(Number)
      .filter((value) => Number.isSafeInteger(value) && value > 0),
  };
};

interface CardPackageProperties {
  readonly canManageCatalog: boolean;
  readonly catalog: Catalog;
  readonly initial: CardCatalogChoice;
  readonly notes: string | null;
  readonly readOnly: boolean;
}

/**
 * Session type, package and extras of the card. Saved with the card's
 * «Guardar» (hidden inputs). When the notes describe an offer of the
 * catalog, proposes it.
 */
export const CardPackage = ({
  canManageCatalog,
  catalog,
  initial,
  notes,
  readOnly,
}: CardPackageProperties) => {
  const [choice, setChoice] = useState(initial);
  const suggestion = useMemo(
    () => suggestionFor(choice, recognizeFromNotes(notes, catalog)),
    [choice, notes, catalog]
  );

  if (catalog.sessionTypes.length === 0) {
    return (
      <div className="grid gap-1 border border-dashed p-3">
        <span className="font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]">
          Paquete
        </span>
        <p className="text-muted-foreground text-xs">
          Aquí se elige el paquete de la sesión cuando el estudio tenga su
          catálogo.{" "}
          {canManageCatalog && (
            <Link
              className="text-signal-ink underline"
              href="/ajustes/catalogo"
            >
              Crear el catálogo
            </Link>
          )}
        </p>
      </div>
    );
  }

  const types = sessionTypeOptions(catalog, initial.sessionTypeId);
  const packages = packageOptions(
    catalog,
    choice.sessionTypeId,
    initial.packageId
  );
  const extras = extraOptions(catalog, choice.sessionTypeId, initial.extraIds);
  const pkg = packages.find((entry) => entry.id === choice.packageId) ?? null;
  const total = choiceTotal(
    pkg,
    extras.filter((extra) => choice.extraIds.includes(extra.id))
  );

  const setType = (value: string) => {
    const sessionTypeId = value === NONE ? null : Number(value);
    const offered = new Set(
      extraOptions(catalog, sessionTypeId, []).map((extra) => extra.id)
    );

    setChoice({
      sessionTypeId,
      packageId: null,
      // Extras of another session type do not stay behind.
      extraIds: choice.extraIds.filter((extraId) => offered.has(extraId)),
    });
  };

  const toggleExtra = (extraId: number, checked: boolean) =>
    setChoice({
      ...choice,
      extraIds: checked
        ? [...choice.extraIds, extraId]
        : choice.extraIds.filter((other) => other !== extraId),
    });

  return (
    <div className="grid gap-3 border p-3">
      <input
        name="catalogSessionType"
        type="hidden"
        value={choice.sessionTypeId ?? ""}
      />
      <input
        name="catalogPackage"
        type="hidden"
        value={choice.packageId ?? ""}
      />
      <input
        name="catalogExtras"
        type="hidden"
        value={choice.extraIds.join(",")}
      />

      <div className="flex items-baseline justify-between gap-3">
        <span className="font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]">
          Paquete
        </span>
        {total !== null && (
          <span className="font-bold font-mono text-sm tabular-nums">
            Total {formatMoney(total)}
          </span>
        )}
      </div>

      {suggestion && !readOnly && (
        <div className="grid gap-2 border border-signal-ink/35 bg-signal/8 p-2.5">
          <p className="flex gap-2 text-xs">
            <SparklesIcon className="mt-0.5 size-3.5 shrink-0 text-signal-ink" />
            <span>
              Leído en las notas: {describeChoice(catalog, suggestion)}
            </span>
          </p>
          <Button
            className="justify-self-start"
            onClick={() => setChoice(suggestion)}
            size="sm"
            type="button"
            variant="outline"
          >
            Usar
          </Button>
        </div>
      )}

      <div className="grid gap-2">
        <Label htmlFor="card-session-type">Tipo de sesión</Label>
        <Select
          disabled={readOnly}
          onValueChange={setType}
          value={
            choice.sessionTypeId === null ? NONE : String(choice.sessionTypeId)
          }
        >
          <SelectTrigger className="w-full" id="card-session-type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>Sin elegir</SelectItem>
            {types.map((type) => (
              <SelectItem key={type.id} value={String(type.id)}>
                {type.name}
                {type.archived ? " (desactivado)" : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {choice.sessionTypeId !== null && (
        <div className="grid gap-2">
          <Label htmlFor="card-package">Paquete</Label>
          <Select
            disabled={readOnly || packages.length === 0}
            onValueChange={(value) =>
              setChoice({
                ...choice,
                packageId: value === NONE ? null : Number(value),
              })
            }
            value={choice.packageId === null ? NONE : String(choice.packageId)}
          >
            <SelectTrigger className="w-full" id="card-package">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>
                {packages.length ? "Sin elegir" : "Este tipo no tiene paquetes"}
              </SelectItem>
              {packages.map((option) => (
                <SelectItem key={option.id} value={String(option.id)}>
                  {option.name} · {formatMoney(option.price)}
                  {option.archived ? " (desactivado)" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {pkg && (
            <p className="font-mono text-[11px] text-signal-ink">
              {packageSummary(pkg)}
            </p>
          )}
          {pkg?.description && (
            <p className="text-muted-foreground text-xs">{pkg.description}</p>
          )}
        </div>
      )}

      {extras.length > 0 && (
        <fieldset className="grid gap-2">
          <legend className="mb-2 font-mono font-semibold text-[11px] text-muted-foreground uppercase tracking-[0.16em]">
            Extras
          </legend>
          {extras.map((extra) => (
            <div className="flex items-center gap-2" key={extra.id}>
              <Checkbox
                checked={choice.extraIds.includes(extra.id)}
                disabled={readOnly}
                id={`card-extra-${extra.id}`}
                onCheckedChange={(checked) =>
                  toggleExtra(extra.id, checked === true)
                }
              />
              <Label
                className="font-normal font-sans text-sm normal-case tracking-normal"
                htmlFor={`card-extra-${extra.id}`}
              >
                {extra.name}{" "}
                <span className="font-mono text-muted-foreground text-xs">
                  {formatMoney(extra.price)}
                </span>
                {extra.archived ? " (desactivado)" : ""}
              </Label>
            </div>
          ))}
        </fieldset>
      )}

      <p className="text-muted-foreground text-xs">
        La galería de esta tarjeta toma del paquete las fotos incluidas y el
        libro o canvas. Se guarda con «Guardar».
      </p>
    </div>
  );
};
