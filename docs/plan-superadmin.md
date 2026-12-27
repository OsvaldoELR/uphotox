# Panel de superadmin (plataforma)

Para ver qué hace cada estudio y, más adelante, decidir a qué tiene acceso.
Decidido el 20 oct 2026, cuando un segundo estudio está a punto de empezar.

## Idea principal: una capa aparte, sin tocar la seguridad de los estudios

- El superadmin **no es miembro de ningún estudio** y ninguna regla de
  seguridad (RLS) lo menciona. Las reglas que separan un estudio de otro se
  quedan exactamente como estaban.
- Quién es superadmin lo dice la tabla `platform_admins` (solo la lee el
  servidor con la clave de servicio; desde el navegador es invisible).
- Las páginas de `/admin` comprueban esa tabla (`requirePlatformAdmin()` en
  `apps/app/lib/platform.ts`) y después leen con el cliente admin. A quien
  no es superadmin le dan 404.
- Se descartó añadir «o es superadmin» a cada regla de seguridad: habría que
  tocar todas las tablas y un error ahí deja ver datos de un estudio a otro.

## Fase 1 · Solo lectura (hecha, v0.8.0)

- Cuenta aparte, sin estudio: `osvaldo+admin@upgradixagency.com` (llega al
  mismo buzón). Al entrar va directo a `/admin`; nunca ve el alta de estudio.
- `/admin`: todos los estudios con equipo, tarjetas, clientes, galerías
  enviadas y elegidas, almacenamiento en R2, coste de IA del mes y última
  actividad; arriba, los totales de la plataforma.
- `/admin/estudios/<id>`: equipo (rol, permisos, último acceso), embudo de
  cada tablero, últimos 40 movimientos, galerías, consumo del Editor por
  mes y ajustes (WhatsApp, precio de foto extra, entrada de clientes).
- Los recuentos se hacen en SQL (`platform_studio_stats`,
  `platform_stage_counts`, `platform_studio_usage`; solo la clave de
  servicio puede llamarlas) porque la API de datos corta en 1000 filas.

### Dar o quitar acceso de superadmin

En Supabase → SQL Editor (no hay botón en la app a propósito):

```sql
-- Dar acceso (la persona ya tiene que tener cuenta)
insert into public.platform_admins (user_id)
select id from public.profiles where email = 'correo@ejemplo.com';

-- Quitar acceso
delete from public.platform_admins
where user_id = (select id from public.profiles where email = 'correo@ejemplo.com');
```

## Fase 2 · Decidir a qué tiene acceso cada estudio (hecha, v0.9.0)

En la ficha de cada estudio (`/admin/estudios/<id>`), sección **Acceso**:

- **Módulos**: Galerías y Editor se pueden apagar. Tableros, clientes, equipo
  y ajustes siempre están. Apagado: desaparece del menú, sus páginas dan 404,
  Equipo oculta sus permisos (sin borrarlos: vuelven al activarlo) y la base
  de datos lo bloquea. Con Galerías apagadas, el enlace del cliente dice
  «Esta galería no está disponible» y los correos no llevan «Elegir mis
  fotos».
- **Tope de IA al mes**: lo pone Uphotox. Si el estudio tiene su propio
  límite en Ajustes, manda el más bajo; el estudio ve el tope en Ajustes y,
  al llegar, el aviso le dice que hable con Uphotox.
- **Pausar el estudio**, con un mensaje opcional: el equipo solo ve la página
  «Estudio pausado» (con el mensaje y «Cerrar sesión»), sus clientes no
  pueden abrir las galerías y el formulario de reservas (webhook) responde
  «El estudio está pausado» y lo deja anotado. No se borra nada.
- **Registro** debajo del formulario: qué cambió, quién y cuándo.

Cómo funciona por dentro:
- Columnas `studios.modules`, `editor_platform_limit`, `suspended_at`,
  `suspended_reason`. El estudio puede leerlas pero no cambiarlas.
- `private.has_permission` exige además un estudio activo y el módulo del
  permiso encendido. Todas las reglas de seguridad ya la usan, así que el
  bloqueo es real en la base de datos sin tocar ninguna regla.
