# Plan de lanzamiento: que un estudio lleve todo su negocio en Uphotox

Planteado el 14 dic 2026. Eliza ya está promocionando Uphotox en sus perfiles
(Lente Libre y otro), así que toca dejarlo listo para que **cualquier estudio**
(no solo Lente Libre) se registre, lo pruebe y **pague**. Este documento
analiza qué hay, qué falta, qué hace la competencia y propone el orden.

## 1. Qué le damos hoy a un estudio (v0.27.0)

| Paso del estudio | Uphotox hoy | ¿Listo para vender? |
| --- | --- | --- |
| Captar al cliente | **Formulario de reserva** propio (sesión → paquete y extras → preguntas → datos), con su marca, QR y código para su web; o entrada desde Typeform/Make | Sí (faltan las claves antispam de Turnstile) |
| Precios | **Ofertas**: tipos de sesión, paquetes, extras, fotos de cada sesión; «Crear con IA» desde su lista de precios | Sí |
| Seguir cada sesión | **Tableros** tipo Trello con etapas, responsable, correo automático al cliente en cada etapa, historial | Sí |
| Conocer al cliente | **CRM**: ficha con estado, valor, etiquetas, fechas importantes (cumpleaños, parto), historial | Sí |
| Volver a venderle | **Marketing**: automatizaciones (meses y cumpleaños, fecha de parto, días tras una etapa) con correo y/o tarea, envíos con filtros, baja de un clic | Sí (falta el plan de pago de Resend para volumen) |
| Equipo | Usuarios con rol y permisos tipo GoHighLevel, «solo asignadas» | Sí |
| Que el cliente elija sus fotos | **Galerías** de selección (sustituyen a Pixieset en esa parte): favoritas, extras, libro y canvas, lista para Lightroom | Sí (falta el borrado automático de fotos viejas) |
| Edición con IA | **Editor** (limpieza de fondos) | **Apagado por defecto** (decisión del 14 dic) |
| **Agenda** | Solo la fecha en la tarjeta. Sin calendario, sin disponibilidad, sin Google Calendar | **No** |
| **Cobrar al cliente** | Nada: el pago va por fuera (Zelle, efectivo…) | **No** |
| **Que el estudio nos pague** | Nada: no hay planes, ni prueba gratis, ni cobro | **No** |
| Darse de alta solo | Registro y onboarding existen, pero `uphotox.com` lleva directo al login: no hay página de venta, precios, términos ni privacidad | **No** |

**Conclusión:** el «medio» del flujo está muy completo (formulario, tablero,
galería, CRM, marketing). Faltan las **dos puntas**: la **agenda** (cuándo y
quién) y el **dinero** (el depósito del cliente y nuestra suscripción). Y la
**puerta de entrada** (web, precios, prueba gratis, legales).

## 2. Qué hace la competencia (para no quedarnos cortos)

| Programa | Precio aprox. (2026) | Qué tiene que nos falta |
| --- | --- | --- |
| **Pixieset** Studio Manager | Gratis / $12–15 / $18–24 al mes (la galería se paga aparte) | Agenda con página de reservas, **cobro del depósito al reservar** (Pro), contratos con firma, facturas, recordatorios de cita, galería de **entrega** con descarga |
| **HoneyBook** | ~$29–109 al mes, 30 días gratis | Contratos + factura + pago en un solo paso, planes de pago (cuotas), agenda |
| **Dubsado** | ~$20–40 al mes, 21 días gratis | Flujos automáticos, agenda, contratos, formularios previos a la sesión |
| **Studio Ninja** | ~$16–22 al mes, 7 días gratis | Agenda, facturas, recordatorios, hecho solo para fotógrafos |
| **GoHighLevel** | desde ~$97 al mes | Calendario con disponibilidad por persona, sincronización con Google, recordatorios por SMS, bandeja de mensajes |

Lo que **nosotros tenemos y ellos no** (argumentos de venta): galería de
selección con libro y canvas y lista para Lightroom, catálogo creado con IA,
fechas importantes que alimentan automatizaciones de meses/cumpleaños/parto,
tableros visuales con correos por etapa, permisos por persona, todo en
español. Pixieset obliga a pagar galería y Studio Manager por separado;
Uphotox lo trae junto.

Lo **mínimo que esperan** los estudios de EE. UU. y nos falta: **agenda con
reserva online, depósito con tarjeta, recordatorio de cita, contrato
firmado**. La galería de **entrega** (descarga en alta) es lo que les haría
soltar Pixieset del todo.

