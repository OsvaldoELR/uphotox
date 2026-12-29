# Versiones de Uphotox

Cada versión publicada en producción (https://app.uphotox.com) tiene
aquí su entrada y una etiqueta en Git (`vX.Y.Z`). El detalle de cada tarea está
en `docs/bitacora.md`.

Numeración: el primer número cambia con cambios grandes que rompen la forma de
trabajar, el segundo con funciones nuevas y el tercero con arreglos.

## [0.46.0] · 29 dic 2026 · Entregas: el espacio, siempre a la vista

**Nuevo**
- Abajo en el menú, encima de «Ayuda», la barra **«Espacio»** dice cuánto
  llevas usado en tus entregas y cuánto tienes. Al tocarla abre Entregas.
  Avisa cuando queda poco y cuando está lleno. La ve quien puede crear
  entregas, en los estudios con Entregas encendida.

**Arreglado**
- La portada de una entrega ya no enseña la fecha de una reserva que todavía
  espera su depósito.

## [0.45.2] · 29 dic 2026 · Guías en todas las pantallas

**Mejorado**
- Tienen su **«Guía»** las pantallas que faltaban: Ajustes y todos sus
  apartados, escribir un correo o una automatización en Marketing, Importar
  clientes, el Editor y la limpieza de fondos.
- En **Ajustes → Canales** los textos dicen «Marketing», como el menú.

## [0.45.1] · 29 dic 2026 · Agenda: quién hace cada sesión

**Mejorado**
- Al crear una sesión en la **Agenda** eliges **quién la hace**, justo debajo
  del cliente (antes era «Responsable», al final, y no salía si solo había
  una persona en el equipo). Si esa persona ya tiene algo a esa hora, avisa.
- El nombre de quien la hace sale en cada cita de la agenda.
- **Marketing → Envíos** ya tiene su «Guía», como las demás pantallas.

## [0.45.0] · 28 dic 2026 · Depósito al reservar, en dos pasos (apagado)

**Nuevo**
- El formulario de reserva puede pedir un **depósito después de reservar**
  (apagado por defecto y solo con Pagos):
  - primero se guardan el cliente y su tarjeta, sin pagar nada, y su fecha
    queda apartada (24 horas; o 2, 48 o 72);
  - después paga el depósito ahí mismo o desde el enlace que le llega por
    correo, y la reserva se confirma sola;
  - si no paga a tiempo, la hora queda libre y el cliente se queda; si paga
    tarde y su hora ya no está, elige otra antes de pagar;
  - un recordatorio por la mañana y la política de cancelación del estudio.
- En la tarjeta: «Confirmar sin depósito» y «Darle 24 horas más».
- En Marketing, la automatización **«Prereserva sin pagar»**.

## [0.44.1] · 28 dic 2026 · Elegir un cliente que ya tienes

**Arreglado**
- Al crear una sesión en la **Agenda**, o con «Añadir cliente» en un
  tablero, ahora puedes **elegir un cliente que ya tienes**: escribe su
  nombre, teléfono o correo y sale en la lista. Antes siempre pedía los datos
  y creaba el cliente otra vez.

## [0.44.0] · 28 dic 2026 · Entregas: temas y portada (apagado)

**Nuevo**
- Módulo **Entregas** (sigue apagado hasta probarlo en teléfonos reales):
  - la página del cliente se abre con una portada (foto, nombre de la sesión,
    fecha) y tiene cinco temas de colores fijos: Marfil, Rosa empolvado,
    Salvia, Cielo y Noche, con el logo del estudio;
  - Ajustes → Entregas: el tema de todas las entregas;
  - en cada entrega, «Tema y portada»: la foto, la parte que siempre se ve y
    otro tema si se quiere, con vista previa de ordenador y móvil.
- Manual y guía de **Entregas** al día.

## [0.43.0] · 28 dic 2026 · Entregas: descargar todas las fotos (apagado)

**Nuevo**
- Módulo **Entregas**, fase 3 (sigue apagado hasta poner en marcha el
  servicio del ZIP y probarlo en teléfonos reales):
  - «Descargar todas»: un ZIP con los originales y sus nombres, en partes si
    pesan más de 2 GB;
  - «Guardar en mis fotos» en el móvil: directas a la galería del teléfono,
    por grupos de hasta 15;
  - servicio nuevo en Cloudflare, `services/entregas`. Hasta desplegarlo y
    poner `ENTREGAS_URL` y `ENTREGAS_TOKEN`, el botón del ZIP no sale.
- Manual: tema **Entregas**.

## [0.42.0] · 27 dic 2026 · Pagos: pedir y apuntar pagos desde la tarjeta (apagado)

**Nuevo**
- Módulo **Pagos**, fase 5b (sigue apagado hasta probarlo con un estudio):
  - en la tarjeta, el bloque **Pagos**: total del paquete y sus extras,
    pagado y lo que falta, con cada pago y su estado;
  - «Pedir un pago» (el depósito, el resto u otra cantidad): crea un enlace
    para mandar por WhatsApp o por correo; el cliente paga sin cuenta, con
    tarjeta, Apple Pay o Google Pay, en una página con la marca del estudio,
    y el dinero va directo a la cuenta del estudio;
  - «Apuntar un pago» de fuera (efectivo, Zelle, Venmo…);
  - en el tablero, «Sin pagar», «Falta $245» o «Pagado» en cada tarjeta;
  - en la ficha del cliente, lo que ha pagado en todas sus sesiones;
  - correo «Pago recibido» a la dueña y a la responsable de la tarjeta;
  - en Ajustes → Pagos, el depósito (fijo o porcentaje, y por tipo de
    sesión) y las formas de pago de fuera.

**Cambiado**
- El permiso «Devolver cobros y responder disputas» se llama ahora «Pedir
  pagos, devolverlos y responder disputas».

## [0.41.0] · 27 dic 2026 · Entregas: el cliente ve y descarga sus fotos (apagado)

**Nuevo**
- Módulo **Entregas** (apagado para todos hasta que se puedan descargar
  todas las fotos a la vez):
  - «Enviar al cliente»: le llega el correo con su enlace y la tarjeta pasa a
    «Entregadas»;
  - la página del cliente, sin cuenta y con la marca del estudio, donde ve
    sus fotos y descarga cada original con su nombre;
  - el estudio ve si la abrió y si descargó, y puede alargar el plazo;
  - un recordatorio cuando quedan 7 días y no ha descargado nada;
  - las fotos se borran solas 7 días después de caducar el enlace.

## [0.40.1] · 27 dic 2026 · Las horas de la llamada se leen bien

**Arreglado**
- En **Agendar la llamada con Osvaldo** los días y las horas quedaban sobre
  la cuadrícula del fondo y costaba distinguirlos: ahora van sobre un panel
  blanco y cada botón tiene su fondo. Lo mismo en las opciones de los
  carteles del Panel y en las notas de «Tu opinión».

## [0.40.0] · 27 dic 2026 · Pagos: activar los cobros con tarjeta (apagado)

**Nuevo**
- Módulo **Pagos** (apagado por defecto; el superadmin lo enciende por
  estudio). En **Ajustes → Pagos**, la dueña activa los cobros con tarjeta:
  - la lista de lo que hay que tener a mano (SSN o ITIN, banco…);
  - cuatro pasos que se marcan solos;
  - el alta de Stripe dentro de Uphotox, sin entrar en Stripe.
- **Pagos** en el menú: saldo, transferencias a tu banco (cada día, o al
  momento), cobros con devoluciones, disputas y documentos de impuestos.
  El equipo ve los cobros solo con permiso.
- Uphotox no se queda nada de los cobros y nunca ve el SSN ni el banco.
  Todavía no se cobra a los clientes: llega en la próxima fase.
## [0.39.1] · 27 dic 2026 · Horas de la llamada más claras

**Mejorado**
- **Agendar la llamada con Osvaldo** (`/llamada`): primero eliges el día y
  después la hora, separada en mañana y tarde, con reloj de 12 horas
  («4:30 p. m.»). Antes salían todas las horas de todos los días seguidas y
  en formato de 24 horas. La zona se nombra como en Ajustes («Miami / Nueva
  York (hora del Este)») y el botón dice el día y la hora elegidos. Los
  correos de la llamada también usan el reloj de 12 horas.

## [0.39.0] · 27 dic 2026 · Carteles en el Panel para pedir ideas

**Nuevo**
- **Una tarjeta de Uphotox en el Panel** pregunta de vez en cuando qué te
  gustaría que construyamos: marcas lo que más te ayudaría (o escribes la
  tuya) o cuentas qué echas de menos. Sale una a la vez y «Ahora no» la
  esconde unos días.
- **Superadmin → Carteles**: encuestas, ideas libres o un botón a una
  pantalla, a quién le salen y cuándo, con vista previa; el recuento de
  cada opción y lo que escribieron. Las respuestas con texto llegan por
  correo.

## [0.38.0] · 27 dic 2026 · Acompañamiento de los estudios que empiezan

**Nuevo**
- **Consejos para empezar**: los estudios nuevos reciben, como mucho, un
  correo corto al día de Osvaldo con un consejo para montar su estudio
  (ofertas, tablero, galerías, formulario…), escrito con lo que hace Lente
  Libre. Solo los que les sirven según lo que ya hicieron. Si contestan, le
  llega a Osvaldo. Se pueden dar de baja con un clic.
- **Llamada de 15 minutos con Osvaldo** (`/llamada`): si un estudio lleva
  2 días sin entrar o sin terminar «Primeros pasos», le llega la oferta de
  una llamada para dejarlo configurado juntos. Elige el día y la hora, y le
  llega el correo con la cita para su calendario. También está debajo de
  «Primeros pasos» en el Panel.
- **Tu opinión** (`/opinion`): una nota del 1 al 5 y qué le gusta o le
  falta.
- **Superadmin → Acompañamiento**: los estudios nuevos con lo que ya tienen
  hecho, su último consejo y el siguiente, botón de WhatsApp con un primer
  mensaje, «El de hoy», editor de los consejos con vista previa y prueba,
  las llamadas agendadas con el horario de Osvaldo, y las opiniones.
- **Días de cortesía avisados**: al alargar la prueba de un estudio desde
  el superadmin, le llega «Te regalamos N días más», que pide su opinión y
  ofrece la llamada.

## [0.37.1] · 27 dic 2026 · Burbuja de ayuda

**Nuevo**
- **La ayuda, siempre a mano**: una burbuja redonda abajo a la derecha abre
  «Ayuda» desde cualquier pantalla. De vez en cuando te recuerda con un
  globito que estás a un clic de preguntar («¿Dudas con tu formulario de
  reserva? Pregúntame»), como mucho una vez cada tres días.

## [0.37.0] · 17 dic 2026 · Las pantallas ya no se quedan congeladas al cargar

**Mejorado**
- **Al pulsar un enlace la app responde al momento**: arriba aparece una
  barra fina de color que avanza mientras carga, y el icono del menú que
  pulsaste gira. Antes la pantalla anterior se quedaba quieta, sin ninguna
  señal, hasta que la nueva llegaba entera.
- **Cada pantalla enseña su forma mientras llegan los datos**: un tablero
  muestra sus columnas y tarjetas en gris, Clientes sus filas, la Agenda el
  calendario, una galería la cuadrícula de fotos… y los datos aparecen
  encima. Pasa en Panel, Tableros, cada tablero, Clientes, la ficha de un
  cliente, Galerías, cada galería, Agenda, Marketing y Ajustes.
- En la Agenda, al pasar de semana o de mes el calendario se queda en su
  sitio y solo corre la barra de arriba.
- En el móvil, el menú se cierra en cuanto tocas una opción, así ves la
  pantalla nueva cargando.
- El Panel y la ficha de cliente cargan algo más rápido: piden sus datos a
  la vez en lugar de uno detrás de otro.

## [0.36.0] · 16 dic 2026 · Aviso de versión nueva y borrado de fotos a los 60 días

**Nuevo**
- **«Hay una versión nueva de Uphotox»**: si tienes la página abierta cuando
  sale una versión nueva, abajo a la derecha (arriba en el móvil) aparece un
  aviso con lo que trae y el botón «Actualizar». Nunca recarga sola, para no
  perder lo que estés escribiendo; la X lo deja para más tarde. Tus clientes
  ven un aviso parecido en su galería (sus favoritas ya están guardadas).
- **Las fotos de las galerías se borran solas 60 días** después de que el
  cliente confirme, o de que caduque el enlace sin confirmar. Se quedan los
  nombres de archivo, la selección, el libro y el canvas, y la lista para
  Lightroom. La galería muestra la fecha de borrado y el cliente ve «Podrás
  verlas aquí hasta el…». Así el almacenamiento no crece sin fin y no
  guardamos fotos de tus clientes más de lo necesario.
- Las subidas de fotos que se quedaron a medias se limpian al día siguiente.

## [0.35.0] · 15 dic 2026 · Importar tu Google Calendar a la Agenda

**Nuevo**
- **Agenda → «Importar»**: sube el archivo que exporta Google Calendar (el
  .zip tal cual) o un .ics del iPhone o de Outlook, y lo que tenías allí
  entra en la agenda como **bloqueos**: «Buscar hueco» y el formulario de
  reserva ya no ofrecen esas horas, así nadie reserva encima de una sesión
  que solo estaba en Google. También puede entrar como eventos (solo se ven).
- Antes de importar ves la lista y desmarcas lo que no quieras. Solo entra
  lo que aún no ha pasado; lo que se repite (una clase cada martes, un
  cumpleaños) entra el próximo año con sus excepciones; los cancelados y
  lo que ya viene de Uphotox se quedan fuera.
- Importar el mismo archivo otra vez no duplica nada: solo añade lo nuevo.

## [0.34.0] · 15 dic 2026 · Guías de cada pantalla y arreglos en el móvil

**Nuevo**
- **Una guía la primera vez que entras en cada pantalla**: el Panel, los
  tableros, la tarjeta, Clientes, la ficha del cliente, Galerías, Agenda,
  Marketing, Tareas, Ofertas, el Formulario de reserva y Equipo. Se oscurece
  la pantalla y se ilumina cada parte con lo que hace, como la guía que ven
  tus clientes en su galería.
- Sale una vez por persona aunque cambies de dispositivo, y el botón «Guía»
  de arriba la repite cuando quieras. Cada persona ve solo los pasos de lo
  que puede usar, y en el móvil se salta lo que solo está en el ordenador.

**Arreglos en el móvil**
- Ajustes → Agenda: las horas se veían cortadas («09:00 a 06:00»); ahora se
  lee la hora entera con AM/PM.
- La Agenda abre en «Lista» en el móvil (la semana no cabía en la pantalla).
- El menú «⋯» del tablero ya no queda solo en una línea.
- El botón «Mini sesiones: fechas concretas» ya no se sale de su caja.
- La vista previa del correo en Marketing mide lo que mide el correo, sin
  el hueco blanco debajo.
- La galería ya no dice que las fotos se borran solas a los 60 días (ese
  borrado todavía no existe).

## [0.33.0] · 15 dic 2026 · Ayuda: manual y asistente con IA

**Nuevo**
- **«Ayuda» en el menú**: pregunta con tus palabras cómo se hace algo
  («¿cómo hago que los clientes elijan hora?») y te responde con los pasos y
  un botón «Llévame ahí» a la pantalla. Tiene en cuenta lo que tienes
  configurado (por ejemplo, si tu formulario está apagado o te falta el
  WhatsApp) y los permisos de quien pregunta. Solo explica la app: no ve tus
  clientes ni cambia nada.
- Preguntas sugeridas según la pantalla, la conversación se guarda en tu
  navegador y «Hablar con soporte» si no te sirve.
- **Centro de ayuda** público en `/ayuda` (también en uphotox.com/ayuda): el
  manual completo de Uphotox en 13 temas, de los primeros pasos a tu plan.
- Cada estudio tiene 100 preguntas al mes incluidas en el plan.

**Plataforma**
- Módulo «Asistente de ayuda» que se enciende o apaga por estudio, con el
  uso y el coste de cada mes y el tope de preguntas en la ficha del estudio.

## [0.32.0] · 15 dic 2026 · Fecha y hora en el formulario de reserva

**Nuevo**
- **El cliente elige día y hora** al reservar. En Ajustes → Formulario de
  reserva, «Fecha y hora»:
  - **Reserva directa**: el cliente ve las horas libres de tu agenda y la
    suya queda reservada; la tarjeta entra con la fecha.
  - **Solicitud**: el cliente propone una hora libre y tú la confirmas en
    la tarjeta («Confirmar fecha»); hasta entonces sale «por confirmar».
  - **Sin fecha**: como hasta ahora.
- Dos clientes no pueden quedarse la misma hora: si alguien la ocupa
  mientras el otro rellena, se le pide que elija otra.
- **Mini sesiones**: en Ajustes → Agenda, un tipo de sesión puede ofrecerse
  solo en fechas concretas (Navidad, Día de las Madres…), en turnos seguidos
  de su duración.
- El correo «Nueva reserva» dice la fecha reservada o propuesta, y el
  recordatorio de la sesión no sale hasta que la fecha está confirmada.

## [0.31.0] · 14 dic 2026 · Seguridad

**Seguridad**
- **Cerrado un desvío tras entrar**: un enlace preparado (`?next=` con un
  tabulador) podía llevar a otra web justo después de iniciar sesión.
- **Equipo**: un estudio ya no puede meter en su equipo una cuenta que ya
  existe (ni la de Uphotox) ni cambiarse su propio acceso; «Eliminar» nunca
  borra una cuenta de la plataforma.
- **Protección contra robots** (Cloudflare Turnstile) preparada en registro,
  entrada y «¿Olvidaste tu contraseña?», y comprobación del dominio en el
  formulario de reserva. Se enciende al poner las claves.
- **Contraseñas** de al menos 8 caracteres con letras y números (antes 6).
  El generador de «Crear usuario» siempre cumple la regla.
- **Política de seguridad del contenido (CSP)** en todas las páginas: el
  navegador solo ejecuta los scripts de Uphotox. Además `Permissions-Policy`
  y sin anunciar el framework.
- **Next.js 16.5.1** y dependencias al día (corrige fallos críticos de Next).
- **Tope de gasto de IA** del Editor: cuenta también las fotos en cola y
  envía solo las que caben en lo que queda del mes. «Crear con IA» de
  Ofertas exige el módulo encendido.
- Una reserva anónima ya no cambia fechas que el estudio tiene en la ficha.
- El webhook de entrada rechaza estudios con la suscripción cerrada y
  guarda nombre y título en una línea; el calendario `.ics` no deja pasar
  saltos de línea sueltos.
- Correo: registro DMARC y SPF del dominio `uphotox.com`.

## [0.30.0] · 14 dic 2026 · Agenda

**Nuevo**
- **Agenda** en el menú: todas las sesiones de tus tableros en mes, semana,
  día o lista, con el color de su tablero y la duración de su tipo de
  sesión. Se puede ver por persona.
- **Nueva cita desde la agenda**: pulsa una hora libre (o «Nueva») y crea
  una sesión (la tarjeta entra en el tablero con su fecha y responsable),
  un **bloqueo** (vacaciones, día cerrado o una persona ocupada) o un
  **evento** que no es una sesión (una reunión, una entrega).
- **Buscar hueco**: las horas libres para una sesión según tu horario, el
  margen entre sesiones y los días bloqueados; eliges una y se crea la
  sesión. Útil para contestar por WhatsApp.
- **Ver la agenda en Google Calendar** (o en el iPhone u Outlook) con tu
  enlace privado: tus citas o las de todo el estudio. Se puede cambiar el
  enlace si se comparte sin querer.
- **Ajustes → Agenda**: horario de cada día (con pausa), duración de cada
  tipo de sesión, margen, sesiones a la vez y desde cuándo hasta cuándo se
  proponen huecos.
- **Recordatorio de la sesión** en Marketing: automatizaciones «N días
  antes de la sesión» con la fecha y la hora en el correo, o una tarea para
  el equipo («coordinar vestuario»). Las tareas automáticas llevan ahora su
  tarjeta.
- La Agenda es un módulo que el superadmin enciende o apaga por estudio
  (encendida en todos).

## [0.29.1] · 14 dic 2026 · Video de presentación en la web

**Nuevo**
- **uphotox.com** tiene su video de un minuto, «Uphotox en un minuto»: de la
  reserva a la entrega, contado por Osvaldo. Con subtítulos y portada; el
  botón «Ver el video» de arriba lleva a él.

## [0.29.0] · 14 dic 2026 · Web de Uphotox y primeros pasos

**Nuevo**
- **uphotox.com** ya es la web de Uphotox: qué hace, cómo empiezas, el
  precio ($19 al mes, 7 días gratis sin tarjeta), preguntas frecuentes y el
  botón para probarlo. El inicio de sesión y la app siguen en
  app.uphotox.com.
- **Términos de uso** y **política de privacidad**.
- **Primeros pasos** en el Panel de un estudio nuevo: WhatsApp, logo,
  ofertas, formulario, tablero, equipo y plan, que se marcan solos al
  hacerlos (se puede ocultar).

## [0.28.0] · 14 dic 2026 · Prueba gratis y plan de Uphotox

**Nuevo**
- Cada estudio nuevo empieza con **7 días gratis**, sin tarjeta. Arriba de
  la app se ven los días que quedan.
- **Plan de Uphotox: $19 al mes o $190 al año**, con todo incluido y equipo
  sin límite. Se paga con tarjeta en la página segura de Stripe (acepta
  códigos de promoción). Si eliges el plan durante la prueba, no se cobra
  hasta que termine. «Mi plan» (en el menú de tu usuario) para cambiar la
  tarjeta, ver facturas, pasar a anual o cancelar.
- Al terminar la prueba sin plan, la app pide elegirlo; **no se borra
  nada**. Tu formulario de reserva y tus galerías siguen abiertos 7 días
  más para tus clientes.
- Correos a la dueña dos días antes de que termine la prueba y al terminar.

**Cambiado**
- El **Editor con IA** viene apagado en los estudios nuevos (Uphotox lo
  enciende a quien lo pida).

## [0.27.0] · 7 dic 2026 · Anuncios de la plataforma

**Nuevo**
- **Anuncios** en el panel de superadmin: una barra fina que pasa como una
  marquesina arriba de las galerías y los formularios de reserva que los
  estudios mandan a sus clientes. Con texto, enlace, dónde se ve, a qué
  estudios (todos o solo algunos), fechas y encendido/apagado.
- Los clics se cuentan y llegan al enlace con etiquetas UTM.
- El cliente puede ocultar la barra durante su visita; no sale en el
  formulario metido en la web del estudio.

## [0.26.0] · 6 dic 2026 · Módulos por estudio, «Marketing» y «Fechas importantes»

**Nuevo**
- **Superadmin**: además de Galerías y Editor, se encienden o apagan por
  estudio el **CRM**, **Marketing**, **Ofertas** y el **Formulario de
  reserva**. Marketing necesita el CRM y el formulario necesita Ofertas: al
  encender uno se enciende el otro.
- **Marketing**: Campañas y Seguimientos pasan a ser un solo menú con
  **Automatizaciones**, **Envíos** y **Tareas**. Una automatización puede
  mandar el correo, **crear una tarea** para alguien del equipo (por ejemplo,
  «Escribir a Ana por WhatsApp: Teo cumple 6 meses»), o las dos cosas. Las
  tareas de hoy salen también en el **Panel**.
- **Formulario de reserva**: cada pregunta de texto o fecha puede **guardarse
  en la ficha del cliente** (nombre del niño/a, fecha de nacimiento o fecha
  prevista de parto). Así las automatizaciones de cumpleaños y de parto
  tienen fechas sin que nadie las escriba a mano.

**Cambiado**
- «Familia» en la ficha del cliente se llama ahora **«Fechas importantes»**.
- «Seguimientos» ahora se llaman **tareas** (Marketing → Tareas; la dirección
  antigua lleva allí).

## [0.25.1] · 6 dic 2026 · El logo se ve en los correos

**Arreglado**
- El logo del estudio no se veía en los correos a clientes (campañas, avisos
  de etapa, galería): salía roto o como un recuadro negro. Se guardaba como
  WebP, que Outlook y Gmail no muestran bien. Ahora los logos se guardan
  siempre como PNG con su fondo transparente, y los que ya estaban subidos se
  convirtieron.

## [0.25.0] · 6 dic 2026 · Campañas de correo y canales

**Nuevo**
- **Ajustes → Canales**: enciendes el **correo** para campañas (pide la
  dirección postal del estudio, que la ley de EE. UU. obliga a poner en
  cada correo). WhatsApp, Instagram y Messenger aparecen como
  «Próximamente».
- **Campañas** (menú propio, permiso nuevo «Crear y enviar campañas de
  correo»):
  - **Envíos** a quien elijas: por etapa del tablero, etiqueta, estado
    (interesado, cliente, recurrente, inactivo), tipo de sesión y familia
    (con hijos, con bebé en camino). Ves cuántos lo recibirán, una vista
    previa con tu marca, te mandas una prueba y lo envías.
  - **Automáticas**, que salen solas cada mañana: una semana antes de los
    **3, 6, 9 meses y de cada cumpleaños** del niño/a, unas semanas antes de
    la **fecha prevista de parto** (sesión newborn) o **unos días después de
    entrar en una etapa** (por ejemplo, pedir reseña tras la entrega). A
    cada cliente, una sola vez por fecha.
  - Plantillas para empezar y campos que se rellenan solos: {nombre},
    {hijo}, {edad}, {sesion}, {estudio}.
- **Baja**: cada campaña lleva el enlace para dejar de recibirlas (también
  de un clic desde Gmail y otros). Los avisos de las sesiones siguen
  llegando. La ficha del cliente lo muestra y guarda en el historial cada
  campaña recibida.
- **Familia**: nueva relación «Bebé en camino» con la fecha prevista de
  parto; sale en «Próximas fechas» de Seguimientos.

## [0.24.0] · 4 dic 2026 · CRM: ficha del cliente y seguimientos

**Nuevo**
- **Ficha del cliente** (`/clientes/<id>`, al tocar un cliente de la
  lista): estado (interesado, cliente, recurrente o inactivo), lo que lleva
  gastado en sesiones según tus Ofertas, botones de WhatsApp, llamar y
  correo, sus sesiones, sus datos y un **historial** con todo lo que pasó:
  notas, llamadas, conversaciones de WhatsApp o reuniones que apunte el
  equipo, los movimientos y correos de sus tarjetas, la galería y los
  seguimientos terminados.
- **Etiquetas** en cada cliente (VIP, newborn 2026…), que se guardan al
  momento; la lista filtra por etiqueta y por estado.
- **Familia** con fecha de nacimiento: edad («4 meses», «3 años») y la
  próxima fecha para proponer sesión (3, 6, 9 y 12 meses, y cada
  cumpleaños).
- **Seguimientos** (menú propio, con el número de pendientes de hoy):
  llamadas y recordatorios con día, hora opcional, responsable, cliente y
  sesión, en grupos (atrasados, hoy, próximos, sin fecha, hechos). Cada
  persona ve los suyos y los que encargó a otros; con el permiso nuevo
  «Ver y organizar los seguimientos de todo el equipo», los de todos.
  Al lado, las **próximas fechas** de los 30 días siguientes con un botón
  para crear el seguimiento.
- **Nuevo cliente** sin sesión, para quien escribe pidiendo precios.
- La búsqueda de clientes encuentra también por el nombre de los hijos y
  por etiqueta.

## [0.23.1] · 30 nov 2026 · La búsqueda abre la tarjeta

**Arreglado**
- Al tocar un resultado del **buscador general** (por cliente o por título)
  se abría el tablero pero no la tarjeta. Ahora se abre la tarjeta con los
  datos del cliente.
- El correo a la dueña «tarjeta movida» abre también la tarjeta (botón
  «Abrir tarjeta»), no solo el tablero.

## [0.23.0] · 29 nov 2026 · «Ofertas» y vista en lista

**Cambiado**
- **«Catálogo» se llama ahora «Ofertas»** (Ajustes → Ofertas, en
  `/ajustes/ofertas`). La dirección vieja lleva a la nueva.

**Nuevo**
- **Vista en lista** en Ofertas («Tarjetas» / «Lista»): una tabla con cada
  sesión y sus paquetes (precio, fotos, libro y canvas, activo o
  desactivado) y otra con los extras, con las mismas acciones (editar,
  desactivar, quitar, añadir). Se recuerda la vista elegida en ese
  navegador.

## [0.22.0] · 29 nov 2026 · Crear el catálogo con IA

**Nuevo**
- **«Crear con IA»** (Ajustes → Catálogo): pegas tu lista de precios o
  subes hasta 4 capturas de tus publicaciones de precios, y la IA propone
  tus tipos de sesión, paquetes (precio, fotos, libro y canvas), extras y
  las preguntas del formulario de reserva (también una casilla con tus
  condiciones si las trae). Tú revisas y marcas qué se añade: lo que ya
  tienes no se repite y nada se guarda sin tu visto bueno. Si no tenías
  formulario, se crea apagado con esas preguntas. Hasta 20 usos al día por
  estudio.

## [0.21.0] · 29 nov 2026 · Preguntas según el paquete y desactivar sin borrar

**Nuevo**
- **Preguntas según el paquete** (Ajustes → Formulario de reserva → editar
  una pregunta → «¿Con qué paquetes se pregunta?»): por ejemplo, «¿Estudio
  o exterior?» solo con los paquetes de 12 fotos, porque los de 20 incluyen
  los dos. Si el cliente elige otro paquete, no se le pregunta ni se le
  exige.
- **Desactivar en vez de quitar** (Ajustes → Catálogo, el ojo tachado):
  para sesiones de temporada como Navidad, o un paquete o extra que vuelve.
  Lo desactivado no sale en el formulario ni en las tarjetas, pero se
  guarda con sus paquetes, su foto y sus preguntas, se puede seguir
  editando y vuelve con «Activar».

**Arreglado**
- El editor de preguntas no dejaba guardar un texto de aceptación de más
  de 300 caracteres (la v0.20.0 lo subió a 1000 solo en la base de datos).

## [0.20.0] · 28 nov 2026 · Foto y texto por tipo de sesión

**Nuevo**
- **Cada tipo de sesión con su foto y su texto** (Ajustes → Catálogo →
  lápiz del tipo de sesión): en el formulario de reserva cada sesión sale con
  su foto, y al elegirla aparece su texto (qué la hace especial, una
  promoción como la de Navidad…). La foto se comprime antes de subirla.
- **Condiciones completas en las casillas de aceptación**: el texto que el
  cliente acepta admite hasta 1000 caracteres (depósito, entrega,
  cancelación…) y sale encima de la casilla, para leerlo antes de marcarla.

## [0.19.0] · 28 nov 2026 · Compartir el formulario: QR y en tu web

**Nuevo**
- **Código QR del formulario** (Ajustes → Formulario de reserva →
  «Compartir»): se descarga en PNG (1200 px, para imprimir) o en SVG. Para
  el mostrador, tarjetas, flyers o una historia de Instagram.
- **El formulario dentro de la web del estudio**: un código para copiar y
  pegar en un bloque de HTML de Pixieset, Wix, Squarespace, WordPress… El
  formulario sale dentro de la página, crece con cada paso (sin barra de
  desplazamiento propia) y, al pasar de paso, la página sube hasta el
  principio del formulario. Si la web no admite el script, sale igual con
  una altura fija.

## [0.18.1] · 28 nov 2026 · La portada pasa al formulario

**Cambiado**
- **La foto de portada es del formulario**, no del estudio: se pone en
  Ajustes → Formulario de reserva, en el nuevo bloque «Apariencia», con una
  vista previa del formulario tal como lo verá el cliente y un enlace para
  cambiar el logo o el color. Cuando haya varios formularios, cada uno
  tendrá su propia portada. La portada ya puesta se pasó sola al formulario.
- **Ajustes → Marca** queda con el logo y el color, y su vista previa
  enseña los tres sitios donde se ven: el formulario, la galería del
  cliente y el correo.

## [0.18.0] · 28 nov 2026 · La marca del estudio

**Nuevo**
- **Ajustes → Marca**: el logo, el color y la foto de portada del estudio,
  con una vista previa de cómo lo verán los clientes. Las imágenes se
  comprimen en el navegador antes de subirse (el logo conserva el fondo
  transparente).
- **Formulario de reserva**: sale con el logo, el color y la foto de
  portada del estudio. La portada también es la imagen que se ve al
  compartir el enlace por WhatsApp o Instagram.
- **Galería del cliente**: con el logo y el color del estudio.
- **Correos al cliente** (avisos de etapa y «Tus fotos están listas»): con
  el logo del estudio arriba en vez del nombre.
- Si el color elegido es claro, los textos usan una versión más oscura para
  que se lean bien; si es demasiado pálido, Ajustes lo avisa.

## [0.17.0] · 27 nov 2026 · Ajustes por apartados y preguntas que se arrastran

**Cambiado**
- **Ajustes ya no es una sola página larga**: cada apartado tiene la suya
  (Estudio, Catálogo, Formulario de reserva, Entrada de clientes, Galerías
  y Editor). En el menú lateral, «Ajustes» despliega esos apartados como
  submenú, y la página Ajustes muestra una tarjeta por apartado con su
  estado («Falta el WhatsApp», «Todavía sin formulario»…). Galerías y
  Editor solo salen si el estudio tiene ese módulo.
- **Formulario de reserva**: las preguntas se ordenan arrastrándolas por los
  puntitos de la izquierda, con el ratón, con el dedo o con el teclado
  (espacio para levantar, flechas, espacio para soltar). El orden se guarda
  solo. Ya no hay flechas de subir y bajar.

## [0.16.0] · 27 nov 2026 · Formulario de reserva propio

**Añadido**
- **Formulario de reserva** (Ajustes → Formulario de reserva): cada estudio
  tiene su enlace `app.uphotox.com/reservar/<dirección>`. El cliente elige
  el tipo de sesión, el paquete y los extras del catálogo (con el total),
  responde las preguntas de esa sesión y las comunes, y deja nombre,
  WhatsApp y correo. Pensado para el móvil, por pasos.
- Cada reserva crea la tarjeta en la etapa elegida con el tipo de sesión,
  el paquete y los extras ya puestos, las respuestas en las notas y el
  título «Mateo · Smash Cake». Si el cliente ya existía (mismo correo o
  teléfono) se reutiliza. Llega un correo «Nueva reserva» a la dueña. Al
  cliente no se le envía nada: ve «¡Reserva recibida!» con un botón para
  escribir al estudio por WhatsApp.
- Preguntas por tipo de sesión y para todas (texto, número, fecha, una o
  varias opciones, sí/no, casilla de aceptación), con preguntas sugeridas
  según el nombre de cada sesión; una de ellas puede dar el título de la
  tarjeta. Se crea apagado y se puede ver antes con «Vista previa».
- Protección contra spam: campo trampa, tiempo mínimo y límite de reservas
  por minuto. Preparado para Cloudflare Turnstile (se enciende al poner sus
  claves).

## [0.15.0] · 27 nov 2026 · Fechas y horas en la zona horaria del estudio

**Arreglado**
- Las horas de las sesiones en el tablero salían 5 horas adelantadas (en
  hora UTC): una sesión a las 20:00 se veía como «28 nov, 01:00». Por la
  misma causa, por la noche algunas fechas salían con un día de más (lista
  de clientes, lista de galerías, galería del estudio, «Hasta el …» de la
  página del cliente y del correo «Tus fotos están listas», último cliente
  recibido en Ajustes), y la consola mostraba el error #418.

**Añadido**
- **Zona horaria del estudio** (Ajustes → Ajustes del estudio; por defecto
  Miami / Nueva York). Todas las fechas y horas de la app y de los correos
  se muestran en esa zona, estés donde estés, y la fecha de la tarjeta se
  escribe en hora del estudio. Un estudio nuevo toma la zona del navegador
  de quien lo crea.

## [0.14.1] · 27 nov 2026 · Sugerencias de paquete que siempre se pueden guardar

**Arreglado**
- En una tarjeta sin tipo de sesión reconocido (CSV con precios viejos), la
  sugerencia «Leído en las notas» proponía un extra que es solo de un tipo
  (p. ej. la decoración de Smash Cake) y luego «Guardar» lo rechazaba. Ahora
  sin tipo de sesión solo propone extras para todas las sesiones.

## [0.14.0] · 27 nov 2026 · Catálogo de sesiones, paquetes y extras

**Añadido**
- **Ajustes → Catálogo** (`/ajustes/catalogo`): los tipos de sesión del
  estudio (Niños y familia, Smash Cake…), los paquetes de cada uno (precio,
  fotos incluidas, libro o canvas con su medida y qué incluye la sesión) y
  los extras con su precio (para todas las sesiones o solo para una).
- En cada tarjeta, el bloque **Paquete**: tipo de sesión, paquete y extras,
  con el total. Si las notas traen la oferta (Typeform), propone el paquete
  y los extras que reconoce con un botón «Usar».
- La galería de una tarjeta con paquete toma de ahí las fotos incluidas y el
  libro o canvas (sin paquete, los sigue leyendo de las notas, como antes).
- Lo que ya usa alguna tarjeta no se borra: se archiva (deja de ofrecerse y
  la tarjeta lo conserva) y se puede recuperar.

## [0.13.0] · 27 nov 2026 · Nueva dirección: app.uphotox.com

**Cambiado**
- La app vive ahora en **https://app.uphotox.com**. Los correos (avisos de
  etapa, «Tu galería está lista», «Selección recibida», confirmar registro,
  restablecer contraseña, invitaciones del equipo) y la vista previa al
  compartir enlaces usan la nueva dirección.
