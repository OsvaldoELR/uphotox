# Plan: CRM (clientes, conversaciones, seguimientos y campañas)

Planteado el 4 dic 2026. «Clientes» hoy es una lista con la ficha de cada
uno (datos, notas y sus sesiones) e importación de CSV. La idea: que crezca
hasta un CRM sencillo pensado para estudios de fotos, sin duplicar lo que ya
hacen los tableros.

## Decisiones del usuario (4 dic 2026)

- Público: **estudios en EE. UU.** (~1000 clientes o menos cada uno; Lente
  Libre, el primero).
- Los clientes escriben sobre todo por **WhatsApp** (WhatsApp Business, lo
  contestan varias personas), y también por **Instagram y Messenger**. Cada
  estudio conecta los canales que use; casi todos usarán WhatsApp.
- El Instagram de los estudios es profesional y está unido a su página de
  Facebook.
- Se empieza por la fase 1 (sin enviar nada).
- 6 dic 2026: lo siguiente, **campañas de correo ya** (por etapa, por
  cumpleaños del niño, por fecha de parto) y una pantalla de canales que se
  encienden; los canales de Meta, después.
- 6 dic 2026 (tras ver v0.25): **cada parte es un módulo que el superadmin
  enciende por estudio** (CRM, Marketing, Ofertas, Formulario de reserva,
  además de Galerías y Editor). Campañas y Seguimientos **juntos en un solo
  módulo y menú, «Marketing»** (Automatizaciones · Envíos · Tareas): nadie va
  a crear seguimientos a mano, las tareas las crean las automatizaciones,
  como en GoHighLevel. «Familia» pasa a llamarse **«Fechas importantes»** y
  la rellena el **formulario de reserva** (preguntas marcadas «Guardar en la
  ficha»); el formulario de Lente Libre no se toca: lo ajusta el estudio.
  Guiarse por GoHighLevel y los CRM de fotografía: datos que se llenan solos,
  automatizaciones que hacen el trabajo.

## La idea

- Un estudio vive de que **el mismo cliente vuelva**: newborn → 3, 6 y 12
  meses → smash cake → cumpleaños → Navidad. El CRM gira alrededor de las
  personas de cada familia y sus fechas.
- **Los tableros siguen siendo el embudo de ventas**: una tarjeta es una
  oportunidad. No hay otra lista de «oportunidades».
- «Clientes» crece: ficha completa por cliente, **Seguimientos** (tareas con
  la pantalla «Hoy»), luego **Conversaciones**, **Segmentos**, **Campañas** y
  **Automatizaciones**.
- Módulos que la plataforma enciende por estudio: `crm` (ficha completa) y
  `campaigns`, «Marketing» (automatizaciones, envíos y tareas; necesita el
  CRM). Hechos en v0.26.0.

## Lo que impone cada canal

| Canal | Requisitos | Coste | Límites |
| --- | --- | --- | --- |
| Email (Resend) | El dominio actual; campañas desde un **subdominio aparte** para no arriesgar los correos de servicio de todos los estudios | Plan gratis: 100/día y 3000/mes, no alcanza para campañas a 1000 clientes → plan de pago (~$20/mes, 50 000) | Ley CAN-SPAM: enlace de baja, dirección física del estudio, sin engaños en el asunto |
| WhatsApp (API Cloud de Meta) | «Coexistencia»: el estudio sigue con la app WhatsApp Business en el teléfono y los mismos chats se ven en Uphotox. Uphotox debe ser **Tech Provider** de Meta (verificación de Upgradix + revisión de la app; semanas) | Se paga por mensaje (desde oct 2026 también las respuestas, con un cupo gratis); lo enviado desde la app del teléfono sigue gratis | Fuera de las 24 h desde el último mensaje del cliente, solo plantillas aprobadas. **Meta no entrega plantillas de marketing a números de EE. UU.** (desde abril 2025, sin fecha de vuelta): en EE. UU. WhatsApp sirve para conversar y para avisos de servicio, **no para campañas** |
| Instagram / Messenger | Cuenta profesional unida a la página de Facebook. En modo desarrollo funciona con quien tenga rol en la app de Meta (piloto con Lente Libre sin revisión) | Gratis | Respuesta dentro de 24 h (7 días con la etiqueta «agente humano»). Sin envíos masivos |

Conclusión: **las campañas serán por email**; WhatsApp, Instagram y
Messenger, para conversar desde una bandeja única.

## Fases

