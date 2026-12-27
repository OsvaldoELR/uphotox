import { Button, Section, Text } from "@react-email/components";
import {
  colors,
  Eyebrow,
  Heading,
  mono,
  Shell,
  WhatsappBlock,
} from "../components/shell";

interface DeliveryReadyTemplateProps {
  readonly clientName: string;
  /** Last day to download, formatted, e.g. «12 de diciembre». */
  readonly deadline: string;
  readonly deliveryUrl: string;
  /** Studio logo (Ajustes → Marca), shown instead of its name. */
  readonly logoUrl?: string | null;
  readonly photoCount: number;
  /** The link closes soon and the client has not downloaded yet. */
  readonly reminder?: boolean;
  readonly sessionTitle: string;
  readonly studioName: string;
  readonly whatsappUrl?: string | null;
}

/**
 * The client's final photos: sent when the studio sends the delivery, and
 * once more (`reminder`) when the link is about to close.
 */
export const DeliveryReadyTemplate = ({
  clientName,
  deadline,
  deliveryUrl,
  logoUrl,
  photoCount,
  reminder = false,
  sessionTitle,
  studioName,
  whatsappUrl,
}: DeliveryReadyTemplateProps) => {
  const photos = photoCount === 1 ? "tu foto" : `tus ${photoCount} fotos`;

  return (
    <Shell
      footer={`Aviso automático de ${studioName} vía Uphotox.`}
      logoUrl={logoUrl}
      preview={
        reminder
          ? `Tienes hasta el ${deadline} para descargar tus fotos`
          : `Tus fotos de ${sessionTitle} están listas para descargar`
      }
      studioName={studioName}
    >
      <Eyebrow>
        {reminder ? "Tus fotos te esperan" : "Tus fotos están listas"}
      </Eyebrow>
      <Heading>Hola, {clientName}</Heading>
      <Text className="m-0 mb-4 text-[15px] leading-relaxed">
        {reminder
          ? `Todavía no has descargado ${photos} de «${sessionTitle}». El enlace se cierra pronto.`
          : `Ya puedes ver y descargar ${photos} de «${sessionTitle}», en alta resolución.`}
      </Text>
      <Section
        className="mb-6 px-4 py-3"
        style={{ border: `1px solid ${colors.border}` }}
      >
        <Text
          className="m-0 text-[12px] uppercase"
          style={{
            color: colors.signalInk,
            fontFamily: mono,
            letterSpacing: "0.12em",
          }}
        >
          Disponibles hasta el {deadline}
        </Text>
      </Section>
      <Section>
        <Button
          className="px-6 py-3 font-bold text-[13px] uppercase"
          href={deliveryUrl}
          style={{
            backgroundColor: colors.signal,
            color: colors.ink,
            fontFamily: mono,
            letterSpacing: "0.14em",
          }}
        >
          Ver y descargar mis fotos
        </Button>
      </Section>
      <Text
        className="m-0 mt-6 text-[14px] leading-relaxed"
        style={{ color: colors.muted }}
      >
        Guárdalas en un lugar seguro: después de esa fecha dejarán de estar
        aquí.
      </Text>
      {whatsappUrl ? <WhatsappBlock href={whatsappUrl} /> : null}
    </Shell>
  );
};

DeliveryReadyTemplate.PreviewProps = {
  clientName: "Ana",
  deadline: "12 de diciembre",
  deliveryUrl: "http://localhost:3000/e/ejemplo",
  photoCount: 24,
  sessionTitle: "Mateo · Smash Cake",
  studioName: "Estudio Luz",
  whatsappUrl: "https://wa.me/34612345678",
};

export default DeliveryReadyTemplate;
