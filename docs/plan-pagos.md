# Plan de cobros: que el estudio cobre a sus clientes

Paso 5 de `docs/plan-lanzamiento.md` (Bloque C), detallado el 27 dic 2026.
Módulo nuevo **`payments`** («Pagos»), con su interruptor en el superadmin.

## 1. Qué queremos

Que el estudio cobre **con tarjeta, Apple Pay o Google Pay** sin salir de
Uphotox:

- el **depósito al reservar** (fijo o porcentaje, que retiene la fecha);
- **el resto** antes o después de la sesión;
- las **fotos extra** y la **galería completa** que el cliente pide en la
  galería;
- **pagos a plazos** en paquetes caros (recién nacido + maternidad);
- y **apuntar lo que le pagan fuera** (efectivo, Zelle, Venmo), para que
  «lo que falta» cuadre siempre.

Hoy todo eso pasa por WhatsApp y Zelle, y el estudio lleva la cuenta de
memoria: es una de las fricciones de `docs/flujo-estudio.md` («los pagos
viven fuera del sistema»).

## 2. Cómo funciona (decidido)

- **Stripe Connect, versión ligera, todo dentro de Uphotox** (decidido el
  27 dic): el estudio **no entra nunca en Stripe**. La ley de EE. UU. obliga
  a verificar a quien cobra con tarjeta, así que cada estudio tiene su cuenta
  de Stripe. Pero lo único que hace es un alta de ~5 min desde Uphotox,
  **una sola vez**:
  - tipo de negocio y fecha de nacimiento;
  - los 4 últimos dígitos del SSN, o el EIN si tiene empresa;
  - el banco;
  - un código por SMS.

  Nombre, correo, teléfono y web van ya rellenos desde Uphotox, y no crea
  contraseña de Stripe. Saldo, pagos, devoluciones, disputas,
  transferencias al banco y documentos de impuestos se ven **en Uphotox**,
  con las piezas de Stripe incrustadas.
- **El dinero llega solo al banco**: Stripe lo transfiere cada día y tarda
  1–2 días hábiles. El estudio puede pedir un **pago instantáneo** (~30 min)
  con la pequeña comisión de Stripe.
- **El dinero va directo al estudio** (cobros directos en su cuenta). En el
  extracto del cliente sale el nombre del estudio, no Uphotox.
- **Uphotox se queda 0 %** (decidido el 14 dic). Más adelante se puede poner
  una comisión pequeña, pero sin tocar el código.
- **El estudio paga la tarifa normal de Stripe** (en EE. UU., ~2,9 % +
  30 ¢ por cobro con tarjeta) y **responde por sus devoluciones y disputas**.
  Uphotox no responde por pérdidas.
- **Stripe le manda el recibo** al cliente con el nombre del estudio.
- Si el estudio ya tiene una cuenta de Stripe por su cuenta, hace el mismo
  alta igualmente: con la versión nueva de cuentas de Stripe no se puede
  conectar una que ya existe.

## 3. Lo que verá el estudio

| Dónde | Qué |
| --- | --- |
| **Ajustes → Pagos** (solo la dueña) | «Activar cobros» → alta de Stripe **dentro de la página** → «Listo para cobrar», o el aviso de lo que Stripe pida aún. Datos del negocio y del banco, editables ahí mismo. Depósito: apagado, cantidad fija o porcentaje, por tipo de sesión si quiere. Texto de la política de cancelación. |
| **Pagos** (menú, `payments.view`; saldo y banco solo la dueña) | **Saldo** (disponible y por llegar), **transferencias al banco** y «Pago instantáneo», **lista de pagos** con su detalle, **Devolver**, **disputas** (subir pruebas), **documentos** (1099). Son piezas de Stripe incrustadas con los colores de Uphotox. |
| **Tarjeta** (bloque «Pagos») | Total del paquete, pagado, falta. «Pedir un pago» (depósito, el resto, otra cantidad) → enlace para mandar por **WhatsApp** (botón) o por correo. «Apuntar un pago» (efectivo, Zelle…). Cada pago con su estado: pendiente, pagado, caducado, devuelto. |
| **Tablero** | En la tarjeta, una marca: «Depósito pagado», «Falta $245» o «Sin pagar». |
| **Ficha del cliente** | Los pagos de todas sus sesiones y el total pagado (el «valor» deja de ser estimado). |
| **Panel** | «Cobrado este mes» y «Pendiente de cobro» (base de los informes del paso 7). |
| **Avisos** | Correo «Pago recibido» al equipo; la tarjeta puede moverse sola a una etapa (como la galería). |
| **Marketing** | Disparadores nuevos: «Reserva sin pagar» (tarea o correo «¿Te ayudo a terminar tu reserva?») y «Pago pendiente N días antes de la sesión». |

