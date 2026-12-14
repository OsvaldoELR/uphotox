// «Primeros pasos» on the Panel: what a new studio's owner still has to set
// up. Pure, so the order and the rules are tested.

export interface FirstStepsInput {
  readonly billingStatus: string;
  readonly boards: number;
  readonly formEnabled: boolean;
  readonly hasLogo: boolean;
  readonly members: number;
  readonly modules: readonly string[];
  readonly sessionTypes: number;
  readonly whatsapp: boolean;
}

export interface FirstStep {
  readonly done: boolean;
  readonly href: string;
  readonly id: string;
  /** Not needed to start (does not keep the list open). */
  readonly optional?: boolean;
  readonly text: string;
  readonly title: string;
}

export const firstSteps = (input: FirstStepsInput): FirstStep[] => {
  const steps: FirstStep[] = [
    {
      id: "whatsapp",
      title: "Tu WhatsApp",
      text: "Sale en cada correo a tus clientes para que te escriban.",
      href: "/ajustes/estudio",
      done: input.whatsapp,
    },
    {
      id: "brand",
      title: "Tu logo y tu color",
      text: "Tu formulario, tus galerías y tus correos con tu marca.",
      href: "/ajustes/marca",
      done: input.hasLogo,
    },
  ];

  if (input.modules.includes("catalog")) {
    steps.push({
      id: "offers",
      title: "Tus ofertas",
      text: "Tipos de sesión, paquetes y extras. Puedes pegar tu lista de precios.",
      href: "/ajustes/ofertas",
      done: input.sessionTypes > 0,
    });
  }

  if (input.modules.includes("booking")) {
    steps.push({
      id: "form",
      title: "Tu formulario de reserva",
      text: "Revísalo, enciéndelo y comparte el enlace.",
      href: "/ajustes/formulario",
      done: input.formEnabled,
    });
  }

  steps.push(
    {
      id: "board",
      title: "Tu primer tablero",
      text: "Las etapas por las que pasa cada sesión.",
      href: "/tableros",
      done: input.boards > 0,
    },
    {
      id: "team",
      title: "Tu equipo",
      text: "Usuarios para quien trabaja contigo, con sus permisos.",
      href: "/equipo",
      done: input.members > 1,
      optional: true,
    },
    {
      id: "plan",
      title: "Tu plan",
      text: "Elígelo cuando quieras: no se cobra hasta que acabe la prueba.",
      href: "/plan",
      done: ["active", "past_due", "comp"].includes(input.billingStatus),
    }
  );

  return steps;
};

/** The list shows while a step that is not optional is still to do. */
export const firstStepsPending = (steps: readonly FirstStep[]) =>
  steps.some((step) => !(step.done || step.optional));