- Los cambios pasan solo por `platform_set_studio_access`, que actualiza el
  estudio y apunta el cambio en `platform_audit` en la misma transacción.
- Lo que usa la clave de servicio (y por eso se salta esas reglas) lo
  comprueba a mano: galería del cliente y sus acciones, el enlace de los
  correos y el webhook. El Editor no lo necesita: la cola solo envía fotos
  que el miembro puede leer con sus permisos, y lo que ya estaba en marcha
  termina normalmente.
- Para añadir un módulo nuevo: prefijo de permisos nuevo, entrada en
  `MODULES` (`apps/app/lib/permissions.ts`), y añadirlo a la restricción de
  `studios.modules` y a la lista de `has_permission` en una migración.

## Anuncios de la plataforma (hecho, v0.27.0)

En `/admin/anuncios` («Anuncios» en el menú del panel): una barra fina y
oscura que pasa como una marquesina arriba de las galerías que los
estudios mandan a sus clientes y de sus formularios de reserva. Pensada para
anunciar Upgradix (automatizaciones, webs, agentes de IA) a los clientes de
los estudios.

- Cada anuncio: texto (hasta 160), enlace https opcional con su texto
  («Saber más» por defecto), dónde se ve (galerías, formulario o los dos),
  a qué estudios (todos, o solo algunos para probarlo antes), fechas
  opcionales (días UTC) y encendido/apagado. Si hay varios activos, pasan
  seguidos (hasta 3, los más nuevos).
- La barra no usa el color del estudio (va oscura, encaja con todos), se
  para al pasar el ratón, se queda quieta con «reducir movimiento» y el
  cliente puede ocultarla durante la visita (×). No sale en las pantallas de
  «galería no disponible» ni en el formulario metido en la web del estudio
  (`?embed=1`): esa página es suya.
- Clics: el enlace pasa por `/a/<id>`, que suma el clic y redirige al
  enlace guardado con `utm_source=uphotox`, `utm_medium=gallery|booking` y
  `utm_campaign=anuncio-<id>` (sin redirección abierta: el destino nunca
  sale de la petición). Apagado, el enlace deja de funcionar.
- Por dentro: tabla `platform_announcements` (solo clave de servicio), RPC
  `platform_announcement_click`, reglas en `apps/app/lib/announcements.ts`
  (probadas), carga en `lib/announcements-data.ts`, barra en
  `components/announcement-bar.tsx`. Prueba del navegador `anuncios`.
- Ideas para más adelante: contar vistas (no solo clics), imagen pequeña,
  y que un estudio pueda quedar fuera de los anuncios (por ejemplo, si paga
  un plan sin anuncios).

## Acompañamiento de los estudios nuevos (hecho, v0.38.0)

En `/admin/acompanamiento` («Acompañamiento» en el menú del panel): que quien
prueba Uphotox se sienta acompañado, al estilo de GoHighLevel. Pedido el
27 dic 2026.

- **Consejos por correo** («Osvaldo de Uphotox», responder llega a
  `SITE.email`): como mucho uno al día por estudio y cada uno una vez, el
  primer mes. El del día 0 sale al crear el estudio (`createStudio`, en
  `after()`); el resto con el cron diario de las 14:00 UTC
  (`/api/cron/campaigns` → `sendDueTips`). Cada consejo tiene día (0–30),
  condición (siempre, «2 días sin entrar o sin terminar Primeros pasos»,
  sin ofertas, sin formulario, sin galería enviada, sin plan…; nunca sobre
  un módulo apagado), asunto, título, texto con `{nombre}` `{estudio}`
  `{dias}` y un botón a una pantalla de la app (las de `APP_LINKS`). Uno que
  no pudo salir su día sale hasta 2 días después; el de «2 días sin entrar»
  (oferta de llamada, va primero) puede salir cualquier día del mes. El
  botón pasa por `/consejos/ir/<token>` (cuenta el clic); al pie, «No
  quiero más consejos» (`/consejos/baja/<token>`). No reciben: cortesía,
  pausados, cerrados, los que dijeron que no y (en el cron) las cuentas de
  prueba `@resend.dev`. Diez consejos iniciales escritos con lo que hace
  Lente Libre (sus etapas, 147 galerías enviadas, la mitad elige en 3 días,
  42 de 103 con extras a $20, 27 pidieron la galería completa de $100, 200
  clientes importados), editables, con vista previa y «Enviarme una
  prueba».
