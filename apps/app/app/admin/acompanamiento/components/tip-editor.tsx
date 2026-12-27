"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@repo/design-system/components/ui/alert-dialog";
import { Button } from "@repo/design-system/components/ui/button";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { Switch } from "@repo/design-system/components/ui/switch";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { useRouter } from "next/navigation";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  fillTip,
  TIP_CONDITION_KEYS,
  TIP_CONDITIONS,
  TIP_FIELDS,
  TIP_LINKS,
} from "@/lib/tips";
import { deleteTip, saveTip, sendTipTest } from "../actions";

export interface TipDraft {
  readonly body: string;
  readonly buttonLabel: string;
  readonly buttonPath: string;
  readonly condition: string;
  readonly day: number;
  readonly enabled: boolean;
  readonly heading: string;
  readonly id: number | null;
  readonly subject: string;
}

export const EMPTY_TIP: TipDraft = {
  id: null,
  day: 1,
  condition: "always",
  subject: "",
  heading: "",
  body: "Hola {nombre}:\n\n\n\nOsvaldo",
  buttonLabel: "",
  buttonPath: "",
  enabled: false,
};

const PARAGRAPH_BREAK = /\n{2,}/;

const SAMPLE = { name: "Ana", studioName: "Foto Ana", daysLeft: 4 };

const sectionLabel =
  "font-mono text-[10px] text-muted-foreground uppercase tracking-[0.2em]";

/** The email as the owner gets it (a sketch of PlatformNoteTemplate). */
const Preview = ({ draft }: { readonly draft: TipDraft }) => {
  const link = TIP_LINKS.find((item) => item.href === draft.buttonPath);

  return (
    <div
      className="flex flex-col gap-2 self-start lg:sticky lg:top-4"
      data-tip-preview
    >
      <p className={sectionLabel}>Así le llega (con datos de ejemplo)</p>
      <div className="flex flex-col gap-3 bg-[#f3f7fa] p-5 text-[#141c2e]">
        <p className="text-xs">
          <span className="text-[#5b6577]">De:</span> Osvaldo de Uphotox ·{" "}
          <span className="text-[#5b6577]">Asunto:</span>{" "}
          <strong>{fillTip(draft.subject || "…", SAMPLE)}</strong>
        </p>
        <div className="flex flex-col gap-4 border border-[#dfe6ee] border-t-[#22d3ee] border-t-[3px] bg-white p-6">
          {draft.heading && (
            <p className="font-black font-mono text-xl uppercase">
              {fillTip(draft.heading, SAMPLE)}
            </p>
          )}
          {fillTip(draft.body, SAMPLE)
            .split(PARAGRAPH_BREAK)
            .map((paragraph) => paragraph.trim())
            .filter(Boolean)
            .map((paragraph) => (
              <p
                className="whitespace-pre-line text-[15px] leading-relaxed"
                key={paragraph}
              >
                {paragraph}
              </p>
            ))}
          {link && draft.buttonLabel && (
            <p>
              <span className="inline-block bg-[#22d3ee] px-5 py-2.5 font-bold font-mono text-[12px] uppercase tracking-[0.14em]">
                {draft.buttonLabel}
              </span>
            </p>
          )}
        </div>
        <p className="text-[#5b6577] text-xs">
          Te escribimos porque estás empezando con Uphotox. No quiero más
          consejos.
        </p>
      </div>
    </div>
  );
};