- `uphotox.com` y `www.uphotox.com` llevan a `app.uphotox.com`.
- `https://uphotox-app.vercel.app` sigue funcionando igual (sesión, galerías
  ya enviadas a clientes, subida de fotos y la entrada de clientes por Make
  no cambian).

## [0.12.1] · 27 nov 2026 · Teléfono al añadir un cliente

**Cambiado**
- «Añadir cliente» en el tablero pide también el teléfono / WhatsApp. El
  correo pasa a ser opcional, para los estudios que trabajan solo por
  WhatsApp (sin correo, el cliente no recibe los avisos automáticos).

## [0.12.0] · 15 nov 2026 · Quién pidió la galería completa y filtros en Galerías

**Añadido**
- Cuando el cliente pulsa «La quiero» en la oferta de la galería completa,
  queda anotado:
  - Se ve en la galería y en el historial de la tarjeta.
  - Llega un correo a la dueña y a la responsable de la tarjeta.
  - El cliente ve «¡Anotado!». Si el estudio no tiene WhatsApp, el botón
    sirve igual.
- En cada galería, bloque «Galería completa» para marcarla como pedida (si
  el cliente la pidió por WhatsApp), como entregada, o deshacerlo.
- **Filtros en Galerías**: sin enviar, esperando al cliente, caducan
  pronto (en 7 días), caducadas, selección recibida, con extras, con libro
  o canvas, galería completa por entregar y galería completa entregada.
  Además:
  - Cada filtro muestra cuántas hay.
  - Buscador por cliente o sesión.
  - Etiquetas en cada fila.
  - El filtro elegido queda en la dirección, para recargar o compartirla.

