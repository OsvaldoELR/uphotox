import { Button, Section, Text } from "@react-email/components";
import {
  colors,
  Eyebrow,
  Heading,
  mono,
  Shell,
  WhatsappBlock,
} from "../components/shell";

interface PaymentRequestTemplateProps {
  /** Formatted, e.g. «$100». */
  readonly amount: string;
  /** A booking that waits for this deposit: what is held and until when. */
  readonly booking?: {
    readonly heldUntil: string;
    readonly policy: string | null;
    readonly reminder: boolean;
    /** «sábado, 3 de enero a las 10:00», or null without a date. */
    readonly when: string | null;
  } | null;
  readonly clientName: string;
  /** What the client pays, e.g. «Depósito de tu sesión de recién nacido». */
  readonly description: string;
  /** Studio logo (Ajustes → Marca), shown instead of its name. */
  readonly logoUrl?: string | null;
  readonly payUrl: string;
  readonly studioName: string;
  readonly whatsappUrl?: string | null;
}

type Booking = NonNullable<PaymentRequestTemplateProps["booking"]>;

const bookingText = ({ heldUntil, reminder, when }: Booking) => {
  const held = when
    ? `Te guardamos el ${when} hasta el ${heldUntil}.`
    : `Guardamos tu solicitud hasta el ${heldUntil}.`;

  return reminder
    ? `Todavía no hemos recibido tu depósito. ${held} Con el depósito, tu reserva queda confirmada.`
    : `Ya tenemos tu solicitud. ${held} Con el depósito, tu reserva queda confirmada.`;
};

/**
 * A payment the studio asks for from the card («Pedir un pago»), or the
 * deposit of a booking just made in the form.
 */
export const PaymentRequestTemplate = ({
  amount,
  booking = null,
  clientName,
  description,
  logoUrl,
  payUrl,
  studioName,
  whatsappUrl,
}: PaymentRequestTemplateProps) => (
  <Shell
    footer={`Aviso automático de ${studioName} vía Uphotox.`}
    logoUrl={logoUrl}
    preview={`${description}: ${amount}`}
    studioName={studioName}
  >
    <Eyebrow>{booking ? "Asegura tu fecha" : "Pago pendiente"}</Eyebrow>
    <Heading>Hola, {clientName}</Heading>
    <Text className="m-0 mb-4 text-[15px] leading-relaxed">
      {booking
        ? bookingText(booking)
        : `${studioName} te envía el enlace para pagar con tarjeta, Apple Pay o Google Pay.`}
    </Text>
    <Section
      className="mb-6 px-4 py-3"
      style={{ border: `1px solid ${colors.border}` }}
    >
      <Text className="m-0 text-[15px]" style={{ color: colors.ink }}>
        {description}
      </Text>
      <Text
        className="m-0 mt-1 font-bold text-[20px]"
        style={{ color: colors.signalInk, fontFamily: mono }}
      >
        {amount}
      </Text>
    </Section>
    <Section>
      <Button
        className="px-6 py-3 font-bold text-[13px] uppercase"
        href={payUrl}
        style={{
          backgroundColor: colors.signal,
          color: colors.ink,
          fontFamily: mono,
          letterSpacing: "0.14em",
        }}
      >
        Pagar {amount}
      </Button>
    </Section>
    <Text
      className="m-0 mt-6 text-[14px] leading-relaxed"
      style={{ color: colors.muted }}
    >
      El pago se hace en la página segura de Stripe. Recibirás el recibo por
      correo.
    </Text>
    {booking?.policy ? (
      <Text
        className="m-0 mt-4 whitespace-pre-line text-[13px] leading-relaxed"
        style={{ color: colors.muted }}
      >
        {booking.policy}
      </Text>
    ) : null}
    {whatsappUrl ? <WhatsappBlock href={whatsappUrl} /> : null}
  </Shell>
);

PaymentRequestTemplate.PreviewProps = {
  amount: "$100",
  clientName: "Ana",
  description: "Depósito de tu sesión de recién nacido",
  payUrl: "http://localhost:3000/pagar/ejemplo",
  studioName: "Estudio Luz",
  whatsappUrl: "https://wa.me/34612345678",
};

export default PaymentRequestTemplate;