### «Activar cobros» paso a paso (pedido por Osvaldo, 27 dic)

Al pulsar «Activar cobros», el formulario de Stripe no sale de golpe.
Primero hay una pantalla de **tarjetas**, una por paso, con lo que hay que
**tener a mano**, para que nadie se quede a medias buscando un papel.

**Tarjeta 0 · «Antes de empezar»** (lista para marcar, ~5 min):

| Tenlo a mano | Para qué | Nota |
| --- | --- | --- |
| **Cómo está registrado tu negocio**: a tu nombre (*sole proprietor*) o empresa (LLC, corporación) | Stripe pregunta el tipo | Si no tienes empresa, es «a tu nombre» |
| **SSN** (número de Seguro Social), o **EIN** si tienes empresa | Verificar quién cobra (ley de EE. UU.) | Suele pedir los 4 últimos del SSN; si no lo verifica, el número completo. **Si no tienes SSN, vale el ITIN** (comprobado el 27 dic) |
| **Fecha de nacimiento y dirección de casa** del dueño | Verificación | Con empresa, también la de quien tenga el 25 % o más |
| **Cuenta del banco** (*routing* y número) o entrar con tu banco | Donde llega el dinero cada día | También vale una tarjeta de débito |
| **Tu móvil** | Código por SMS | |
| **Tu web o tu Instagram** | Stripe pide dónde vendes | Si no tienes web, vale tu formulario de Uphotox (lo ponemos nosotros) |
| **Una foto de tu licencia o pasaporte** | Solo si Stripe no puede verificarte con los datos | Mejor desde el móvil |

**Tarjetas 1 a 4**, con lo que pedirá Stripe en cada parte:
1. **Tu negocio**: tipo, nombre legal, EIN.
2. **Tú**: nombre, fecha de nacimiento, dirección, SSN.
3. **Tu banco**: dónde llega el dinero.
4. **Revisar y aceptar**.

Cada tarjeta se marca hecha según el estado de la cuenta.

**Cómo se hace:**
- Las tarjetas son nuestras. El formulario de cada paso es la pieza
  incrustada de Stripe (`account_onboarding`), que ya va paso a paso y
  guarda lo hecho: se puede dejar y seguir otro día.
- **Uphotox no ve ni guarda el SSN, el banco ni el documento**: los
  escribe el estudio directamente en Stripe. Es lo más seguro, y Uphotox
  no tiene que custodiar datos de identidad.
- Lo que ya sabemos va relleno antes de abrir el formulario: nombre del
  estudio, correo, teléfono, web o formulario, «fotografía» como actividad
  (MCC 7221) y la descripción del producto.
- **Después del alta**, una tarjeta de estado:
  - «Listo para cobrar» ✅;
  - «Stripe está revisando tus datos» (minutos u horas);
  - «Falta algo: [lo que pida]», con el botón para terminarlo
    (`notification_banner`), que también sale arriba de la app hasta que
    se resuelva.
- El manual (tema nuevo «Cobros») y la guía de primera vez de la pantalla
  llevan la misma lista de «ten a mano».

## 4. Lo que verá el cliente del estudio

- **Formulario de reserva**: si el depósito está encendido, el último paso es
  «Pagar el depósito ($100)», con la política de cancelación. Paga en la
  página de Stripe (con la marca del estudio) y vuelve a «¡Reserva
  confirmada!».
