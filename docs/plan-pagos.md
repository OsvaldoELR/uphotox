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

- **Stripe Connect**: cada estudio conecta **su propia cuenta de Stripe**
  desde Uphotox. Es suya, con su panel de Stripe completo.
- **El dinero va directo al estudio** (cobros directos en su cuenta). En el
  extracto del cliente sale el nombre del estudio, no Uphotox.
- **Uphotox se queda 0 %** (decidido el 14 dic). Más adelante se puede poner
  una comisión pequeña, pero sin tocar el código.
- **El estudio paga la tarifa normal de Stripe** (en EE. UU., ~2,9 % +
  30 ¢ por cobro con tarjeta) y **responde por sus devoluciones y disputas**.
  Uphotox no responde por pérdidas.
- **Stripe le manda el recibo** al cliente con el nombre del estudio.
- Si el estudio ya tiene cuenta de Stripe, la conecta; si no, la crea en el
  mismo paso (5–10 minutos: datos del negocio, banco e identidad).

## 3. Lo que verá el estudio

| Dónde | Qué |
| --- | --- |
| **Ajustes → Pagos** (solo la dueña) | «Conectar Stripe» → alta en Stripe → vuelve con «Listo para cobrar» (o lo que Stripe pide aún). Depósito: apagado, cantidad fija o porcentaje; por tipo de sesión si quiere. Texto de la política de cancelación. «Abrir mi panel de Stripe». |
| **Tarjeta** (bloque «Pagos») | Total del paquete, pagado, falta. «Pedir un pago» (depósito, el resto, otra cantidad) → enlace para mandar por **WhatsApp** (botón) o por correo. «Apuntar un pago» (efectivo, Zelle…). Cada pago con su estado: pendiente, pagado, caducado, devuelto. |
| **Tablero** | En la tarjeta, una marca: «Depósito pagado», «Falta $245» o «Sin pagar». |
| **Ficha del cliente** | Los pagos de todas sus sesiones y el total pagado (el «valor» deja de ser estimado). |
| **Panel** | «Cobrado este mes» y «Pendiente de cobro» (base de los informes del paso 7). |
| **Avisos** | Correo «Pago recibido» al equipo; la tarjeta puede moverse sola a una etapa (como la galería). |
| **Marketing** | Disparadores nuevos: «Reserva sin pagar» (tarea o correo «¿Te ayudo a terminar tu reserva?») y «Pago pendiente N días antes de la sesión». |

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
| **5a** | Módulo `payments`, **Ajustes → Pagos**, conectar Stripe y ver su estado | Sin cuenta conectada no hay nada que cobrar |
| **5b** | **«Pedir un pago»** desde la tarjeta (enlace por WhatsApp o correo), **«Apuntar un pago»** de fuera, estado en tarjeta, tablero y ficha | Sirve desde el primer día, sin tocar el formulario; es lo que el estudio hace hoy a mano |
| **5c** | **Depósito en el formulario** con el hueco retenido 30 min; reserva sin pagar → disparador | Necesita 5b (pagos y webhook) |
| **5d** | **Pagar en la galería** las fotos extra y la galería completa | Reutiliza el enlace de pago |
| **5e** | **Plazos** (calendario de pagos con recordatorio automático), devolver desde Uphotox, «Cobrado este mes» | Lo pide un estudio con paquetes caros; informes del paso 7 |

## 6. Notas técnicas

**Stripe (verificado en la documentación el 27 dic 2026):**

- **Cuentas v2** (`POST /v2/core/accounts`): `dashboard: "full"`,
  `identity.country: "us"`, `defaults.currency: "usd"`,
  `defaults.responsibilities.fees_collector: "stripe"` y
  `losses_collector: "stripe"`,
  `configuration.merchant.capabilities.card_payments.requested: true`,
  `contact_email`, `display_name`. Al pedir `card_payments` hace falta
  `defaults.profile.business_url` (la web del estudio o su formulario
  `app.uphotox.com/reservar/<slug>`) o `product_description`.
- **Alta**: el componente incrustado en Uphotox para cuentas v2 está en
  **vista previa privada**, así que se empieza con **Account Links v2**
  (`POST /v2/core/account_links`, `use_case.type: "account_onboarding"`,
  `return_url` y `refresh_url` en Ajustes → Pagos). El enlace es de un solo
  uso y caduca en minutos: se crea al pulsar el botón. Se pasará a la versión
  incrustada cuando Stripe la abra.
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
  de Connect (cuentas v2, account links) y de Checkout Sessions en cuentas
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
- **Hueco retenido** (5c): `cards.session_hold_until`. `freeSlots` y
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

## 8. Por decidir (Osvaldo)

- **Apuntar pagos de fuera** (efectivo, Zelle): recomendado **sí** desde 5b.
- **Depósito**: ¿fijo, porcentaje o los dos?, ¿por tipo de sesión?
- **Sin pagar en 30 min**: recomendado liberar el hueco y dejar la tarjeta
  como «Reserva sin pagar» con su disparador de seguimiento.
- **Devoluciones**: al principio desde el panel de Stripe del estudio; el
  botón en Uphotox, en 5e.
- **Comisión**: 0 % (decidido). ¿Revisarlo con 50 estudios?
