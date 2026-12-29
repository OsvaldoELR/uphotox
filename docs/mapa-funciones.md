# Mapa de funciones de Uphotox

Para encontrar rápido dónde vive cada cosa cuando algo falla: qué pantalla,
quién puede usarla, qué archivos la hacen y qué prueba la vigila. Creado el
30 nov 2026 (v0.23.1). **Al añadir o cambiar una función, actualizar su fila.**

## Cómo usarlo cuando algo falla

1. Busca la pantalla o la acción en la tabla de su módulo.
2. Mira la columna **Prueba**:
   - Si tiene prueba del navegador, córrela (abajo, «Correr las pruebas»).
     Si pasa, el fallo está en un caso que la prueba no cubre: se añade a la
     prueba al arreglarlo.
   - Si dice **sin prueba**, es zona con más riesgo: al arreglar, se le hace
     una.
3. Los archivos de la columna **Archivos** son el punto de partida. Las rutas
   son relativas a `apps/app/` salvo que digan otra cosa.

**Leyenda de la columna Prueba**

- `nombre` = prueba del navegador en `tools/pruebas-navegador/pruebas/nombre.mjs`
  (Chrome de verdad contra la app; crea un estudio temporal y lo borra).
- 🧪 = prueba de código en `apps/app/__tests__/` (reglas sin pantalla: precios,
  fechas, textos). Corren solas en cada `npm run build`.
- ⚠️ sin prueba = nada la comprueba automáticamente.

**Quién** es el permiso que hace falta (catálogo en `lib/permissions.ts`). La
dueña los tiene todos. Lo que ve la pantalla es solo comodidad: quien de verdad
impide hacer algo sin permiso es la base de datos (RLS).

## Correr las pruebas

Desde `tools/pruebas-navegador/` (la primera vez, `npm install`):

| Qué | Comando |
| --- | --- |
| Arrancar el servidor de pruebas (app en :3000 con un **Resend falso**: no gasta la cuota de correos) | `node servidor.mjs` (en otra terminal; Ctrl+C lo para) |
| Todas contra ese servidor | `node correr.mjs` |
| Solo algunas | `node correr.mjs buscador galeria` |
| Todas contra producción (los correos salen de verdad) | `node correr.mjs --produccion --con-correo` |
| Sin la que llama a Gemini (~$0,01) | `node correr.mjs --sin-ia` |

**Correos:** el plan gratis de Resend da 100 correos al día, compartidos
con los correos reales de los estudios. Por eso `servidor.mjs` pone
`RESEND_BASE_URL` en un Resend falso local que contesta como el de verdad
y guarda cada correo en `capturas/correos.jsonl` (destinatario, asunto); con
él, los trabajos diarios solo escriben a estudios de prueba
(`lib/daily-reach.ts`):
la app funciona igual (envíos «enviados», avisos registrados) pero nada
sale. `correr.mjs` no corre contra localhost sin ese servidor, ni contra
producción sin `--con-correo`; `recuperar-contrasena` (ese correo lo manda
Supabase) solo corre con `--con-correo`.

Cada una deja su salida completa en `capturas/registros/<nombre>.txt` y sus
capturas de pantalla en `capturas/`. Más detalle en
`tools/pruebas-navegador/README.md`.

---

## Entrar y crear el estudio

| Función | Dónde | Quién | Archivos | Prueba |
| --- | --- | --- | --- | --- |
| Crear cuenta | `/sign-up` | cualquiera | `app/(unauthenticated)/sign-up`, `packages/auth/actions.ts` | 🧪 `sign-up.test.tsx` |
| Entrar | `/sign-in` | cualquiera | `app/(unauthenticated)/sign-in`, `packages/auth/actions.ts` | 🧪 `sign-in.test.tsx`; las pruebas del navegador entran con un enlace mágico (`signInAs`), no con el formulario |
| Captcha (Turnstile) en crear cuenta, entrar y recuperar contraseña | `/sign-up`, `/sign-in`, `/forgot-password` | cualquiera | `packages/auth/components/captcha.tsx`, `packages/design-system/components/turnstile.tsx` | ⚠️ sin prueba (un Chrome automático no pasa un captcha; sin claves no se muestra) |
| Volver tras entrar (`?next=`) solo a páginas de la app | `/sign-in`, `/auth/confirm` | — | `packages/auth/redirect.ts` | 🧪 `safe-redirect.test.ts`, `recuperar-contrasena` |
| Cabeceras de seguridad (CSP con nonce, Permissions-Policy) | todas | — | `proxy.ts`, `lib/csp.ts`, `docs/seguridad.md` | 🧪 `csp.test.ts`, `compartir`; todas las pruebas del navegador fallan si la CSP bloquea algo |
| Mensajes de error de acceso en español | — | — | `packages/auth/errors.ts` | 🧪 `auth-errors.test.ts` |
| Confirmar correo y recuperar contraseña (enlace del correo) | `/auth/confirm` → `/update-password` | cualquiera | `app/auth/confirm/route.ts`, `docs/supabase-auth-emails/` | `recuperar-contrasena` |
| Pedir recuperar la contraseña | `/forgot-password` | cualquiera | `app/(unauthenticated)/forgot-password` | ⚠️ sin prueba (el envío del correo) |
| Crear el estudio (toma la zona horaria del navegador) | `/onboarding` | cuenta nueva | `app/(unauthenticated)/onboarding`, `app/actions/studio.ts` (`createStudio`) | `zona-horaria-al-crear` |
| Guardián de rutas (sin sesión → `/sign-in`; rutas públicas) | todas | — | `proxy.ts`, `packages/auth/proxy.ts` | indirecta (todas) |
| Estudio pausado por la plataforma | `/estudio-pausado` | — | `lib/studio.ts` (`requireStudio`) | ⚠️ sin prueba |

## Panel y navegación

| Función | Dónde | Quién | Archivos | Prueba |
| --- | --- | --- | --- | --- |
| Panel: saludo, avisos de configuración, embudo de cada tablero | `/` | miembro | `app/(authenticated)/page.tsx`, `components/board-pipeline.tsx`, `lib/board-summary.ts` | `ajustes` (aviso de WhatsApp) |
| Menú lateral y submenú de Ajustes | todas | miembro | `app/(authenticated)/components/sidebar.tsx`, `lib/settings-sections.ts` | `ajustes` |
| **Buscador general** (por título o cliente) → abre la tarjeta | barra lateral → `/search` | `boards.view` | `components/search.tsx`, `app/(authenticated)/search/page.tsx` | `buscador` |
| **Guías de primera vez** (v0.34.0): una por pantalla (Panel, Tableros, tablero, tarjeta, Clientes, ficha, Galerías, galería, Agenda, Marketing, Tareas, Ofertas, Formulario, Equipo); salen solas una vez por persona en cualquier dispositivo, «Guía» en la cabecera (y en la tarjeta) las repite; se saltan los pasos sin elemento visible (permisos, módulos, móvil) | todas esas pantallas | miembro | `lib/tours.ts` (pasos), `components/tour/` (`run-tour.ts`, `tour-button.tsx`, `tour-provider.tsx`, `tour.css`), `app/actions/tours.ts`, tabla `tours_seen`, marcas `data-tour="…"` en cada pantalla | `guias` · 🧪 `tours.test.ts` (cada paso apunta a una marca que existe) |
| **Aviso de versión nueva** (v0.36.0): cada página abierta pregunta a `/api/version` (cada 5 min y al volver a la pestaña) qué versión hay; si es otra, abajo a la derecha (arriba en el móvil) «Hay una versión nueva de Uphotox» con las novedades (`LATEST_NEWS`), «Actualizar» recarga, X = «Más tarde». En la galería del cliente, el aviso sin novedades | toda la app, `/g/<token>` | miembro; cliente | `components/update-notice.tsx`, `lib/app-version.ts`, `app/api/version/route.ts` (pública), `next.config.ts` (`NEXT_PUBLIC_APP_BUILD` = commit) | `version-nueva` · 🧪 `app-version.test.ts` |
| **Carga de pantallas** (v0.37.0): al pulsar un enlace interno, barra fina arriba (pasados 120 ms; sigue mientras haya un esqueleto) e icono del menú girando; cada pantalla principal tiene su esqueleto (`loading.tsx`), que Next precarga con los enlaces visibles; en la Agenda, cambiar de día/semana/mes no lo vuelve a mostrar; en el móvil el menú se cierra al tocar un enlace | toda la app | miembro | `components/navigation-progress.tsx` (barra, `PendingMark`, `LinkStatusIcon`), `components/page-skeleton.tsx`, `app/(authenticated)/**/loading.tsx`, `app/layout.tsx`, `app/(authenticated)/components/sidebar.tsx` | `carga` (contra una versión de producción comprueba además que sale el esqueleto propio, no el de otra pantalla) |