export const TipEditor = ({ initial }: { readonly initial: TipDraft }) => {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState(initial);
  const set = <K extends keyof TipDraft>(key: K, value: TipDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await saveTip(draft);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success("Consejo guardado.");
      router.push("/admin/acompanamiento");
    });
  };

  const test = () =>
    startTransition(async () => {
      const result = await sendTipTest(draft.id ?? 0);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success("Te lo mandamos a tu correo.");
    });

  const remove = () =>
    startTransition(async () => {
      const result = await deleteTip(draft.id ?? 0);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      router.push("/admin/acompanamiento");
    });

  return (
    <form
      className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
      onSubmit={submit}
    >
      <div className="grid content-start gap-5">
        <div className="grid gap-4 sm:grid-cols-[8rem_minmax(0,1fr)]">
          <div className="grid gap-1.5">
            <Label htmlFor="tip-day">Día</Label>
            <Input
              id="tip-day"
              max={30}
              min={0}
              onChange={(event) => set("day", Number(event.target.value))}
              type="number"
              value={draft.day}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="tip-condition">Cuándo se manda</Label>
            <select
              className="h-9 border bg-transparent px-2 text-sm"
              id="tip-condition"
              onChange={(event) => set("condition", event.target.value)}
              value={draft.condition}
            >
              {TIP_CONDITION_KEYS.map((key) => (
                <option key={key} value={key}>
                  {TIP_CONDITIONS[key].label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="-mt-3 text-muted-foreground text-xs">
          Día 0 = el día que crea su estudio (sale al momento). Los días se
          cuentan en la zona horaria del estudio.
        </p>

        <div className="grid gap-1.5">
          <Label htmlFor="tip-subject">Asunto</Label>
          <Input
            id="tip-subject"
            maxLength={120}
            onChange={(event) => set("subject", event.target.value)}
            value={draft.subject}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="tip-heading">Título (opcional)</Label>
          <Input
            id="tip-heading"
            maxLength={120}
            onChange={(event) => set("heading", event.target.value)}
            value={draft.heading}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="tip-body">Texto</Label>
          <Textarea
            className="min-h-72 font-mono text-[13px]"
            id="tip-body"
            maxLength={5000}
            onChange={(event) => set("body", event.target.value)}
            value={draft.body}
          />
          <p className="text-muted-foreground text-xs">
            Una línea en blanco separa párrafos. Campos:{" "}
            {TIP_FIELDS.map((field) => `${field.token} (${field.text})`).join(
              ", "
            )}
            .
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="tip-button-label">Botón (opcional)</Label>
            <Input
              id="tip-button-label"
              maxLength={40}
              onChange={(event) => set("buttonLabel", event.target.value)}
              placeholder="Agendar mi llamada"
              value={draft.buttonLabel}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="tip-button-path">Lleva a</Label>
            <select
              className="h-9 border bg-transparent px-2 text-sm"
              id="tip-button-path"
              onChange={(event) => set("buttonPath", event.target.value)}
              value={draft.buttonPath}
            >
              <option value="">Sin botón</option>
              {TIP_LINKS.map((link) => (
                <option key={link.href} value={link.href}>
                  {link.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Switch
            checked={draft.enabled}
            id="tip-enabled"
            onCheckedChange={(on) => set("enabled", on)}
          />
          <Label htmlFor="tip-enabled">Activo</Label>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button disabled={pending} id="tip-save" type="submit">
            {draft.id ? "Guardar cambios" : "Crear consejo"}
          </Button>
          {draft.id && (
            <Button
              disabled={pending}
              onClick={test}
              type="button"
              variant="outline"
            >
              Enviarme una prueba
            </Button>
          )}
          <Button
            disabled={pending}
            onClick={() => router.push("/admin/acompanamiento")}
            type="button"
            variant="ghost"
          >
            Cancelar
          </Button>
          {draft.id && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  className="ml-auto"
                  disabled={pending}
                  type="button"
                  variant="ghost"
                >
                  Borrar
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>¿Borrar este consejo?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Se borra también a quién se mandó. Si solo quieres que deje
                    de salir, apágalo.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={remove}>Borrar</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
        {draft.id === null && (
          <p className="text-muted-foreground text-xs">
            Se crea apagado: guárdalo, pruébalo contigo y enciéndelo.
          </p>
        )}
      </div>
      <Preview draft={draft} />
    </form>
  );
};
