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
  readonly clientName: string;
  /** What the client pays, e.g. «Depósito de tu sesión de recién nacido». */
  readonly description: string;
  /** Studio logo (Ajustes → Marca), shown instead of its name. */
  readonly logoUrl?: string | null;
  readonly payUrl: string;
  readonly studioName: string;
  readonly whatsappUrl?: string | null;
}

/** A payment the studio asks for from the card («Pedir un pago»). */
export const PaymentRequestTemplate = ({
  amount,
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
    <Eyebrow>Pago pendiente</Eyebrow>
    <Heading>Hola, {clientName}</Heading>
    <Text className="m-0 mb-4 text-[15px] leading-relaxed">
      {`${studioName} te envía el enlace para pagar con tarjeta, Apple Pay o Google Pay.`}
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