## Ayuda: manual y asistente con IA (módulo `assistant`)

Fase 1 de `docs/plan-asistente.md` (v0.33.0): solo explica la app; no lee
datos de clientes ni cambia nada.

| Función | Dónde | Quién | Archivos | Prueba |
| --- | --- | --- | --- | --- |
| Manual de usuario (13 temas, en español, para la dueña); cada función nueva o cambiada actualiza su tema | `apps/app/content/manual/*.md` | — | `lib/manual.ts`, `lib/manual-data.ts`, `lib/mini-markdown.ts`, `components/markdown-text.tsx` | 🧪 `manual.test.ts` (temas, enlaces solo a pantallas, formato), `mini-markdown.test.ts` |
| Centro de ayuda público (índice y un tema por página; un tema desconocido lleva al índice) | `/ayuda`, `/ayuda/<tema>` (también en `uphotox.com`) | cualquiera | `app/(marketing)/ayuda/`, `proxy.ts` | `asistente` |
| «Ayuda» en el menú lateral: chat en un panel, preguntas sugeridas por pantalla, respuesta en streaming, enlaces solo a pantallas de la app y del estudio, «Llévame ahí», conversación guardada en el navegador, «Nueva conversación», «Hablar con soporte», «Centro de ayuda» | menú lateral (y «Centro de ayuda» en el menú de usuario) | cualquier miembro | `components/assistant-sheet.tsx`, `app/(authenticated)/components/sidebar.tsx`, `lib/assistant.ts` (`appLink`, `suggestionsFor`) | `asistente` · 🧪 `assistant.test.ts` |
| Burbuja de ayuda flotante (abre «Ayuda») y globito de recuerdo por pantalla, sin IA: a los 25 s, como mucho cada 3 días, no tras usar «Ayuda» ni durante una guía | abajo a la derecha en todas las pantallas de la app | cualquier miembro (módulo `assistant`) | `components/help-bubble.tsx`, `lib/help-nudge.ts`, `app/(authenticated)/components/sidebar.tsx` | `asistente` · 🧪 `help-nudge.test.ts` |
| Respuesta: manual entero como prompt fijo (caché de Gemini) + contexto del estudio (módulos, permisos, formulario, primeros pasos, prueba, pantalla; nunca clientes) | `POST /api/assistant` | miembro, mismo origen, JSON | `app/api/assistant/route.ts`, `lib/assistant.ts` (`assistantPrompt`, `studioContextText`, `cleanRequest`), `lib/assistant-data.ts`, `lib/gemini.ts` (`geminiStream`) | `asistente` (Gemini falso) · 🧪 `assistant.test.ts` |
| Topes: preguntas al mes por estudio (100 por defecto) y 5 por minuto por persona; cada pregunta registrada con tokens, caché y coste | — | — | tabla `assistant_runs`, `studios.assistant_monthly_limit`, `quotaProblem`, `assistantCost` | `asistente` · 🧪 `assistant.test.ts` |
| Sin el módulo: «Centro de ayuda» en lugar de «Ayuda», la API responde 404 | — | — | `app/(authenticated)/layout.tsx`, `route.ts` | `asistente` |
| Panel de plataforma: uso por mes (preguntas, fallidas, tokens, coste) y tope mensual, con registro | `/admin/estudios/<id>` → «Asistente de ayuda» | administrador de plataforma | `assistant-form.tsx`, `updateAssistantLimit`, RPC `platform_assistant_usage`, `platform_set_assistant_limit` | `asistente` · 🧪 `platform-format.test.ts` |

## Tableros y tarjetas

| Función | Dónde | Quién | Archivos | Prueba |
| --- | --- | --- | --- | --- |
| Lista de tableros, crear tablero (plantillas) | `/tableros` | `boards.manage` | `app/(authenticated)/tableros/page.tsx`, `create-board-dialog.tsx`, `app/actions/boards.ts`, `lib/board-templates.ts` | `tableros` |
| Renombrar o borrar tablero | menú del tablero | `boards.manage` | `tableros/[boardId]/components/board-menu.tsx`, `app/actions/boards.ts` | `tableros` |
| Etapas: crear, editar (aviso al cliente, mensaje), reordenar, borrar. El papel en galerías («enviada»/«elegida») no se edita: solo lo traen las etapas de la plantilla «Flujo completo de sesión» | tablero | `boards.manage` | `components/add-stage.tsx`, `stage-dialog.tsx`, `stage-order-dialog.tsx`, `app/actions/boards.ts` | `tableros` (crear, mensaje, borrar); ⚠️ reordenar sin prueba |
| Guías de Ajustes (todos los apartados), escribir en Marketing, Importar clientes, Editor y limpieza | esas pantallas, botón «Guía» | — | `lib/tours.ts`, `components/tour` | `guias-ajustes` · 🧪 `tours.test.ts` (ninguna pantalla sin guía) |
| Elegir un cliente que ya existe al crear la sesión (nombre sin tildes, teléfono o correo), o crear uno nuevo | agenda → «Nueva» y tablero → «Añadir cliente» | `cards.create` (RLS: los que ve) | `components/client-field.tsx`, `searchClients` (`app/actions/clients.ts`), `lib/client-search.ts`, `createCard` (`clientId`) | `agenda` · 🧪 `client-search.test.ts` |
| Añadir cliente/tarjeta (con teléfono, sin correo) | tablero → «Añadir cliente» | `cards.create` | `components/quick-add.tsx`, `app/actions/cards.ts` (`createCard`) | `telefono-cliente`, `tableros` |
| Mover tarjeta (arrastrar o «Mover a…»; en el móvil una etapa a la vez) | tablero | `cards.move` | `components/kanban-board.tsx`, `stage-column.tsx`, `board-card.tsx`, `app/actions/cards.ts` (`moveCard`) | `tableros` (menú, arrastrar, móvil) |
| Correo al cliente al entrar en una etapa con aviso; correo a la dueña «tarjeta movida» | al mover | — | `lib/notify.tsx`, `packages/email/templates/stage-update.tsx`, `stage-moved.tsx` | `tableros` (que se envían; el contenido no se puede leer) |
| Ficha de la tarjeta: título, cliente, fecha, notas, responsable | panel lateral | `cards.edit` | `components/card-sheet.tsx`, `app/actions/cards.ts` (`updateCard`) | `tableros` (notas, sin permiso de editar), `fechas` (fecha), `ofertas` (paquete) |
| Abrir una tarjeta desde un enlace (`?tarjeta=<id>`) | tablero | `boards.view` | `tableros/[boardId]/page.tsx` | `buscador`, `galeria` |
| Foto de la tarjeta (comprimida en el navegador, bucket privado) | ficha | `cards.edit` | `components/cover-field.tsx`, `lib/compress-image.ts`, `app/actions/cards.ts` | ⚠️ sin prueba |
| Paquete y extras de la tarjeta («Leído en las notas» → «Usar») | ficha → «Paquete» | `cards.edit` | `components/card-package.tsx`, `lib/catalog.ts` | `ofertas` · 🧪 `catalog.test.ts` |
| Historial de la tarjeta | ficha | `boards.view` | `app/actions/cards.ts` (`getCardHistory`) | `tableros` |
| Borrar tarjeta (y sus archivos) | ficha | `cards.delete` | `app/actions/cards.ts` (`deleteCard`), `lib/storage-cleanup.ts` | `tableros` (sin foto) |
| Solo tarjetas asignadas (`only_assigned`): sus tarjetas y los clientes de ellas | tablero | — | RLS + `lib/studio.ts` | `equipo` |

## Agenda (módulo `calendar`)

Las sesiones son las tarjetas con fecha; además hay bloqueos y eventos
(`calendar_events`). Paso 3 de `docs/plan-lanzamiento.md` (v0.30.0).