## 3. Lo que falta, por bloques

### Bloque A · Lanzamiento comercial (lo primero: sin esto no cobramos)

1. **Editor apagado por defecto** para estudios nuevos (cambiar el valor por
   defecto de `studios.modules`; los existentes se quedan como están y el
   superadmin lo enciende a quien quiera).
2. **Suscripción de Uphotox** cobrada a la cuenta de Stripe de Upgradix:
   - **Prueba gratis sin tarjeta** (7 días, decidido) que empieza al
     crear el estudio. Se lleva en nuestra base de datos (`trial_ends_at`),
     sin tocar Stripe hasta que decide pagar.
   - **Un solo plan** (todo incluido menos el Editor con IA), mensual o
     anual (2 meses gratis). Botón «Elegir plan» → Stripe Checkout
     (suscripción) → webhook → estudio activo. «Gestionar mi plan» abre el
     **portal de cliente de Stripe** (tarjeta, facturas, cancelar).
   - Al terminar la prueba sin pagar: la app queda en **solo lectura** con
     un aviso «Elige tu plan» (no se borra nada). Las páginas públicas
     (formulario, galería) siguen funcionando unos días de gracia para no
     dejar tirados a sus clientes, y luego se cierran. Pago fallido: Stripe
     reintenta solo; nosotros avisamos y aplicamos la misma gracia.
   - **Superadmin**: ver el estado de cada estudio (prueba, activo,
     pagando, vencido), **alargar la prueba** y marcar **cortesía** (gratis
     para siempre: Lente Libre, cuentas de prueba).
   - **Códigos de promoción** de Stripe para la promo de Eliza (p. ej.
     primer mes gratis o 20 % los 3 primeros meses) y saber cuántos
     estudios llegan por ella.
3. **Web pública** en `uphotox.com` (hoy redirige al login): qué es, para
   quién, capturas, precio, «Prueba 14 días gratis», preguntas frecuentes,
   contacto por WhatsApp. Más **Términos de uso** y **Política de
   privacidad** (las piden Stripe y Google, y son obligatorias para cobrar).
   Ya existe la plantilla `apps/web` sin usar; se adapta.
4. **Arranque guiado** para el estudio nuevo: lista «Primeros pasos» en el
   Panel (marca y WhatsApp → ofertas con IA → formulario → equipo →
   conectar Stripe → compartir el enlace), con datos de ejemplo opcionales.
5. **Tareas de puesta en marcha** que ya estaban pendientes: claves de
   Turnstile, plan de pago de Resend y subdominio de campañas, pasada de
   pruebas en producción, borrado automático de fotos de galerías viejas
   (coste de R2 cuando haya muchos estudios).

### Bloque B · Calendario (la pieza que más falta en el flujo)

Un módulo nuevo **`calendar`** («Agenda») que el superadmin enciende por
estudio, como los demás.

1. **Vista de agenda** (mes, semana, día y lista) con todas las sesiones de
   los tableros (cada tarjeta con fecha), en la zona horaria del estudio,
   con filtro **por persona** (fotógrafa asignada) y color por tablero o
   etapa. Al pulsar una cita se abre su tarjeta. Crear una cita desde la
   agenda crea la tarjeta.
2. **Bloqueos**: vacaciones, días cerrados, «ocupado» de una persona.
   Eventos que no son sesiones (reunión, entrega) sin tarjeta.
3. **Disponibilidad del estudio**: horario por día de la semana, **duración
   de cada tipo de sesión** (más margen entre sesiones), cuántas sesiones a
   la vez (salas o equipos), con cuánta antelación mínima y máxima se puede
   reservar. Primero por estudio; por fotógrafa más adelante si hace falta.
4. **Fechas especiales / mini sesiones** (muy de EE. UU.: Navidad, Día de
   las Madres): un tipo de sesión con días concretos y turnos de 15–20 min.
   Encaja con «desactivar» las sesiones de temporada que ya existe.
5. **Paso «Fecha y hora» en el formulario de reserva**, opcional por
   formulario: el cliente ve solo los huecos libres (disponibilidad menos
   citas y bloqueos) y elige. Dos modos configurables:
   - **Reserva directa**: la tarjeta entra con la fecha y en «Agendado».
   - **Solicitud**: el cliente propone, el estudio confirma (para quien
     prefiere escribirle antes al cliente, como dijiste).