- **Enlace de pago** `/pagar/<código>`: la marca del estudio, qué paga
  («Resto de tu sesión de recién nacido»), la cantidad y «Pagar». Sirve para
  el resto, los plazos y cualquier cobro que mande el estudio. No caduca
  mientras el pago siga pendiente (cada visita abre un pago nuevo de Stripe).
- **Galería**: al confirmar con extras o pedir la galería completa, «Pagar
  ahora» (si el estudio lo enciende; si no, como hoy).
- Nunca crea cuenta, como en la galería y el formulario.

## 5. Por fases (cada una se publica sola)

| Fase | Qué | Por qué en este orden |
| --- | --- | --- |
| **5a** ✅ v0.40.0 (27 dic, módulo apagado por defecto) | Comprobaciones del sandbox hechas (punto 6). módulo `payments`, **Ajustes → Pagos** con el alta incrustada, y la pantalla **Pagos** (saldo, transferencias, pagos, devoluciones, disputas, documentos) | Sin cuenta conectada no hay nada que cobrar |
| **5b** ✅ v0.42.0 (27 dic, módulo apagado) | **«Pedir un pago»** desde la tarjeta (enlace por WhatsApp o correo), **«Apuntar un pago»** de fuera, estado en tarjeta, tablero y ficha; depósito configurable (estudio y tipo de sesión) y formas de pago de fuera en Ajustes → Pagos; webhook de Connect | Sirve desde el primer día, sin tocar el formulario; es lo que el estudio hace hoy a mano |
| **5c** ✅ v0.45.0 (28 dic, apagado) | **Depósito al reservar en dos pasos** (decidido por Osvaldo el 28 dic): primero la prereserva con los datos del cliente y la hora guardada (24 h por defecto; 2, 48 o 72), después el depósito, ahí mismo o desde el correo; recordatorio, política de cancelación y automatización «Prereserva sin pagar» | Pedir el pago dentro del formulario haría perder clientes |
| **5d** | **Pagar en la galería** las fotos extra y la galería completa | Reutiliza el enlace de pago |
| **5e** | **Plazos** (calendario de pagos con recordatorio automático), «Cobrado este mes» | Lo pide un estudio con paquetes caros; informes del paso 7 |

## 6. Notas técnicas

**Stripe (verificado en la documentación el 27 dic 2026):**

- **Versión ligera** (decidido el 27 dic): cuenta con panel **Express**, o
  sin panel de Stripe, y todo con **componentes incrustados de Connect**
  (Account Sessions + `@stripe/connect-js`), en GA según la documentación:
  - `account_onboarding`, `account_management` y `notification_banner`
    (obligatorios si el estudio no tiene panel de Stripe; no hay Account
    Links de `account_update`);
  - `balances`, `payouts`, `payouts_list` y `payout_details`;
  - `payments`, `payment_details`, `disputes_list` y
    `disputes_for_a_payment`;
  - `documents`.

  Algunos (alta, cuenta, aviso, saldo, transferencias) abren a veces una
  ventana de verificación de Stripe. **Stripe responde por las pérdidas**
  (Managed Risk) con el panel completo o el Express, **siempre que sean
  cobros directos**, como aquí. Transferencias diarias automáticas.