| Función | Dónde | Quién | Archivos | Prueba |
| --- | --- | --- | --- | --- |
| Vistas mes, semana, día y lista; horas cerradas y días bloqueados rayados; color por tablero; filtro por persona | `/agenda?vista=&dia=&persona=` | `calendar.view` (sus tarjetas por RLS) | `agenda/page.tsx`, `agenda/components/`, `lib/calendar.ts`, `lib/calendar-data.ts` | `agenda` · 🧪 `calendar.test.ts` |
| Duración de la sesión según su tipo; la tarjeta sin hora es de día entero | agenda | — | `sessionEntry`, `session_types.duration_minutes` | `agenda` · 🧪 `calendar.test.ts` |
| «Nueva» o pulsar una hora: sesión (crea la tarjeta con fecha y responsable), bloqueo (estudio o una persona, días enteros u horas) o evento | agenda | sesión: `cards.create`; bloqueos y eventos de todos: `calendar.manage`; los propios: `calendar.view` | `entry-dialog.tsx`, `app/actions/calendar.ts`, `createCard` (`sessionAt`, `assignedTo`) | `agenda` |
| Pulsar una cita: detalles, «Abrir la tarjeta», «Llamar»; editar o quitar bloqueos y eventos | agenda | — | `entry-dialog.tsx` | `agenda` |
| «¿Quién hace la sesión?» al crearla: fotógrafas primero, «Ocupada» si ya tiene algo a esa hora (avisa, no impide); el nombre sale en cada cita | agenda → «Nueva» | `cards.create`, sin «Solo datos asignados» | `who-picker.tsx`, `teamClashes` (`app/actions/calendar.ts`), `clashesAt`, `byPhotographer` | `agenda-fotografa` · 🧪 `calendar.test.ts` |
| «Buscar hueco»: horas libres por tipo de sesión (horario, margen, sesiones a la vez, antelación, bloqueos) → «Nueva sesión» a esa hora | agenda | `cards.create`, sin «Solo datos asignados» | `slot-finder.tsx`, `findFreeSlots`, `freeSlots` | `agenda` · 🧪 `calendar.test.ts` |
| Enlace privado para Google Calendar / iPhone / Outlook (mis citas o todo el estudio; cambiar el enlace) | agenda → «Google Calendar»; `GET /api/agenda/<token>.ics` (público) | `calendar.view` | `calendar-link.tsx`, `app/api/agenda/[token]/route.ts`, `lib/ical.ts`, tabla `calendar_feeds` | `agenda` · 🧪 `ical.test.ts` |
| «Importar» (v0.35.0): un .ics o el .zip que exporta Google Calendar (también Apple y Outlook) como bloqueos de todo el estudio o eventos; vista previa con casillas (los «libres» desmarcados), por calendario; solo lo que no ha pasado; repeticiones de un año (semanal, mensual «2.º lunes», anual, excepciones y ocurrencias movidas); sin cancelados ni lo que viene de Uphotox; volver a importar no duplica (`import_uid`) | agenda → «Importar» | `calendar.manage` | `import-dialog.tsx`, `lib/ics-import.ts`, `lib/zip.ts`, `importCalendarEvents`, `calendar_events.import_uid` | `agenda-importar` · 🧪 `ics-import.test.ts` |
| Horario por día (hasta 3 tramos), duración por defecto, margen, sesiones a la vez, antelación y días hacia delante; duración de cada tipo de sesión | `/ajustes/agenda` | `settings.manage` | `ajustes/agenda/page.tsx`, `ajustes/agenda-settings.tsx` | `agenda` |
| Sin el módulo: sin menú, `/agenda` no existe, el enlace .ics da 404 y la base rechaza bloqueos | — | — | `requireModule`, `private.require_module('calendar')` | `agenda` |

## Clientes

| Función | Dónde | Quién | Archivos | Prueba |
| --- | --- | --- | --- | --- |
| Lista con búsqueda (nombre, teléfono, correo, hijo/a, etiqueta), filtros por estado (interesado, cliente, recurrente, inactivo) y etiqueta (filtros: módulo `crm`) | `/clientes` | `clients.view` | `clientes/components/client-list.tsx`, `lib/crm.ts` (`clientStatus`, `tagCatalog`) | `crm` · 🧪 `crm.test.ts` |
| Nuevo cliente sin tarjeta (quien pide precios) | `/clientes` → «Nuevo cliente» | `clients.manage` | `clientes/components/new-client.tsx`, `app/actions/crm.ts` (`addClient`) | `crm` |
| Ficha del cliente: estado, valor en sesiones, contacto, sesiones, editar y borrar. Sin el módulo `crm`: solo datos y sesiones; sin `campaigns`: sin tareas | `/clientes/<id>` | `clients.view` (editar: `clients.manage`) | `clientes/[clientId]/`, `app/actions/clients.ts` | `crm`, `modulos` (borrar: ⚠️ sin prueba) |
| Etiquetas (se guardan al instante, «vip» = «VIP»; módulo `crm`) | ficha | `clients.manage` | `clientes/[clientId]/components/tags-editor.tsx`, `setClientTags`, tabla `client_tags` | `crm` |
| «Fechas importantes» (antes «Familia»): hijo/a con fecha de nacimiento o «Bebé en camino» con fecha prevista de parto; edad y próximo hito (3, 6, 9, 12 meses y cumpleaños). Las rellena el formulario de reserva (preguntas «Guardar en la ficha») o se añaden a mano | ficha → Fechas importantes | `clients.manage` | `clientes/[clientId]/components/important-dates.tsx`, `saveClientPerson`, `lib/crm.ts` (`ageLabel`, `nextMilestone`), tabla `client_people` | `crm`, `reserva` · 🧪 `crm.test.ts` |
| Historial: apuntar nota, llamada, WhatsApp, correo o reunión; junto a lo que pasó en sus tarjetas y las tareas hechas (módulo `crm`) | ficha → Historial | ver al cliente (editar/borrar: su autor o `clients.manage`) | `clientes/[clientId]/components/timeline.tsx`, `lib/crm-data.ts` (`loadTimeline`), `lib/card-history.ts`, tabla `client_activities` | `crm` |
| Importar CSV (vista previa fila a fila, sin duplicados al repetir, sin correos) | `/clientes/importar` | `clients.manage` + `cards.create` | `clientes/importar/`, `lib/csv.ts`, `lib/client-import.ts`, RPC `import_cards` | 🧪 `client-import.test.ts` (sin prueba del navegador) |
| Entrada por webhook (Typeform/Make → cliente + tarjeta) | `POST` a la API | token secreto | `apps/api/app/webhooks/clients/[token]/route.ts`, `apps/api/lib/inbound-client.ts` | 🧪 `apps/api/__tests__/inbound-client.test.ts` (sin prueba de punta a punta) |
| Configurar la entrada (dirección secreta, etapa) | `/ajustes/entrada` | `settings.manage` | `ajustes/webhook-settings.tsx`, `app/actions/integrations.ts` | ⚠️ sin prueba |

## Marketing (módulo `campaigns`): automatizaciones, envíos y tareas

Un solo menú «Marketing» con tres pestañas (Automatizaciones · Envíos ·
Tareas). Antes de v0.26.0 eran «Campañas» y «Seguimientos» por separado;
`/seguimientos` redirige a `/campanas/tareas`.

| Función | Dónde | Quién | Archivos | Prueba |
| --- | --- | --- | --- | --- |
| Crear, editar, borrar una tarea (día y hora opcional, responsable, cliente, sesión) | Marketing → Tareas (`/campanas/tareas`), ficha del cliente | cualquiera (ve las suyas: asignadas o creadas por él) | `components/tasks.tsx`, `app/actions/tasks.ts`, tabla `tasks` | `crm` |
| «Hoy»: atrasadas, hoy, próximas, sin fecha, hechas (7 días); mías, encargadas a otros, todo el equipo | `/campanas/tareas` | todo el equipo: `tasks.manage` | `campanas/tareas/`, `lib/crm.ts` (`taskBucket`), `lib/crm-data.ts` | `crm` · 🧪 `crm.test.ts` |
| Próximas fechas (cumpleaños y meses de los próximos 30 días) con «Crear tarea» | `/campanas/tareas` | `clients.view` o `boards.view` | `campanas/tareas/tasks-board.tsx`, `upcomingMilestones` | `crm` |
| «Tus tareas de hoy» en el Panel | `/` | cualquiera | `components/today-tasks.tsx`, `page.tsx` | `crm`, `campanas` |
| Contador en «Marketing» del menú (mis pendientes de hoy o atrasadas); sin `campaigns.manage` el menú abre en Tareas | menú lateral | — | `components/sidebar.tsx`, `countDueTasks` | `crm`, `campanas` |
| Al borrar una tarjeta su tarea se queda (sin la tarjeta) | — | — | migración `tasks_keep_on_card_delete` | `crm` |
| Tareas creadas por automatizaciones (una por cliente y fecha; asignadas a quien diga la automatización o a la dueña) | cron diario | — | `lib/campaign-send.ts` (`automationRows`, `insertTasks`), `tasks.campaign_id/occurrence` | `campanas` |
| Disparador «Días antes de la sesión» (recordatorio al cliente con `{fecha}` y `{hora}`, tarea «coordinar la sesión»); la tarea lleva su tarjeta | Marketing → Automatizaciones | `campaigns.manage` | `lib/campaigns.ts` (`sessionOccurrences`), `lib/campaign-presets.ts`, `campaign-editor.tsx` | `agenda` · 🧪 `campaigns.test.ts` |

