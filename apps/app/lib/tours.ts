// First-visit guides of the app (driver.js): one per screen. The first time
// someone opens a screen, its guide dims the page and highlights each part
// with what it is for; the «Guía» button in the screen's header replays it.
// Each person sees a guide once on any device (public.tours_seen).
//
// A step points at the elements marked data-tour="<target>" in the screen;
// when the target is a list, the first one visible wins (the sidebar on a
// computer, the menu button on a phone). Steps whose element is missing or
// hidden (no permission, module off, empty list, phone layout) are skipped,
// so one guide fits every role and screen size. __tests__/tours.test.ts
// checks that every target exists in the code.
//
// Texts are plain Spanish with «» quotes, written for the studio owner
// (driver.js shows them as HTML: keep them static, never user data).

export type TourSide = "top" | "bottom" | "left" | "right";

export interface TourStep {
  readonly side?: TourSide;
  /** data-tour key(s) of the element to highlight; none = a centred card. */
  readonly target?: string | readonly string[];
  readonly text: string;
  readonly title: string;
}

export interface Tour {
  /** data-tour key of the «Guía» button that replays this guide. */
  readonly button: string;
  readonly id: string;
  readonly label: string;
  readonly steps: readonly TourStep[];
}

/** Added at the end of every guide: how to see it again. */
export const closingStep = (button: string): TourStep => ({
  target: button,
  title: "Esta guía, cuando quieras",
  text: "Toca este botón («Guía») para verla otra vez. Y si te surge una duda, «Ayuda» en el menú te lo explica.",
  side: "bottom",
});

const PAGE_BUTTON = "tour-button";

const tour = (
  id: string,
  label: string,
  steps: readonly TourStep[],
  button = PAGE_BUTTON
): Tour => ({ id, label, steps, button });