**Cambiado**
- La lista de Galerías se ve bien en el móvil: los filtros van en una fila
  que se desliza de lado y el estado va debajo del nombre.

## [0.11.0] · 3 nov 2026 · Ajustes de galerías: contraportadas y galería completa

**Añadido**
- Nueva sección **Ajustes → Galerías**:
  - **Libros**: las medidas de libro del estudio, cada una con «Lleva
    contraportada». En los libros sin contraportada (p. ej. el 6×6) el
    cliente solo elige la portada. Las medidas que no están en la lista
    llevan contraportada. Los cambios se aplican también a las galerías que
    el cliente aún no ha confirmado.
  - **Galería completa sin editar** (opcional): precio y descripción. Al
    confirmar su selección, el cliente ve la oferta con el botón «La
    quiero», que abre WhatsApp con el mensaje ya escrito, y también le llega
    en el correo de confirmación si esa etapa avisa al cliente.
  - **Precio por foto extra**, que antes era fijo ($20).

## [0.10.0] · 25 oct 2026 · Libros y canvas en la galería

**Añadido**
- Si el paquete incluye **libro** o **canvas**, el cliente los decide en la
  galería antes de confirmar: entre sus favoritas elige la portada y la
  contraportada de cada libro y la foto de cada canvas.
  - Paso «Tu libro y tu canvas» con una maqueta de la forma real. En los
    libros rectangulares la portada decide la orientación (una horizontal
    convierte el 8×11 en 11×8) y la contraportada tiene que coincidir; los
    cuadrados (6×6, 8×8) admiten cualquier foto.
  - Se guarda al tocar, y no deja confirmar hasta tenerlo todo. Si quita el
    corazón a una portada, hay que volver a elegirla.
  - En la página, etiquetas «Portada», «Contraportada» y «Canvas» sobre esas
    fotos, y el resumen al confirmar.