## Campañas y canales

| Función | Dónde | Quién | Archivos | Prueba |
| --- | --- | --- | --- | --- |
| Canal de correo: encender con la dirección postal (CAN-SPAM); WhatsApp, Instagram y Messenger «Próximamente» | `/ajustes/canales` | `settings.manage` | `ajustes/canales/`, `app/actions/channels.ts` | `campanas` |
| Automatizaciones: plantillas, lista con qué hace (correo, tarea o las dos), encender/apagar, correos enviados y tareas creadas | `/campanas` | `campaigns.manage` (módulo «Marketing») | `campanas/page.tsx`, `campanas/components/campaign-blocks.tsx`, `marketing-tabs.tsx`, `lib/campaign-presets.ts`, `lib/campaign-data.ts` | `campanas` |
| Envíos: plantillas y lista con sus números | `/campanas/envios` | `campaigns.manage` | `campanas/envios/page.tsx` | `campanas` |
| «Qué hace» una automatización: mandar el correo, crear una tarea (título con campos, para quién) o las dos; «Aviso al equipo» solo crea la tarea | `/campanas/nueva?plantilla=…`, `/campanas/<id>` | `campaigns.manage` | `campaign-editor.tsx` (`ActionsEditor`), `saveCampaign`, columnas `send_email`, `task_title`, `task_assignee` | `campanas` |
| Envío a quien elijas: etapa, etiqueta, estado, tipo de sesión, fechas importantes; cuenta en vivo, vista previa, prueba a mi correo, «Enviar ahora» | `/campanas/nueva?plantilla=…`, `/campanas/<id>` | `campaigns.manage` | `campanas/components/campaign-editor.tsx`, `app/actions/campaigns.ts`, `lib/campaigns.ts` (`matchesAudience`), `lib/campaign-send.ts` | `campanas` · 🧪 `campaigns.test.ts` |
| Automáticas: meses y cumpleaños del niño/a, fecha prevista de parto, días tras entrar en una etapa; una vez por cliente y fecha | `/campanas/<id>` | `campaigns.manage` | `lib/campaigns.ts` (`occurrences`), `lib/campaign-send.ts` (`queueAutomations`) | `campanas` · 🧪 `campaigns.test.ts` |
| Envío diario (cola, lotes de 100 con Resend, se para en el cupo y sigue al día siguiente) | cron 14:00 UTC | `CRON_SECRET` | `app/api/cron/campaigns/route.ts`, `vercel.json` | `campanas` |
| Informe de una campaña (enviados, en cola, fallidos, omitidos y los últimos 100) | `/campanas/<id>` | `campaigns.manage` | `campanas/components/campaign-report.tsx` | `campanas` |
| Baja del cliente (página y un clic desde el programa de correo) | `/baja/<token>`, `POST /api/baja/<token>` | el cliente (sin cuenta) | `app/baja/`, `app/api/baja/`, `app/actions/unsubscribe.ts` | `campanas` |
| Ficha: «se dio de baja» y «me pidió volver»; campañas recibidas en el historial | `/clientes/<id>` | `clients.manage` | `client-record.tsx`, `resubscribeClient`, `loadTimeline` | `campanas` (volver: ⚠️ sin prueba) |
| Plantilla del correo de campaña | — | — | `packages/email/templates/campaign.tsx` | `campanas` |

## Equipo

| Función | Dónde | Quién | Archivos | Prueba |
| --- | --- | --- | --- | --- |
| Crear miembro (rol + permisos, correo de bienvenida) | `/equipo` | `team.manage` | `equipo/components/team-manager.tsx`, `member-sheet.tsx`, `app/actions/team.ts`, `packages/email/templates/team-welcome.tsx` | `equipo` (el correo no se puede leer) |
| Cambiar permisos o quitar miembro (borra su cuenta) | `/equipo` | `team.manage` | `app/actions/team.ts` | `equipo` |
| Un gestor solo añade cuentas recién creadas (nunca una que ya existe ni un superadmin) y no cambia su propio acceso | — | `team.manage` | migración `20261214225747_team_member_insert_guard.sql`, `app/actions/team.ts` | `equipo` |
| Lo que no puede hacer un miembro sin permiso | toda la app | — | RLS (`private.has_permission`), `lib/studio.ts` | `equipo` (menú, direcciones, base de datos, otro estudio); también `ajustes`, `ofertas`, `tipos-de-sesion`, `ofertas-con-ia` |

## Galerías (módulo `galleries`)

| Función | Dónde | Quién | Archivos | Prueba |
| --- | --- | --- | --- | --- |
| Crear galería desde la tarjeta | ficha → «Crear galería» | `galleries.manage` | `tableros/[boardId]/components/card-gallery.tsx`, `app/actions/galleries.ts` | `galeria`, `ofertas` |
| Subir fotos directo a R2 (firmadas) | `/galerias/<id>` | `galleries.manage` | `galerias/[galleryId]/components/photo-uploader.tsx`, `app/actions/galleries.ts` (`prepareGalleryUploads`, `confirmGalleryUploads`), `packages/storage` | `galeria` |
| Enviar al cliente (60 días, mueve la tarjeta, correo «galería lista») | `/galerias/<id>` | `galleries.manage` | `app/actions/galleries.ts` (`sendGallery`), `lib/gallery-notify.tsx` | `galeria` · 🧪 `gallery-emails.test.tsx` |
| Página del cliente: elegir favoritas, extras, confirmar | `/g/<código>` | cliente sin cuenta | `app/g/[token]/`, `app/actions/client-gallery.ts`, RPC `submit_gallery_selection` | `galeria` · 🧪 `gallery.test.ts` |
| Libro y canvas: el cliente elige portada, contraportada y foto | `/g/<código>` → «Tu libro y tu canvas» | cliente | `app/g/[token]/components/product-picker.tsx`, `lib/gallery-products.ts` | 🧪 `gallery-products.test.ts` (sin prueba del navegador) |
| Paquete de la galería (fotos incluidas, libro, canvas) | `/galerias/<id>` → «Paquete» | `galleries.manage` | `galerias/[galleryId]/components/product-panel.tsx` | `ofertas` (desde el paquete) |
| Galería completa sin editar («La quiero», pedida/entregada) | `/g/<código>`, `/galerias/<id>` | cliente / `galleries.manage` | `app/actions/client-gallery.ts` (`requestFullGallery`), `components/full-gallery-status.tsx` | 🧪 `gallery-offer.test.ts` (sin prueba del navegador) |
| Lista para Lightroom (nombres sin extensión) | `/galerias/<id>` | `galleries.view` | `lib/gallery.ts` | 🧪 `gallery.test.ts` |
| Reabrir, borrar fotos, borrar galería (vacía R2) | `/galerias/<id>` | `galleries.manage` | `app/actions/galleries.ts`, `lib/storage-cleanup.ts` | `galeria` (borrar galería) |
| Lista de galerías con filtros y búsqueda | `/galerias` | `galleries.view` | `galerias/components/gallery-list.tsx`, `lib/gallery-list.ts` | 🧪 `gallery-list.test.ts` (sin prueba del navegador) |
| Ajustes: precio por foto extra, formatos de libro, oferta de galería completa | `/ajustes/galerias` | `settings.manage` | `ajustes/gallery-settings.tsx`, `app/actions/gallery-settings.ts` | ⚠️ sin prueba |
| **Borrado automático de fotos a los 60 días** (v0.36.0): 60 días después de confirmar o de caducar el enlace se borran de R2 y la galería queda `purged_at` (filas, selección, libro/canvas y lista de Lightroom se quedan); también las subidas sin terminar de más de un día. La fecha se ve en la galería («Las fotos se borran del almacenamiento el…») y el cliente «Podrás verlas aquí hasta el…»; después, «ya se borraron» y el enlace «ya no está disponible» | tarea diaria 3:30 UTC; `/galerias/<id>`, `/g/<token>` | — | `lib/gallery-purge.ts`, `lib/gallery.ts` (`photosDeleteDate`, `isPurgeDue`), RPC `purge_gallery_photos` (marca y encola en una transacción, revisa las fechas), `app/api/cron/purge/route.ts`, `client-share.tsx`, `client-gallery.tsx` | `galeria-borrado` · 🧪 `gallery.test.ts` |

