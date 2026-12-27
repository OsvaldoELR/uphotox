import { Button, Section, Text } from "@react-email/components";
import { colors, Eyebrow, Heading, mono, Shell } from "../components/shell";

interface PaymentReceivedTemplateProps {
  /** Formatted, e.g. «$100». */
  readonly amount: string;
  readonly cardTitle: string;
  readonly cardUrl: string;
  readonly clientName: string;
  readonly description: string;
  /** «Falta $245», «Pagado» or null without a package price. */
  readonly left: string | null;
  readonly studioName: string;
}

/** To the owner and the card's assignee when a client pays a link. */
export const PaymentReceivedTemplate = ({
  amount,
  cardTitle,
  cardUrl,
  clientName,
  description,
  left,
  studioName,
}: PaymentReceivedTemplateProps) => (
  <Shell
    footer="Recibes este aviso porque eres la dueña del estudio o la responsable de la tarjeta en Uphotox."
    preview={`${clientName} pagó ${amount} · ${cardTitle}`}
    studioName={studioName}
  >
    <Eyebrow>Pago recibido</Eyebrow>
    <Heading>{cardTitle}</Heading>
    <Text className="m-0 mb-4 text-[15px]" style={{ color: colors.ink }}>
      {`${clientName} pagó ${amount}: ${description}. El dinero llega a tu banco con las transferencias diarias de Stripe.`}
    </Text>
    {left ? (
      <Text
        className="m-0 mb-6 text-[12px] uppercase"
        style={{
          color: colors.muted,
          fontFamily: mono,
          letterSpacing: "0.15em",
        }}
      >
        {left}
      </Text>
    ) : null}
    <Section>
      <Button
        className="px-6 py-3 font-bold text-[13px] uppercase"
        href={cardUrl}
        style={{
          backgroundColor: colors.signal,
          color: colors.ink,
          fontFamily: mono,
          letterSpacing: "0.14em",
        }}
      >
        Ver la tarjeta
      </Button>
    </Section>
  </Shell>
);

PaymentReceivedTemplate.PreviewProps = {
  amount: "$100",
  cardTitle: "Mateo · Recién nacido",
  cardUrl: "http://localhost:3000/tableros/1?tarjeta=2",
  clientName: "Ana García",
  description: "Depósito de tu sesión de recién nacido",
  left: "Falta $245",
  studioName: "Estudio Luz",
};

export default PaymentReceivedTemplate;
