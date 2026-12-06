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
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { MailIcon, MessageCircleIcon, PhoneIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useTransition } from "react";
import { toast } from "sonner";
import { deleteClient, updateClient } from "@/app/actions/clients";
import { useTimeZone } from "@/components/time-zone";
import { formatSessionDate } from "@/lib/session-date";
import { normalizeWhatsapp, whatsappUrl } from "@/lib/whatsapp";
import type { RecordAccess, RecordClient } from "./types";

// wa.me needs the country code: 11+ digits ("+1 786…", "+34 612…").
const INTERNATIONAL_NUMBER = /^[1-9]\d{10,14}$/;

const sectionLabel =
  "font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]";

export const ContactLinks = ({
  client,
}: {
  readonly client: Pick<RecordClient, "email" | "phone">;
}) => {
  const digits = client.phone ? normalizeWhatsapp(client.phone) : "";

  if (!(client.phone || client.email)) {
    return (
      <span className="text-muted-foreground text-xs">
        Sin datos de contacto
      </span>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {INTERNATIONAL_NUMBER.test(digits) && (
        <Button asChild size="sm">
          <a href={whatsappUrl(digits)} rel="noopener" target="_blank">
            <MessageCircleIcon />
            WhatsApp
          </a>
        </Button>
      )}
      {client.phone && (
        <Button asChild size="sm" variant="outline">
          <a href={`tel:${client.phone}`}>
            <PhoneIcon />
            Llamar
          </a>
        </Button>
      )}
      {client.email && (
        <Button asChild size="sm" variant="outline">
          <a href={`mailto:${client.email}`}>
            <MailIcon />
            Correo
          </a>
        </Button>
      )}
    </div>
  );
};

export const Sessions = ({
  client,
}: {
  readonly client: Pick<RecordClient, "sessions">;
}) => {
  const timeZone = useTimeZone();

  return (
    <section className="grid gap-3">
      <span className={sectionLabel}>Sesiones</span>
      {client.sessions.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No tiene tarjetas en ningún tablero que puedas ver.
        </p>
      ) : (
        <ul className="grid gap-2">
          {client.sessions.map((session) => (
            <li
              className="corner-notch flex items-center gap-3 border bg-popover p-3 [--notch:8px]"
              key={session.id}
            >
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate font-medium text-sm">
                  {session.title}
                </span>
                <span className="truncate font-mono text-[10px] text-muted-foreground uppercase tracking-[0.12em]">
                  {session.boardName} ·{" "}
                  <span className="text-signal-ink">{session.stageName}</span>
                  {session.packageName && ` · ${session.packageName}`}
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.12em]">
                  {session.sessionAt
                    ? formatSessionDate(session.sessionAt, timeZone)
                    : "Sin fecha"}
                </span>
              </div>
              <Button asChild size="sm" variant="outline">
                <Link
                  href={`/tableros/${session.boardId}?tarjeta=${session.id}`}
                >
                  Abrir
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export const ClientDetails = ({
  access,
  client,
}: {
  readonly access: RecordAccess;
  readonly client: RecordClient;
}) => {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const cardCount = client.sessions.length;
  const canDelete =
    access.canManage && (cardCount === 0 || access.canDeleteCards);

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) ?? "");

    startTransition(async () => {
      const result = await updateClient(client.id, {
        fullName: field("fullName"),
        email: field("email"),
        phone: field("phone"),
        notes: field("notes"),
      });

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success("Cliente guardado");
    });
  };

  const remove = () => {
    startTransition(async () => {
      const result = await deleteClient(client.id);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(`${client.fullName} eliminado`);
      router.push("/clientes");
    });
  };

  return (
    <form className="grid gap-4" onSubmit={save}>
      <span className={sectionLabel}>Datos</span>
      <fieldset className="grid gap-4" disabled={!access.canManage}>
        <div className="grid gap-2">
          <Label htmlFor="client-name">Nombre</Label>
          <Input
            defaultValue={client.fullName}
            id="client-name"
            maxLength={120}
            name="fullName"
            required
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="client-phone">Teléfono</Label>
            <Input
              defaultValue={client.phone ?? ""}
              id="client-phone"
              maxLength={40}
              name="phone"
              placeholder="+1 786 555 0100"
              type="tel"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="client-email">Correo</Label>
            <Input
              defaultValue={client.email ?? ""}
              id="client-email"
              maxLength={320}
              name="email"
              type="email"
            />
          </div>
        </div>
        {!client.email && (
          <p className="text-flare text-xs">
            Sin correo, el cliente no recibirá los avisos de cada etapa.
          </p>
        )}
        <div className="grid gap-2">
          <Label htmlFor="client-notes">Notas del cliente</Label>
          <Textarea
            className="min-h-20"
            defaultValue={client.notes ?? ""}
            id="client-notes"
            maxLength={2000}
            name="notes"
            placeholder="Lo que sirve para todas sus sesiones: gustos, cómo prefiere que le escribamos…"
          />
        </div>
      </fieldset>

      {access.canManage && (
        <div className="flex items-center justify-between gap-3">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                disabled={pending || !canDelete}
                title={
                  canDelete
                    ? undefined
                    : "Tiene tarjetas y no puedes eliminar tarjetas."
                }
                type="button"
                variant="ghost"
              >
                Eliminar cliente
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  ¿Eliminar a {client.fullName}?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {cardCount > 0
                    ? `También se borran sus ${cardCount} tarjetas, con su historial y fotos, sus fechas importantes, sus tareas y su historial. No se puede deshacer.`
                    : "También se borran sus fechas importantes, sus tareas y su historial. No se puede deshacer."}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={remove}>Eliminar</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Button disabled={pending} type="submit">
            {pending ? "Guardando..." : "Guardar"}
          </Button>
        </div>
      )}
    </form>
  );
};