## Entregas (módulo `deliveries`, se enciende por estudio: fases 1 a 3 de `docs/plan-entrega.md`)

| Función | Dónde | Quién | Archivos | Prueba |
| --- | --- | --- | --- | --- |
| Crear la entrega desde la tarjeta | ficha → «Preparar entrega» | `deliveries.manage` | `tableros/[boardId]/components/card-delivery.tsx`, `app/actions/deliveries.ts` | `entregas` |
| Subir las fotos finales sin comprimir (directo a R2), saltar repetidas, sustituir corregidas | `/entregas/<id>` | `deliveries.manage` | `entregas/[deliveryId]/components/delivery-uploader.tsx`, `app/actions/deliveries.ts`, RPC `register_delivery_photos` y `confirm_delivery_photos`, `packages/storage/delivery.ts` | `entregas` · 🧪 `delivery.test.ts` |
| Tope de espacio (100 GB, 5 GB en la prueba, más el extra) y barra | `/entregas`, `/entregas/<id>`, `/ajustes/entregas` | `deliveries.manage` | `lib/delivery.ts`, `lib/delivery-data.ts`, `components/storage-meter.tsx` | `entregas` · 🧪 `delivery.test.ts` |
| «Espacio» en el menú, encima de «Ayuda» (usado y total; cambia de color al 80 % y al llenarse; lleva a Entregas) | todas las pantallas | `deliveries.manage` | `components/storage-meter.tsx` (`SidebarStorage`), `components/sidebar.tsx`, `studioStorage` (`lib/delivery-data.ts`) | `entregas` |
| Quitar una foto o la entrega (vacía R2) | `/entregas/<id>` | `deliveries.manage` | `app/actions/deliveries.ts`, trigger `delivery_photos_queue_deletion` | `entregas` |
| Lista de entregas con buscador y filtros (sin enviar, enviadas, sin descargar, caducan pronto, caducadas) | `/entregas` | `deliveries.view` | `app/(authenticated)/entregas/page.tsx`, `entregas/components/delivery-list.tsx` | `entregas`, `entrega-cliente`, `carga` · 🧪 `delivery.test.ts` |
| Enviar al cliente (correo, tarjeta a «Entregadas», días de Ajustes), enviar de nuevo y alargar el plazo | `/entregas/<id>` | `deliveries.manage` | `entregas/[deliveryId]/components/delivery-share.tsx`, `app/actions/deliveries.ts` (`sendDelivery`, `extendDelivery`), `lib/card-stage.ts` | `entrega-cliente` |
| Página del cliente: ver las fotos y descargar cada original con su nombre | `/e/<código>` | cliente sin cuenta | `app/e/[token]/`, `lib/delivery-link.ts`, `signedDownloadUrl` (`packages/storage`) | `entrega-cliente` · 🧪 `delivery.test.ts` |
| «Descargar todas»: ZIP con los originales, en partes si pasa de 2 GB | `/e/<código>/zip/<parte>` | cliente sin cuenta | `services/entregas` (Worker), `app/e/[token]/zip/`, `app/api/entregas/zip/`, `lib/delivery-download.ts`, `lib/delivery-files.ts` | `entrega-descargas` · `npm test` en `services/entregas` · 🧪 `delivery-download.test.ts` |
| «Guardar en mis fotos» en el móvil, por grupos (iPhone: compartir; Android: descargas) | `/e/<código>` | cliente sin cuenta | `app/e/[token]/components/save-photos.tsx`, `download-all.tsx` | `entrega-descargas` (teléfonos simulados) · 🧪 `delivery-download.test.ts` |
| Saber si el cliente la abrió y si descargó (las visitas del estudio no cuentan) | `/entregas/<id>`, ficha, historial | `deliveries.view` | `app/actions/client-delivery.ts`, `app/e/[token]/foto/[photoId]/route.ts` | `entrega-cliente` |
| Recordatorio cuando quedan 7 días y no ha descargado | `GET /api/cron/campaigns` | `CRON_SECRET` | `lib/delivery-notify.tsx` (`sendDeliveryReminders`) | 🧪 `delivery-reminders.test.ts`, `delivery-emails.test.tsx` |
| Los correos de etapa llevan el enlace de la entrega abierta | — | — | `lib/notify.tsx`, `openDeliveryUrlForCard` | `entrega-cliente` |
| Borrar las fotos 7 días después de caducar | `GET /api/cron/purge` | `CRON_SECRET` | `purgeDeliveries` (`lib/delivery-data.ts`), RPC `purge_delivery_photos` | `entrega-cliente` |
| Temas de la página del cliente (Marfil, Rosa empolvado, Salvia, Cielo, Noche; colores fijos, con el logo) | `/ajustes/entregas` (todas), `/entregas/<id>` (una) | `settings.manage` / `deliveries.manage` | `lib/delivery-themes.ts`, `components/delivery.css`, `delivery-cover.tsx`, `delivery-fonts.ts`, `delivery-theme-picker.tsx`; `updateDeliveryTheme`, `updateDeliveryLook` | `entrega-temas` · 🧪 `delivery-themes.test.ts` |
| Portada: foto elegida y parte que siempre se ve, con vista previa de ordenador y móvil | `/entregas/<id>` | `deliveries.manage` | `entregas/[deliveryId]/components/delivery-look.tsx`, `components/delivery-preview.tsx` | `entrega-temas` |
| Días para descargar (30, 90 o 365) | `/ajustes/entregas` | `settings.manage` | `ajustes/entregas/` | `entregas` |
| Borrado diario de subidas sin terminar | `GET /api/cron/purge` | `CRON_SECRET` | `lib/delivery-data.ts` | `entregas` |

## Pagos (módulo `payments`, apagado: fases 5a a 5c de `docs/plan-pagos.md`)

Cada estudio tiene su cuenta de Stripe (Connect, cuentas v2 sin panel de
Stripe; Stripe cobra sus comisiones y responde por las pérdidas). El alta, el
saldo, las transferencias, los cobros y las disputas son componentes
incrustados de Stripe dentro de Uphotox. Desde 5b el estudio pide pagos
desde la tarjeta (enlace `/pagar/<token>`, cobro directo en su cuenta con
Stripe Checkout) y apunta los de fuera. Desde 5c el formulario de reserva puede pedir el
depósito como segundo paso (prereserva con la hora guardada).

