import { Button, Text } from "@react-email/components";
import { colors, Eyebrow, Heading, mono, Shell } from "../components/shell";

interface TrialNoticeTemplateProps {
  /** «21 de diciembre». */
  readonly endsOn: string;
  /** ending: 2 days or fewer left; ended: the trial is over. */
  readonly kind: "ending" | "ended";
  readonly planUrl: string;
  /** «$19 al mes». */
  readonly price: string;
  readonly studioName: string;
}

/** Sent by Uphotox to the studio's owner near and at the end of the trial. */
export const TrialNoticeTemplate = ({
  endsOn,
  kind,
  planUrl,
  price,
  studioName,
}: TrialNoticeTemplateProps) => (
  <Shell
    footer="Recibes este aviso porque eres la dueña del estudio en Uphotox."
    preview={
      kind === "ending"
        ? `Tu prueba gratis de Uphotox termina el ${endsOn}`
        : "Tu prueba gratis de Uphotox terminó"
    }
    studioName="Uphotox"
  >
    <Eyebrow>
      {kind === "ending" ? "Prueba gratis" : "Prueba terminada"}
    </Eyebrow>
    <Heading>
      {kind === "ending"
        ? `Tu prueba termina el ${endsOn}`
        : "Tu prueba gratis terminó"}
    </Heading>
    <Text className="m-0 mb-4 text-[15px]" style={{ color: colors.ink }}>
      {kind === "ending"
        ? `Esperamos que ${studioName} le esté sacando partido a Uphotox. Para seguir sin cortes, elige tu plan (${price}): no se te cobra hasta que acabe la prueba.`
        : `Para volver a entrar a ${studioName} en Uphotox, elige tu plan (${price}). Todo lo que hiciste sigue guardado, y tu formulario y tus galerías siguen abiertos unos días para tus clientes.`}
    </Text>
    <Button
      className="mb-3 px-6 py-3 font-bold text-[13px] uppercase"
      href={planUrl}
      style={{
        backgroundColor: colors.signal,
        color: colors.ink,
        fontFamily: mono,
        letterSpacing: "0.14em",
      }}
    >
      Elegir mi plan
    </Button>
  </Shell>
);

export default TrialNoticeTemplate;
