import { Button, Link, Section, Text } from "@react-email/components";
import {
  colors,
  Heading,
  mono,
  Paragraphs,
  Shell,
  WhatsappBlock,
} from "../components/shell";

const primaryButton = {
  backgroundColor: colors.signal,
  color: colors.ink,
  fontFamily: mono,
  letterSpacing: "0.14em",
};

interface CampaignTemplateProps {
  /** Already filled with the client's values. */
  readonly body: string;
  readonly button?: { readonly label: string; readonly url: string } | null;
  readonly heading?: string | null;
  /** Studio logo (Ajustes → Marca), shown instead of its name. */
  readonly logoUrl?: string | null;
  /** Printed at the foot (CAN-SPAM). */
  readonly postalAddress: string;
  readonly preview: string;
  readonly studioName: string;
  /** Page where the client stops getting campaigns. */
  readonly unsubscribeUrl: string;
  /** wa.me link to the studio; the contact block is hidden without it. */
  readonly whatsappUrl?: string | null;
}

/**
 * A studio's marketing email (Campañas): its own text and button, the
 * studio's WhatsApp for questions (never «reply»), and the address and
 * unsubscribe link every campaign must carry.
 */
export const CampaignTemplate = ({
  body,
  button,
  heading,
  logoUrl,
  postalAddress,
  preview,
  studioName,
  unsubscribeUrl,
  whatsappUrl,
}: CampaignTemplateProps) => (
  <Shell
    footer={`${studioName} · ${postalAddress}`}
    footerExtra={
      <Text className="m-0 text-xs" style={{ color: colors.muted }}>
        Recibes este correo porque eres cliente de {studioName}.{" "}
        <Link href={unsubscribeUrl} style={{ color: colors.muted }}>
          No quiero recibir más correos como este
        </Link>
        .
      </Text>
    }
    logoUrl={logoUrl}
    preview={preview}
    studioName={studioName}
  >
    {heading ? <Heading>{heading}</Heading> : null}
    <Paragraphs text={body} />
    {button ? (
      <Section className="mt-2">
        <Button
          className="px-6 py-3 font-bold text-[13px] uppercase"
          href={button.url}
          style={primaryButton}
        >
          {button.label}
        </Button>
      </Section>
    ) : null}
    {whatsappUrl ? <WhatsappBlock href={whatsappUrl} /> : null}
  </Shell>
);

CampaignTemplate.PreviewProps = {
  body: "Hola Ana,\n\n¡Teo cumple 6 meses el 10 de diciembre! Es el momento perfecto para su sesión.",
  button: {
    label: "Reservar sesión",
    url: "https://app.uphotox.com/reservar/estudio",
  },
  heading: "¡Teo cumple 6 meses!",
  postalAddress: "123 Main St, Miami, FL 33101",
  preview: "¡Teo cumple 6 meses!",
  studioName: "Lente Libre",
  unsubscribeUrl: "https://app.uphotox.com/baja/0000",
  whatsappUrl: "https://wa.me/17865550100",
} satisfies CampaignTemplateProps;

export default CampaignTemplate;