export const TOURS = [
  tour("panel", "Panel", [
    {
      title: "Bienvenida a Uphotox",
      text: "Este es tu estudio por dentro. La primera vez que entras en cada pantalla te enseñamos para qué sirve cada parte. Si prefieres verla luego, ciérrala con la X.",
    },
    {
      target: ["sidebar-nav", "menu-button"],
      title: "El menú",
      text: "Desde aquí vas a cada parte del estudio: Tableros, Agenda, Clientes, Marketing, Galerías, Equipo y Ajustes. En el móvil se abre con este botón.",
      side: "right",
    },
    {
      target: "search",
      title: "Buscar",
      text: "Escribe un nombre, un teléfono o un correo y encuentra al cliente o su sesión.",
      side: "right",
    },
    {
      target: "first-steps",
      title: "Primeros pasos",
      text: "Lo que te falta para dejar el estudio listo. Cada paso se marca solo cuando lo haces; tócalo para ir a su pantalla.",
    },
    {
      target: "today-tasks",
      title: "Tus tareas de hoy",
      text: "Las llamadas y los mensajes que te tocan hoy. Márcalos al hacerlos y quedan en la ficha del cliente.",
    },
    {
      target: "panel-boards",
      title: "Tus tableros",
      text: "Cuántas sesiones hay en cada etapa. Toca un tablero para abrirlo.",
    },
    {
      target: "storage",
      title: "Tu espacio",
      text: "Cuánto ocupan las fotos finales de tus entregas y cuánto tienes en total. Tócalo para ver tus entregas.",
      side: "right",
    },
    {
      target: "help",
      title: "Ayuda",
      text: "¿Una duda? Pregúntala aquí como se la harías a una persona: te explica cómo se hace y te lleva a la pantalla.",
      side: "right",
    },
  ]),
  tour("tableros", "Tableros", [
    {
      title: "Tus tableros",
      text: "Cada tablero es el camino de un tipo de sesión, de la reserva a la entrega. Cada cliente es una tarjeta que avanza de etapa en etapa.",
    },
    {
      target: "new-board",
      title: "Nuevo tablero",
      text: "Créalo con las etapas típicas de un estudio o vacío, y luego cámbiale lo que quieras.",
    },
    {
      target: "board-list",
      title: "Cada tablero",
      text: "Ves cuántas tarjetas hay en cada etapa. Tócalo para abrirlo.",
    },
  ]),
  tour("tablero", "Tablero", [
    {
      target: ["stage-tabs", "stage-columns"],
      title: "Las etapas",
      text: "Cada columna es un paso de la sesión: agendada, realizada, fotos enviadas, elegidas, en edición, entregadas. En el móvil ves una etapa a la vez: cámbiala aquí.",
    },
    {
      target: "add-client",
      title: "Añadir un cliente",
      text: "Escribe su nombre, su WhatsApp y su correo, y su tarjeta aparece en esta etapa. Las reservas del formulario entran solas.",
    },
    {
      target: "card",
      title: "La tarjeta",
      text: "Cada tarjeta es una sesión con su cliente. Tócala para ver y cambiar todo: fecha, paquete, notas, foto y galería.",
    },
    {
      target: ["card-move", "card"],
      title: "Cambiar de etapa",
      text: "Arrastra la tarjeta a otra columna o usa «Mover a…». Si la etapa avisa al cliente, le llega su correo solo.",
    },
    {
      target: "stage-settings",
      title: "Configurar la etapa",
      text: "Su nombre y si avisa al cliente por correo al llegar, con tu propio mensaje.",
      side: "left",
    },
    {
      target: "email-status",
      title: "Avisos por correo",
      text: "Te dice si los correos a los clientes están funcionando.",
    },
    {
      target: "board-menu",
      title: "Más opciones",
      text: "Cambia el nombre del tablero, ordena sus etapas o elimínalo.",
      side: "left",
    },
  ]),
  tour(
    "tarjeta",
    "Tarjeta",
    [
      {
        title: "La tarjeta por dentro",
        text: "Aquí está todo de esta sesión. Lo de arriba (etapa, foto y galería) se aplica al momento; lo de abajo se guarda con «Guardar».",
      },
      {
        target: "card-stage",
        title: "Etapa",
        text: "Cámbiala también desde aquí. Si la nueva etapa avisa al cliente, le llega su correo.",
      },
      {
        target: "card-gallery",
        title: "Galería de selección",
        text: "Sube las fotos y envíale el enlace al cliente para que elija sus favoritas. Al enviarla, la tarjeta pasa sola a su etapa.",
      },
      {
        target: "card-payments",
        title: "Pagos",
        text: "Lo pagado y lo que falta. «Pedir un pago» crea un enlace para mandar por WhatsApp o correo, y «Apuntar un pago» guarda lo que te pagan en efectivo o por Zelle.",
      },
      {
        target: "card-client",
        title: "El cliente",
        text: "Su nombre, su correo y su teléfono. Sin correo no recibe los avisos de cada etapa.",
      },
      {
        target: "card-package",
        title: "Paquete",
        text: "El tipo de sesión, el paquete y los extras de tus Ofertas. Si las notas de la reserva los dicen, la tarjeta te los propone.",
      },
      {
        target: "card-session",
        title: "Fecha y responsable",
        text: "La fecha sale en la Agenda y en los recordatorios. El responsable es quien se encarga de la sesión.",
      },
      {
        target: "card-notes",
        title: "Notas",
        text: "Lo que el cliente contó al reservar y lo que quieras recordar.",
      },
      {
        target: "card-save",
        title: "Guardar",
        text: "Guarda el título, el cliente, el paquete, la fecha y las notas.",
      },
      {
        target: "card-history",
        title: "Historial",
        text: "Quién movió la tarjeta y cuándo, y los correos que recibió el cliente.",
      },
    ],
    "card-tour-button"
  ),
  tour("clientes", "Clientes", [
    {
      title: "Tus clientes",
      text: "Cada persona con sus sesiones, sus fechas importantes y su historial. Se crean solos al reservar en tu formulario o al añadir una tarjeta.",
    },
    {
      target: "client-search",
      title: "Buscar",
      text: "Por nombre, teléfono, correo, nombre del niño o etiqueta.",
    },
    {
      target: "client-status",
      title: "Por estado",
      text: "Interesado (aún sin sesión), Cliente, Recurrente (más de una sesión) e Inactivo (más de un año sin venir).",
    },
    {
      target: "client-sort",
      title: "Orden",
      text: "Primero quien tiene sesión pronto, los que llegaron hace poco o por nombre.",
    },
    {
      target: "client-import",
      title: "Importar CSV",
      text: "Trae desde un archivo los clientes que ya tenías agendados: entran con su tarjeta en la etapa que elijas.",
    },
    {
      target: "client-new",
      title: "Nuevo cliente",
      text: "Para quien te escribe pidiendo precios y todavía no tiene sesión.",
    },
    {
      target: "client-list",
      title: "La ficha",
      text: "Toca un cliente para ver su ficha completa.",
    },
  ]),
  tour("cliente", "Ficha del cliente", [
    {
      target: "client-header",
      title: "Su ficha",
      text: "Su estado, desde cuándo es cliente, sus sesiones y cuánto lleva en ellas. Escríbele por WhatsApp, llámalo o mándale un correo con un toque.",
    },
    {
      target: "client-tags",
      title: "Etiquetas",
      text: "Palabras para encontrarlo y filtrarlo después: «vip», «navidad», «referido»…",
    },
    {
      target: "client-tasks",
      title: "Tareas",
      text: "Lo que hay que hacer con este cliente, con fecha y responsable.",
    },
    {
      target: "client-timeline",
      title: "Historial",
      text: "Apunta llamadas, mensajes y notas. También salen solos sus movimientos en los tableros y los correos que recibió.",
    },
    {
      target: "client-dates",
      title: "Fechas importantes",
      text: "Cumpleaños de los niños y fechas de parto. Las rellena el formulario de reserva, y tus automatizaciones las usan para escribirle a tiempo.",
    },
    {
      target: "client-sessions",
      title: "Sesiones",
      text: "Todas sus tarjetas. «Abrir» te lleva a la tarjeta en su tablero.",
    },
    {
      target: "client-details",
      title: "Datos",
      text: "Su nombre, teléfono, correo y las notas que valen para todas sus sesiones.",
    },
  ]),
  tour("galerias", "Galerías", [
    {
      title: "Galerías de selección",
      text: "Tu cliente elige aquí sus fotos favoritas, sin cuenta y desde el móvil. Una galería se crea desde la tarjeta de la sesión, con «Crear galería».",
    },
    {
      target: "gallery-search",
      title: "Buscar y filtrar",
      text: "Por cliente o sesión, y por estado: esperando al cliente, elegidas, enlaces que caducan pronto, extras, libro y canvas…",
    },
    {
      target: "gallery-list",
      title: "Cada galería",
      text: "Tócala para subir fotos, enviarla y ver lo que eligió el cliente.",
    },
  ]),
  tour("galeria", "Galería", [
    {
      target: "gallery-stats",
      title: "De un vistazo",
      text: "Fotos subidas, las que eligió el cliente, las que incluye su paquete y las extras que paga aparte.",
    },
    {
      target: "gallery-share",
      title: "El cliente",
      text: "Envíale el enlace por correo o por WhatsApp. Cuando confirme, aquí tienes la lista de fotos para pegar en el filtro de Lightroom.",
    },
    {
      target: "gallery-upload",
      title: "Subir fotos",
      text: "Arrastra los JPG que exportaste de Lightroom, con su nombre original. Las que ya estén subidas se saltan.",
    },
    {
      target: "gallery-package",
      title: "Paquete",
      text: "Cuántas fotos incluye y el libro o canvas, que el cliente elige entre sus favoritas.",
    },
    {
      target: "gallery-photos",
      title: "Las fotos",
      text: "Todas las subidas; el corazón marca las que eligió el cliente.",
    },
  ]),
  tour("entregas", "Entregas", [
    {
      title: "Las fotos finales",
      text: "Aquí entregas las fotos ya editadas, en alta y sin comprimir. Una entrega se crea desde la tarjeta de la sesión, con «Preparar entrega».",
    },
    {
      target: "delivery-search",
      title: "Buscar y filtrar",
      text: "Encuentra las que faltan por enviar, las que el cliente no ha descargado y las que caducan pronto.",
    },
    {
      target: "delivery-list",
      title: "Cada entrega",
      text: "Tócala para subir fotos, enviarla y ver si el cliente ya la descargó.",
    },
  ]),
  tour("entrega", "Entrega", [
    {
      target: "delivery-upload",
      title: "Subir las fotos finales",
      text: "Arrastra los JPG ya editados. Se guardan tal cual, sin comprimir. Si subes otra versión con el mismo nombre, sustituye a la anterior.",
    },
    {
      target: "delivery-share",
      title: "Enviar al cliente",
      text: "Le llega un correo con su enlace para verlas y descargarlas todas, en el ordenador o en su móvil, sin cuenta. Aquí ves si ya lo abrió y puedes alargar el plazo.",
    },
    {
      target: "delivery-photos",
      title: "Las fotos",
      text: "Lo que recibirá el cliente. Puedes quitar o añadir fotos también después de enviarla.",
    },
    {
      target: "delivery-look",
      title: "Tema y portada",
      text: "Elige la foto con la que se abre la entrega, la parte que siempre se ve y uno de los cinco temas. Lo ves al momento, en ordenador y en móvil, y se guarda con «Guardar tema y portada».",
    },
  ]),
  tour("agenda", "Agenda", [
    {
      title: "Tu agenda",
      text: "Las sesiones de tus tableros que tienen fecha, los días bloqueados y los eventos del equipo, en un solo calendario.",
    },
    {
      target: "agenda-views",
      title: "Mes, semana, día o lista",
      text: "Cambia la vista. En el móvil se leen mejor «Lista» y «Día».",
    },
    {
      target: "agenda-nav",
      title: "Moverte por las fechas",
      text: "«Hoy» vuelve al día de hoy; las flechas pasan al anterior o al siguiente.",
    },
    {
      target: "agenda-new",
      title: "Nueva",
      text: "Añade una sesión (crea su tarjeta), un bloqueo (vacaciones, un día libre) o un evento. También puedes tocar una hora libre del calendario.",
    },
    {
      target: "agenda-find",
      title: "Buscar hueco",
      text: "Te propone las próximas horas libres según tu horario, lo que dura la sesión y lo que ya está agendado.",
    },
    {
      target: "agenda-calendar",
      title: "Las sesiones",
      text: "Toca una sesión para abrir su tarjeta. Las horas rayadas están cerradas, y las sesiones con borde discontinuo esperan que confirmes la fecha.",
    },
    {
      target: "agenda-google",
      title: "Google Calendar",
      text: "Tu enlace privado para ver estas sesiones en Google Calendar o en el calendario del móvil.",
    },
    {
      target: "agenda-import",
      title: "Importar",
      text: "Trae lo que ya tienes en Google Calendar (el archivo que exporta) como bloqueos, para que nadie reserve encima.",
    },
  ]),
  tour("marketing", "Marketing", [
    {
      target: "marketing-tabs",
      title: "Marketing",
      text: "Automatizaciones que trabajan solas, envíos a muchos clientes a la vez y las tareas del equipo.",
    },
    {
      target: "marketing-presets",
      title: "Nueva automatización",
      text: "Elige una plantilla: meses y cumpleaños, fecha de parto, recordatorio de la sesión, días después de una etapa… Luego cambias el texto a tu gusto.",
    },
    {
      target: "marketing-list",
      title: "Tus automatizaciones",
      text: "Cada mañana miran a quién le toca y le mandan su correo o crean una tarea, una sola vez por fecha. Enciéndelas o apágalas aquí.",
    },
  ]),
  tour("envios", "Envíos", [
    {
      target: "marketing-tabs",
      title: "Envíos",
      text: "Un correo que mandas una vez a muchos clientes: mini sesiones, una promoción, un aviso. Para lo que se repite solo, usa Automatizaciones.",
    },
    {
      target: "marketing-presets",
      title: "Nuevo envío",
      text: "Elige una plantilla o empieza en blanco. Después escribes el texto y eliges a quién le llega: por etapa, etiqueta, estado o tipo de sesión.",
    },
    {
      target: "broadcasts-list",
      title: "Tus envíos",
      text: "Los borradores y los que ya mandaste, con cuántos correos salieron. Quien se dio de baja nunca los recibe.",
    },
  ]),
  tour("tareas", "Tareas", [
    {
      target: "tasks-new",
      title: "Nueva tarea",
      text: "Una llamada, un mensaje o un recordatorio, con fecha y responsable.",
    },
    {
      target: "tasks-scope",
      title: "Las tuyas o las del equipo",
      text: "Las que te tocan, las que diste a otros y, si puedes verlas, las de todo el equipo.",
    },
    {
      target: "tasks-groups",
      title: "Por fecha",
      text: "Atrasadas, de hoy, próximas y sin fecha. Márcalas al hacerlas y quedan en la ficha del cliente.",
    },
  ]),
  tour("ofertas", "Ofertas", [
    {
      title: "Tus ofertas",
      text: "Lo que vende tu estudio: tipos de sesión, sus paquetes y los extras. De aquí salen el formulario de reserva, la tarjeta y la galería.",
    },
    {
      target: "offers-ai",
      title: "Crear con IA",
      text: "Pega tu lista de precios o sube capturas y la IA te propone tus sesiones y paquetes. Tú eliges qué se añade; revisa bien los precios.",
    },
    {
      target: "offers-types",
      title: "Tipos de sesión y paquetes",
      text: "Cada tipo de sesión con su foto, su texto y sus paquetes: precio, fotos incluidas y libro o canvas.",
    },
    {
      target: "offers-extras",
      title: "Extras",
      text: "Lo que se suma al paquete con su precio: maquillaje, decoración, otra sesión…",
    },
  ]),
  tour("formulario", "Formulario de reserva", [
    {
      title: "Tu formulario de reserva",
      text: "Tu enlace para que los clientes reserven solos: eligen sesión, paquete y extras, contestan tus preguntas y dejan sus datos. Cada reserva entra como cliente y tarjeta.",
    },
    {
      target: "form-enabled",
      title: "Recibir reservas",
      text: "Enciéndelo cuando esté listo. Apagado, el enlace dice que las reservas están cerradas.",
    },
    {
      target: "form-settings",
      title: "Enlace y destino",
      text: "Tu dirección, en qué tablero y etapa entra cada reserva, y los textos de bienvenida y de gracias.",
    },
    {
      target: "form-schedule",
      title: "Fecha y hora",
      text: "Sin fecha, reserva directa en tus horas libres o solicitud que tú confirmas.",
    },
    {
      target: "form-questions",
      title: "Preguntas",
      text: "Las de todas las sesiones y las de cada tipo. Arrástralas para cambiar el orden.",
    },
    {
      target: "form-share",
      title: "Compartir",
      text: "El código QR y el código para ponerlo dentro de tu web.",
    },
    {
      target: "form-appearance",
      title: "Apariencia",
      text: "La foto de portada. El logo y el color salen de Ajustes → Marca.",
    },
  ]),
  tour("equipo", "Equipo", [
    {
      title: "Tu equipo",
      text: "Cada persona entra con su propio correo y ve solo lo que le dejes.",
    },
    {
      target: "team-add",
      title: "Añadir usuario",
      text: "Pon su nombre, su correo y una contraseña, y elige su rol y sus permisos.",
    },
    {
      target: "team-list",
      title: "Cada persona",
      text: "Tócala para cambiar sus permisos, limitarla a las tarjetas que tenga asignadas o quitarle el acceso.",
    },
  ]),
  tour("pagos", "Pagos", [
    {
      title: "Tus cobros",
      text: "Aquí ves lo que te pagan tus clientes con tarjeta. Viene de tu cuenta de Stripe, pero no tienes que entrar en Stripe: todo está aquí.",
    },
    {
      target: "payments-tabs",
      title: "Saldo, cobros y más",
      text: "«Saldo»: lo que tienes y lo que va a tu banco. «Cobros»: cada pago, y devolverlo. «Disputas»: si un cliente reclama. «Documentos»: el 1099.",
    },
    {
      title: "¿Cuándo llega el dinero?",
      text: "Stripe lo manda solo a tu banco cada día y tarda 1 o 2 días hábiles. Si lo necesitas antes, el pago instantáneo cuesta el 1 %.",
    },
  ]),
  tour("ajustes-pagos", "Ajustes · Pagos", [
    {
      target: "payments-checklist",
      title: "Antes de empezar",
      text: "Ten esto a mano y el alta te lleva unos 5 minutos. Lo escribes directamente en Stripe: Uphotox no ve tu SSN ni tu banco.",
    },
    {
      target: "payments-steps",
      title: "Cuatro pasos",
      text: "Tu negocio, tú, tu banco y aceptar. Se marcan solos cuando Stripe tiene lo que necesita. Puedes dejarlo a medias y seguir otro día.",
    },
    {
      target: "payments-activate",
      title: "Activar cobros",
      text: "Abre el alta de Stripe aquí mismo. Cuando termines, verás «Listo para cobrar».",
    },
  ]),
  tour("ajustes", "Ajustes", [
    {
      title: "Los ajustes de tu estudio",
      text: "Todo lo que se configura una vez y luego trabaja solo. Lo que cambies aquí vale para todo el equipo.",
    },
    {
      target: "settings-list",
      title: "Un apartado por tema",
      text: "Cada tarjeta abre su página, y abajo te dice cómo está ahora. También los tienes en el menú, debajo de «Ajustes».",
    },
    {
      title: "¿Por dónde empiezo?",
      text: "Por «Estudio» (nombre y WhatsApp), «Marca» (logo y color) y «Ofertas» (tus sesiones y precios). Con eso ya puedes recibir reservas.",
    },
  ]),
  tour("ajustes-estudio", "Ajustes · Estudio", [
    {
      target: "studio-name",
      title: "Nombre del estudio",
      text: "Así firmas los correos que reciben tus clientes.",
    },
    {
      target: "studio-whatsapp",
      title: "Tu WhatsApp",
      text: "Con el código de país. Cada correo al cliente lleva un botón para escribirte por ahí, con el mensaje ya empezado.",
    },
    {
      target: "studio-timezone",
      title: "Zona horaria",
      text: "La hora con la que se ven tus sesiones, tus galerías y tus correos, estés donde estés.",
    },
  ]),
  tour("ajustes-marca", "Ajustes · Marca", [
    {
      target: "brand-logo",
      title: "Tu logo",
      text: "Sale en el formulario de reserva, en la galería y en los correos. Mejor un PNG con el fondo transparente.",
    },
    {
      target: "brand-color",
      title: "Tu color",
      text: "El de los botones y lo que marca el cliente. Elige uno o escribe el tuyo, y pulsa «Guardar color».",
    },
    {
      target: "brand-preview",
      title: "Así lo verán",
      text: "El formulario, la galería y el correo con tu marca. Cambia al momento, antes de guardar.",
    },
  ]),
  tour("ajustes-agenda", "Ajustes · Agenda", [
    {
      target: "agenda-hours",
      title: "Tu horario",
      text: "Qué días abres y a qué horas. Fuera de ellas no se ofrecen citas en tu formulario ni en «Buscar hueco».",
    },
    {
      target: "agenda-sessions",
      title: "Cómo son tus sesiones",
      text: "Cuánto duran si no dices otra cosa, el margen para preparar la siguiente y cuántas puedes hacer a la vez.",
    },
    {
      target: "agenda-slots",
      title: "Qué huecos ofreces",
      text: "Con cuánta antelación se puede reservar y hasta cuántos días por delante.",
    },
    {
      target: "agenda-lengths",
      title: "Duración de cada sesión",
      text: "Un newborn no dura lo mismo que un retrato. Aquí pones también las mini sesiones, que solo se ofrecen en sus fechas.",
    },
  ]),
  tour("ajustes-canales", "Ajustes · Canales", [
    {
      target: "channel-email",
      title: "El correo",
      text: "Enciéndelo para que salgan los correos de Marketing. Los avisos de cada etapa y de las galerías salen siempre, esté encendido o no.",
    },
    {
      target: "channel-address",
      title: "Tu dirección postal",
      text: "La ley de Estados Unidos obliga a ponerla al pie de los correos de Marketing. Sin ella no se puede encender.",
    },
    {
      target: "channel-soon",
      title: "Lo que viene",
      text: "WhatsApp, Instagram y Messenger, para contestar a tus clientes sin salir de Uphotox. Todavía no están.",
    },
  ]),
  tour("ajustes-entrada", "Ajustes · Entrada de clientes", [
    {
      title: "¿Usas otro formulario?",
      text: "Si tus clientes reservan en Typeform o Google Forms, aquí los conectas y entran solos. Si usas el formulario de Uphotox, no necesitas esto.",
    },
    {
      target: "inbound-activate",
      title: "Actívalo",
      text: "Al activarlo te damos una dirección secreta para tu formulario.",
    },
    {
      target: "inbound-url",
      title: "Tu dirección secreta",
      text: "Es la que pegas en Make o Zapier. No la compartas: quien la tenga puede crear clientes en tu estudio.",
    },
    {
      target: "inbound-destination",
      title: "Dónde entran",
      text: "El tablero y la etapa donde aparece la tarjeta de cada cliente nuevo.",
    },
    {
      target: "inbound-steps",
      title: "Cómo conectarlo",
      text: "Los pasos para dejarlo funcionando. Pruébalo con una respuesta tuya antes de usarlo con clientes.",
    },
  ]),
  tour("ajustes-galerias", "Ajustes · Galerías", [
    {
      target: "gallery-extra",
      title: "Precio por foto extra",
      text: "Lo que paga el cliente por cada foto que elige de más. Vale para las galerías que crees desde ahora.",
    },
    {
      target: "gallery-full",
      title: "La galería completa",
      text: "Si la ofreces, el cliente la ve al confirmar su selección y puede pedírtela. Tú pones el precio y qué incluye.",
    },
    {
      target: "gallery-books",
      title: "Tus libros",
      text: "Las medidas que vendes y si llevan contraportada, para que el cliente elija bien sus fotos.",
    },
  ]),
  tour("ajustes-editor", "Ajustes · Editor", [
    {
      target: "editor-defaults",
      title: "Cómo edita la IA",
      text: "Qué limpia, con cuánta exigencia y con qué modelo. Es lo que viene marcado; en cada galería puedes cambiarlo.",
    },
    {
      target: "editor-limit",
      title: "Límite de gasto",
      text: "Cuánto quieres gastar como mucho al mes. Te avisa al llegar al 80 % y se para al llegar al límite.",
    },
    {
      target: "editor-keep",
      title: "Cuánto se guardan",
      text: "Pasados estos días, las fotos del editor se borran de la nube. Descárgalas antes.",
    },
  ]),
  tour("campana", "Escribir en Marketing", [
    {
      target: "campaign-audience",
      title: "Para quién",
      text: "Filtra por etapa, etiqueta, estado o tipo de sesión. Abajo ves a cuántos clientes les llega.",
    },
    {
      target: "campaign-trigger",
      title: "Cuándo sale",
      text: "El motivo (un cumpleaños, una etapa, la fecha de la sesión) y cuántos días antes o después. No sale nada hasta que la enciendas.",
    },
    {
      target: "campaign-actions",
      title: "Qué hace",
      text: "Escribir al cliente, crear una tarea para alguien del equipo, o las dos cosas.",
    },
    {
      target: "campaign-email",
      title: "El correo",
      text: "Cambia el texto a tu gusto. Los campos entre llaves se rellenan solos: {nombre} pasa a ser el nombre de cada cliente.",
    },
    {
      target: "campaign-preview",
      title: "Cómo queda",
      text: "El correo tal como llega, con datos de ejemplo.",
    },
    {
      target: "campaign-save",
      title: "Prueba y guarda",
      text: "«Enviarme una prueba» te lo manda solo a ti. Míralo en el móvil antes de usarlo con clientes.",
    },
  ]),
  tour("importar", "Importar clientes", [
    {
      title: "Trae los clientes que ya tienes",
      text: "Desde una hoja de Excel o Google Sheets. Cada fila se convierte en un cliente con su tarjeta. No se les envía ningún correo.",
    },
    {
      target: "import-file",
      title: "Tu archivo",
      text: "Guárdalo como CSV y arrástralo aquí. Solo hace falta el nombre; el teléfono, el correo y la fecha ayudan mucho.",
    },
    {
      target: "import-template",
      title: "¿No sabes cómo prepararlo?",
      text: "Descarga la plantilla, rellénala y súbela.",
    },
    {
      title: "Lo revisas antes de guardar",
      text: "Después de subirlo dices qué es cada columna, eliges la etapa y ves cómo queda. Si importas dos veces, no se duplican.",
    },
  ]),
  tour("editor", "Editor", [
    {
      title: "Limpieza de fondos con IA",
      text: "Deja limpios el fondo y el suelo de las fotos que eligió cada cliente, sin tocar a las personas.",
    },
    {
      target: "editor-usage",
      title: "Lo que llevas gastado",
      text: "Las fotos y el costo de este mes y del pasado. El límite lo pones en Ajustes → Editor.",
    },
    {
      target: "editor-waiting",
      title: "Listas para limpiar",
      text: "Las galerías con la selección ya confirmada. Entra en una para subir sus fotos.",
    },
    {
      target: "editor-galleries",
      title: "Tus galerías en el editor",
      text: "Las que ya empezaste, con cuántas fotos están listas y cuántas te toca revisar.",
    },
  ]),
  tour("limpieza", "Limpieza de fondos", [
    {
      target: "cleanup-usage",
      title: "Esta galería",
      text: "Cuántas fotos eligió el cliente, cuántas están limpias y cuánto llevas gastado.",
    },
    {
      target: "cleanup-upload",
      title: "Sube las elegidas",
      text: "Expórtalas de Lightroom a tamaño completo y con su nombre original. Uphotox las empareja solo con las que eligió el cliente.",
    },
    {
      target: "cleanup-photos",
      title: "Revisa cada foto",
      text: "Mantén pulsada una para ver la original. Apruébala, pide que la repita con una nota o descártala. Después descargas las aprobadas.",
    },
  ]),
] as const satisfies readonly Tour[];

export type TourId = (typeof TOURS)[number]["id"];

export const TOUR_IDS: readonly TourId[] = TOURS.map((item) => item.id);

export const isTourId = (value: unknown): value is TourId =>
  typeof value === "string" && (TOUR_IDS as readonly string[]).includes(value);

export const findTour = (id: TourId): Tour =>
  TOURS.find((item) => item.id === id) as Tour;

/** The guide's steps plus the closing one, as driver.js will walk them. */
export const tourSteps = (id: TourId): readonly TourStep[] => {
  const found = findTour(id);
  return [...found.steps, closingStep(found.button)];
};

/** The data-tour keys of one step, in the order they are tried. */
export const stepKeys = (step: TourStep): string[] => {
  if (step.target === undefined) {
    return [];
  }
  return typeof step.target === "string" ? [step.target] : [...step.target];
};

/** Every data-tour key a step points at (the test checks they exist). */
export const tourTargets = (item: Tour): string[] => [
  ...new Set([...item.steps, closingStep(item.button)].flatMap(stepKeys)),
];