- Uphotox lee el libro y el canvas de la oferta de la tarjeta al crear la
  galería («libro 8x11 y una de ellas en un canva 16x20»). En «Paquete» se
  pueden quitar o añadir, y en galerías anteriores hay un botón «Añadir lo de
  la oferta».
- El estudio ve lo elegido en la galería (con las miniaturas, la medida final
  y «Copiar portadas y canvas») y en el correo de «Selección recibida». El
  correo «Tus fotos están listas» avisa al cliente de lo que tendrá que
  elegir.

## [0.9.0] · 20 oct 2026 · Superadmin: acceso por estudio

**Añadido**
- En la ficha de cada estudio del panel de superadmin, sección **Acceso**:
  apagar **Galerías** o el **Editor**, poner un **tope de IA al mes** y
  **pausar el estudio** con un mensaje. Debajo, el registro de cada cambio.
- Un módulo apagado desaparece del menú y la base de datos lo bloquea; lo
  que ya tenía el estudio se guarda y vuelve al activarlo.
- Estudio pausado: su equipo ve la página «Estudio pausado» con el mensaje,
  sus clientes no pueden abrir las galerías y el formulario de reservas deja
  de crear tarjetas. No se borra nada.
- El estudio ve el tope de su plan en Ajustes → Editor; manda el más bajo
  entre ese tope y su propio límite.

