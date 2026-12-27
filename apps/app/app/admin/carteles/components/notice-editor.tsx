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
import { Checkbox } from "@repo/design-system/components/ui/checkbox";
import { Input } from "@repo/design-system/components/ui/input";
import { Label } from "@repo/design-system/components/ui/label";
import { Switch } from "@repo/design-system/components/ui/switch";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { cn } from "@repo/design-system/lib/utils";
import { useRouter } from "next/navigation";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";
import { PanelNotice } from "@/components/panel-notice";
import { APP_LINKS } from "@/lib/assistant";
import {
  cleanOptions,
  NOTICE_AUDIENCES,
  NOTICE_KINDS,
  type NoticeAudience,
  type NoticeKind,
} from "@/lib/notices";
import { deleteNotice, saveNotice } from "../actions";

export interface NoticeDraft {
  readonly allowOther: boolean;
  readonly audience: NoticeAudience;
  readonly body: string;
  readonly buttonLabel: string;
  readonly buttonPath: string;
  readonly enabled: boolean;
  readonly endsOn: string;
  readonly id: number | null;
  readonly kind: NoticeKind;
  readonly multiple: boolean;
  /** One per line. */
  readonly options: string;
  readonly ownersOnly: boolean;
  readonly repeatDays: number;
  readonly startsOn: string;
  /** null = every studio. */
  readonly studioIds: number[] | null;
  readonly title: string;
}

export const EMPTY_NOTICE: NoticeDraft = {
  id: null,
  kind: "poll",
  title: "",
  body: "",
  options: "",
  multiple: true,
  allowOther: true,
  buttonLabel: "",
  buttonPath: "",
  audience: "all",
  ownersOnly: false,
  studioIds: null,
  startsOn: "",
  endsOn: "",
  repeatDays: 14,
  enabled: false,
};

const sectionLabel =
  "font-mono text-[10px] text-muted-foreground uppercase tracking-[0.2em]";

