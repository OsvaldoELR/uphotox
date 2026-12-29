"use client";

import { Panel } from "@repo/design-system/components/hud/panel";
import { Button } from "@repo/design-system/components/ui/button";
import { Label } from "@repo/design-system/components/ui/label";
import { Switch } from "@repo/design-system/components/ui/switch";
import { Textarea } from "@repo/design-system/components/ui/textarea";
import { cn } from "@repo/design-system/lib/utils";
import {
  FacebookIcon,
  InstagramIcon,
  type LucideIcon,
  MailIcon,
  MessageCircleIcon,
} from "lucide-react";
import Link from "next/link";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";
import { saveEmailChannel } from "@/app/actions/channels";

interface ChannelsSettingsProperties {
  readonly email: {
    readonly enabled: boolean;
    readonly postalAddress: string;
    /** Resend configured in Uphotox. */
    readonly ready: boolean;
    /** «Lente Libre <avisos@uphotox.com>». */
    readonly sender: string | null;
  };
  readonly hasWhatsapp: boolean;
}

const ChannelHeader = ({
  icon: Icon,
  status,
  title,
  tone,
}: {
  readonly icon: LucideIcon;
  readonly status: string;
  readonly title: string;
  readonly tone: "on" | "off" | "soon";
}) => (
  <div className="flex items-center gap-3">
    <span className="flex size-9 items-center justify-center rounded-full border bg-secondary">
      <Icon className="size-4 text-signal-ink" />
    </span>
    <span className="flex-1 font-bold font-mono text-sm uppercase tracking-[0.12em]">
      {title}
    </span>
    <span
      className={cn(
        "border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em]",
        tone === "on" && "border-signal-ink/60 bg-signal/15",
        tone === "off" && "bg-secondary text-muted-foreground",
        tone === "soon" && "border-flare/40 bg-flare/10"
      )}
    >
      {status}
    </span>
  </div>
);

const EmailChannel = ({
  email,
}: {
  readonly email: ChannelsSettingsProperties["email"];
}) => {
  const [enabled, setEnabled] = useState(email.enabled);
  const [pending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);

    startTransition(async () => {
      const result = await saveEmailChannel({
        enabled,
        postalAddress: String(data.get("postalAddress") ?? ""),
      });

      if ("error" in result) {
        toast.error(result.error);
        return;
      }

      toast.success(enabled ? "Correo encendido" : "Correo apagado");
    });
  };

  return (
    <Panel className="grid gap-4 p-5" data-tour="channel-email">
      <ChannelHeader
        icon={MailIcon}
        status={email.enabled ? "Encendido" : "Apagado"}
        title="Correo"
        tone={email.enabled ? "on" : "off"}
      />
      <p className="text-muted-foreground text-sm">
        Los correos que mandas desde «Marketing». Los avisos de cada etapa y de
        las galerías salen siempre, con este canal encendido o no.
      </p>
      {email.ready ? (
        <form className="grid gap-4" onSubmit={submit}>
          <div className="flex items-center justify-between gap-3 border p-3">
            <Label className="cursor-pointer" htmlFor="email-enabled">
              Enviar los correos de Marketing
            </Label>
            <Switch
              checked={enabled}
              id="email-enabled"
              onCheckedChange={setEnabled}
            />
          </div>
          <div className="grid gap-2" data-tour="channel-address">
            <Label htmlFor="postal-address">Dirección postal del estudio</Label>
            <Textarea
              className="min-h-16"
              defaultValue={email.postalAddress}
              id="postal-address"
              maxLength={300}
              name="postalAddress"
              placeholder="123 Main St, Suite 4, Miami, FL 33101"
            />
            <p className="text-muted-foreground text-xs">
              Sale al pie de cada correo de Marketing: la ley de EE. UU.
              (CAN-SPAM) lo pide, junto con el enlace para darse de baja, que
              Uphotox pone solo.
            </p>
          </div>
          {email.sender && (
            <p className="text-muted-foreground text-xs">
              Remitente:{" "}
              <span className="font-mono text-foreground">{email.sender}</span>
            </p>
          )}
          <Button className="justify-self-end" disabled={pending} type="submit">
            {pending ? "Guardando..." : "Guardar"}
          </Button>
        </form>
      ) : (
        <p className="border border-flare/40 bg-flare/10 px-3 py-2 text-sm">
          El envío de correos todavía no está configurado en Uphotox.
        </p>
      )}
    </Panel>
  );
};

const SOON: {
  readonly icon: LucideIcon;
  readonly title: string;
  readonly text: string;
}[] = [
  {
    icon: MessageCircleIcon,
    title: "WhatsApp",
    text: "Ver y contestar los chats de WhatsApp Business del estudio desde Uphotox, sin dejar de usar la app del teléfono. Para campañas no sirve en EE. UU.: Meta no entrega mensajes promocionales a números de allí.",
  },
  {
    icon: InstagramIcon,
    title: "Instagram",
    text: "Los mensajes directos de tu cuenta profesional en la misma bandeja, unidos a la ficha de cada cliente.",
  },
  {
    icon: FacebookIcon,
    title: "Messenger",
    text: "Los mensajes de la página de Facebook del estudio, en la misma bandeja.",
  },
];

export const ChannelsSettings = ({
  email,
  hasWhatsapp,
}: ChannelsSettingsProperties) => (
  <div className="grid max-w-5xl items-start gap-4 lg:grid-cols-2">
    <EmailChannel email={email} />
    <div className="grid gap-4" data-tour="channel-soon">
      {SOON.map((channel) => (
        <Panel className="grid gap-3 p-5" key={channel.title}>
          <ChannelHeader
            icon={channel.icon}
            status="Próximamente"
            title={channel.title}
            tone="soon"
          />
          <p className="text-muted-foreground text-sm">{channel.text}</p>
        </Panel>
      ))}
      {!hasWhatsapp && (
        <p className="text-muted-foreground text-xs">
          Mientras tanto, pon el WhatsApp del estudio en{" "}
          <Link className="text-signal-ink underline" href="/ajustes/estudio">
            Ajustes → Estudio
          </Link>
          : cada correo lleva un botón para escribirte por ahí.
        </p>
      )}
    </div>
  </div>
);