## [0.8.0] · 20 oct 2026 · Panel de superadmin

**Añadido**
- **Superadmin** en `/admin`, con una cuenta aparte que no pertenece a
  ningún estudio: todos los estudios con su equipo, tarjetas, clientes,
  galerías, almacenamiento, coste de IA del mes y última actividad.
- **Ficha de cada estudio**: equipo con rol, permisos y último acceso,
  embudo de cada tablero, últimos movimientos, galerías, consumo del Editor
  por mes y ajustes. Solo lectura.
- Para cualquier otra cuenta, `/admin` no existe (404). La seguridad que
  separa a los estudios no cambia.

## [0.7.0] · 18 oct 2026 · Editor: edición completa

**Añadido**
- **Edición completa**: además de «Solo fondo», la IA puede retocar todo
  menos las caras (piel, ropa, pelo, decoración y fondo). Las caras siempre
  son las originales.
- **Exigencia** con una barra del 1 al 3: 1, un modelo a elegir (GPT Image 2
  o Nano Banana Pro); 2, los dos modelos y se queda el que mejor puntúa el
  revisor; 3, además una segunda pasada sobre lo que aún vea mal.
- Se elige al subir las fotos y al rehacer una, con el coste estimado por
  foto; los valores por defecto van en Ajustes → Editor.