6. **Recordatorios**: disparador nuevo en Automatizaciones, «N días antes de
   la sesión» (correo al cliente y/o tarea al equipo: «escribir para
   coordinar vestuario»). Y un correo diario al equipo con su agenda.
7. **Google Calendar**, en dos pasos:
   - **Paso 1, ya (sin trámites):** cada persona copia **su enlace de
     calendario** (formato iCal) y lo añade en Google Calendar, Apple o
     Outlook. Ve sus citas de Uphotox en el móvil. Es solo de ida y Google
     lo actualiza cada varias horas, no al instante.
   - **Paso 2, sincronización de verdad (con trámite de Google):** conectar
     la cuenta de Google del estudio o de cada persona: las citas se crean
     solas en su Google Calendar y **lo ocupado en Google bloquea huecos**
     en el formulario. Requiere la **verificación de Google** de la app
     (permisos «sensibles» de Calendar): web propia, política de privacidad,
     video de demostración y revisión de días o semanas. **Empezar el
     trámite en cuanto esté la web**, en paralelo.

### Bloque C · Cobrar al cliente (depósitos con tarjeta)

Detallado por fases en **`docs/plan-pagos.md`** (27 dic 2026).

Con **Stripe Connect**, cada estudio conecta **su propia cuenta de Stripe**
desde Uphotox. El dinero va **directo al estudio** (él es quien vende; sus
clientes ven su nombre en el cargo); Uphotox no toca ese dinero ni responde
por devoluciones o disputas.

1. **Ajustes → Pagos → «Conectar Stripe»** con el alta de Stripe dentro de
   Uphotox (formulario de Stripe incrustado: datos del negocio, banco,
   identidad). El estudio tiene su panel de Stripe completo.
2. **Depósito configurable**: apagado, cantidad fija o porcentaje; por
   estudio y, si quiere, por tipo de sesión o paquete. Texto de la política
   de cancelación (ya existe la casilla de aceptación).
3. **En el formulario**: si el depósito está encendido, al final el cliente
   paga con tarjeta (y Apple Pay o Google Pay, que Stripe ofrece solo). La
   tarjeta entra como **«Reserva pendiente de pago»** y el hueco del
   calendario queda **retenido 30 min**; cuando Stripe confirma el pago
   (webhook), pasa a «Agendado» y se avisa al estudio. Si no paga, el hueco
   se libera.
4. **En la tarjeta y la ficha**: «Depósito pagado $100 · falta $245», con
   enlace al pago en Stripe. Botón **«Cobrar el resto»**: un enlace de pago
   que se manda por correo o WhatsApp (también para las fotos extra de la
   galería o la galería completa).
5. **Comisión de Uphotox**: Stripe permite quedarnos un porcentaje de cada
   cobro. **Recomendación: 0 % al lanzar** («Uphotox no se queda nada de
   tus cobros», buen argumento frente a otros) y ganar con la suscripción.
   Se puede activar después.
6. Lo que paga el estudio a Stripe: su tarifa normal por tarjeta (en EE. UU.
   ~2,9 % + 30 ¢ por cobro, según la tarifa pública de Stripe). A Uphotox,
   con esta forma de Connect, Stripe no le cobra nada extra por cada estudio
   conectado.

### Bloque D · Para soltar Pixieset del todo y competir con HoneyBook

Por orden de valor:

1. **Contrato con firma**: plantilla del estudio (cancelación, uso de
   imagen), el cliente firma escribiendo su nombre al reservar, se guarda
   un PDF en la tarjeta.
2. **Galería de entrega**: las fotos finales en alta para **descargar**
   (todas o una a una), con caducidad; sustituye a Google Fotos y a
   Pixieset. Coste de almacenamiento a vigilar (R2).
3. **Cuestionario antes de la sesión** (vestuario, ideas) enviado solo por
   una automatización N días antes.
4. **Informes**: reservas por mes, ingresos (con los pagos de Stripe), de
   dónde vienen (formulario, campañas, promo), tasa de reserva.
5. **SMS** de recordatorio (en EE. UU. requiere registrar el número, A2P
   10DLC) y **bandeja de Instagram/Messenger** (trámites de Meta ya en la
   lista).
6. **Turnos y pagos del equipo** (`docs/plan-turnos.md`, para Lente Libre).

## 4. Cuánto nos cuesta y cuánto cobrar

### Lo que pagamos hoy y lo que habrá que pagar al cobrar (dic 2026)

