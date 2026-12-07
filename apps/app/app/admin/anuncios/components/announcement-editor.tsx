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
import { AnnouncementBar } from "@/components/announcement-bar";
import {
  ANNOUNCEMENT_PLACEMENTS,
  type AnnouncementPlacement,
  DEFAULT_LINK_LABEL,
  MAX_ANNOUNCEMENT_LABEL,
  MAX_ANNOUNCEMENT_MESSAGE,
} from "@/lib/announcements";
import { deleteAnnouncement, saveAnnouncement } from "../actions";

export interface AnnouncementDraft {
  readonly enabled: boolean;
  readonly endsOn: string;
  readonly id: number | null;
  readonly linkLabel: string;
  readonly linkUrl: string;
  readonly message: string;
  readonly placements: AnnouncementPlacement[];
  readonly startsOn: string;
  /** null = every studio. */
  readonly studioIds: number[] | null;
}

export const EMPTY_ANNOUNCEMENT: AnnouncementDraft = {
  id: null,
  message: "",
  linkUrl: "",
  linkLabel: "",
  placements: ["gallery", "booking"],
  studioIds: null,
  startsOn: "",
  endsOn: "",
  enabled: true,
};

const sectionLabel =
  "font-mono text-[10px] text-muted-foreground uppercase tracking-[0.2em]";