- Cada foto dice cómo se editó («Edición completa · mejor de 2: Nano
  Banana Pro»).

## [0.6.2] · 18 oct 2026 · Editor: sin caras flotantes

**Corregido**
- Al quitar a una persona entera con una nota, a veces su cara se quedaba
  flotando: ahora solo se protegen las caras de quienes siguen en la foto.

## [0.6.1] · 18 oct 2026 · Editor: ver las fotos en grande

**Añadido**
- Un clic en una foto limpia la abre **en grande en la misma página**; otro
  clic la amplía a **tamaño real** justo donde se pulsó (y se recorre
  arrastrando o con la rueda). Con «Ver original», «Zonas», aprobar,
  rehacer o descartar ahí mismo, y flechas (o ← →) para pasar de foto.
- **Quitar a una persona entera** pidiéndolo en la nota de «Rehacer» (por
  ejemplo, la madre que sujeta a la niña): se quita y se rehace el fondo,
  y las caras de quienes se quedan siguen intactas.

**Corregido**
- Una foto aprobada o descartada ya no sigue marcada como «Revisar».
- Las fotos limpiadas antes de la v0.6.0 no tienen vista de la original:
  al mantenerlas pulsadas ya no sale una imagen rota.

## [0.6.0] · 18 oct 2026 · Editor: revisar, descargar y ajustes

