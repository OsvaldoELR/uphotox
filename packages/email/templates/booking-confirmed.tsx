import { Section, Text } from "@react-email/components";
import {
  colors,
  Eyebrow,
  Heading,
  mono,
  Shell,
  WhatsappBlock,
} from "../components/shell";

interface BookingConfirmedTemplateProps {
  readonly clientName: string;
  readonly logoUrl?: string | null;
  /** Cancellation policy of the studio, if it wrote one. */
  readonly policy?: string | null;
  readonly sessionTitle: string;
  readonly studioName: string;
  readonly whatsappUrl?: string | null;
  /** «sábado, 3 de enero a las 10:00», or null without a date yet. */
  readonly when: string | null;
}

/** To the client once their deposit is in: the booking is firm. */
export const BookingConfirmedTemplate = ({
  clientName,
  logoUrl,
  policy,
  sessionTitle,
  studioName,
  whatsappUrl,
  when,
}: BookingConfirmedTemplateProps) => (
  <Shell
    footer={`Aviso automático de ${studioName} vía Uphotox.`}
    logoUrl={logoUrl}
    preview={
      when
        ? `Tu sesión es el ${when}`
        : `Tu reserva con ${studioName} está confirmada`
    }
    studioName={studioName}
  >
    <Eyebrow>Reserva confirmada</Eyebrow>
    <Heading>¡Listo, {clientName}!</Heading>
    <Text className="m-0 mb-4 text-[15px] leading-relaxed">
      {when
        ? `Recibimos tu depósito y tu sesión «${sessionTitle}» está confirmada.`
        : `Recibimos tu depósito para «${sessionTitle}». Te escribiremos para acordar la fecha.`}
    </Text>
    {when ? (
      <Section
        className="mb-6 px-4 py-3"
        style={{ border: `1px solid ${colors.border}` }}
      >
        <Text
          className="m-0 font-bold text-[16px]"
          style={{ color: colors.signalInk, fontFamily: mono }}
        >
          {when}
        </Text>
      </Section>
    ) : null}
    {policy ? (
      <Text
        className="m-0 whitespace-pre-line text-[13px] leading-relaxed"
        style={{ color: colors.muted }}
      >
        {policy}
      </Text>
    ) : null}
    {whatsappUrl ? <WhatsappBlock href={whatsappUrl} /> : null}
  </Shell>
);

BookingConfirmedTemplate.PreviewProps = {
  clientName: "Ana",
  policy: "El depósito no se devuelve si cancelas con menos de 48 horas.",
  sessionTitle: "Recién nacido Mateo",
  studioName: "Estudio Luz",
  whatsappUrl: "https://wa.me/34612345678",
  when: "sábado, 3 de enero a las 10:00",
};

export default BookingConfirmedTemplate;