| Función | Dónde | Quién | Archivos | Prueba |
| --- | --- | --- | --- | --- |
| «Antes de empezar» (qué tener a mano), las cuatro tarjetas del alta (se marcan con lo que Stripe aún pide) y el estado | `/ajustes/pagos` | la dueña (`settings.manage` ve el aviso) | `ajustes/pagos/payments-settings.tsx`, `lib/payments.ts` (`PAYMENTS_CHECKLIST`, `onboardingProgress`, `paymentsStatus`) | `pagos` · 🧪 `payments.test.ts` |
| «Activar cobros»: crea la cuenta (una por estudio, clave de idempotencia; MCC 7221, teléfono y web rellenos) y abre el alta de Stripe en la página | `/ajustes/pagos` | la dueña | `app/actions/payments.ts` (`activatePayments`), `lib/stripe-connect.ts` (`createStudioAccount`), `components/stripe-connect.tsx` | `pagos` |
| Estado leído de Stripe al abrir la página y al cerrar el alta (`studios.payments_status`, solo el servidor) | `/ajustes/pagos`, `/pagos` | — | `syncPaymentsStatus`, `refreshPaymentsStatus` | `pagos` |
| Datos del negocio y del banco, avisos de Stripe | `/ajustes/pagos` | la dueña | `ConnectAccountManagement`, `ConnectNotificationBanner` | ⚠️ sin prueba (necesita un alta terminada) |
| Pagos: Saldo y transferencias, Cobros (devolver), Disputas, Documentos | `/pagos` | Saldo y Documentos: la dueña; Cobros y Disputas: `payments.view` (devolver y disputas: `payments.manage`) | `pagos/page.tsx`, `pagos/payments-dashboard.tsx`, `accountSessionSecret` | `pagos`, `carga` |
| CSP y cabeceras para los iframes de Stripe (sin COEP ni COOP solo en estas páginas) | `/pagos`, `/ajustes/pagos` | — | `lib/csp.ts` (`stripeConnect`), `proxy.ts` | `pagos` · 🧪 `csp.test.ts` |
| Depósito del estudio (sin, fijo, porcentaje del paquete + extras) y por tipo de sesión; pagos fuera de Uphotox (interruptor y formas de pago) | `/ajustes/pagos` | `settings.manage` | `ajustes/pagos/payment-rules.tsx`, `savePaymentRules` (`app/actions/payments.ts`), `lib/payments.ts` (`depositFor`, `cleanPaymentMethods`) | `cobros` · 🧪 `payment-requests.test.ts` |
| Bloque «Pagos» de la tarjeta: total, pagado, falta y cada pago con su estado | ficha de la tarjeta | `payments.view` | `tableros/[boardId]/components/card-payments.tsx`, `getCardPayments` (`app/actions/payment-requests.ts`), `lib/payment-requests.ts` (`loadCardMoney`) | `cobros` |
| «Pedir un pago» (depósito, el resto, otra cantidad) → enlace; «Enviar por WhatsApp», «Enviar por correo», «Copiar enlace», «Cancelar» | ficha de la tarjeta | `payments.manage` | `requestPayment`, `emailPaymentRequest`, `cancelPaymentRequest`, `lib/payment-notify.tsx`, plantilla `payment-request` | `cobros` |
| «Apuntar un pago» de fuera (efectivo, Zelle…) y «Quitar» | ficha de la tarjeta | `payments.manage` (RLS: solo `method = offline`) | `recordPayment`, `removePayment` | `cobros` |
| Marca en el tablero: «Sin pagar», «Falta $245», «Pagado», «En disputa» | tablero | `payments.view` | `loadBoardPaymentBadges`, `paymentBadge`, `components/payment-chips.tsx` | `cobros` · 🧪 `payment-requests.test.ts` |
| Pagos del cliente en su ficha (total pagado de todas sus sesiones) | `/clientes/<id>` | `payments.view` | `clientes/[clientId]/components/client-payments.tsx` | `cobros` |
| Página de pago del cliente: marca del estudio, qué y cuánto, «Pagar» → Stripe Checkout en la cuenta del estudio (una página abierta a la vez, 31 min); al volver lee el pago aunque no haya llegado el aviso | `/pagar/<token>` (pública) | el cliente, sin cuenta | `app/pagar/[token]`, `app/actions/pay.ts`, `checkoutForPayment` | `cobros` |
| Depósito al reservar (apagado por defecto): interruptor, horas que se guarda la fecha (2/24/48/72), recordatorio y política | `/ajustes/formulario` | `settings.manage` | `booking-form-editor.tsx` (`DepositField`), `updateBookingForm`, `lib/booking-deposit.ts` | `deposito` |
| Prereserva: el formulario guarda cliente y tarjeta, aparta la hora (`cards.hold_until`) y ofrece pagar el depósito ahí o desde el correo | `/reservar/<dirección>` | el cliente | `app/actions/booking.ts` (`depositEntry`), RPC `submit_booking` / `booking_slot_free`, `DepositCard` | `deposito` · 🧪 `booking-deposit.test.ts` |
| Plazo vencido: hora libre, la tarjeta se queda; pagar tarde recupera la hora o elige otra | `/pagar/<token>` | el cliente | `payWithNewTime` (`app/actions/pay.ts`), RPC `hold_booking`, `date-step.tsx` | `deposito-plazos` |
| «Confirmar sin depósito», «Darle 24 horas más» | ficha de la tarjeta | `cards.edit` | `hold-notice.tsx`, `confirmCardSession`, `extendCardHold` | `deposito-plazos` |
| Recordatorio del depósito (una vez, por la mañana) y «Reserva confirmada» | cron `/api/cron/campaigns` | — | `sendDepositReminders`, `emailBookingConfirmed` (`lib/payment-notify.tsx`) | `deposito`, `deposito-plazos` |
| Automatización «Prereserva sin pagar» | `/campanas` | `campaigns.manage` | `lib/campaigns.ts` (`unpaid`), `campaign-presets.ts` | `deposito-plazos` · 🧪 `campaigns.test.ts` |
| Webhook de Connect: pagado, devuelto, disputa; cada evento una vez (`stripe_events`); «Pago recibido» a la dueña y la responsable | `POST /api/stripe/connect-webhook` | firma `STRIPE_CONNECT_WEBHOOK_SECRET` | `app/api/stripe/connect-webhook/route.ts`, `applyCheckoutSession`, `applyRefund`, `applyDispute`, plantilla `payment-received` | `cobros` (Stripe falso de `servidor.mjs`) |

## Editor con IA (módulo `editor`)

| Función | Dónde | Quién | Archivos | Prueba |
| --- | --- | --- | --- | --- |
| Consumo del mes y galerías | `/editor` | `editor.access` | `app/(authenticated)/editor/page.tsx`, `lib/editor.ts` | 🧪 `editor.test.ts` |
| Limpiar fondos: subir, revisar (antes/después), aprobar, rehacer, descartar, descargar | `/galerias/<id>/limpieza` | `editor.access` | `galerias/[galleryId]/limpieza/`, `app/actions/editor.ts`, `lib/editor-service.ts` | ⚠️ sin prueba del navegador (cuesta dinero por foto) |
| Aviso del servicio cuando termina («Fotos limpias listas») | `POST /api/editor/callback` | token del Editor | `app/api/editor/callback/route.ts`, `lib/editor-sync.tsx` | ⚠️ sin prueba |
| Servicio en Cloudflare (cola + contenedor) | `services/editor` | — | `services/editor/README.md` | `npm run try` (una foto, manual) |
| Ajustes del editor (modo, nivel, modelo, límite, días) | `/ajustes/editor` | `settings.manage` | `ajustes/editor-settings.tsx`, `components/edit-choice-fields.tsx` | `ajustes` (solo que se oculta con el módulo apagado) |
| Borrado diario de fotos del editor | `GET /api/cron/purge` (3:30 UTC) | `CRON_SECRET` | `app/api/cron/purge/route.ts` | ⚠️ sin prueba (la ruta la recorren `galeria-borrado` y `suscripcion`) |

## Ofertas (catálogo, módulo `catalog`)

| Función | Dónde | Quién | Archivos | Prueba |
| --- | --- | --- | --- | --- |
| Tipos de sesión, paquetes (libro/canvas), extras | `/ajustes/ofertas` | `settings.manage` | `ajustes/ofertas/catalog-editor.tsx`, `app/actions/catalog.ts`, `lib/catalog.ts` | `ofertas` · 🧪 `catalog.test.ts` |
| Vista en tarjetas o en lista | `/ajustes/ofertas` | `settings.manage` | `catalog-editor.tsx` (`ListView`, `ViewSwitch`) | `ofertas-en-lista` |
| Desactivar / activar (de temporada), quitar (o archivar si está en uso) | `/ajustes/ofertas` | `settings.manage` | `app/actions/catalog.ts` | `preguntas-por-paquete`, `ofertas`, `ofertas-en-lista` |
| Foto y texto de cada tipo de sesión | «Editar» del tipo | `settings.manage` | `components/brand-image-field.tsx`, `app/actions/catalog.ts` | `tipos-de-sesion` |
| Crear con IA (lista de precios o capturas) | «Crear con IA» | `settings.manage` | `ajustes/ofertas/catalog-ai.tsx`, `app/actions/catalog-ai.ts`, `lib/catalog-ai.ts`, `lib/gemini.ts` | `ofertas-con-ia` · 🧪 `catalog-ai.test.ts` |
| Dirección vieja `/ajustes/catalogo` | — | — | `ajustes/catalogo/page.tsx` | `ofertas` |