**Añadido**
- **Revisar cada foto limpia**: mantener pulsada para ver la original,
  «Ver zonas» (lo que vino de la IA), «Tamaño real», y **Aprobar**,
  **Rehacer con una nota** («quita también la línea del suelo», se añade a
  las instrucciones de la IA) o **Descartar** (se queda la original). Con
  «Deshacer» y «Aprobar las listas» para todas las que el revisor no marcó.
- **Descargar las aprobadas** en la carpeta de la sesión, al lado de cada
  original (`DSCF7325-fondo.jpg`), en Chrome o Edge; en otros navegadores,
  a Descargas. Después, en Lightroom, «Sincronizar carpeta…».
- **Correo al terminar**: «N fotos están listas para revisar», aunque la
  página esté cerrada (el servicio de limpieza avisa a la app).
- **Ajustes → Editor**: quitar manos de ayuda (sí/no), **enderezar y
  encuadrar** como suele hacerlo el estudio (sin IA, sin coste), límite de
  gasto al mes (aviso al 80 % y parada al llegar) y días que se guardan las
  fotos en la nube (30 por defecto).
- **Borrado automático** cada noche de las fotos del editor pasados esos
  días (y de las subidas que se quedaron a medias).

## [0.5.1] · 18 oct 2026 · Editor: subida más segura

