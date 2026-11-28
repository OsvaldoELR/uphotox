import { Button, Section, Text } from "@react-email/components";
import { colors, Eyebrow, Heading, mono, Shell } from "../components/shell";

interface BookingReceivedTemplateProps {
  readonly answers: readonly {
    readonly label: string;
    readonly answer: string;
  }[];
  readonly cardTitle: string;
  readonly cardUrl: string;
  readonly clientEmail: string | null;
  readonly clientName: string;
  readonly clientPhone: string | null;
  /** «Decoración personalizada · $200», one per extra. */
  readonly extras: readonly string[];
  /** «12 fotos + libro 6x6 · $485», or null when the type has no packages. */
  readonly packageLine: string | null;
  readonly sessionType: string;
  /** Stage the card landed in. */
  readonly stageName: string | null;
  readonly studioName: string;
  /** «$685», shown only with extras. */
  readonly total: string | null;
  /** wa.me link to write to the client, if the number has a country code. */
  readonly whatsappUrl: string | null;
}

const label = {
  color: colors.signalInk,
  fontFamily: mono,
  letterSpacing: "0.2em",
};

/** Sent to the studio's owner when a client books from the booking form. */
export const BookingReceivedTemplate = ({
  answers,
  cardTitle,
  cardUrl,
  clientEmail,
  clientName,
  clientPhone,
  extras,
  packageLine,
  sessionType,
  stageName,
  studioName,
  total,
  whatsappUrl,
}: BookingReceivedTemplateProps) => (
  <Shell
    footer="Recibes este aviso porque eres la dueña del estudio en Uphotox."
    preview={`${clientName} reservó ${sessionType} desde tu formulario`}
    studioName={studioName}
  >
    <Eyebrow>Nueva reserva</Eyebrow>
    <Heading>{cardTitle}</Heading>
    <Text className="m-0 mb-4 text-[15px]" style={{ color: colors.ink }}>
      {`${clientName} reservó ${sessionType} desde tu formulario. Escríbele para confirmar la fecha.`}
    </Text>
    <Section
      className="mb-4 px-4 py-3"
      style={{ border: `1px solid ${colors.border}` }}
    >
      <Text className="m-0 mb-1 text-[11px] uppercase" style={label}>
        Sesión
      </Text>
      <Text className="m-0 text-[14px] leading-relaxed">{sessionType}</Text>
      {packageLine ? (
        <Text className="m-0 text-[14px] leading-relaxed">{packageLine}</Text>
      ) : null}
      {extras.map((line) => (
        <Text className="m-0 text-[14px] leading-relaxed" key={line}>
          + {line}
        </Text>
      ))}
      {total ? (
        <Text className="m-0 font-bold text-[14px] leading-relaxed">
          Total: {total}
        </Text>
      ) : null}
    </Section>
    <Section
      className="mb-4 px-4 py-3"
      style={{ border: `1px solid ${colors.border}` }}
    >
      <Text className="m-0 mb-1 text-[11px] uppercase" style={label}>
        Contacto
      </Text>
      {clientPhone ? (
        <Text className="m-0 text-[14px] leading-relaxed">
          WhatsApp: {clientPhone}
        </Text>
      ) : null}
      {clientEmail ? (
        <Text className="m-0 text-[14px] leading-relaxed">
          Correo: {clientEmail}
        </Text>
      ) : null}
    </Section>
    {answers.length > 0 ? (
      <Section
        className="mb-4 px-4 py-3"
        style={{ borderLeft: `2px solid ${colors.signalInk}` }}
      >
        <Text className="m-0 mb-1 text-[11px] uppercase" style={label}>
          Respuestas
        </Text>
        {answers.map((item) => (
          <Text
            className="m-0 mb-1 text-[14px] leading-relaxed"
            key={item.label}
            style={{ whiteSpace: "pre-line" }}
          >
            <strong>{item.label}</strong> {item.answer}
          </Text>
        ))}
      </Section>
    ) : null}
    {stageName ? (
      <Text
        className="m-0 mb-6 text-[12px] uppercase"
        style={{
          color: colors.muted,
          fontFamily: mono,
          letterSpacing: "0.15em",
        }}
      >
        La tarjeta está en «{stageName}»
      </Text>
    ) : null}
    <Section>
      <Button
        className="mr-3 mb-3 px-6 py-3 font-bold text-[13px] uppercase"
        href={cardUrl}
        style={{
          backgroundColor: colors.signal,
          color: colors.ink,
          fontFamily: mono,
          letterSpacing: "0.14em",
        }}
      >
        Abrir la tarjeta
      </Button>
      {whatsappUrl ? (
        <Button
          className="mb-3 px-6 py-3 font-bold text-[13px] uppercase"
          href={whatsappUrl}
          style={{
            border: `1px solid ${colors.ink}`,
            color: colors.ink,
            fontFamily: mono,
            letterSpacing: "0.14em",
          }}
        >
          Escribir por WhatsApp
        </Button>
      ) : null}
    </Section>
  </Shell>
);

BookingReceivedTemplate.PreviewProps = {
  answers: [
    { label: "¿Cómo se llama el bebé?", answer: "Mateo" },
    { label: "¿Cuándo cumple un año?", answer: "6 de diciembre de 2026" },
  ],
  cardTitle: "Mateo · Smash Cake",
  cardUrl: "http://localhost:3000/tableros/1?tarjeta=1",
  clientEmail: "ana@gmail.com",
  clientName: "Ana García",
  clientPhone: "+1 786 555 1234",
  extras: ["Decoración personalizada · $200"],
  packageLine: "12 fotos + libro 6x6 · $485",
  sessionType: "Smash Cake",
  stageName: "Solicitud recibida",
  studioName: "Estudio Luz",
  total: "$685",
  whatsappUrl: "https://wa.me/17865551234",
};

export default BookingReceivedTemplate;
