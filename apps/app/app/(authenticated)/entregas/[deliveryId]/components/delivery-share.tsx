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
import {
  CalendarPlusIcon,
  CopyIcon,
  ExternalLinkIcon,
  MessageCircleIcon,
  SendIcon,
} from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { extendDelivery, sendDelivery } from "@/app/actions/deliveries";
import { useTimeZone } from "@/components/time-zone";
import {
  DELIVERY_GRACE_DAYS,
  type DeliveryState,
  deadlineLabel,
  deliveryDeleteDate,
  deliveryExpiry,
} from "@/lib/delivery";

export interface DeliveryShareProperties {
  readonly canManage: boolean;
  readonly client: {
    readonly email: string | null;
    readonly firstName: string;
    /** wa.me link to the client with the delivery link, if the phone allows. */
    readonly whatsappUrl: string | null;
  };
  /** Public link of the client page. */
  readonly clientUrl: string;
  /** Days the link stays open (Ajustes → Entregas). */
  readonly days: number;
  readonly deliveryId: number;
  readonly downloadedAt: string | null;
  readonly emailEnabled: boolean;
  readonly expiresAt: string | null;
  readonly hasPhotos: boolean;
  /** Board stage the card moves to when the delivery is sent. */
  readonly stageName: string | null;
  readonly state: DeliveryState;
  readonly viewedAt: string | null;
}

const SendButton = ({
  again = false,
  client,
  days,
  deliveryId,
  emailEnabled,
  hasPhotos,
  label,
  stageName,
}: DeliveryShareProperties & {
  readonly again?: boolean;
  readonly label: string;
}) => {
  const [pending, startTransition] = useTransition();
  const willEmail = emailEnabled && Boolean(client.email);

  const send = () => {
    startTransition(async () => {
      const result = await sendDelivery(deliveryId);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(
        result.emailed
          ? `Fotos enviadas a ${client.email}`
          : "Enlace abierto: compártelo con el cliente"
      );
    });
  };

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          disabled={pending || !hasPhotos}
          size={again ? "sm" : "default"}
          variant={again ? "outline" : "default"}
        >
          <SendIcon className="size-4" />
          {pending ? "Enviando…" : label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{label}</AlertDialogTitle>
          <AlertDialogDescription>
            {willEmail
              ? `${client.firstName || "El cliente"} recibirá un correo en ${client.email} con el enlace para ver y descargar sus fotos.`
              : "La tarjeta no tiene correo del cliente (o los correos están desactivados): después, comparte el enlace por WhatsApp."}{" "}
            Tendrá {days} días para descargarlas
            {stageName ? ` y la tarjeta pasará a «${stageName}».` : "."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={send}>{label}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

const ExtendButton = ({
  days,
  deliveryId,
}: Pick<DeliveryShareProperties, "days" | "deliveryId">) => {
  const timeZone = useTimeZone();
  const [pending, startTransition] = useTransition();

  const extend = () => {
    startTransition(async () => {
      const result = await extendDelivery(deliveryId);

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success("Plazo alargado");
    });
  };

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button disabled={pending} size="sm" variant="outline">
          <CalendarPlusIcon className="size-4" />
          Alargar el plazo
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Alargar el plazo?</AlertDialogTitle>
          <AlertDialogDescription>
            El mismo enlace funcionará {days} días desde hoy, hasta el{" "}
            {deadlineLabel(deliveryExpiry(days), timeZone)}. No se le manda
            correo al cliente.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={extend}>Alargar</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

const ShareLinks = ({
  client,
  clientUrl,
}: Pick<DeliveryShareProperties, "client" | "clientUrl">) => {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(clientUrl);
      toast.success("Enlace copiado");
    } catch {
      toast.error("No se pudo copiar. Ábrelo y copia la dirección.");
    }
  };

  return (
    <>
      <Button onClick={copy} size="sm" variant="outline">
        <CopyIcon className="size-4" />
        Copiar enlace
      </Button>
      {client.whatsappUrl ? (
        <Button asChild size="sm" variant="outline">
          <a href={client.whatsappUrl} rel="noopener" target="_blank">
            <MessageCircleIcon className="size-4" />
            WhatsApp
          </a>
        </Button>
      ) : null}
      <Button asChild size="sm" variant="ghost">
        <a href={clientUrl} rel="noopener" target="_blank">
          <ExternalLinkIcon className="size-4" />
          Ver como cliente
        </a>
      </Button>
    </>
  );
};

/** Sending the final photos and what the client has done with them. */
export const DeliveryShare = (props: DeliveryShareProperties) => {
  const { canManage, downloadedAt, expiresAt, state, viewedAt } = props;
  const timeZone = useTimeZone();
  const date = (iso: string | null) =>
    iso ? deadlineLabel(iso, timeZone) : "—";
  let progress = "Todavía no la ha abierto.";

  if (downloadedAt) {
    progress = `Empezó a descargar el ${date(downloadedAt)}.`;
  } else if (viewedAt) {
    progress = `La abrió el ${date(viewedAt)}, sin descargar todavía.`;
  }

  return (
    <section
      className="grid gap-4 border bg-card p-4"
      data-delivery-share
      data-tour="delivery-share"
    >
      <span className="font-mono text-[10px] text-signal-ink uppercase tracking-[0.3em]">
        Cliente
      </span>

      {state === "draft" && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-prose text-sm">
            {props.hasPhotos
              ? "Cuando estén todas las fotos, envíaselas al cliente."
              : "Sube las fotos finales y después envíaselas al cliente."}
          </p>
          {canManage && <SendButton {...props} label="Enviar al cliente" />}
        </div>
      )}

      {state === "open" && (
        <div className="grid gap-3">
          <p className="text-sm">
            {progress} Puede descargar hasta el {date(expiresAt)}.
          </p>
          <div className="flex flex-wrap gap-2">
            <ShareLinks client={props.client} clientUrl={props.clientUrl} />
            {canManage && (
              <>
                <ExtendButton days={props.days} deliveryId={props.deliveryId} />
                <SendButton {...props} again label="Enviar de nuevo" />
              </>
            )}
          </div>
        </div>
      )}

      {state === "expired" && (
        <div className="grid gap-3">
          <p className="text-flare text-sm">
            El enlace caducó el {date(expiresAt)}. {progress}
          </p>
          <p className="text-muted-foreground text-xs">
            Las fotos se borran del almacenamiento el{" "}
            {date(deliveryDeleteDate(expiresAt)?.toISOString() ?? null)} (
            {DELIVERY_GRACE_DAYS} días después de caducar), salvo que alargues
            el plazo.
          </p>
          {canManage && (
            <div className="flex flex-wrap gap-2">
              <ExtendButton days={props.days} deliveryId={props.deliveryId} />
              <SendButton {...props} again label="Enviar de nuevo" />
            </div>
          )}
        </div>
      )}
    </section>
  );
};