- **Estudios nuevos**: día del estudio, días de prueba que quedan, cuándo
  entró por última vez, qué tiene hecho (WhatsApp, logo, ofertas,
  formulario, tarjetas, galería, equipo), último consejo y si abrió el
  botón, el siguiente, «WhatsApp» (abre la conversación con un primer
  mensaje sobre lo que le falta), «El de hoy» (manda ya el consejo que le
  toca) y el interruptor de sus consejos.
- **Llamada de 15 minutos** (`/llamada`, quien tiene `settings.manage`):
  horas libres según el horario del panel (zona, minutos, aviso mínimo,
  días, enlace de videollamada opcional; si no, por WhatsApp) menos las
  llamadas ya agendadas y, si `PLATFORM_CALENDAR_ICS_URL` tiene la
  dirección secreta iCal del Google Calendar de Osvaldo, sus citas
  ocupadas. Al agendar o cancelar: correo al equipo (el primer correo de
  «Avisos a», copia al resto; hoy osvaldo@upgradixagency.com con copia a su
  Gmail) con los datos del estudio y cómo va, y a la dueña, los dos con el
  `.ics`. Un índice único impide dos llamadas a la misma hora. También se
  ofrece debajo de «Primeros pasos» en el Panel.
- **Opiniones** (`/opinion`): nota del 1 al 5, qué le gusta y qué le falta;
  llega por correo al equipo y se lista en el panel. La piden el consejo del
  día 4 y el correo de días de cortesía.
- **Días de cortesía**: al cambiar la prueba en la ficha del estudio, con
  «avisarle por correo» marcado, le llega «Te regalamos N días más» (pide
  su opinión y ofrece la llamada). Guardar la misma fecha otra vez cuenta
  los días desde el final de los 7 primeros, para avisar a quien se le
  alargó antes.
- Por dentro: tablas `platform_tips`, `platform_tip_sends`,
  `platform_call_settings`, `platform_calls`, `platform_feedback` (solo
  clave de servicio) y `studios.tips_token` / `tips_stopped_at`; reglas en
  `lib/tips.ts` y `lib/setup-call.ts` (probadas), envío en
  `lib/tips-data.tsx`, `lib/setup-call-data.tsx`, `lib/feedback-notify.tsx`,
  `lib/courtesy-notify.tsx`; plantilla `packages/email/templates/platform-note.tsx`.
  Prueba del navegador `acompanamiento`.
- Ideas: un aviso dentro de la app (no solo correo), WhatsApp automático
  cuando Uphotox sea Tech Provider de Meta, y medir qué consejo acerca más
  al pago.

## Carteles en el Panel (hecho, v0.39.0)

En `/admin/carteles`: una tarjeta de Uphotox en el Panel de los estudios
para recoger ideas. Tipos: encuesta (opciones, una o varias, y «Otra»),
idea libre y enlace (botón a una pantalla de `APP_LINKS`). A quién: todos,
los que prueban o los que pagan; solo dueñas o todo el equipo; todos los
estudios o algunos; fechas opcionales. En el Panel sale una a la vez (la
más nueva que le toque a cada persona). «Ahora no» la esconde `repeat_days`
(0 = para siempre); una encuesta contestada no vuelve y una idea libre
vuelve pasado ese tiempo. Las respuestas con texto llegan por correo a las
direcciones de las llamadas. Por dentro: `platform_notices`,
`platform_notice_answers` (una por persona), `platform_notice_dismissals`
(solo clave de servicio); reglas en `apps/app/lib/notices.ts` (probadas),
carga en `lib/notices-data.tsx`, tarjeta en `components/panel-notice.tsx`.
Prueba del navegador `carteles`. Ideas: votar las ideas de otros estudios
y avisar a quien la pidió cuando la función salga.

## Fase 3 · Si hace falta

- Verificación en dos pasos (TOTP de Supabase) obligatoria para la cuenta
  superadmin, porque ve los datos de todos.
- «Entrar como el estudio» para dar soporte (lo más delicado; mejor ver en
  solo lectura mientras se pueda).