/** Create or edit a platform announcement, with the bar as it will look. */
export const AnnouncementEditor = ({
  initial,
  studios,
}: {
  readonly initial: AnnouncementDraft;
  readonly studios: readonly { readonly id: number; readonly name: string }[];
}) => {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState(initial);
  const set = <K extends keyof AnnouncementDraft>(
    key: K,
    value: AnnouncementDraft[K]
  ) => setDraft((current) => ({ ...current, [key]: value }));

  const togglePlacement = (key: AnnouncementPlacement, on: boolean) =>
    set(
      "placements",
      on
        ? [...new Set([...draft.placements, key])]
        : draft.placements.filter((placement) => placement !== key)
    );
  const toggleStudio = (id: number, on: boolean) =>
    set(
      "studioIds",
      on
        ? [...new Set([...(draft.studioIds ?? []), id])]
        : (draft.studioIds ?? []).filter((studioId) => studioId !== id)
    );

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    startTransition(async () => {
      const result = await saveAnnouncement(draft);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(draft.id ? "Anuncio guardado" : "Anuncio creado");
      router.push("/admin/anuncios");
    });
  };

  const remove = () =>
    startTransition(async () => {
      if (!draft.id) {
        return;
      }

      const result = await deleteAnnouncement(draft.id);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success("Anuncio borrado");
      router.push("/admin/anuncios");
    });

  return (
    <form className="grid max-w-3xl gap-6" onSubmit={save}>
      <div className="grid gap-2">
        <p className={sectionLabel}>Así se verá</p>
        <div className="overflow-hidden border">
          <AnnouncementBar
            items={[
              {
                id: -1,
                message:
                  draft.message.trim() || "Escribe el anuncio para verlo aquí",
                linkLabel: draft.linkLabel.trim() || DEFAULT_LINK_LABEL,
                href: draft.linkUrl.trim() ? "#" : null,
              },
            ]}
            preview
          />
          <div className="bg-background px-4 py-6 text-center text-muted-foreground text-xs">
            Galería o formulario del estudio
          </div>
        </div>
      </div>

      <div className="grid gap-5 border bg-card p-5">
        <div className="grid gap-2">
          <Label htmlFor="announcement-message">Texto</Label>
          <Textarea
            id="announcement-message"
            maxLength={MAX_ANNOUNCEMENT_MESSAGE}
            onChange={(event) => set("message", event.target.value)}
            placeholder="Ej.: ¿Te gustaría automatizar tu negocio como este estudio? Upgradix lo hace por ti."
            required
            rows={2}
            value={draft.message}
          />
          <p className="text-right font-mono text-[10px] text-muted-foreground">
            {draft.message.length}/{MAX_ANNOUNCEMENT_MESSAGE}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-[1fr_14rem]">
          <div className="grid gap-2">
            <Label htmlFor="announcement-link">Enlace (opcional)</Label>
            <Input
              id="announcement-link"
              inputMode="url"
              onChange={(event) => set("linkUrl", event.target.value)}
              placeholder="https://upgradixagency.com"
              value={draft.linkUrl}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="announcement-label">Texto del enlace</Label>
            <Input
              disabled={!draft.linkUrl.trim()}
              id="announcement-label"
              maxLength={MAX_ANNOUNCEMENT_LABEL}
              onChange={(event) => set("linkLabel", event.target.value)}
              placeholder={DEFAULT_LINK_LABEL}
              value={draft.linkLabel}
            />
          </div>
          <p className="text-muted-foreground text-xs sm:col-span-2">
            Solo https. Los clics se cuentan aquí y llegan con
            utm_source=uphotox, para verlos también en tu analítica.
          </p>
        </div>

        <fieldset className="grid gap-3">
          <legend className={cn(sectionLabel, "mb-2")}>Dónde se ve</legend>
          {ANNOUNCEMENT_PLACEMENTS.map((placement) => (
            <div className="flex items-center gap-3" key={placement.key}>
              <Checkbox
                checked={draft.placements.includes(placement.key)}
                id={`placement-${placement.key}`}
                onCheckedChange={(on) =>
                  togglePlacement(placement.key, on === true)
                }
              />
              <Label htmlFor={`placement-${placement.key}`}>
                {placement.label}
              </Label>
            </div>
          ))}
          <p className="text-muted-foreground text-xs">
            Arriba de la galería que el cliente abre para elegir sus fotos y del
            formulario de reserva (no cuando el estudio lo tiene metido en su
            propia web).
          </p>
        </fieldset>

        <fieldset className="grid gap-3">
          <legend className={cn(sectionLabel, "mb-2")}>Estudios</legend>
          <div className="flex items-center gap-3">
            <Checkbox
              checked={draft.studioIds === null}
              id="audience-all"
              onCheckedChange={(on) =>
                set("studioIds", on === true ? null : [])
              }
            />
            <Label htmlFor="audience-all">Todos los estudios</Label>
          </div>
          {draft.studioIds !== null && (
            <div className="grid gap-2 border-l-2 pl-4 sm:grid-cols-2">
              {studios.map((studio) => (
                <div className="flex items-center gap-3" key={studio.id}>
                  <Checkbox
                    checked={draft.studioIds?.includes(studio.id) ?? false}
                    id={`audience-${studio.id}`}
                    onCheckedChange={(on) =>
                      toggleStudio(studio.id, on === true)
                    }
                  />
                  <Label htmlFor={`audience-${studio.id}`}>{studio.name}</Label>
                </div>
              ))}
              <p className="text-muted-foreground text-xs sm:col-span-2">
                Útil para probarlo en un estudio antes de enseñarlo en todos.
              </p>
            </div>
          )}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="announcement-start">Desde (opcional)</Label>
            <Input
              id="announcement-start"
              onChange={(event) => set("startsOn", event.target.value)}
              type="date"
              value={draft.startsOn}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="announcement-end">Hasta (opcional)</Label>
            <Input
              id="announcement-end"
              onChange={(event) => set("endsOn", event.target.value)}
              type="date"
              value={draft.endsOn}
            />
          </div>
          <p className="text-muted-foreground text-xs sm:col-span-2">
            Días en hora UTC, como el resto del panel. Sin fechas, se ve
            mientras esté encendido.
          </p>
        </div>

        <div className="flex items-start justify-between gap-4">
          <div className="grid gap-1">
            <Label htmlFor="announcement-enabled">Encendido</Label>
            <p className="text-muted-foreground text-xs">
              Apagado no se ve en ningún sitio, pero se guarda.
            </p>
          </div>
          <Switch
            checked={draft.enabled}
            id="announcement-enabled"
            onCheckedChange={(on) => set("enabled", on)}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={pending} type="submit">
          {draft.id ? "Guardar cambios" : "Crear anuncio"}
        </Button>
        <Button
          disabled={pending}
          onClick={() => router.push("/admin/anuncios")}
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
                <AlertDialogTitle>¿Borrar este anuncio?</AlertDialogTitle>
                <AlertDialogDescription>
                  Deja de verse en todas las galerías y formularios, y se pierde
                  su número de clics. Para guardarlo, mejor apágalo.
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