| Fase | Qué incluye | Estado |
| --- | --- | --- |
| 0 | Trámites con Meta (usuario, en paralelo): verificar Upgradix en el Business Manager, crear la app de Meta, pedir el alta de Tech Provider | Pendiente |
| 1 | **Ficha completa** (`/clientes/<id>`): datos, familia con fechas de nacimiento (edad y próximo cumpleaños), etiquetas, estado calculado (interesado, cliente, recurrente, inactivo), valor estimado, línea de tiempo (notas, llamadas, WhatsApp, sesiones, correos, galería). **Seguimientos**: tareas con fecha, responsable y cliente o tarjeta; pantalla «Hoy» (atrasados, hoy, próximos) y cumpleaños de los próximos 30 días. Lista de clientes con filtros por etiqueta y estado | ✅ Hecho (v0.24.0) |
| 1b | El formulario de reserva rellena las fechas importantes (preguntas «Guardar en la ficha»: nombre, fecha de nacimiento, fecha prevista de parto). Falta: la importación de CSV, y varios niños en una misma reserva (Navidad «¿Cómo se llaman los niños?») | ✅ Formulario hecho (v0.26.0) |
| 2 | **Conversaciones** con Instagram y Messenger: bandeja única, asignar, respuestas rápidas, notas internas, crear tarjeta o vincular cliente desde el chat, fotos y audios a R2, en vivo (Supabase Realtime). Webhooks de Meta en `apps/api`; claves de cada estudio cifradas | — |
| 3 | **WhatsApp por coexistencia** (cuando Meta apruebe) y plantillas de servicio (recordatorio de sesión, galería lista) | — |
| 4 | ✅ Hecha en parte (v0.25.0, adelantada a petición del usuario): Ajustes → Canales, envíos con filtros, automáticas (meses y cumpleaños, fecha de parto, días tras una etapa), baja de un clic, cron diario de Vercel. Falta: segmentos guardados, programar a una hora, aperturas y clics (webhook de Resend), subdominio propio. Detalle original: **Segmentos y campañas de email**: filtros guardados, editor por bloques con la marca del estudio, prueba, programar, envío en lotes de 100 por un proceso aparte, bajas y rebotes (webhook de Resend), reservas atribuidas a la campaña (`/reservar/<slug>?c=<campaña>`) | — |
| 5 | **Automatizaciones** (disparador → esperar → correo o tarea): cumpleaños y meses del bebé, reseña en Google tras la entrega, reactivación, reserva sin agendar en 48 h, tarjeta atascada. Reloj: Cron Trigger del Worker de Cloudflare cada 15 min (el cron de Vercel Hobby es diario). IA: redactar campañas, respuesta sugerida en el chat | — |

## Fase 1 en detalle

### Base de datos (migración `crm_phase1`)

- `clients.tags text[]` (máx. 20, cada una 1–40 caracteres, sin repetir sin
  distinguir mayúsculas; índice GIN). Las etiquetas son texto libre, como en
  GoHighLevel; la lista de etiquetas existentes sale de los propios clientes.
- `client_people`: familia del cliente (`name`, `relation` child / partner /
  other, `birth_date` opcional). Composite FK `(client_id, studio_id)`.
  Permisos: se ve con el cliente; se edita con `clients.manage`.
- `client_activities`: lo que se apunta a mano en la línea de tiempo
  (`kind` note / call / whatsapp / email / meeting, `body`, `occurred_at`,
  `author_id`). Se crea con `clients.view`; se edita o borra lo propio, o
  cualquiera con `clients.manage`.
- `tasks`: seguimientos (`title`, `notes`, `due_at` con la misma regla de
  «solo día» que la sesión, `assigned_to`, `client_id` y `card_id`
  opcionales, `done_at`, `done_by`). Cada miembro ve y gestiona lo suyo
  (asignado a él o creado por él); `tasks.manage` ve y asigna los de todo el
  equipo.
- Permiso nuevo `tasks.manage` (catálogo y check constraint).
- La línea de tiempo se arma en el servidor juntando `client_activities`,
  `card_events` de sus tarjetas (creada, movida, correo, galería) y los
  seguimientos hechos.

### Reglas puras (`apps/app/lib/crm.ts`, con pruebas)

- `clientStatus`: interesado (ninguna sesión pasada), cliente (1), recurrente
  (2+), inactivo (la última sesión hace más de 12 meses).
- `ageLabel` («3 meses», «1 año y 2 meses») y `nextBirthday` /
  `upcomingBirthdays` en la zona del estudio.
- `cleanTags`, `taskBucket` (atrasado, hoy, próximo, sin fecha) y el orden de
  la línea de tiempo.

### Pantallas

- `/clientes`: la lista abre la ficha (página), con chips de estado y de
  etiqueta además de la búsqueda.
- `/clientes/<id>`: cabecera con contacto (WhatsApp, llamar, correo),
  estado, etiquetas y valor; familia; seguimientos del cliente; sesiones;
  línea de tiempo con «Apuntar» (nota, llamada, WhatsApp…); datos y borrar.
- `/seguimientos`: «Hoy» de cada miembro (o de todo el equipo con
  `tasks.manage`), con cumpleaños próximos para proponer sesión.
- Menú lateral: «Seguimientos» con el número de atrasados + hoy.