| Servicio | Hoy | Al cobrar a estudios | Por qué |
| --- | --- | --- | --- |
| **Vercel** (la app) | Hobby, $0 | **Pro, $20/mes** | El plan Hobby es solo para uso personal, **no comercial**: al cobrar hay que pasar a Pro (1 puesto incluido) |
| **Supabase** (base de datos y login) | **Gratis** (comprobado) | **Pro, $25/mes** | El gratis no tiene copias de seguridad diarias y pausa proyectos inactivos; con clientes que pagan no se puede arriesgar |
| **Resend** (correos) | Gratis: 3000/mes, 100/día | **Pro, $20/mes** (50 000/mes) cuando pasemos de ~100 correos al día | Con 10–15 estudios y sus campañas el límite diario se queda corto |
| **Cloudflare** (fotos R2 + Worker del Editor) | Workers Paid $5/mes; R2 casi $0 | Igual | R2: 10 GB gratis y luego $0,015/GB al mes, sin coste de descarga. Una sesión de galería ocupa ~30–50 MB; con el borrado a los 60 días, cada estudio activo suma ~1–2 GB: céntimos |
| Dominio `uphotox.com` | ~$1/mes | Igual | |
| **Stripe** (nuestra suscripción) | — | ~2,9 % + 30 ¢ por cobro + 0,7 % de Billing | En un plan de $19: ~$1 por estudio al mes |
| IA (Gemini en «Crear con IA») | céntimos | céntimos | Solo cuando el estudio la usa; el Editor (caro) está apagado |

**Coste fijo al lanzar: ~$51/mes** (Vercel Pro + Supabase Pro + Cloudflare
+ dominio), **~$71/mes** cuando haga falta Resend Pro. **Coste por estudio:
~$1–2 al mes** (Stripe, correo y fotos).

### Precio

El usuario quiere **validar primero que alguien paga**, con $15 o $19.

- **Recomendación: $19 al mes** («precio de lanzamiento», que se mantiene
  para siempre a quien entre ahora) o **$190 al año**. Con $19 quedan ~$18
  netos por estudio: **3 estudios cubren el coste fijo** y 4 lo cubren con
  Resend Pro. A $15 harían falta 4–5.
- Para validar, lo que importa es **si pagan**, no $4 de diferencia; y bajar
  un precio es fácil, subirlo a quien ya paga no. El precio normal más
  adelante, $29–39 (sigue por debajo de HoneyBook y de Pixieset + galería).
- **Prueba gratis de 7 días sin tarjeta** (decidido el 14 dic).
- Un solo plan con todo; el Editor con IA, aparte y por uso, cuando se
  active.

**Impuestos:** según el estado de EE. UU. del estudio, una suscripción de
software puede llevar impuesto de venta. Conviene consultarlo con el
contador de Upgradix y, si hace falta, activar Stripe Tax con el registro
del estado. Stripe no cobra impuesto si no hay registro, aunque esté
«activado».

## 5. Orden propuesto (paso a paso)

Cada paso se publica y se prueba por separado, como hasta ahora.

| Paso | Qué | Por qué en este orden |
| --- | --- | --- |
| 1 | Editor apagado por defecto · suscripción con prueba gratis · panel de facturación en el superadmin · códigos de promo | Sin esto la promo trae estudios que no pagan |
| 2 | Web pública con precios, términos y privacidad · arranque guiado | La promo de Eliza necesita un enlace que venda; Stripe y Google piden los legales |
| 3 | Agenda: vista, bloqueos, disponibilidad, enlace iCal para Google Calendar, recordatorio «N días antes de la sesión» | Es lo que más falta en el día a día |
| 4 | Agenda en el formulario: elegir fecha y hora (directa o solicitud), mini sesiones | Cierra la reserva sin escribir al cliente |
| 5 | Cobros: conectar Stripe, depósito en el formulario, estado del pago en la tarjeta, «cobrar el resto» | Depende de la agenda para retener el hueco |
| 6 | Google Calendar de ida y vuelta (tras la verificación de Google, pedida en el paso 2) | El trámite de Google tarda; se pide antes |
| 7 | Contrato con firma · galería de entrega · informes | Para competir de tú a tú con Pixieset y HoneyBook |