## Formulario de reserva (módulo `booking`, necesita `catalog`)

| Función | Dónde | Quién | Archivos | Prueba |
| --- | --- | --- | --- | --- |
| Crear, encender, destino (tablero y etapa), textos | `/ajustes/formulario` | `settings.manage` | `ajustes/formulario/booking-form-editor.tsx`, `app/actions/booking-settings.ts`, `lib/booking-form-setup.ts` | `reserva` |
| Preguntas (tipos, ayuda/condiciones, título de la tarjeta) | `/ajustes/formulario` | `settings.manage` | `booking-form-editor.tsx`, `lib/booking.ts` | `reserva`, `tipos-de-sesion` · 🧪 `booking.test.ts` |
| «Guardar en la ficha del cliente»: nombre del niño/a, fecha de nacimiento o fecha prevista de parto → «Fechas importantes» al reservar | diálogo de la pregunta | `settings.manage` | `booking-form-editor.tsx`, `lib/booking.ts` (`peopleFromAnswers`), `lib/booking-people.ts`, `booking_questions.fills` | `reserva` · 🧪 `booking.test.ts` |
| Preguntas solo con algunos paquetes | diálogo de la pregunta | `settings.manage` | `booking-form-editor.tsx` (`PackagePicker`), `lib/booking.ts` (`askedQuestions`) | `preguntas-por-paquete` · 🧪 `booking.test.ts` |
| Reordenar preguntas arrastrando (ratón, teclado, táctil) | `/ajustes/formulario` | `settings.manage` | `booking-form-editor.tsx` | `arrastrar-preguntas` |
| Página pública: sesión → paquete y extras → preguntas → datos | `/reservar/<slug>` | cliente sin cuenta | `app/reservar/[slug]/`, `lib/booking-data.ts` | `reserva`, `preguntas-por-paquete` |
| Enviar reserva (antispam, cliente reutilizado, tarjeta, correo «Nueva reserva») | `/reservar/<slug>` | cliente | `app/actions/booking.ts`, RPC `submit_booking`, `lib/booking-notify.tsx`, `lib/turnstile.ts` | `reserva` |
| Vista previa con el formulario apagado | `?vista=previa` | `settings.manage` | `app/reservar/[slug]/page.tsx` | `reserva` |
| Compartir: QR (PNG/SVG) y código para la web del estudio | «Compartir» | `settings.manage` | `ajustes/formulario/share-form.tsx`, `lib/booking-share.ts` | `compartir` · 🧪 `booking-share.test.ts` |
| Portada del formulario | «Apariencia» | `settings.manage` | `app/actions/booking-settings.ts` (`uploadFormCover`) | `marca` |
| «Fecha y hora» (paso 4): sin fecha, **reserva directa** (el cliente elige una hora libre y queda reservada) o **solicitud** (propone una hora y el estudio la confirma); las horas salen de la Agenda; una hora ocupada mientras tanto se rechaza (y la base lo impide con un bloqueo) | Ajustes → Formulario de reserva; paso «Fecha y hora» de `/reservar/<slug>` | `settings.manage`; cliente | `booking-form-editor.tsx`, `booking-form.tsx` (`DateStep`), `app/actions/booking.ts` (`loadBookingSlots`, `bookedSlot`), `lib/booking-slots.ts`, `submit_booking` (`session_at`, P0003) | `reserva-fecha` · 🧪 `calendar.test.ts` |
| Mini sesiones: un tipo de sesión solo en fechas y horas concretas, en turnos seguidos sin margen | Ajustes → Agenda («Mini sesiones: fechas concretas») | `settings.manage` | `ajustes/agenda-settings.tsx` (`MiniDates`), `saveSessionTypeDates`, `session_types.booking_dates` | `reserva-fecha` · 🧪 `calendar.test.ts` |
| Fecha «por confirmar» (solicitud): en la tarjeta del tablero, su ficha con «Confirmar fecha» y la agenda (borde discontinuo); sin recordatorio hasta confirmarla | tablero, agenda | `cards.edit` | `confirmCardSession`, `cards.session_pending` | `reserva-fecha` · 🧪 `campaigns.test.ts` |

## Ajustes y marca

| Función | Dónde | Quién | Archivos | Prueba |
| --- | --- | --- | --- | --- |
| Índice de Ajustes y apartados | `/ajustes`, `/ajustes/<apartado>` | `settings.manage` | `app/(authenticated)/ajustes/page.tsx`, `section-shell.tsx`, `lib/settings-sections.ts` | `ajustes` |
| Estudio: nombre, WhatsApp, zona horaria | `/ajustes/estudio` | `settings.manage` | `ajustes/settings-form.tsx`, `app/actions/studio.ts` | `ajustes`, `fechas` |
| Marca: logo, color (en formulario, galería y correos del cliente) | `/ajustes/marca` | `settings.manage` | `ajustes/marca/brand-editor.tsx`, `app/actions/brand.ts`, `lib/brand.ts`, `components/studio-brand.tsx` | `marca` · 🧪 `brand.test.ts` |
| Fechas en la zona del estudio (pantallas y correos) | toda la app | — | `lib/dates.ts`, `components/time-zone.tsx` | `fechas` · 🧪 `dates.test.ts` |

## Web pública (uphotox.com)

| Función | Dónde | Quién | Archivos | Prueba |
| --- | --- | --- | --- | --- |
| Página de inicio: qué es, la sesión que recorre el tablero, el video «Uphotox en un minuto» (portada, subtítulos; «Ver el video» del inicio lleva a él), antes/con Uphotox, funciones, pasos, precio, preguntas; «Probar gratis» al registro | `uphotox.com` (= `/inicio`) | cualquiera | `app/(marketing)/inicio/`, `components/session-journey.tsx`, `marketing.css`, `lib/site.ts`, `public/video/` (MP4, portada, VTT; `proxy.ts` no toca `.mp4/.vtt`, así que `uphotox.com` los sirve) | `web` |
| Términos de uso y política de privacidad | `/terminos`, `/privacidad` | cualquiera | `app/(marketing)/terminos/`, `privacidad/` | `web` |
| Dominio: `uphotox.com/` muestra el inicio, `www` lleva a `uphotox.com`, el resto a `app.uphotox.com` | `proxy.ts` | — | `websiteResponse` | `web` |
| «Primeros pasos» en el Panel de la dueña (WhatsApp, logo, ofertas, formulario, tablero, equipo, plan), marcados solos; «Ocultar» | `/` | la dueña | `lib/first-steps.ts`, `components/first-steps.tsx` | `web`, `ajustes` · 🧪 `first-steps.test.ts` |

## Suscripción de Uphotox (lo que paga cada estudio)

Prueba gratis de 7 días sin tarjeta; luego $19 al mes o $190 al año con
Stripe (cuenta de Upgradix). Detalle en `docs/plan-lanzamiento.md`.

| Función | Dónde | Quién | Archivos | Prueba |
| --- | --- | --- | --- | --- |
| Prueba gratis de 7 días al crear el estudio (y el Editor apagado) | registro / onboarding | — | migración `studio_billing`, `lib/billing.ts` | `suscripcion` · 🧪 `billing.test.ts` |
| Aviso arriba de la app: días de prueba, pago fallido, plan cancelado; «Mi plan» en el menú de usuario | toda la app | todos (actuar: la dueña) | `components/billing-banner.tsx`, `packages/auth/components/user-button.tsx` | `suscripcion` |
| «Tu plan»: elegir mensual o anual (Stripe Checkout, códigos de promoción), volver y quedar activo, «Gestionar mi plan» (portal de Stripe) | `/plan` | la dueña | `app/(unauthenticated)/plan/`, `app/actions/billing.ts`, `lib/stripe.ts` | `suscripcion` (pago con tarjeta de prueba solo con clave de sandbox) |
| Prueba o plan terminados: todo lleva a `/plan`, la base de datos cierra sus datos (RLS) sin borrar nada; formulario y galería siguen 7 días para sus clientes | toda la app, `/reservar`, `/g` | — | `private.billing_open`, `has_permission`, `requireStudio`, `moduleAvailable(…, "public")` | `suscripcion` · 🧪 `billing.test.ts`, `platform-access.test.ts` |
| Webhook de Stripe (suscripción, facturas, disputas) | `POST /api/stripe/webhook` | Stripe (firma) | `app/api/stripe/webhook/route.ts`, `syncSubscription` | `suscripcion` (solo que rechaza sin firma) |
| Correos de la prueba a la dueña: «termina» (2 días antes) y «terminó» | cron diario de limpieza | `CRON_SECRET` | `lib/billing-notify.tsx`, plantilla `trial-notice` | `suscripcion` |
| Preparar Stripe: producto, precios y portal (y el webhook) | script | Upgradix | `tools/stripe/configurar.mjs` | — |

