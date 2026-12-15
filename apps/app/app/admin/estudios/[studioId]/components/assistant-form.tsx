"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";
import { updateAssistantLimit } from "@/app/admin/actions";

/** Platform panel: the help assistant's questions per month for a studio. */
export const AssistantForm = ({
  limit,
  monthUsed,
  studioId,
}: {
  readonly limit: number;
  readonly monthUsed: number;
  readonly studioId: number;
}) => {
  const [pending, startTransition] = useTransition();
  const [value, setValue] = useState(String(limit));

  const save = (event: FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await updateAssistantLimit({
        studioId,
        limit: Number(value),
      });

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success("Tope del asistente guardado");
    });
  };

  return (
    <form
      className="flex flex-wrap items-end gap-4 border bg-card p-5"
      data-assistant-limit-form
      onSubmit={save}
    >
      <div className="grid gap-2">
        <Label htmlFor="assistant-limit">Preguntas al mes</Label>
        <Input
          className="w-36"
          id="assistant-limit"
          inputMode="numeric"
          max={100_000}
          min={0}
          onChange={(event) => setValue(event.target.value)}
          required
          step={1}
          type="number"
          value={value}
        />
      </div>
      <p className="pb-2 text-muted-foreground text-xs">
        Este mes lleva {monthUsed}. Con 0 no puede preguntar (el centro de ayuda
        sigue abierto). Se apaga del todo en «Acceso».
      </p>
      <Button
        className="ml-auto"
        disabled={pending || value === String(limit)}
        size="sm"
        type="submit"
      >
        Guardar
      </Button>
    </form>
  );
};
