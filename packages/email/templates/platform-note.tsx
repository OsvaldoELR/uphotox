import { Button, Link, Section, Text } from "@react-email/components";
import {
  colors,
  Eyebrow,
  Heading,
  mono,
  Paragraphs,
  Shell,
} from "../components/shell";

interface PlatformNoteTemplateProps {
  /** Already filled (merge fields replaced). */
  readonly body: string;
  readonly button?: { readonly label: string; readonly url: string } | null;
  /** Facts in two columns (a call: when, how, the studio…). */
  readonly details?: readonly {
    readonly label: string;
    readonly value: string;
  }[];
  readonly eyebrow?: string | null;
  readonly heading?: string | null;
  readonly preview: string;
  /** A second, quieter button. */
  readonly secondary?: { readonly label: string; readonly url: string } | null;
  /** «No quiero más consejos» (onboarding tips only). */
  readonly stopUrl?: string | null;
}

/**
 * An email from Uphotox itself to a studio's owner or to the Uphotox team:
 * onboarding tips («Acompañamiento»), set-up calls and courtesy days. Uphotox
 * branded (not the studio's), and the owner may reply: it reaches Osvaldo.
 */
export const PlatformNoteTemplate = ({
  body,
  button,
  details,
  eyebrow,
  heading,
  preview,
  secondary,
  stopUrl,
}: PlatformNoteTemplateProps) => (
  <Shell
    footer="Uphotox · Upgradix LLC · Florida, EE. UU."
    footerExtra={
      stopUrl ? (
        <Text className="m-0 text-xs" style={{ color: colors.muted }}>
          Te escribimos porque estás empezando con Uphotox.{" "}
          <Link href={stopUrl} style={{ color: colors.muted }}>
            No quiero más consejos
          </Link>
          .
        </Text>
      ) : null
    }
    preview={preview}
    studioName="Uphotox"
  >
    {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
    {heading ? <Heading>{heading}</Heading> : null}
    <Paragraphs text={body} />
    {details && details.length > 0 ? (
      <Section
        className="mb-4 px-4 py-3"
        style={{ backgroundColor: colors.lightbox }}
      >
        {details.map((row) => (
          <Text
            className="m-0 mb-1 text-[14px]"
            key={row.label}
            style={{ color: colors.ink, whiteSpace: "pre-line" }}
          >
            <span style={{ color: colors.muted }}>{row.label}: </span>
            {row.value}
          </Text>
        ))}
      </Section>
    ) : null}
    {button ? (
      <Section className="mt-2">
        <Button
          className="px-6 py-3 font-bold text-[13px] uppercase"
          href={button.url}
          style={{
            backgroundColor: colors.signal,
            color: colors.ink,
            fontFamily: mono,
            letterSpacing: "0.14em",
          }}
        >
          {button.label}
        </Button>
      </Section>
    ) : null}
    {secondary ? (
      <Text className="m-0 mt-4 text-[14px]">
        <Link href={secondary.url} style={{ color: colors.signalInk }}>
          {secondary.label} →
        </Link>
      </Text>
    ) : null}
  </Shell>
);

PlatformNoteTemplate.PreviewProps = {
  body: "Hola Ana:\n\nSé lo confuso que puede ser empezar con un programa nuevo. Agenda una llamada de 15 minutos conmigo y lo dejamos configurado juntos.\n\nOsvaldo",
  button: {
    label: "Agendar mi llamada",
    url: "https://app.uphotox.com/llamada",
  },
  heading: "15 minutos y tu estudio queda montado",
  preview: "Ana, ¿lo dejamos listo juntos?",
  stopUrl: "https://app.uphotox.com/consejos/baja/0000",
} satisfies PlatformNoteTemplateProps;

export default PlatformNoteTemplate;