## Panel de plataforma (superadmin)

| Función | Dónde | Quién | Archivos | Prueba |
| --- | --- | --- | --- | --- |
| Lista de estudios con cifras | `/admin` | administrador de plataforma | `app/admin/page.tsx`, `lib/platform.ts`, `lib/platform-format.ts` | 🧪 `platform-format.test.ts` |
| Módulos (Galerías, Editor, CRM, Marketing, Ofertas, Formulario de reserva, Agenda, Asistente de ayuda; Marketing necesita el CRM y el formulario Ofertas), límite de IA, pausar un estudio | `/admin/estudios/<id>` | administrador de plataforma | `app/admin/estudios/[studioId]/`, `app/admin/actions.ts` (`withRequirements`), RPC `platform_set_studio_access`, triggers `private.require_module` | `modulos` · 🧪 `platform-access.test.ts` (pausar: sin prueba del navegador) |
| Suscripción de cada estudio: estado (prueba con días, vencida, pagando, cortesía…) en la lista; en la ficha, plan, próximo cobro, código promo, enlace al cliente de Stripe, «Poner en prueba hasta…» y «Dar cortesía» (con registro) | `/admin`, `/admin/estudios/<id>` | administrador de plataforma | `billing-form.tsx`, `updateStudioBilling`, RPC `platform_set_studio_billing`, `accessNotes` | `suscripcion` · 🧪 `platform-format.test.ts` |
| Acompañamiento de estudios nuevos: consejos por correo (uno al día, por día y condición, editables con vista previa y prueba), estudios nuevos con su progreso, WhatsApp y «El de hoy», llamadas de 15 minutos con horario, opiniones; días de cortesía avisados por correo | `/admin/acompanamiento`, `/admin/acompanamiento/nuevo`, `/admin/acompanamiento/<id>`, ficha del estudio (prueba) | administrador de plataforma | `app/admin/acompanamiento/`, `lib/tips.ts`, `lib/tips-data.tsx`, `lib/setup-call*.ts(x)`, `lib/courtesy-notify.tsx`, cron `/api/cron/campaigns`, tablas `platform_tips`, `platform_tip_sends`, `platform_calls`, `platform_call_settings`, `platform_feedback` | `acompanamiento` · 🧪 `tips.test.ts` |
| Llamada con Osvaldo (agendar, ver, cancelar) y «Tu opinión»; enlace debajo de «Primeros pasos»; botón de los consejos (`/consejos/ir/<token>`) y baja (`/consejos/baja/<token>`) | `/llamada`, `/opinion`, `/consejos/…` | `settings.manage` (llamada), cualquier miembro (opinión), público con el enlace (baja) | `app/(authenticated)/llamada/`, `app/(authenticated)/opinion/`, `app/actions/setup-call.ts`, `app/actions/tips.ts`, `app/consejos/` | `acompanamiento` |
| Carteles: tarjeta de Uphotox en el Panel de los estudios (encuesta con opciones y «Otra», idea libre o botón a una pantalla), a quién le sale, fechas, «vuelve a salir a los N días»; resultados con recuento y textos; las respuestas con texto llegan por correo | `/admin/carteles`, `/admin/carteles/nuevo`, `/admin/carteles/<id>`; Panel (`/`) | administrador de plataforma (crear); cualquier miembro (contestar, «Ahora no») | `app/admin/carteles/`, `components/panel-notice.tsx`, `lib/notices.ts`, `lib/notices-data.tsx`, `app/actions/notices.ts`, tablas `platform_notices`, `platform_notice_answers`, `platform_notice_dismissals` | `carteles` · 🧪 `notices.test.ts` |
| Anuncios de la plataforma: barra que pasa arriba de las galerías y del formulario de reserva de todos los estudios (o solo de algunos), con enlace, fechas, encendido/apagado, clics contados y UTM; el cliente la oculta durante la visita; no sale en el formulario metido en la web del estudio | `/admin/anuncios`, `/admin/anuncios/nuevo`, `/admin/anuncios/<id>`, `/a/<id>` (clic) | administrador de plataforma (crear); público (ver y clicar) | `app/admin/anuncios/`, `components/announcement-bar.tsx`, `lib/announcements.ts`, `lib/announcements-data.ts`, `app/a/[id]/route.ts`, tabla `platform_announcements`, RPC `platform_announcement_click` | `anuncios` · 🧪 `announcements.test.ts` |

## Correos

Todos en `packages/email/templates/`, enviados con `lib/email.ts` (Resend).

| Correo | A quién | Cuándo | Lo envía |
| --- | --- | --- | --- |
| `stage-update` | cliente | la tarjeta entra en una etapa con aviso | `lib/notify.tsx`, `lib/gallery-notify.tsx` |
| `stage-moved` | dueña | alguien del equipo mueve o añade una tarjeta | `lib/notify.tsx` |
| `gallery-ready` | cliente | se envía la galería | `lib/gallery-notify.tsx` |
| `delivery-ready` | cliente | se envía la entrega, y una vez más si quedan 7 días y no ha descargado | `lib/delivery-notify.tsx` |
| `selection-received` | equipo (y cliente si la etapa avisa) | el cliente confirma | `lib/gallery-notify.tsx` |
| `full-gallery-requested` | equipo | el cliente pide la galería completa | `lib/gallery-notify.tsx` |
| `booking-received` | dueña | llega una reserva del formulario | `lib/booking-notify.tsx` |
| `editor-ready` | equipo | el editor termina una galería | `lib/editor-sync.tsx` |
| `team-welcome` | miembro nuevo | se crea desde Equipo | `app/actions/team.ts` |
| `trial-notice` | dueña | la prueba gratis termina en 2 días / terminó | `lib/billing-notify.tsx` (cron diario de limpieza) |
| `campaign` | clientes | campañas del estudio (envíos y automáticas) | `lib/campaign-send.ts` |
| Confirmar cuenta, recuperar contraseña | usuario | Supabase Auth | plantillas en Supabase (`docs/supabase-auth-emails/`) |

## Tareas automáticas

| Tarea | Cuándo | Archivos |
| --- | --- | --- |
| Correos de la prueba, borrar fotos de galerías pasados 60 días y subidas sin terminar, fotos del Editor caducadas, y vaciar la cola de borrado de R2 | cada día 3:30 UTC | `apps/app/vercel.json`, `app/api/cron/purge/route.ts` |
| Campañas automáticas del día y lo que quede en cola | cada día 14:00 UTC (9–10 h en Miami) | `apps/app/vercel.json`, `app/api/cron/campaigns/route.ts` |
| Mantener despierta la base de datos | cada día | `apps/api/app/cron/keep-alive/route.ts` |

---

## Huecos: lo que no vigila ninguna prueba

Por orden de riesgo (lo que más se usa cada día, primero):

1. **Clientes**: borrar un cliente e importar CSV.
2. **Galerías**: libro y canvas en la página del cliente, galería completa,
   filtros de la lista y Ajustes → Galerías.
3. **Entrada por webhook** de punta a punta y Ajustes → Entrada.
4. **Tableros**, lo que queda: reordenar etapas y la foto de la tarjeta.
5. **Editor** (cuesta dinero por foto: mejor una prueba que falsee el
   servicio).
6. **Panel de plataforma** y estudio pausado.
7. **Pagos con Stripe de verdad**: `cobros` paga con el Stripe falso de
   `servidor.mjs`; el pago en una cuenta conectada real, las disputas y el
   depósito por tipo de sesión en Ajustes no tienen prueba (se prueban a mano
   con Lente Libre cuando la parte real de Stripe esté lista).

Cubiertos el 30 nov 2026: tableros (`tableros`) y equipo y permisos
(`equipo`). El 4 dic 2026: lista y ficha de clientes, etiquetas, familia,
historial y seguimientos (`crm`).