**Corregido**
- Si el servicio de limpieza no acepta la conexión, cada foto dice por qué
  (por ejemplo, «rechazó la clave») en vez de «No se pudo enviar al editor».
- Al reintentar, las fotos que ya habían subido no se vuelven a subir: van
  directas a la cola.
- Una subida cortada se reintenta sola dos veces.
- Las fotos que se quedaron «sin subir» salen aparte, en una franja
  «Sin terminar de enviar», con «Reintentar envío» (manda las que ya
  subieron, sin volver a arrastrarlas) y «Quitar».

**Añadido**
- Uphotox no deja enviar copias pequeñas (por ejemplo, las de la galería con
  marca de agua): avisa «Es una copia pequeña: expórtala a tamaño completo».
- Ajuste de exportación para Lightroom «Uphotox - Limpieza de fondos»
  (JPEG 95, sRGB, tamaño completo, nombre original), descargable desde la
  página de limpieza.

## [0.5.0] · 18 oct 2026 · Editor: limpieza de fondos (primera parte)

**Añadido**
- Módulo **Editor** (menú propio, permiso «Usar el editor»): la IA limpia el
  fondo y el suelo de las fotos que eligió el cliente sin tocar a las
  personas (siempre son los píxeles originales). También quita la mano de un
  adulto que sujeta al niño; las caras nunca se tocan.
  - En una galería con la selección recibida, «Limpiar fondos»: se arrastran
    las elegidas exportadas a tamaño completo, Uphotox las empareja por
    nombre con la selección y avisa de las que faltan o sobran.
  - Las fotos suben directas al almacenamiento y se limpian en la nube
    (Cloudflare, con GPT Image 2): se puede cerrar la página.
  - Lista con el estado en vivo (en cola, limpiando, lista, revisar, falló),
    la vista previa limpia, la nota del revisor automático y el coste.
  - **Consumo** del estudio: por galería y por mes en la página del Editor.
- Las fotos limpias conservan los datos de la cámara y el perfil de color.

**Pendiente** (próxima versión): aprobar o rehacer cada foto, descargarlas a
tamaño completo en la carpeta de la sesión, aviso por correo y ajustes del
editor.

## [0.4.1] · 18 oct 2026 · Correos de cuenta

**Corregido**
- El enlace para restablecer la contraseña y el de confirmar la cuenta ahora
  funcionan desde cualquier dispositivo o navegador (antes solo en el mismo
  donde se pidieron, y fallaban al abrirlos desde el móvil o la app de
  Gmail).
- Crear una cuenta con un correo que ya está registrado decía «Revisa tu
  correo», pero no llegaba nada. Ahora avisa de que ese correo ya tiene
  cuenta.

**Cambiado**
- Los correos de confirmar cuenta y de restablecer contraseña llegan en
  español y con la imagen de Uphotox (antes, en inglés).
- Los errores al entrar, crear cuenta o cambiar la contraseña salen en
  español (antes, p. ej., «Invalid login credentials»).

## [0.4.0] · 13 oct 2026 · Galerías de selección

**Añadido**
- Módulo **Galerías** (menú propio): sustituye a Pixieset para que el cliente
  elija sus fotos.
  - Desde la tarjeta del cliente, «Crear galería» y subir los JPG exportados
    de Lightroom (se guardan en Cloudflare R2; las repetidas se saltan).
  - «Enviar al cliente»: correo con «Elegir mis fotos», su paquete, el precio
    de cada foto extra ($20) y 60 días para elegir; la tarjeta pasa a
    «Enviadas para escoger». También «Copiar enlace» y WhatsApp.
  - Página del cliente sin cuenta: fotos enteras, corazones, vista ampliada,
    «Mis favoritas», contador con extras y «Confirmar» con comentario.
  - Guía de primera visita que resalta cada parte de la página y explica qué
    tocar (se puede volver a ver con «?»).
  - Al confirmar, la tarjeta pasa sola a «Escogidas», el estudio recibe aviso
    y aparece «Copiar para Lightroom» con los nombres de archivo para filtrar.
  - «Reabrir selección» y «Renovar y enviar de nuevo» si el enlace caduca.
- Permisos nuevos «Galerías» en Equipo (ver y gestionar).

**Cambiado**
- El texto por defecto de «Enviadas para escoger» ya no pide al cliente que
  avise con su selección.
- En el historial, los movimientos que hace el sistema se leen «Pasó de… a…».

## [0.3.0] · 11 oct 2026 · Ordenar etapas

**Añadido**
- «Ordenar etapas» en el menú `…` del tablero: se arrastran las etapas o se
  mueven con flechas (cómodo en el móvil). El nuevo orden se ve en el tablero,
  en «Mover a…», en la importación de CSV, en el panel y en Ajustes.
- Botón «+» en la cabecera de cada etapa para añadir un cliente arriba del
  todo, sin bajar hasta el final de la columna.

**Corregido**
- Las pruebas automáticas fallaban en el PC (no leían `.env.local`); en Vercel
  no afectaba.

## [0.2.0] · 10 oct 2026 · Marca

**Añadido**
- Logo de Uphotox junto al nombre en el menú lateral y en el login (con versión
  para el modo oscuro).
- Icono en la pestaña del navegador, al añadir la app a la pantalla de inicio
  del iPhone y para instalarla en Android.
- Imagen, título y descripción al compartir el enlace (WhatsApp, Instagram,
  Google): «Uphotox · Gestiona tu estudio de fotografía».
- Archivos maestros de la marca y guía en `docs/brand/`.

**Cambiado**
- La app declara el idioma español (antes decía inglés).
- La API usa el mismo icono e imagen de compartir.

**Corregido**
- Al compartir el enlace no salía ninguna imagen y el texto era el del login.

## [0.1.0] · 8 oct 2026 · Primera versión publicada

- Tableros tipo Trello: etapas, arrastrar o «Mover a…» (también en el móvil),
  foto de la tarjeta, avisos automáticos por correo con botón de WhatsApp,
  historial.
- Clientes: lista, búsqueda, ficha e importación de CSV.
- Equipo con roles y permisos por usuario; ajustes del estudio.
- Entrada de clientes por webhook (Typeform vía Make).
- Publicada en Vercel: app y API, con publicación automática al subir a GitHub.