- **Comprobado en el sandbox «Uphotox desarrollo» el 27 dic 2026**
  (`acct_1UrKivDD74pOkwEb`, script en el historial de la bitácora). Queda
  decidido:
  - **Cuentas v2** con `dashboard: "none"` y
    `defaults.responsibilities` = `fees_collector: "stripe"` y
    `losses_collector: "stripe"` (Stripe pone `requirements_collector:
    "stripe"`) → **200**. Stripe responde por las pérdidas y el estudio no
    tiene panel de Stripe: todo en Uphotox.
  - `dashboard: "express"` con las comisiones y las pérdidas de Stripe
    → **400** `account_controller_unsupported_configuration`. Express
    queda descartado.
  - **Account Sessions v1** (`POST /v1/account_sessions`) **con la cuenta
    v2** y los componentes `account_onboarding`, `account_management`,
    `notification_banner`, `balances`, `payouts`, `payments`, `documents`
    y `disputes_list` → **200**, todos activos. No hacen falta cuentas v1
    ni la vista previa v2.
  - **Checkout en la cuenta del estudio** (cabecera `Stripe-Account`) →
    200. Cobra cuando `card_payments` pase de `restricted` a `active` tras
    el alta.
  - **Uphotox no puede escribir el SSN ni el ITIN** de la cuenta (403
    `forbidden` en `identity.individual.id_numbers`): solo los pide Stripe
    en su formulario.
  - **Precio** ([tarifa de Connect](https://stripe.com/connect/pricing)):
    si Stripe cobra las comisiones directamente al estudio, la plataforma
    no paga «additional account, payout volume, tax reporting, or
    per-payout fees». Uphotox: **$0**. El pago instantáneo cuesta al
    estudio el 1 % de lo que transfiere.
  - **ITIN: sí.** Stripe acepta el ITIN donde pide el número fiscal
    personal, en cuentas a nombre propio o *sole proprietor* con
    representante en EE. UU.
    ([soporte de Stripe](https://support.stripe.com/questions/business-rep-owner-tax-id-requirements-for-us-companies-sole-proprietorship-accounts)).
    Al darse de alta se dan los 4 últimos dígitos y más adelante puede
    pedir el número completo.

  Las tres preguntas que siguen quedan contestadas por lo de arriba:
  1. Si las Account Sessions y los componentes funcionan con cuentas **v2**
     (el ejemplo v2 usa `Stripe-Version: 2026-12-16.preview`). Si no, se
     usan **cuentas v1 con `controller`**: `stripe_dashboard.type`
     `express` o `none`, `losses.payments: stripe`, `fees.payer: account`,
     `requirement_collection: stripe`.
  2. Si Stripe cobra a Uphotox por cuenta activa con esta configuración. Las
     Express de antes costaban ~$2 al mes por cuenta activa más un poco por
     transferencia cuando la plataforma pagaba las comisiones. Con
     `fees_collector`/`fees.payer` del lado del estudio no debería, pero hay
     que verlo en la tarifa y en el sandbox.
  3. Si `dashboard: "none"` es válido en v2 con cobros directos y pérdidas
     de Stripe, o hay que usar `express`. El tipo de panel **no se puede
     cambiar** después de crear la cuenta: decidirlo bien en el sandbox.
- La CSP (`lib/csp.ts`) tiene que permitir los scripts y marcos de Connect
  (`connect-js.stripe.com`, `js.stripe.com` y los que pida la documentación),
  solo en las pantallas de Pagos y Ajustes → Pagos si se puede.
- **Cuentas v2** (`POST /v2/core/accounts`), si pasa la comprobación 1:
  `dashboard` según la comprobación 3 (no `"full"`),
  `identity.country: "us"`, `defaults.currency: "usd"`,
  `defaults.responsibilities.fees_collector: "stripe"` y
  `losses_collector: "stripe"`,
  `configuration.merchant.capabilities.card_payments.requested: true`,
  `contact_email`, `display_name`. Al pedir `card_payments` hace falta
  `defaults.profile.business_url` (la web del estudio o su formulario
  `app.uphotox.com/reservar/<slug>`) o `product_description`.
- **Alta**: incrustada (`account_onboarding`). Las Account Sessions v2
  (`POST /v2/core/account_sessions`) están en vista previa privada, así que
  según la comprobación 1 se usan las de v1 con la cuenta v2 o cuentas v1.
  **Account Links** (página de Stripe) queda solo como plan B para el alta.
- **¿Puede cobrar?**: leer la cuenta con
  `include: ["configuration.merchant", "requirements"]`. Solo cobra con la
  capacidad `card_payments` en `active`. Se guarda en `studios` y se
  actualiza con el evento `v2.core.account[configuration.merchant].capability_status_updated`
  y `v2.core.account[requirements].updated` (eventos «finos»: el aviso solo
  dice qué cambió y el servidor vuelve a leer la cuenta, como
  `syncSubscription`).
- **Cobros**: Checkout Session **en la cuenta del estudio** (cabecera
  `Stripe-Account`), sin `payment_method_types` (Stripe ofrece tarjeta,
  Apple Pay y Google Pay según el panel), con `integration_identifier`,
  `metadata` con el id del pago y `expires_at` de **30 min** (el mínimo que
  permite Stripe; el máximo es 24 h). Con comisión, sería
  `payment_intent_data.application_fee_amount`; hoy no se pasa.
- **Webhook de Connect** aparte del de la suscripción
  (`/api/stripe/connect-webhook`, su propio secreto
  `STRIPE_CONNECT_WEBHOOK_SECRET`):
  - `checkout.session.completed` y `checkout.session.async_payment_succeeded`
    (solo cuenta como pagado con `payment_status = paid`);
  - `checkout.session.expired`;
  - `charge.refunded` y `charge.dispute.*`;
  - y los eventos v2 de la cuenta.

  Cada evento se busca por su id para no aplicarlo dos veces. El pago se
  encuentra por el id de la Checkout Session guardado, nunca solo por
  `metadata`.
- **Clave restringida**: la `rk_live` «uphotox-app» necesita además permisos
  de Connect (cuentas, Account Sessions) y de Checkout Sessions en cuentas
  conectadas. Se amplía en Stripe antes de 5a.
- **El formulario metido en la web del estudio** (iframe): la página de pago
  de Stripe no se puede abrir dentro de un iframe, así que se abre en una
  pestaña nueva y el formulario espera el resultado.
- **CSP**: con la página de Stripe (redirección) no hace falta tocar
  `lib/csp.ts`. Con el pago incrustado (más adelante), sí (`js.stripe.com`,
  marcos de Stripe).

**Base de datos:**

- `studios`: `stripe_account_id` (cuenta v2 `acct_…`),
  `payments_status` (`none | onboarding | active | restricted`), escritos
  solo por el servidor; depósito: `deposit_mode` (`off | fixed | percent`),
  `deposit_amount`, `cancellation_policy`. Por tipo de sesión:
  `session_types.deposit_amount` (opcional).
- `payments`: `studio_id`, `card_id`, `client_id`, `kind`
  (`deposit | balance | extras | full_gallery | installment | other`),
  `amount_cents`, `currency`, `method` (`stripe | cash | zelle | other`),
  `status` (`pending | paid | expired | refunded | partially_refunded |
  disputed | canceled`), `token` (enlace `/pagar/<token>`), ids de Stripe
  (`checkout_session_id`, `payment_intent_id`), `paid_at`,
  `refunded_cents`, `note`, `created_by`. Los de Stripe los escribe solo el
  servidor. Los de fuera los apunta un miembro con `payments.manage`.
- `stripe_events`: ids ya procesados (idempotencia).
- Permisos nuevos: `payments.view` (ver pagos) y `payments.manage` (pedir y
  apuntar pagos). Conectar la cuenta y el banco: **solo la dueña**.
- **Hueco retenido** (5c, hecho como `cards.hold_until`; null = firme): `cards.session_hold_until`. `freeSlots` y
  `submit_booking` cuentan la reserva mientras no caduque o esté pagada, con
  el mismo bloqueo por estudio que hoy (`pg_advisory_xact_lock`). Si no paga,
  la tarjeta se queda como «Reserva sin pagar» (para el seguimiento) y el
  hueco se libera.
- Las cantidades se calculan **siempre en el servidor** (paquete, extras,
  depósito), nunca con lo que mande el navegador.
- Reglas puras en `lib/payments.ts` con pruebas: depósito, lo que falta,
  estado y texto de la marca de la tarjeta.

**Pruebas:**

- Desarrollo en un **sandbox** de la cuenta UPHOTOX (nunca la clave real en
  `.env.local`), con cuentas conectadas de prueba y las tarjetas de prueba
  de Stripe.
- Las pruebas del navegador usan un **Stripe falso** en `servidor.mjs` (como
  el Resend y el Gemini falsos): crea la sesión y manda el webhook firmado
  con un secreto de prueba.
- Una prueba nueva `pagos.mjs` cubre:
  - conectar;
  - pedir un pago;
  - pagarlo;
  - ver la marca en el tablero;
  - apuntar un Zelle;
  - el depósito en el formulario con el hueco retenido y liberado.

## 7. Lo que tienes que hacer tú (antes de 5a)

1. En la cuenta UPHOTOX de Stripe: **activar Connect**, rellenar el **perfil
   de plataforma** (SaaS, los estudios cobran a sus clientes) y la **marca**
   que verán los estudios en el alta (nombre, logo, color).
2. Crear un **sandbox** para desarrollo y pasarme sus claves por
   `.env.local` (la real sigue solo en Vercel).
3. Ampliar los permisos de la clave restringida (te digo cuáles en 5a).
4. **Vercel Pro** antes de cobrar (Hobby no permite uso comercial).
5. Que el abogado revise la línea de los términos sobre los pagos: Uphotox
   no es quien vende y el estudio acepta el acuerdo de cuentas conectadas de
   Stripe.

### Para cobrar de verdad (después de 5b)

1. En Vercel (producción): `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (`pk_live_…`
   de la cuenta UPHOTOX) y redesplegar.
2. En la clave restringida `rk_live` «uphotox-app», los permisos de Connect:
   cuentas (v2), Account Sessions y Checkout Sessions en cuentas conectadas
   (escritura), y leer cargos y disputas.
3. En Stripe (modo real), un destino de eventos **de cuentas conectadas** a
   `https://app.uphotox.com/api/stripe/connect-webhook` con
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
   `charge.refunded`, `charge.dispute.created`, `charge.dispute.closed`,
   `charge.dispute.funds_withdrawn`, `charge.dispute.funds_reinstated` y
   `account.updated`; su secreto en Vercel como
   `STRIPE_CONNECT_WEBHOOK_SECRET`.
4. «Confirmar la integración» de Connect en el panel de Stripe.
5. Encender el módulo Pagos a Lente Libre en el superadmin, que haga el alta
   y un pago de prueba de $1 a su propia tarjeta, y devolverlo desde Pagos.

## 8. Por decidir (Osvaldo)

- **Apuntar pagos de fuera** (efectivo, Zelle): **decidido (27 dic): sí,
  si el estudio quiere**. En 5b, en Ajustes → Pagos:
  - un interruptor «Apuntar pagos fuera de Uphotox» (encendido por
    defecto; apagado, no sale «Apuntar un pago»);
  - la lista de formas de pago del estudio (efectivo, Zelle, Venmo,
    Cash App, cheque, más las que añada).
- **Depósito**: **decidido (27 dic): lo configura el estudio**. En Ajustes
  → Pagos:
  - **apagado, cantidad fija o porcentaje** del paquete, para todo el
    estudio;
  - y, si quiere, **otro por tipo de sesión**: fijo, porcentaje, el del
    estudio o sin depósito (`session_types.deposit_mode` y
    `deposit_amount`, en lugar de solo `deposit_amount`).

  Reglas en `lib/payments.ts`: el porcentaje se calcula sobre el paquete y
  sus extras, redondeado a dólares, y nunca supera el total.
- **Sin pagar a tiempo**: **decidido (28 dic)**: 24 horas por defecto (no 30 minutos), porque el pago va aparte; al vencer se libera la hora y el cliente y la tarjeta se quedan. Lo anterior:
  **Sin pagar en 30 min**: recomendado liberar el hueco y dejar la tarjeta
  como «Reserva sin pagar» con su disparador de seguimiento.
- **Devoluciones**: ya no hace falta decidirlo. Con la versión ligera se
  devuelve desde Uphotox (pieza de pagos de Stripe) desde 5a.
- **Versión ligera, todo dentro de Uphotox**: **decidido** (27 dic).
- **Comisión**: 0 % (decidido). ¿Revisarlo con 50 estudios?
