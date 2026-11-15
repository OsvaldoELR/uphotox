import { Button, Section, Text } from "@react-email/components";
import { colors, Eyebrow, Heading, mono, Shell } from "../components/shell";

interface FullGalleryRequestedTemplateProps {
  readonly cardTitle: string;
  readonly clientName: string;
  readonly galleryUrl: string;
  /** Formatted, e.g. «$100». */
  readonly price: string;
  readonly studioName: string;
}

/**
 * Sent to the owner and the card's assignee when a client asks for the full
 * unedited gallery from their gallery page («La quiero»).
 */
export const FullGalleryRequestedTemplate = ({
  cardTitle,
  clientName,
  galleryUrl,
  price,
  studioName,
}: FullGalleryRequestedTemplateProps) => (
  <Shell
    footer="Recibes este aviso porque eres la dueña del estudio o la responsable de la tarjeta en Uphotox."
    preview={`${clientName} quiere la galería completa de «${cardTitle}»`}
    studioName={studioName}
  >
    <Eyebrow>Galería completa pedida</Eyebrow>
    <Heading>{cardTitle}</Heading>
    <Text className="m-0 mb-4 text-[15px]" style={{ color: colors.ink }}>
      {`${clientName} pidió la galería completa sin editar (${price}). Escríbele para coordinarla y, cuando se la entregues, márcala como entregada en la galería.`}
    </Text>
    <Text
      className="m-0 mb-6 text-[12px] uppercase"
      style={{ color: colors.muted, fontFamily: mono, letterSpacing: "0.15em" }}
    >
      Está en Galerías → «Galería completa por entregar»
    </Text>
    <Section>
      <Button
        className="px-6 py-3 font-bold text-[13px] uppercase"
        href={galleryUrl}
        style={{
          backgroundColor: colors.signal,
          color: colors.ink,
          fontFamily: mono,
          letterSpacing: "0.14em",
        }}
      >
        Ver la galería
      </Button>
    </Section>
  </Shell>
);

FullGalleryRequestedTemplate.PreviewProps = {
  cardTitle: "Mateo · Smash Cake",
  clientName: "Ana García",
  galleryUrl: "http://localhost:3000/galerias/1",
  price: "$100",
  studioName: "Estudio Luz",
};

export default FullGalleryRequestedTemplate;