const NoticeFields = ({
  draft,
  set,
}: {
  readonly draft: NoticeDraft;
  readonly set: <K extends keyof NoticeDraft>(
    key: K,
    value: NoticeDraft[K]
  ) => void;
}) => (
  <>
    <fieldset className="grid gap-2">
      <legend className={cn(sectionLabel, "mb-2")}>Tipo</legend>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(NOTICE_KINDS) as NoticeKind[]).map((kind) => (
          <button
            aria-pressed={draft.kind === kind}
            className={cn(
              "grid gap-0.5 border px-3 py-2 text-left transition-colors hover:border-primary",
              draft.kind === kind && "border-primary bg-primary/10"
            )}
            data-notice-kind={kind}
            key={kind}
            onClick={() => set("kind", kind)}
            type="button"
          >
            <span className="font-medium text-sm">
              {NOTICE_KINDS[kind].label}
            </span>
            <span className="text-muted-foreground text-xs">
              {NOTICE_KINDS[kind].hint}
            </span>
          </button>
        ))}
      </div>
    </fieldset>

    <div className="grid gap-2">
      <Label htmlFor="notice-title">Título</Label>
      <Input
        id="notice-title"
        maxLength={120}
        onChange={(event) => set("title", event.target.value)}
        placeholder="¿Qué te gustaría que Uphotox hiciera por ti?"
        value={draft.title}
      />
    </div>
    <div className="grid gap-2">
      <Label htmlFor="notice-body">Texto (opcional)</Label>
      <Textarea
        id="notice-body"
        maxLength={1000}
        onChange={(event) => set("body", event.target.value)}
        rows={2}
        value={draft.body}
      />
    </div>

    {draft.kind === "poll" && (
      <div className="grid gap-3">
        <div className="grid gap-2">
          <Label htmlFor="notice-options">
            Opciones (una por línea, 2 a 8)
          </Label>
          <Textarea
            className="font-mono text-[13px]"
            id="notice-options"
            onChange={(event) => set("options", event.target.value)}
            rows={6}
            value={draft.options}
          />
        </div>
        <div className="flex flex-wrap gap-6">
          <div className="flex items-center gap-3">
            <Checkbox
              checked={draft.multiple}
              id="notice-multiple"
              onCheckedChange={(on) => set("multiple", on === true)}
            />
            <Label htmlFor="notice-multiple">Pueden marcar varias</Label>
          </div>
          <div className="flex items-center gap-3">
            <Checkbox
              checked={draft.allowOther}
              id="notice-other"
              onCheckedChange={(on) => set("allowOther", on === true)}
            />
            <Label htmlFor="notice-other">«Otra» para escribir</Label>
          </div>
        </div>
      </div>
    )}

    {draft.kind === "link" && (
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="notice-button-label">Texto del botón</Label>
          <Input
            id="notice-button-label"
            maxLength={40}
            onChange={(event) => set("buttonLabel", event.target.value)}
            placeholder="Agendar mi llamada"
            value={draft.buttonLabel}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="notice-button-path">Lleva a</Label>
          <select
            className="h-9 border bg-transparent px-2 text-sm"
            id="notice-button-path"
            onChange={(event) => set("buttonPath", event.target.value)}
            value={draft.buttonPath}
          >
            <option value="">Elige una pantalla</option>
            {APP_LINKS.map((link) => (
              <option key={link.href} value={link.href}>
                {link.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    )}
  </>
);

const AudienceFields = ({
  draft,
  set,
  studios,
}: {
  readonly draft: NoticeDraft;
  readonly set: <K extends keyof NoticeDraft>(
    key: K,
    value: NoticeDraft[K]
  ) => void;
  readonly studios: readonly { readonly id: number; readonly name: string }[];
}) => {
  const toggleStudio = (id: number, on: boolean) =>
    set(
      "studioIds",
      on
        ? [...new Set([...(draft.studioIds ?? []), id])]
        : (draft.studioIds ?? []).filter((studioId) => studioId !== id)
    );

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="notice-audience">A quién le sale</Label>
          <select
            className="h-9 border bg-transparent px-2 text-sm"
            id="notice-audience"
            onChange={(event) =>
              set("audience", event.target.value as NoticeAudience)
            }
            value={draft.audience}
          >
            {(Object.keys(NOTICE_AUDIENCES) as NoticeAudience[]).map((key) => (
              <option key={key} value={key}>
                {NOTICE_AUDIENCES[key]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-end gap-3 pb-2">
          <Checkbox
            checked={draft.ownersOnly}
            id="notice-owners"
            onCheckedChange={(on) => set("ownersOnly", on === true)}
          />
          <Label htmlFor="notice-owners">Solo a la dueña (no al equipo)</Label>
        </div>
      </div>

      <fieldset className="grid gap-3">
        <legend className={cn(sectionLabel, "mb-2")}>Estudios</legend>
        <div className="flex items-center gap-3">
          <Checkbox
            checked={draft.studioIds === null}
            id="notice-all"
            onCheckedChange={(on) => set("studioIds", on === true ? null : [])}
          />
          <Label htmlFor="notice-all">Todos</Label>
        </div>
        {draft.studioIds !== null && (
          <div className="grid gap-2 border-l-2 pl-4 sm:grid-cols-2">
            {studios.map((studio) => (
              <div className="flex items-center gap-3" key={studio.id}>
                <Checkbox
                  checked={draft.studioIds?.includes(studio.id) ?? false}
                  id={`notice-studio-${studio.id}`}
                  onCheckedChange={(on) => toggleStudio(studio.id, on === true)}
                />
                <Label htmlFor={`notice-studio-${studio.id}`}>
                  {studio.name}
                </Label>
              </div>
            ))}
          </div>
        )}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="grid gap-2">
          <Label htmlFor="notice-start">Desde (opcional)</Label>
          <Input
            id="notice-start"
            onChange={(event) => set("startsOn", event.target.value)}
            type="date"
            value={draft.startsOn}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="notice-end">Hasta (opcional)</Label>
          <Input
            id="notice-end"
            onChange={(event) => set("endsOn", event.target.value)}
            type="date"
            value={draft.endsOn}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="notice-repeat">Vuelve a salir a los (días)</Label>
          <Input
            id="notice-repeat"
            max={365}
            min={0}
            onChange={(event) => set("repeatDays", Number(event.target.value))}
            type="number"
            value={draft.repeatDays}
          />
        </div>
        <p className="text-muted-foreground text-xs sm:col-span-3">
          Si pulsan «Ahora no», vuelve a salir pasados esos días (0 = no
          vuelve). Una idea libre también vuelve esos días después de
          contestarla, por si tienen otra; una encuesta contestada ya no sale.
          Fechas en UTC.
        </p>
      </div>
    </>
  );
};

/** Create or edit a Panel notice, with the card as the studios will see it. */
export const NoticeEditor = ({
  initial,
  studios,
}: {
  readonly initial: NoticeDraft;
  readonly studios: readonly { readonly id: number; readonly name: string }[];
}) => {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState(initial);
  const set = <K extends keyof NoticeDraft>(key: K, value: NoticeDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const link = APP_LINKS.find((item) => item.href === draft.buttonPath);

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await saveNotice(draft);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(draft.id ? "Cartel guardado" : "Cartel creado");
      router.push("/admin/carteles");
    });
  };

  const remove = () =>
    startTransition(async () => {
      const result = await deleteNotice(draft.id ?? 0);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      router.push("/admin/carteles");
    });

  return (
    <form className="grid max-w-3xl gap-6" onSubmit={save}>
      <div className="grid gap-2" data-notice-preview>
        <p className={sectionLabel}>Así sale en el Panel</p>
        <PanelNotice
          key={`${draft.kind}-${draft.options}`}
          notice={{
            id: -1,
            kind: draft.kind,
            title: draft.title.trim() || "Escribe el título para verlo aquí",
            body: draft.body.trim() || null,
            options: cleanOptions(draft.options),
            multiple: draft.multiple,
            allowOther: draft.allowOther,
            button:
              link && draft.buttonLabel
                ? { href: "#", label: draft.buttonLabel }
                : null,
          }}
          preview
        />
      </div>

      <div className="grid gap-5 border bg-card p-5">
        <NoticeFields draft={draft} set={set} />
        <AudienceFields draft={draft} set={set} studios={studios} />
        <div className="flex items-center gap-3">
          <Switch
            checked={draft.enabled}
            id="notice-enabled"
            onCheckedChange={(on) => set("enabled", on)}
          />
          <Label htmlFor="notice-enabled">Encendido</Label>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={pending} id="notice-save" type="submit">
          {draft.id ? "Guardar cambios" : "Crear cartel"}
        </Button>
        <Button
          disabled={pending}
          onClick={() => router.push("/admin/carteles")}
          type="button"
          variant="ghost"
        >
          Cancelar
        </Button>
        {draft.id && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                className="ml-auto text-destructive"
                disabled={pending}
                type="button"
                variant="ghost"
              >
                Borrar
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>¿Borrar este cartel?</AlertDialogTitle>
                <AlertDialogDescription>
                  Se borran también sus respuestas. Para guardarlas, mejor
                  apágalo.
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
    </form>
  );
};