**En paralelo (tú):** pasar Vercel a **Pro** y Supabase a **Pro** antes
de cobrar, Stripe de Upgradix (activar Billing y Connect, perfil
de plataforma, logo y nombre que verán los estudios), proyecto de Google
Cloud para la verificación de Calendar, trámites de Meta, contador por los
impuestos, Turnstile y plan de Resend.

## 6. Notas técnicas (para cuando se programe)

- **Stripe**: API `2026-09-30.endive` y SDK de Node actual; claves
  restringidas (`rk_`); desarrollo en **sandboxes** de Stripe, no en el modo
  de prueba compartido. Webhooks obligatorios (suscripción:
  `customer.subscription.*`, `invoice.paid`, `invoice.payment_failed`,
  disputas y reembolsos; depósitos: `checkout.session.completed` y
  `checkout.session.async_payment_succeeded`), con firma verificada, en una
  ruta pública como el callback del Editor.
- **Connect** con la API **Accounts v2**, modelo «SaaS»: panel `full`, el
  estudio paga sus comisiones (`fees_collector: stripe`) y responde por sus
  pérdidas (`losses_collector: stripe`), **cobros directos** en su cuenta,
  alta con el componente incrustado `account_onboarding` más el aviso
  `notification_banner`; antes de cobrar, comprobar
  `configuration.merchant.capabilities.card_payments.status = active`.
- **Una cuenta de Stripe (v2) por estudio** desde el primer día, con la
  configuración de cliente (para nuestra suscripción) y, cuando encienda los
  cobros, la de comerciante. Comprobarlo en un sandbox antes de decidir.
- **Suscripción**: Checkout en modo suscripción (sin `payment_method_types`)
  y portal de cliente; el estado se guarda en `studios` (`billing_status`,
  `trial_ends_at`, ids de Stripe) y lo escribe solo el servidor. El bloqueo
  por falta de pago se aplica en `requireStudio()` y en RLS, como la pausa
  del superadmin, que ya existe.
- **Agenda**: las citas son las tarjetas con `session_at` más una tabla de
  bloqueos/eventos; la disponibilidad y los huecos libres son reglas puras
  con pruebas (como `lib/dates.ts`). Retener el hueco: fila con caducidad
  y comprobación en una transacción para que dos clientes no reserven el
  mismo.
- Cada bloque nuevo es un **módulo** con su interruptor en el superadmin
  (regla del usuario): `calendar`, `payments`, `contracts`, `delivery`.
- `CLAUDE.md` dice «Payments: none»: se cambia al empezar el paso 1, porque
  ahora el usuario lo pide.

## 7. Decisiones del usuario (14 dic 2026)

- **Editor apagado por defecto** para los estudios nuevos; todo lo demás,
  listo y encendido.
- **Orden**: cobro de Uphotox → web → agenda → depósitos (el de la tabla
  del punto 5).
- **Idioma**: las páginas y correos para los clientes del estudio, **solo
  en español por ahora** (el inglés, más adelante).
- **Comisión de Uphotox sobre los depósitos: 0 %** al lanzar.
- **Precio (confirmado)**: **$19 al mes** o $190 al año, y **7 días gratis
  sin tarjeta** (no 14).
- **Paso 1 hecho** (v0.28.0, 14 dic): ver la bitácora. Los 3 estudios que
  ya existían quedaron de cortesía.
- **Paso 2 hecho** (v0.29.0, 14 dic): web en `uphotox.com` (dentro de la
  misma app), términos y privacidad de **Upgradix LLC (Florida)** con el
  correo de Upgradix del usuario como contacto (sin WhatsApp), y «Primeros
  pasos» en el Panel. Pendiente del usuario: el proyecto de Google Cloud y
  la verificación de Calendar (paso 6).
- **Paso 3 hecho** (v0.30.0, 14 dic): módulo «Agenda» (`calendar`) con
  mes, semana, día y lista, bloqueos y eventos, horario del estudio,
  «Buscar hueco», enlace privado para Google Calendar (iCal, de ida) y el
  disparador «Días antes de la sesión». Queda para después: el correo diario
  al equipo con su agenda y la disponibilidad por persona.
- **Paso 4 hecho** (v0.32.0, 15 dic): «Fecha y hora» en el formulario
  (reserva directa o solicitud), mini sesiones con fechas concretas y
  «Confirmar fecha» en la tarjeta. Sigue el paso 5: depósitos con Stripe
  Connect (retener el hueco mientras se paga).
- Para el paso 1 hacen falta, antes de cobrar: **Vercel Pro** y **Supabase
  Pro** (punto 4).
