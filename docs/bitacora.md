# Bitácora de Uphotox

Registro de lo que se ha hecho, en orden de más reciente a más antiguo. Se
actualiza al terminar cada tarea. Para retomar en otra sesión, lee primero
**Estado actual** y **Pendientes**.

Documentos relacionados:
- `CHANGELOG.md`: versiones publicadas.
- `docs/deploy-vercel.md`: cómo publicar la app y la API en Vercel.
- `docs/cloudflare-r2.md`: almacenamiento de las fotos de las galerías.
- `docs/brand/README.md`: logo, iconos, colores y textos para compartir.
- `CLAUDE.md`: reglas técnicas del proyecto (base de datos, permisos, correo…).
- `docs/flujo-estudio.md`: cómo trabaja el estudio, análisis del formulario de
  reserva y hoja de ruta de automatización con IA.
- `docs/plan-editor.md`: plan del módulo Editor (limpieza de fondos con IA).
- `docs/plan-superadmin.md`: panel de superadmin (fases, cómo dar acceso).
- `docs/plan-turnos.md`: plan del módulo Turnos y pagos (sin código todavía).
- `docs/plan-formularios.md`: plan de formularios de reserva propios (fase 2 en marcha).
- `docs/plan-marketing.md`: Instagram, contenido y anuncios de Uphotox.
- `docs/plan-asistente.md`: asistente de ayuda con IA (fase 1 hecha en v0.33.0).
- `docs/plan-entrega.md`: entrega de las fotos finales (módulo Entregas, fases 1 a 3 hechas y el servicio del ZIP desplegado; se enciende por estudio).
- `docs/plan-pagos.md`: cobros del estudio a sus clientes con Stripe Connect (paso 5).
- `docs/funciones-para-videos.md`: qué se puede enseñar en los videos y cómo.
- `.interface-design/system.md`: estilo visual y patrones de pantalla.

---

## Estado actual (29 dic 2026 · versión 0.46.0)

Versión publicada: **v0.46.0** (historial de versiones en `CHANGELOG.md`).

| Módulo | Estado | Dónde |
| --- | --- | --- |
| Pagos (módulo `payments`, apagado) | v0.40.0, fase 5a de `docs/plan-pagos.md`: la dueña activa los cobros en Ajustes → Pagos (qué tener a mano, cuatro tarjetas que se marcan solas, alta de Stripe dentro de Uphotox) y ve saldo, transferencias, cobros, disputas y documentos en Pagos. Cuenta v2 de Stripe sin panel; Stripe cobra sus comisiones y responde por las pérdidas. v0.42.0, fase 5b: «Pedir un pago» desde la tarjeta (enlace `/pagar/…` por WhatsApp o correo, cobro directo en la cuenta del estudio), «Apuntar un pago» de fuera, marca en el tablero, pagos en la ficha del cliente, depósito configurable. v0.45.0, fase 5c: depósito al reservar en dos pasos (prereserva con la hora guardada y pago aparte). Falta la parte real de Stripe para cobrar de verdad (`docs/plan-pagos.md`, «Para cobrar de verdad») | `/ajustes/pagos`, `/pagos`, `/pagar/<código>`, `lib/payment-requests.ts` |
| Login, registro y onboarding | Hecho | `/sign-in`, `/sign-up`, `/onboarding` |
| Carga de pantallas | v0.37.0: al pulsar un enlace, barra arriba e icono del menú girando; cada pantalla principal enseña su forma en gris (esqueleto) mientras llegan los datos; en el móvil el menú se cierra al tocar | toda la app, `components/navigation-progress.tsx`, `loading.tsx` |
| Aviso de versión nueva | v0.36.0: si una pestaña abierta tiene una versión vieja, sale «Hay una versión nueva de Uphotox» con las novedades (`LATEST_NEWS` en `lib/app-version.ts`, se reescribe en cada versión) y «Actualizar»; en la galería del cliente, un aviso sin novedades | toda la app, `/g/<token>` |
| Guías de primera vez | v0.34.0: una guía por pantalla (14) que sale sola la primera vez, una vez por persona en cualquier dispositivo; «Guía» arriba la repite | todas las pantallas principales, `lib/tours.ts` |
| Panel | Hecho: saludo, avisos de configuración, embudo de cada tablero | `/` |
| Tableros (tipo Trello) | Hecho: etapas (se pueden reordenar), arrastrar o «Mover a…», añadir arriba o abajo, foto, avisos por correo, historial | `/tableros` |
| Clientes (CRM, módulo `crm`) | Hecho: lista con filtros por estado y etiqueta, importación CSV. v0.24.0: ficha completa (etiquetas, historial), «Nuevo cliente». v0.26.0: «Fechas importantes» (antes «Familia»), que rellena el formulario de reserva. Plan del CRM en `docs/plan-crm.md` (siguiente: conversaciones de Instagram y Messenger) | `/clientes`, `/clientes/<id>`, `/clientes/importar` |
| Marketing (módulo `campaigns`) | v0.26.0: un solo menú con Automatizaciones (correo y/o tarea: meses y cumpleaños, fecha de parto, días tras una etapa), Envíos (con filtros) y Tareas (antes «Seguimientos»; también en el Panel). Canal de correo en Ajustes → Canales; cron diario; baja de un clic. WhatsApp, Instagram y Messenger: próximamente | `/campanas`, `/campanas/envios`, `/campanas/tareas`, `/ajustes/canales` |
| Agenda (módulo `calendar`) | v0.30.0: mes, semana, día y lista con las sesiones de los tableros; bloqueos y eventos; «Buscar hueco»; horario del estudio y duración por tipo de sesión; enlace privado para Google Calendar (iCal, de ida); recordatorio «N días antes de la sesión» en Marketing. v0.35.0: «Importar» el .zip/.ics de Google Calendar como bloqueos (sin duplicar al repetir) | `/agenda`, `/ajustes/agenda` |
| Formulario con fecha y hora | v0.32.0: «Fecha y hora» en el formulario de reserva (reserva directa o solicitud que el estudio confirma), mini sesiones con fechas concretas, «Confirmar fecha» en la tarjeta | `/ajustes/formulario`, `/reservar/<dirección>`, `/ajustes/agenda` |
| Ayuda (módulo `assistant`) | v0.37.1: burbuja de ayuda flotante con un globito de recuerdo por pantalla (sin IA). v0.33.0: manual de usuario (13 temas) y centro de ayuda público; «Ayuda» en el menú responde con IA (Gemini Flash) cómo se hace cada cosa, según lo que tiene el estudio, y lleva a la pantalla; 100 preguntas al mes por estudio; uso y tope en el superadmin. Fase 1: no lee clientes ni cambia nada (`docs/plan-asistente.md`) | `/ayuda`, menú «Ayuda», `apps/app/content/manual` |
| Web pública | v0.29.0: `uphotox.com` = página de inicio (precio, preguntas, «Probar gratis»); v0.29.1: video «Uphotox en un minuto», términos y privacidad; «Primeros pasos» en el Panel | `uphotox.com`, `/inicio`, `/terminos`, `/privacidad` |
| Suscripción de Uphotox | v0.28.0: 7 días gratis sin tarjeta, luego $19/mes o $190/año con Stripe (cuenta de Upgradix); al terminar se cierra sin borrar nada; correos de la prueba; superadmin alarga pruebas y da cortesía. **Cobra en real desde el 16 dic** (cuenta de Stripe «UPHOTOX», claves solo en Vercel producción); falta el sandbox de esa cuenta para las pruebas locales | `/plan`, `/admin/estudios/<id>`, `docs/plan-lanzamiento.md` |
| Equipo | Hecho: usuarios con rol y permisos tipo GoHighLevel | `/equipo` |
| Ofertas (antes «Catálogo») | Publicado (v0.14.0): tipos de sesión, paquetes (precio, fotos, libro/canvas) y extras; el paquete se elige en la tarjeta (propone el que lee en las notas) y la galería lo usa. v0.20.0: foto y texto por tipo de sesión; v0.21.0: desactivar sin borrar (sesiones de temporada); v0.22.0: «Crear con IA» desde la lista de precios o capturas; v0.23.0: se llama «Ofertas» y tiene vista en lista | `/ajustes/catalogo` |
| Formulario de reserva | Publicado (v0.16.0): enlace propio por estudio, sesión → paquete y extras → preguntas → datos, tarjeta con el paquete puesto y correo «Nueva reserva». v0.18.0: con el logo y el color del estudio; v0.18.1: la portada es del formulario («Apariencia»); v0.19.0: código QR y código para ponerlo en la web del estudio («Compartir»); v0.20.0: foto y texto por tipo de sesión, condiciones largas en las casillas de aceptación; v0.21.0: preguntas según el paquete elegido. El de Lente Libre está creado (apagado) con el catálogo y las preguntas de su Typeform. Faltan las claves de Turnstile | `/ajustes/formulario`, `/reservar/<dirección>` |
| Ajustes | Hecho, por apartados (v0.17.0: cada uno con su página y submenú en el menú lateral): nombre, WhatsApp, zona horaria, marca (logo y color), catálogo, formulario de reserva, entrada de clientes (webhook), Galerías (precio de extras, libros con o sin contraportada, galería completa sin editar), Editor | `/ajustes` |
| Entrada de clientes (Make/Typeform) | Hecho y publicado | `apps/api` |
| Galerías (selección, sustituye a Pixieset) | Publicado (v0.4.0): subir fotos a Cloudflare R2, enviar al cliente, página del cliente con guía de primera visita, confirmar, lista para Lightroom, reabrir. v0.10.0: el cliente elige portada y contraportada del libro y la foto del canvas. v0.12.0: quién pidió la galería completa y filtros en la lista. Falta el borrado automático diario. v0.36.0: las fotos se borran solas 60 días después de confirmar o caducar (se quedan nombres y selección; la fecha se ve en la galería y el cliente «Podrás verlas aquí hasta el…») | `/galerias`, `/g/<código>` |
| Editor de imágenes | Publicado (v0.7.0): limpieza de fondos o edición completa (todo menos las caras) en Cloudflare, exigencia 1–3 y elección de modelo, subida, revisión, visor, descarga, correo, ajustes y consumo | `/editor`, `/galerias/<id>/limpieza`, `services/editor` |
| Superadmin (plataforma) | Publicado (v0.9.0): ver todos los estudios; tope de IA y pausar cada estudio, con registro de cambios. Módulos que enciende por estudio (v0.26.0): Galerías, Editor, CRM, Marketing (necesita el CRM), Ofertas y Formulario de reserva (necesita Ofertas). v0.27.0: **Anuncios** (barra que pasa arriba de las galerías y formularios de todos los estudios, con clics contados). v0.38.0: **Acompañamiento** (consejos por correo a los estudios nuevos, llamada de 15 minutos con Osvaldo en `/llamada`, opiniones en `/opinion`, aviso de días de cortesía). v0.39.0: **Carteles** en el Panel de los estudios (encuesta «¿qué te gustaría?», ideas) | `/admin`, `/admin/anuncios`, `/admin/acompanamiento`, `docs/plan-superadmin.md` |

Publicado en Vercel (equipo «Upgradix's projects», plan Hobby):
- **App**: https://app.uphotox.com (proyecto `uphotox-app`, carpeta `apps/app`).
  https://uphotox-app.vercel.app sigue funcionando igual; `uphotox.com` y
  `www.uphotox.com` llevan a `app.uphotox.com`.
- **API**: https://uphotox-api.vercel.app (proyecto `uphotox-api`, carpeta `apps/api`).
- Cada `git push` a `main` publica solo; los proyectos sin cambios se saltan y
  un commit con `[skip ci]` en el mensaje no publica nada.

Configuración:
- **Supabase**: proyecto enlazado (`cdkosqookglkyrjazmho`), migraciones al día.
- **Cloudflare R2**: bucket privado `uphotox-galerias` con CORS para
  `app.uphotox.com`, `uphotox-app.vercel.app` y localhost; claves `R2_*` en `apps/app/.env.local` y en Vercel (`uphotox-app`).
  Guía: `docs/cloudflare-r2.md`.
- **Resend**: configurado en `apps/app/.env.local`, así que **los correos salen
  de verdad** al mover tarjetas. Para probar, usar solo `delivered+algo@resend.dev`.
- **GitHub**: https://github.com/OsvaldoELR/uphotox (rama `main`).

## Pendientes

De desarrollo:
- [ ] **Entregas, temas**: publicados en v0.44.0; si gustan, los mismos en la
      galería de selección (`/g`).
- [ ] **Entregas** (`docs/plan-entrega.md`): encendido por
      Osvaldo el 29 dic en Lente Libre y Estudio Manolito (falta Memories by
      Lis y Clau, y decidir si los estudios nuevos lo traen); medir las
      primeras 2 o 3 entregas reales, sobre todo «Guardar en mis fotos» en
      iPhone y Android. Después, fase 4
      (avisos de espacio y +100 GB con Stripe).
- [ ] **Acompañamiento · lo que te toca** (v0.38.0): (1) leer los 10
      consejos en `/admin/acompanamiento` con Eliza y cambiar lo que no
      suene a ella (los números de Lente Libre son reales, del 27 dic; los
      consejos de fotos de la sesión son generales) y confirmar que le
      parece bien que salga el nombre de su estudio; (2) en Google Calendar →
      Configuración → tu calendario → «Dirección secreta en formato iCal»,
      copiarla en Vercel (`uphotox-app`, producción) como
      `PLATFORM_CALENDAR_ICS_URL` y volver a publicar, para que no se
      ofrezcan tus horas ocupadas; (3) revisar tu horario de llamadas
      (lunes a viernes 10:00–17:00, hora del Este, por defecto) y, si
      quieres, un enlace fijo de Google Meet; (4) Clau y Estudio Manolito
      (prueba alargada al 3 ene) recibirán el 29 dic a las 9:00 «¿lo dejamos
      listo juntos?», si siguen sin terminar «Primeros pasos» o llevan 2 días
      sin entrar; si quieres que también les llegue «Te regalamos N días
      más», vuelve a guardar su prueba con «avisarle por correo».
- [ ] **Pagos · lo que te toca para cobrar de verdad** (v0.42.0): los
      cinco pasos de «Para cobrar de verdad» en `docs/plan-pagos.md` (clave
      publicable real en Vercel, permisos de Connect en la clave
      restringida, destino de eventos de cuentas conectadas con su secreto
      `STRIPE_CONNECT_WEBHOOK_SECRET`, «confirmar la integración», y un pago
      de $1 con Lente Libre devuelto desde Pagos).
- [ ] **Siguiente en Pagos: la fase 5d** (cobrar las fotos extra y la
      galería completa desde la galería) y la 5e (plazos), en
      `docs/plan-pagos.md`. Antes conviene la parte real de Stripe y la
      prueba con Lente Libre.
- [ ] **Ayuda · probarla** (v0.33.0): abrir «Ayuda» en el menú y hacerle
      unas preguntas reales de la dueña; leer el centro de ayuda
      (`/ayuda`) y decir qué falta o qué no se entiende. Cada función nueva
      actualiza su tema del manual.
- [ ] **Guías · probarlas** (v0.34.0): entrar con una cuenta nueva (o
      del equipo) y recorrer las pantallas; decir qué texto sobra, falta o
      no se entiende (están en `apps/app/lib/tours.ts`).
- [ ] **Resend Pro ($20/mes) antes de la promo**: el plan gratis (100
      correos al día) se acaba con pocos estudios y sus campañas.
- [ ] **Stripe real · lo que falta** (la cuenta «UPHOTOX» ya cobra en
      producción desde el 16 dic): (1) un pago real de prueba en /plan con
      un estudio de prueba y reembolsarlo; (2) hecho el 16 dic (descriptor,
      recibos, correos, enlaces legales; ver historial); (3) la clave
      restringida `rk_live` ya está en Vercel (16 dic): falta que Osvaldo
      borre en Stripe la clave «uphotox» de acceso completo; (4) crear un sandbox en la cuenta UPHOTOX,
      poner su clave en `apps/app/.env.local` y correr
      `node tools/stripe/configurar.mjs` (sin --webhook): la live de ese
      archivo está comentada para que las pruebas no creen clientes reales.
- [ ] **Vercel Pro** antes de cobrar (Hobby no permite uso comercial); con
      Pro, encender Skew Protection (las pestañas viejas siguen funcionando
      tras publicar).
- [ ] **Novedades en cada versión**: si cambia algo que vean los estudios,
      reescribir `LATEST_NEWS` (`apps/app/lib/app-version.ts`).
- [ ] **Agenda · importar tu Google Calendar** (v0.35.0): en Google
      Calendar → Configuración → Importar y exportar → Exportar; en Agenda →
      «Importar», subir el .zip y revisar la lista (que las horas y los días
      salgan bien) antes de pulsar «Importar». De la Agenda quedan: correo
      diario al equipo con su agenda, disponibilidad por persona y la
      sincronización de ida y vuelta con Google (paso 6).
- [ ] **Pasada final en producción** al terminar este bloque: desde
      `tools/pruebas-navegador`, `node correr.mjs --produccion --con-correo`
      (las 31 pruebas; cada una crea y borra su estudio temporal). De la v0.18.0 a
      la v0.36.0 solo están probadas en local (la última pasada completa en
      producción fue la v0.14.0).
- [ ] **Huecos sin prueba del navegador** (lista ordenada al final de
      `docs/mapa-funciones.md`): borrar cliente e importar CSV, el resto de
      galerías (libro y canvas del cliente, galería completa, filtros,
      Ajustes → Galerías), entrada por webhook, reordenar etapas y foto de la
      tarjeta, editor, panel de plataforma.
- [ ] **Aviso de hidratación intermitente** (en local, ~1 de cada 15 cargas
      de página): los dos menús del pie de la barra lateral (usuario y tema)
      reciben de Radix un identificador distinto en el servidor y en el
      navegador. Solo en desarrollo: en producción, 36 cargas sin ningún
      aviso. No rompe nada (el menú funciona); baja prioridad. Prueba que lo
      reproduce: `hydr2.mjs` (carga 36 páginas).

Del lanzamiento (`docs/plan-lanzamiento.md`, en este orden):
- [x] Paso 1 (v0.28.0): Editor apagado por defecto, prueba gratis,
      suscripción con Stripe, superadmin (prueba, cortesía); pago probado en
      el sandbox.
- [x] Paso 2 (v0.29.0): web en `uphotox.com`, términos, privacidad y
      «Primeros pasos». Falta (usuario): pedir la verificación de Google.
- [x] Paso 3–4 (v0.30.0, v0.32.0): módulo Agenda (vista, bloqueos,
      disponibilidad, enlace iCal, recordatorio antes de la sesión) y fecha
      y hora en el formulario (reserva directa o solicitud, mini sesiones).
      v0.35.0: importar el calendario de Google (.ics/.zip) como bloqueos.
- [ ] Paso 5: cobros con Stripe Connect (0 % de comisión). 5a hecho (v0.40.0, apagado); siguen 5b «Pedir un pago», 5c depósito, 5d extras de la galería, 5e plazos.
- [ ] Paso 6–7: Google Calendar de ida y vuelta, contrato con firma,
      galería de entrega, informes.

Del CRM (`docs/plan-crm.md`):
- [ ] **Usuario · trámites con Meta** (fase 0, tardan semanas, en
      paralelo): verificar Upgradix en el Business Manager de Meta, crear la
      app de Meta y pedir el alta de **Tech Provider** (necesario para
      WhatsApp con coexistencia). Con eso arranca la bandeja de
      conversaciones.
- [ ] Fase 1b, lo que falta (el formulario ya rellena «Fechas importantes»
      desde v0.26.0): que la importación de CSV también las rellene, y
      varios niños en una misma reserva (Navidad: «¿Cómo se llaman los
      niños?» + edades en texto; hoy solo se guarda uno).
- [ ] Fase 2: bandeja de Conversaciones con Instagram y Messenger (piloto
      con Lente Libre en modo desarrollo de la app de Meta).
- [ ] **Resend · plan y subdominio** antes de mandar campañas grandes: el
      plan gratis corta en 100 correos al día (lo que pase queda en cola
      para el día siguiente). Plan de pago y, mejor, un subdominio solo para
      campañas (p. ej. `noticias.uphotox.com`, verificado en Resend) puesto
      en `RESEND_MARKETING_FROM` en Vercel (`uphotox-app`).
- [ ] Campañas, lo que falta: aperturas y clics (webhook de Resend),
      programar a una hora, segmentos guardados, reservas atribuidas a la
      campaña.

De marketing (`docs/plan-marketing.md`):
- [ ] Invitar a Lente Libre y a Memories by Lisi a ser los primeros
      embajadores (el permiso para nombrarlos ya está, 27 dic).
- [ ] TikTok: fijar arriba el reel `v4` cuando salga (mar 29 dic, 7 p. m.) y
      comprobar que salen `v3` (4 ene) y `v2` (11 ene).
- [ ] Osvaldo: ver el reel `v12` (de la reserva a la reseña) y dar el sí
      para programarlo el jue 7 ene, 7 p. m. Con su sí, borrar también el
      estudio de prueba 875 (`D:/reels/uphotox/v/v12/demo/borrar.mjs`).
- [ ] Osvaldo: aprobar o cambiar los guiones `v8` a `v11` (escritos, sin voz).
- [ ] Osvaldo: ver el reel `v5` (Lightroom) y dar el sí para programarlo el
      vie 15 ene, 7 p. m. El primer comentario de cada reel se pone a mano.
- [ ] «Crear con IA» en el teléfono: el botón «Añadir 2 tipos de sesión…» se
      sale del diálogo y queda cortado (`ajustes/ofertas/catalog-ai.tsx`).
- [ ] Osvaldo: aprobar los correos a estudios (y dar la dirección postal para
      el pie).
- [ ] Pedir a Lente Libre un video testimonio (30–45 s) sobre cómo la
      organización, con todo en un solo lugar, ha ayudado a su estudio. El
      mensaje con las preguntas está en su ficha de la lista de embajadores.
- [ ] Seguir y escribir a los estudios de la lista de embajadores (a mano,
      10–15 al día).
- [ ] Instagram `@uphotox.app`: esperar la aprobación y publicar las tres
      primeras piezas (TikTok ya está abierto, con un video).
- [ ] Guardar el origen de cada registro (`utm_source`) y verlo en el
      superadmin, antes de pagar anuncios.
- [ ] Decidir: Eliza en la cuenta, Osvaldo a cámara y
      presupuesto de anuncios.
- [ ] Conseguir 10–15 fotos reales con permiso (las de ejemplo son de IA).

Del usuario:
- [ ] **Google · verificación para Calendar** (tarda días o semanas; pedirla
      ya): en Google Cloud crear el proyecto «Uphotox», pantalla de
      consentimiento OAuth con inicio `https://uphotox.com`, privacidad
      `https://uphotox.com/privacidad` y términos
      `https://uphotox.com/terminos`, y verificar el dominio `uphotox.com` en
      Google Search Console. El resto (permisos de Calendar, video) cuando
      se construya el paso 6.
- [ ] **Legales · revisión**: que un abogado revise `/terminos` y
      `/privacidad` antes de crecer.
- [ ] **Stripe · promo**: crear el código de promoción de la promo de Eliza
      en la cuenta UPHOTOX (Productos → Cupones).
- [ ] **Lanzamiento · antes de cobrar**: pasar **Vercel a Pro** ($20/mes; el
      Hobby no permite uso comercial) y **Supabase a Pro** ($25/mes; hoy en
      el plan gratis, sin copias de seguridad diarias). Activar Connect en la
      cuenta de Stripe UPHOTOX (nombre y logo que verán los estudios) y preguntar al contador por el impuesto de venta del
      software.
- [ ] **Marketing · encender** (v0.26.0): Ajustes → Canales → encender el
      correo con la dirección postal del estudio. En Marketing →
      Automatizaciones, crear «Meses y cumpleaños», «Bebé en camino» y/o
      «Aviso al equipo» (solo tarea), revisar el texto, «Enviarme una
      prueba» y encenderlas. Para el equipo: en Equipo, «Crear
      automatizaciones y enviar correos» y «Ver y repartir las tareas de
      todo el equipo».
- [ ] **Lente Libre · que el formulario rellene las fechas** (v0.26.0, el
      usuario decidió no tocarlo por ahora): en Ajustes → Formulario de
      reserva, en «Niños y familia» y «Smash Cake» cambiar «¿Cuándo es su
      cumpleaños?» a tipo **Fecha** y marcar «Guardar en la ficha → Fecha de
      nacimiento» (el nombre ya sale de «¿Cómo se llama el niño o la
      niña?», que da el título); en «Embarazadas», cambiar «¿Cuánto tiempo
      de embarazo tienes?» por «¿Cuál es tu fecha prevista de parto?» (tipo
      Fecha, «Fecha prevista de parto»).
- [ ] **CRM · probar la v0.24.0–0.26.0**: abrir un cliente, añadir fechas
      importantes, etiquetas y una nota, crear una tarea y mirar Marketing →
      Tareas y el Panel.
- [ ] **Lente Libre · revisar el formulario cargado del Typeform**
      (v0.20.0). Ya está creado y **apagado** en Ajustes → Formulario de
      reserva (dirección `/reservar/lente-libre`), con el catálogo completo,
      las fotos de cada sesión, el texto de Navidad y las preguntas del
      Typeform. Revisar:
      - Retratos ya tiene sus tres paquetes digitales ($345, $485, $685) y
        «¿Dónde quieres la sesión?» sale solo con los paquetes de 12 fotos
        (v0.21.0).
      - **Extras**: hoy Maquillaje y Milk Bath salen con todas las sesiones
        (también Navidad) y la decoración solo con Smash Cake; en el
        Typeform la decoración salía en Niños. Decir para qué sesión es cada
        uno.
      - La **etapa de entrada** (la que usaba el webhook de Make) y el
        mensaje de gracias.
      - «Vista previa» en el móvil, una reserva de prueba con tu número y,
        si todo está bien, **encenderlo** y cambiar el enlace del Typeform
        por el nuevo (o pegar el código de «Compartir» en la web).
      - Al abrir una tarjeta antigua que vino del Typeform sale «Leído en
        las notas» con el paquete: pulsar «Usar» y «Guardar».
- [ ] **Formulario · claves de Turnstile** (antispam gratis de Cloudflare):
      en Cloudflare → Turnstile → *Add widget*, dominios `app.uphotox.com`
      y `uphotox-app.vercel.app`, modo *Managed*. Pásame la *Site key* y la
      *Secret key* (o ponlas en Vercel, proyecto `uphotox-app`, como
      `NEXT_PUBLIC_TURNSTILE_SITE_KEY` y `TURNSTILE_SECRET_KEY`) y lo
      pruebo. Mientras tanto protegen el campo trampa y el límite de envíos.
- [ ] **Marca · ponerla** (v0.18.0): Ajustes → Marca. Subir el logo de
      Lente Libre (mejor PNG con fondo transparente) y elegir su color; la
      foto de portada horizontal se pone en Ajustes → Formulario de reserva
      → «Apariencia». Abrir después el formulario y una galería
      desde el móvil para verlo.
- [ ] **Formulario · ponerlo en la web de Lente Libre** (v0.19.0): en
      Ajustes → Formulario de reserva → «Compartir», «Copiar código» y
      pegarlo en un bloque de HTML de la web (si sigue en Pixieset, en un
      bloque «Embed/HTML»). Descargar el QR para el estudio. Avísame si la
      web no deja pegar código y lo miramos.
- [ ] **Typeform · borrar el token** de solo lectura cuando Lente Libre
      deje el Typeform (en Typeform → Settings → Personal tokens; también la
      línea `TYPEFORM_TOKEN` de `apps/app/.env.local`).
- [ ] **Avisar al equipo y a la otra fotógrafa** de la nueva dirección
      https://app.uphotox.com (la vieja sigue valiendo, pero la sesión es
      por dirección: en la nueva hay que entrar una vez con correo y
      contraseña). Si alguien tiene la app instalada en el móvil, puede
      instalarla de nuevo desde la nueva dirección.
- [ ] **Turnos y pagos · antes de programarlo** (`docs/plan-turnos.md`):
      pasar la tabla de tarifas real (cada oferta: cuánto cobra la
      fotógrafa y cuánto la ayudante), confirmar si la propina va mitad y
      mitad y si la semana es de lunes a domingo pagada el lunes siguiente.
- [ ] **Galerías · revisar Ajustes → Galerías** (v0.11.0): dejé Lente Libre
      con el libro 6×6 sin contraportada y el 8×8 y el 8×11 con ella, y la
      galería completa sin editar a $100. Confirmar con la dueña que el 8×8
      lleva contraportada y ajustar el texto de la oferta si quiere.
- [ ] **Libros y canvas · probar la v0.10.0** con una galería de un paquete
      con libro 8×11 (y canvas si lo tiene): mirar en «Paquete» que salgan
      leídos de la oferta, enviarla y elegir como cliente desde el móvil. En
      galerías creadas antes, pulsar «Añadir lo del paquete» (o añadirlos a
      mano) antes de enviarlas.
- [ ] **Superadmin · poner tu contraseña**: en una ventana de incógnito
      (con tu cuenta del estudio abierta, esa página te devuelve al panel),
      abre https://app.uphotox.com/forgot-password, escribe
      `osvaldo+admin@upgradixagency.com`, abre el correo (llega a tu buzón de
      siempre) y elige una contraseña. Desde entonces, entrando con ese
      correo vas directo a `/admin`.
- [ ] **Editor · revisar en Cloudflare** (Workers → `uphotox-editor` →
      *Settings* → *Build*): que *Build watch paths* sea `services/editor/*`
      y que *Preview builds* esté apagado, para que los cambios de la app no
      reconstruyan el servicio.
- [ ] **Editor · opcional**: abrir el informe
      (`D:\PROGRAMACION\uphotox\FOTOS PARA PRUEBA DE EDICON\resultados-ia\informe.html`)
      y mirar la fila «Encuadre automático» de cada foto: ¿el recorte azul de
      la IA te sirve como punto de partida?
- [ ] Galerías ya está publicada: activar «Galerías» a la fotógrafa en
      Equipo (los usuarios ya creados no lo tienen) y probar una galería real
      antes de cancelar Pixieset. Decidir antes qué hacer con la web del
      estudio, que también está en Pixieset.
- [ ] Importar el CSV real de clientes agendados (Clientes → Importar CSV).
- [ ] En Make, pegar la URL definitiva del webhook (Ajustes → Entrada de
      clientes en la app publicada; empieza por `https://uphotox-api.vercel.app`).
- [ ] Opcional: volver a autorizar la conexión MCP de Vercel eligiendo el
      equipo «Upgradix's projects» (ahora solo ve la cuenta personal; la CLI
      sí tiene acceso al equipo, así que no bloquea nada).
- [ ] Antes de vender a otros estudios: plan Pro de Vercel (el Hobby es solo
      para uso no comercial) y, si se quiere, dominio `app.uphotox.com`.
- [ ] Avisar a lis…@gmail.com de que puede crear su cuenta de cero en
      `/sign-up` (su cuenta anterior se borró el 18 oct). Para añadirla al
      equipo de Lente Libre se usará otro correo.
- [ ] Opcional: activar en Supabase la protección de contraseñas filtradas
      (único aviso del revisor de seguridad).
- [ ] Crear la etapa «Solicitud recibida» («Nueva etapa», sin aviso al
      cliente), ponerla la primera con «Ordenar etapas» y elegirla en Ajustes → Entrada de clientes
      → «Etapa de entrada» (hoy apunta a «Agendado», cuyo correo dice que la
      sesión está confirmada). Pasos de Make en el Historial, 11 oct (v0.3.0).
- [ ] Decidir copias de seguridad de la base de datos (Supabase Pro con copias
      diarias, o una copia semanal automática).
- [ ] Responder las preguntas abiertas de `docs/flujo-estudio.md` (fotos de
      cada paquete, dónde se guardan los RAW, sesiones al mes, editores
      externos).

De Galerías (por programar, en este orden):
- [ ] Probar en producción con una galería real antes de cancelar Pixieset.
- [ ] Opcional: estado de la galería en la tarjeta del tablero (chip «Esperando
      · 5/12», «Selección recibida»).

Del Editor (por programar):
- [ ] Reintento automático cuando el modelo no cambia nada (Nano Banana Pro
      en DSCF7339) o mueve el encuadre (Nano Banana 2 en DSCF6298).
- [ ] Probar las manos de ayuda y la protección de caras con más fotos
      (solo hubo un caso, DSCF6322).
- [ ] **Editor · probar la v0.6.0** con la galería de la prueba: aprobar,
      rehacer con nota la foto que salió peor, descargar a la carpeta de la
      sesión y «Sincronizar carpeta…» en Lightroom; mirar *Ajustes → Editor*.
- [ ] **Seguridad**: cambiar las claves de OpenAI y Gemini (se vieron en
      una captura) y ponerlas como *Secret* en Cloudflare y en `.env.local`.
- [ ] Motor: en paredes con molduras, junto a los decorados protegidos (el
      columpio) las molduras salen dobladas donde se juntan la pared
      original y la de la IA (DSCF6279). Y varias fotos dejan la línea de la
      junta del suelo. Mejorar el montaje y las instrucciones.
- [ ] Encuadre con los recortes reales del estudio como ejemplos (hoy usa
      sus recortes medios, sin IA): llegará con el plugin de Lightroom.
- [ ] Fase 6: plugin de Lightroom Classic (`docs/plan-editor.md`).
- [ ] **Edición completa · probar la v0.7.0**: en
      Ajustes → Editor elegir los valores por defecto; subir unas fotos con
      «Edición completa» y exigencia 1, 2 y 3, y comparar. Ojo al coste:
      exigencia 3 ronda $1,25 por foto (30 fotos ≈ $38); conviene poner un
      límite de gasto al mes.

Del superadmin (detalle en `docs/plan-superadmin.md`):
- [ ] Antes de que entre el estudio nuevo: decidir su acceso en
      `/admin` (¿Editor sí o no?, ¿tope de IA?). Al crearse, todo viene
      activado y sin tope.
- [ ] Fase 3, si hace falta: verificación en dos pasos para la cuenta
      superadmin y «entrar como el estudio».

Detectado al probar (no es de Galerías):
- [ ] Si se borra un usuario con la sesión abierta (p. ej. un miembro del
      equipo), su navegador entra en un bucle de redirecciones hasta que caduca
      la sesión (≈1 h): el proxy ve la sesión válida, la página no encuentra el
      usuario y manda a /sign-in, que a su vez devuelve a /. Se resolvió en la
      prueba borrando las cookies.
- [ ] En desarrollo, el primer tablero que se abre tras iniciar sesión (o el
      mismo tablero cargado dos veces a la vez) da un aviso de hidratación de
      React (ids distintos). No aparece al recargar y no es de este cambio.
- [ ] Al apagar «Avisar al cliente» en «Configurar etapa» y guardar, se borra
      el «Mensaje al cliente»: el cuadro queda deshabilitado y un campo
      deshabilitado no viaja en el formulario, así que se guarda vacío
      (`stage-dialog.tsx`, `disabled={!notify}`). Arreglo: usar `readOnly` o
      mandar el texto aunque esté apagado. Detectado el 15 oct; el usuario
      pidió no tocar código de momento (se le dieron textos para cada etapa).

Ideas para los siguientes módulos (detalle en `docs/flujo-estudio.md`):
Google Calendar, recordatorios por WhatsApp, plugin de Lightroom y galería de
entrega, Google Drive para los DNG de los editores, IA para preseleccionar y
editar, paquetes y pagos.

## Cómo retomar

- Arrancar la app: `npm run dev -- --filter=app` (puerto 3000).
- Cambios en la base de datos: `npm run db:new -- <nombre>`, luego
  `npm run db:push` y `npm run db:types`.
- Comprobar antes de subir: `npm run build -- --filter=app --filter=api`
  (también ejecuta las pruebas).

---

## Historial

### 29 dic 2026 · Marketing: reel del flujo completo (v12) y guiones directos

Qué se hizo (pedido: «hazme el de las reservas en línea, pero con el flujo
completo de un estudio con Uphotox, hasta la entrega, los correos y las
reseñas»):

- **v12 · De la reserva a la reseña, paso por paso** (71 s, vertical): siete
  pasos numerados (reserva, recordatorio, sesión, selección, edición, entrega y
  reseña) con las pantallas y los correos del producto y la voz del clon.
  Termina en «Comenta «agenda»». Está en `Downloads/uphotox-videos/` con su
  `.txt` (descripción, hashtags y primer comentario). **Sin programar.**
- **Guiones directos** (decisión de Osvaldo): a quién le interesa, qué hace, un
  «Ojo» y una palabra para comentar. Sin historias ni preguntas retóricas. Así
  están escritos `v8` a `v11`, por aprobar; el de mini sesiones (`v6`) se
  descartó y `v7` queda dentro de `v12`.
- **Lo que no promete:** el módulo «Entregas» no sale, porque se enciende por
  estudio (el video enseña el enlace del álbum); el cliente no recibe correo al
  reservar; el recordatorio y la reseña hay que activarlos.
- **Cómo se comprobó:** un revisor independiente miró el video y encontró que la
  galería llevaba fecha anterior a la sesión; se recapturó con fechas que
  cuadran, y se corrigieron cinco cambios de pantalla y un nombre real a la vista.
- **Dónde está:** `D:/reels/uphotox/v/v12`. Las capturas salen de un estudio de
  prueba en producción (875), con las automatizaciones apagadas; no se envió
  ningún correo.

### 29 dic 2026 · v0.46.0 · Entregas: «Espacio» en el menú

**Qué pidió Osvaldo.** Ver el almacenamiento total del estudio donde lo ponen
otras aplicaciones: abajo en el menú, junto al nombre y «Ayuda». También
encendió Entregas en algunos estudios: hoy la tienen Lente Libre, Estudio
Manolito y «Tu Estudio».

**Qué hace.** Encima de «Ayuda», una barra con lo usado y el total («8 MB de
5 GB»), en todas las pantallas y en el móvil. Al tocarla abre Entregas. Con el
80 % cambia de color y dice «Queda poco espacio»; llena, «Sin espacio para más
fotos». Se actualiza sola al subir o borrar. La ve quien puede crear entregas
y solo con el módulo encendido.

**Decisión.** Cuenta lo mismo que el tope: las fotos de las entregas. Las
galerías de selección siguen sin contar.

**De paso.**
- La portada de una entrega no enseña la fecha de una reserva que aún espera
  su depósito (`sessionDateLabel` usa `firmSessionAt`).
- `entregas` y `entrega-cliente` ya no se saltan el trabajo diario: los
  trabajos no escriben a estudios reales en las pruebas.

**Dónde está.** `SidebarStorage` (`components/storage-meter.tsx`), el menú
(`components/sidebar.tsx`), el `layout.tsx` de la app y `studioStorage`
(`lib/delivery-data.ts`, una sola lectura por pantalla). Paso nuevo en la guía
del Panel; manual de Entregas y Primeros pasos.

**Cómo se probó.** Unitarias y, en local, `entregas` 32 (sube, se llena y
vuelve a 0 en el menú), `entrega-cliente` 35, `carga` 67, `modulos` 22 y
`guias` 34. A mano, el menú en un móvil simulado, claro y oscuro.
En producción (v0.46.0): el menú en un móvil simulado y la entrega de prueba.

### 29 dic 2026 · v0.45.2 · Guías en todas las pantallas

**Qué pidió Osvaldo.** Que las pantallas sin «Guía» la tengan, como las demás.

**Qué hace.** Doce guías nuevas: Ajustes (el índice), Estudio, Marca, Agenda,
Canales, Entrada de clientes, Galerías y Editor; escribir en Marketing (vale
para envíos y automatizaciones: se saltan los pasos que no tocan), Importar
clientes, Editor y limpieza de fondos. Salen solas la primera vez, una vez por
persona. Sin guía a propósito: el buscador, la llamada y «Tu opinión».
`tours.test.ts` falla ahora si una pantalla nueva sale sin guía.

**De paso.** Ajustes → Canales decía «Campañas»; el menú se llama Marketing.

**Cómo se probó.** Prueba nueva `guias-ajustes` (ordenador y móvil: empieza
sola, todos sus pasos, caben en la ventana y se guarda), `guias`, `ajustes`,
`campanas` y las unitarias.


### 29 dic 2026 · v0.45.1 · Agenda: elegir quién hace la sesión

**Qué pidió Osvaldo.** Al meter algo a mano en la agenda, poder escoger con
qué fotógrafa es. El campo existía, pero se llamaba «Responsable», estaba al
final del formulario y no salía con una sola persona en el equipo.

**Qué hace ahora.** «¿Quién hace la sesión?» va debajo del cliente, con un
botón por persona (primero quien tiene rol de fotógrafo) y «Sin asignar». Si
a esa hora ya tiene una sesión, un bloqueo o un evento, sale «Ocupada» y se
dice cuál; avisa también si el estudio está bloqueado. **Avisa, no impide.**
Si la agenda está filtrada por alguien, viene elegida esa persona. El nombre
sale en cada cita (mes, semana y día; en la lista ya salía). Con una sola
persona, explica que las demás se añaden en Equipo. En la tarjeta,
«Responsable» pasa a «Quién la hace».

**De paso (lo vio Osvaldo).** Marketing → Envíos no tenía «Guía»: ya la tiene
(`envios` en `lib/tours.ts`). Siguen sin guía los apartados de Ajustes
menos Pagos y Formulario, el editor de campañas, Importar clientes y el
Editor.

**Dónde está.** `agenda/components/who-picker.tsx`, `teamClashes`
(`app/actions/calendar.ts`), `clashesAt` y `byPhotographer`
(`lib/calendar.ts`).

**Cómo se probó.** Prueba nueva `agenda-fotografa`, `agenda`, `tableros`,
`equipo` y `campanas` en el navegador, y las unitarias.


### 28 dic 2026 · v0.45.0 · Pagos, fase 5c: depósito al reservar en dos pasos

**La decisión (Osvaldo).** El plan ponía el pago dentro del formulario. Osvaldo
vio que eso frena a la gente: quien no quiere pagar en ese momento se va sin
dejar sus datos. Así que son **dos pasos**: primero la **prereserva** (cliente,
tarjeta y fecha apartada) y después el depósito. Configurable y apagado por
defecto; la fecha se guarda 24 horas.

**Qué hace.**
- **Formulario**: igual que siempre; avisa de que «Ahora no pagas nada». Al
  enviar, «¡Ya tenemos tu solicitud!» con el depósito: «Pagar el depósito» o
  más tarde, desde el correo (sin correo, el enlace sale en la pantalla).
- **Al pagar** (o al apuntar un Zelle) la reserva queda firme; correos
  «Tu reserva está confirmada» y «Pago recibido».
- **Si vence el plazo**, la hora queda libre sin que corra ninguna tarea; la
  tarjeta se queda. Si paga tarde: recupera su hora si sigue libre; si no,
  elige otra en `/pagar` antes de pagar.
- **Tarjeta**: aviso con «Confirmar sin depósito» y «Darle 24 horas más»;
  poner otra fecha a una vencida la confirma.
- **Ajustes → Formulario**: interruptor, horas (2/24/48/72), recordatorio y
  política de cancelación. **Marketing**: disparador «Prereserva sin pagar».

**Decisiones técnicas.**
- Una sola columna: `cards.hold_until` (null = firme). Agenda, huecos libres,
  iCal, estado del cliente y recordatorios de sesión no cuentan una
  prereserva vencida.
- La hora se vuelve a guardar al abrir el pago (35 min; la página de Stripe
  dura 31), con el mismo candado que las reservas: nadie paga una hora que
  ya es de otro.
- El recordatorio sale en el cron de las 14:00 UTC: Vercel Hobby solo deja
  tareas diarias. Con 2 horas casi nunca llega; Ajustes lo dice.
- Con «Solicitud» no se pide: la fecha aún no está acordada.
- De paso: el recibo de Stripe va siempre al correo del cliente
  (`receipt_email`), y un enlace de pago de una tarjeta borrada ya no cobra.

**Dónde está.** Migración `20261228200000_booking_deposit.sql` (aplicada),
`lib/booking-deposit.ts`, `lib/payment-requests.ts`, `lib/payment-notify.tsx`,
`app/actions/booking.ts` y `pay.ts`, `date-step.tsx`, `hold-notice.tsx`.

**Cómo se probó.** Pruebas nuevas `deposito` (21) y `deposito-plazos` (14) con
el Stripe falso, 539 unitarias, y de nuevo `reserva`, `reserva-fecha`,
`campanas`, `cobros`, `compartir`, `agenda`, `crm`, `tableros`, `ajustes`,
`preguntas-por-paquete`, `tipos-de-sesion` y `entrega-cliente`. Sin probar: un
pago real en la cuenta de un estudio.


### 28 dic 2026 · v0.44.1 · Elegir un cliente que ya existe en la Agenda y en los tableros

**Qué pasaba** (lo vio Osvaldo). «Nueva» en la Agenda y «Añadir cliente» en
los tableros pedían siempre los datos y creaban otro cliente, aunque ya
estuviera en Clientes: lo duplicaban.

**Qué hace ahora.** El campo del cliente (`components/client-field.tsx`)
busca mientras se escribe, por nombre (sin importar tildes), teléfono (como
esté escrito) o correo: se elige uno o se sigue escribiendo para crearlo.
`createCard` acepta `clientId` (lo comprueba RLS) y, si la tarjeta falla,
solo borra el cliente que acababa de crear. Reglas en `lib/client-search.ts`.

**De paso.** Osvaldo preguntó si la fecha elegida en el formulario sale en la
Agenda: sí. `reserva-fecha` lo comprueba ahora de punta a punta (la reserva a
su hora; la propuesta, con borde discontinuo).

**Cómo se probó.** `agenda`, `reserva-fecha`, `tableros` y
`telefono-cliente` en el navegador, y `client-search.test.ts`.


### 28 dic 2026 · Las pruebas ya no marcan correos de estudios reales

**Qué pasó.** El 27 dic, la prueba `campanas` lanzó en el PC el trabajo diario
con el Resend falso. Como la base de datos es la de verdad, el consejo «¿lo
dejamos listo juntos?» quedó marcado como enviado a Clau y a Estudio Manolito
sin haberles llegado, y no se habría repetido.

**Qué se hizo.**
- Con el Resend falso (`RESEND_BASE_URL`, solo lo pone `servidor.mjs`), los
  trabajos diarios solo escriben a los estudios de las pruebas (dueño
  `…@resend.dev`): consejos, avisos de fin de prueba, campañas y
  recordatorios de entregas. Regla en `apps/app/lib/daily-reach.ts` (con
  test). En producción no cambia nada.
- `campanas` comprueba que ningún estudio real cambia de estado.
- Quitadas las dos marcas falsas (con permiso de Osvaldo).

**Correos a estudios desde Gmail.** Los 7 del 28 dic salieron con un enlace
largo de `google.com/url` en la firma: el conector de Gmail cambia cualquier
dominio suelto del texto. Se envían solo con `htmlBody` y
`uphotox<span>.com</span>`, que llega como «uphotox.com». La tanda del 29 ya
va así.

### 28 dic 2026 · v0.44.0 · Entregas: cinco temas y portada en la página del cliente

**Qué hace.**
- La página `/e/<código>` se abre con una **portada** (foto grande, nombre de
  la tarjeta, fecha de la sesión y «Ver mis fotos») y sigue con las fotos, en
  uno de **cinco temas**: Marfil (el de partida), Rosa empolvado, Salvia,
  Cielo y Noche. Cada uno tiene su portada, su letra y su cuadrícula; las
  fotos nunca se recortan en la cuadrícula. También lo llevan «Guardar en mis
  fotos», la foto en grande y la página de un enlace cerrado.
- **Ajustes → Entregas**: el tema de todas, con un ejemplo de cada uno.
- **En la entrega**, «Tema y portada»: la foto, la parte que siempre se ve y
  un tema distinto si se quiere, con la vista previa de ordenador y móvil.

**Decisiones.**
- Colores fijos por tema (Osvaldo): el logo sale, el color de marca no.
- Elegir en una entrega el tema del estudio la deja «sin tema propio»: si
  después se cambia en Ajustes, lo sigue.
- `deliveries.cover_photo_id` no tiene clave foránea a propósito: una segunda
  relación entre las dos tablas haría ambiguas las consultas que ya usa la app
  publicada. Lo comprueba el servidor; si la foto se quita, vale la primera, y
  si se sube corregida con el mismo nombre sigue siendo la portada.
- En «Noche» el logo va sobre una placa clara: casi todos son oscuros.
- Los ejemplos de Ajustes (`public/entregas/`) son fotos hechas con IA, sin
  clientes reales.

**Dónde.** Migración `20261228180000_delivery_themes.sql` (ya aplicada, solo
añade), `lib/delivery-themes.ts`, `components/delivery.css`,
`delivery-cover.tsx`, `delivery-preview.tsx`, `delivery-theme-picker.tsx`,
`delivery-fonts.ts` (las letras las sirve la app, nada de Google en la
página), `entregas/[deliveryId]/components/delivery-look.tsx`.

**Cómo se probó.** 522 tests unitarios (contraste de los cinco temas incluido),
tipos, Biome y build. En el navegador, en local: `entrega-temas` (nueva, 63
comprobaciones: cada tema en móvil y ordenador, nombre larguísimo, logo,
portada corregida y quitada), `entrega-cliente` 35, `entrega-descargas` 19,
`entregas` 27, `carga` 67, `modulos` 22, `guias` 32, `ajustes` 23, `marca` 68
y `galeria` 12. **En producción**: `entrega-temas` 63 y `entregas` 27, y la
entrega de prueba (las 36 fotos en el ZIP, idénticas, y en 4 grupos en un
iPhone simulado). `entrega-cliente` no se pasó allí porque manda correos.

**De paso.** Las pruebas del navegador elegían al azar el puerto de Chrome y,
corriendo varias a la vez, una podía acabar manejando el Chrome de otra (dio
fallos falsos en `entrega-cliente`). Ahora Chrome toma un puerto libre
(`lib/entorno.mjs`). Las tres pruebas de Entregas usan ya `tempDir`.

### 28 dic 2026 · Entrega de prueba para teléfonos reales en «Tu Estudio»

- El módulo Entregas está encendido solo en el estudio demo «Tu Estudio»
  (629), con la tarjeta «Prueba de entrega en el móvil» (1727, sin cliente:
  no sale ningún correo) y la entrega 37: 36 fotos numeradas de unos 10 MB
  (366 MB), abierta hasta el 27 de enero.
- **Comprobado en producción** con un iPhone simulado: las 36 fotos en 4
  grupos (10, 10, 9 y 7), a tamaño completo; el ZIP trae las 36 idénticas.
  Falta la prueba en teléfonos de verdad.
- **Al terminar:** borrar la tarjeta y apagar el módulo en ese estudio.
- **Idea de Osvaldo:** temas para la página del cliente (tonos
  pastel, letras elegantes) y una portada que se elige.
  Muestra de cinco temas en ordenador y móvil (Marfil, Rosa empolvado, Salvia,
  Cielo y Noche):
  https://claude.ai/artifact/RxCCifBo2oqx5r7iPAgFcU (privada). Elegidos los
  cinco, con colores fijos (entrada siguiente).

### 28 dic 2026 · Pruebas del navegador: ya no dejan perfiles de Chrome en la carpeta temporal

**Qué hace.** Cada Chrome de las pruebas abre su perfil en la carpeta
temporal del sistema (decenas de MB cada uno) y se quedaban ahí: había 70.
Ahora `lib/entorno.mjs` tiene `tempDir(nombre)` (carpeta `uphotox-<nombre>-XXXXXX`
que se borra al terminar la prueba); el perfil se borra al cerrar Chrome y lo
que siga abierto al salir (fin, error o Ctrl+C). Al empezar una prueba se
barren las carpetas de esas formas con más de 2 horas (de ejecuciones
cortadas de golpe), sin tocar las de una prueba que corra a la vez.
`compartir` usa `tempDir` para sus descargas.

**Cómo se probó.** `compartir` 30, `tableros` 38, `entrega-cliente` 35 y
`cobros` 47, bien; de 70 carpetas temporales quedan 0. Ojo: `entrega-cliente`
necesita el puerto 3000 (el CORS de R2 solo admite `localhost:3000`).


### 28 dic 2026 · v0.43.0 · Entregas, fase 3: descargar todas las fotos

Qué se hizo (módulo todavía apagado para todos):
- **«Descargar todas»** en la página del cliente: un ZIP con los originales y
  sus nombres. Si pesan más de 2 GB, sale en partes.
- **«Guardar en mis fotos»** en el móvil, porque un ZIP acaba en Archivos y no
  en la galería: grupos de 15 fotos o 100 MB. En iPhone y iPad con el menú de
  compartir; en Android como descargas.
- **Servicio nuevo en Cloudflare** `services/entregas` (Worker, 8 KB, sin
  contenedor): arma el ZIP mientras lo envía y no guarda nada. En cada descarga
  pregunta a la app (`/api/entregas/zip/<código>/<parte>`, con
  `ENTREGAS_TOKEN`) qué lleva. Enseña el progreso, se reanuda si se corta, y si
  una foto no cuadra falla en vez de entregar un ZIP roto.
- **Sin `ENTREGAS_URL` y `ENTREGAS_TOKEN`** el botón del ZIP no sale; lo demás
  funciona.
- **Manual**: tema nuevo «Entregas», y «Correos» al día. Preguntas sugeridas
  del asistente.
- **Sin cambios en la base de datos.**
- **Comprobado:** prueba nueva `entrega-descargas` (ordenador, iPhone y Android
  simulados), `npm test` del servicio y un ZIP de 2 GB verificado foto a foto.
- La prueba `asistente` tenía el número de temas del manual escrito a mano y
  fallaba desde que entró «Cobros»; ahora cuenta los archivos.
- **Servicio desplegado el 28 dic** en Cloudflare
  (https://uphotox-entregas.osvaldo-ac2.workers.dev, conectado a `main`, solo
  `services/entregas/*`) con su secreto, y `ENTREGAS_URL` / `ENTREGAS_TOKEN` en
  Vercel (producción). Probado de verdad con un estudio temporal ya borrado:
  8 fotos y 24 MB idénticas byte a byte, reanudar a mitad, y una entrega
  caducada deja de bajarse al momento.
- **Falta antes de encenderlo:** probar en un iPhone y un Android de verdad.

### 27 dic 2026 · v0.42.0 · Pagos, fase 5b: pedir y apuntar pagos desde la tarjeta

**Qué hace.** Con el módulo Pagos encendido (sigue apagado para todos), la
tarjeta tiene un bloque **Pagos** con el total (paquete + extras a los precios
de hoy), lo pagado y lo que falta, y cada pago con su estado:
- **«Pedir un pago»**: el depósito (de Ajustes → Pagos), el resto (lo que
  falta menos lo ya pedido) u otra cantidad, con el texto que verá el
  cliente. Crea un enlace `/pagar/<código>` que se manda con «Enviar por
  WhatsApp» (mensaje ya escrito al número del cliente), «Enviar por correo»
  (plantilla `payment-request`, con la marca del estudio) o «Copiar enlace».
  «Cancelar» lo deja sin efecto y cierra su página de Stripe.
- **La página del cliente** (`/pagar/<código>`, sin cuenta): logo y color del
  estudio, qué paga y cuánto, «Pagar» → página de Stripe Checkout **en la
  cuenta del estudio** (cobro directo; recibo de Stripe con el nombre del
  estudio). Al volver ve «¡Gracias! Tu pago está hecho».
- **«Apuntar un pago»** de fuera: cantidad, cómo (las formas del estudio),
  si es depósito, resto u otro, y el día. «Quitar» si fue un error.
- **Tablero**: «Sin pagar», «Falta $245», «Pagado» o «En disputa».
- **Ficha del cliente**: lo pagado en todas sus sesiones y la lista.
- **Correo «Pago recibido»** a la dueña y a la responsable de la tarjeta.
- **Ajustes → Pagos**: depósito sin, fijo o porcentaje (sobre paquete y
  extras, redondeado a dólares, nunca más que el total) y por tipo de sesión;
  interruptor «Pagos fuera de Uphotox» con su lista de formas de pago.
- El permiso `payments.manage` se llama «Pedir pagos, devolverlos y
  responder disputas».

**Decisiones.**
- Las cantidades del depósito y del resto se calculan en el servidor; del
  navegador solo se acepta «Otra cantidad».
- Los pagos de Stripe solo los escribe el servidor; por la base de datos
  (RLS) el equipo solo puede escribir pagos `offline`.
- Una sola página de Stripe abierta por pago: se reutiliza si le quedan más
  de 5 minutos; si no, se cierra antes de crear otra, para que nunca entren
  dos pagos del mismo enlace.
- Se da por pagado con el aviso de Stripe (webhook de Connect, con su propio
  secreto y una tabla `stripe_events` para no aplicarlo dos veces) **o** al
  volver de Stripe (la página lee la sesión), lo que llegue antes.
- El historial de la tarjeta dice «pidió un pago», «el cliente pagó» o «pago
  devuelto», **sin cantidades**: el dinero solo lo ve quien tiene
  `payments.view`.
- Basta con que el estudio tenga cuenta de Stripe para que salga «Pedir un
  pago»; si Stripe aún no le deja cobrar, al pedir se vuelve a leer la
  cuenta y lo dice.

**Dónde está.**
- Migración `20261227220000_payment_requests.sql` (aplicada): tabla
  `payments`, `stripe_events`, columnas de depósito y pagos de fuera en
  `studios` y `session_types`, tipos nuevos del historial.
- Reglas puras en `lib/payments.ts` (`depositFor`, `cardBalance`,
  `paymentBadge`, `requestOptions`…; `__tests__/payment-requests.test.ts`).
- Servidor: `lib/payment-requests.ts` (cuenta de la tarjeta, página de
  Stripe, aplicar pagos, devoluciones y disputas), `lib/payment-notify.tsx`,
  `app/actions/payment-requests.ts`, `app/actions/pay.ts`,
  `app/api/stripe/connect-webhook/route.ts`.
- Pantallas: `tableros/[boardId]/components/card-payments.tsx`,
  `components/payment-chips.tsx`, `app/pagar/[token]`,
  `clientes/[clientId]/components/client-payments.tsx`,
  `ajustes/pagos/payment-rules.tsx`.
- Manual «Cobros», guía de la tarjeta, preguntas de «Ayuda», mapa de
  funciones, registro de videos y `docs/plan-pagos.md` («Para cobrar de
  verdad»).

**Cómo se probó.**
- Pruebas unitarias: 505 bien; `tsc` limpio; Biome en los archivos tocados.
- Prueba nueva del navegador `cobros` (47 comprobaciones) con un **Stripe
  falso** en `servidor.mjs` (`lib/stripe-falso.mjs`): contesta por las
  cuentas `acct_pruebas…`, tiene su página de pago y firma el aviso de
  Connect; todo lo demás lo pasa al sandbox de Stripe de verdad. Recorre:
  módulo apagado, totales, Ajustes, pedir el depósito, WhatsApp y correo,
  pagar (con aviso y sin aviso), «Otra cantidad», el resto, cancelar,
  apuntar un Zelle, devolución, evento de otra cuenta, sin firma, ficha del
  cliente, quitar, permisos, otro estudio y la API.
- También bien: `pagos` (27, contra el sandbox real a través del proxy),
  `suscripcion` 27, `tableros` 38, `crm` 33, `ajustes` 23, `modulos` 22,
  `equipo` 25, `guias` 32, `carga` 67.

### 27 dic 2026 · v0.41.0 · Entregas, fase 2: el cliente ve y descarga sus fotos

Qué se hizo (módulo todavía apagado para todos):
- **Página del cliente `/e/<código>`**, sin cuenta y con la marca del estudio:
  las fotos, cada una con su botón de descarga, la foto en grande y
  «Disponibles hasta el…». Se baja el original intacto y con su nombre.
- **«Enviar al cliente»** en `/entregas/<id>`: abre el enlace los días de
  Ajustes → Entregas, manda «Tus fotos están listas» y pasa la tarjeta a
  «Entregadas». También copiar enlace, WhatsApp, enviar de nuevo y «Alargar el
  plazo» (sin correo).
- **El estudio ve** si el cliente la abrió y si empezó a descargar (sus propias
  visitas no cuentan), en la entrega, en la tarjeta y en su historial. La lista
  tiene buscador y filtros: sin enviar, enviadas, sin descargar, caducan
  pronto y caducadas.
- **Recordatorio** cuando quedan 7 días y no ha descargado nada: una vez, en el
  trabajo diario de las 14:00 UTC.
- **Caducidad:** al llegar la fecha se cierra el enlace; 7 días después el
  trabajo diario borra las fotos de R2 y dejan de contar como espacio.
- **Los correos de etapa** llevan el enlace de la entrega en vez del «Álbum de
  entrega» mientras esté abierta.
- **Guías de primera vez** de Entregas y de cada entrega.
- **Base de datos:** `20261227210000_delivery_client.sql`, ya aplicada; solo
  añade. La etapa «Entregadas» de cada tablero queda marcada como destino.
- **Plazos de un año** se escriben con su año («27 dic 2027»), para que no
  parezcan de hoy.
- **Decidido:** el tema del manual va con la fase 3, porque el manual es
  público y el módulo no se enciende antes.
- **Trabajo en paralelo:** hecho en su propia carpeta (`wt-entregas`, rama
  `feat/entregas-fase-2`) mientras otra sesión hacía Pagos en la suya.
- **Arreglado de la fase 1:** `pruebas/entregas.mjs` usaba una función que solo
  existía en un cambio sin guardar de otra sesión.
- **Comprobado:** prueba nueva `entrega-cliente` (35 comprobaciones: enviar,
  ver y descargar en el móvil el original byte a byte, filtros, plazo, enlace
  caducado, módulo apagado y borrado en R2), más `entregas`, `guias`,
  `galeria`, `tableros`, `modulos` y `carga`; pruebas de código, `tsc` y build.
  El recordatorio de los 7 días se prueba en el código y no con el trabajo
  diario, que también actúa sobre los estudios reales.

### 27 dic 2026 · v0.40.1 · Fondo blanco en el selector de horas de la llamada

**Pedido:** en `/llamada` los botones de días y horas no tenían fondo y se
perdían sobre la cuadrícula de la página. **Hecho:** el selector va dentro
de un panel blanco y los botones tienen fondo propio (`bg-background`);
igual en las opciones de los carteles (`components/panel-notice.tsx`) y en
las notas de `/opinion`. **Comprobado:** prueba del navegador
`acompanamiento` en local y captura revisada.

### 27 dic 2026 · v0.40.0 · Pagos, fase 5a: activar los cobros dentro de Uphotox

**Qué hace.** El módulo nuevo **Pagos** (`payments`) viene **apagado para todos**;
el superadmin lo enciende por estudio. Con él encendido, la dueña tiene dos
pantallas:
- **Ajustes → Pagos**:
  - la tarjeta «Antes de empezar», con lo que hay que tener a mano: tipo de
    negocio, SSN o ITIN (o EIN), fecha de nacimiento y dirección, banco,
    móvil y licencia por si acaso;
  - las cuatro tarjetas del alta (negocio, tú, banco, aceptar), que se marcan
    solas según lo que Stripe aún pide;
  - el estado: sin activar, te falta terminar, Stripe revisando o listo;
  - «Activar cobros», que abre el alta de Stripe **dentro de la página**.
- **Pagos** (menú), en pestañas:
  - Saldo, con las transferencias al banco y el pago instantáneo;
  - Cobros, con la opción de devolverlos;
  - Disputas;
  - Documentos (el 1099).

Lo que ve el equipo:
- con `payments.view`, solo Cobros y Disputas;
- para devolver un cobro y responder disputas hace falta `payments.manage`;
- el saldo, el banco y los documentos son solo de la dueña.

Todavía no se cobra a los clientes: eso es la fase 5b.

**Cómo está hecho:**
- **Cuenta de Stripe v2 por estudio** con `dashboard: "none"` y
  `fees_collector` y `losses_collector` de Stripe. Stripe pide los datos de
  identidad y Uphotox no puede escribir el SSN ni el banco.
- **Al crearla se rellenan**: el MCC 7221 (fotografía), el teléfono (el
  WhatsApp del estudio), la web (el formulario de reserva) y `es-419`.
  Stripe deja de preguntarlos.
- **Las piezas de Stripe** (`@stripe/connect-js` y
  `@stripe/react-connect-js`) se abren con una **Account Session v1 sobre la
  cuenta v2**: funciona sin la vista previa.
- **`studios.stripe_account_id` y `payments_status`** solo los escribe el
  servidor. Se leen de Stripe al abrir las pantallas y al cerrar el alta.
- **Migración `20261227200000_payments.sql`**, que solo añade cosas:
  - el módulo en `studios_modules_check`;
  - los permisos en `studio_members_permissions_check`;
  - la línea en `has_permission`;
  - las columnas nuevas.
- **Las dos pantallas**:
  - llevan las direcciones de Stripe en la CSP (`stripeConnect` en
    `lib/csp.ts`);
  - van sin COEP ni COOP (`proxy.ts`), porque los iframes y la ventana de
    verificación de Stripe no funcionan con ellas.
- **Archivos:**
  - `lib/payments.ts` (reglas, con pruebas);
  - `lib/stripe-connect.ts`;
  - `app/actions/payments.ts`;
  - `components/stripe-connect.tsx`;
  - `ajustes/pagos/`, `pagos/`.
- **Ayuda:**
  - guías nuevas «Pagos» y «Ajustes · Pagos» (`SectionShell` acepta
    `tour`);
  - tema del manual `cobros.md`;
  - Pagos en el asistente (enlaces y preguntas sugeridas).

**Cómo se trabajó.** En una copia aparte del repositorio (`../wt-pagos`,
rama `feat/pagos-5a`, con su propio `npm ci`), porque la sesión de Entregas
tocaba los mismos archivos. Se acordó con ella que Pagos publica antes
(v0.40.0) y Entregas toma la siguiente.

**Comprobado:**
- prueba nueva del navegador `pagos.mjs`: 27 comprobaciones contra el
  sandbox. Crea una cuenta de Stripe de verdad (de prueba), comprueba su
  configuración, que se abre el alta dentro de la página, las pestañas según
  el permiso, que ni la dueña puede escribir el id de la cuenta, las
  cabeceras y la CSP, y al final cierra la cuenta;
- `carga.mjs` con la fila de Pagos;
- pruebas de código: `payments.test.ts`, la CSP y los módulos del panel de
  plataforma (462 en total);
- `tsc` sin errores.

**Antes de encenderlo a un estudio real** (tareas para producción):
1. Poner `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (la `pk_live` de UPHOTOX) en
   Vercel.
2. Dar a la clave restringida `rk_live` los permisos de Connect (cuentas,
   Account Sessions) y de Checkout en cuentas conectadas.
3. Hacer «confirmar la integración» de Connect en el panel de Stripe.
### 27 dic 2026 · v0.39.1 · Horas de la llamada más claras

**Pedido:** «en el panel para agendar la llamada salen las horas muy raro».
En producción `/llamada` enseñaba 10 días × 14 horas seguidas, en formato
de 24 horas («16:30») y la zona como «AMERICA/NEW YORK».

**Hecho:** primero los días (botones «lun 28», «mar 29»…, hasta 10 con
horas libres), después las horas de ese día en «Mañana» y «Tarde» con reloj
de 12 horas («4:30 p. m.»); la zona con el nombre de Ajustes; el botón dice
«Agendar · lun 28 · 10:30 a. m.». `callWhen` (correos y página) también en
12 horas. Reglas en `apps/app/lib/setup-call.ts` (`slotDays`, `callClock`,
`zoneLabel`, probadas en `__tests__/tips.test.ts`); pantalla en
`app/(authenticated)/llamada/`.

**Comprobado:** pruebas unitarias; prueba del navegador `acompanamiento` en
local (reserva y cancela con el selector nuevo) y captura revisada; la
página real se miró antes en producción con un estudio temporal.

### 27 dic 2026 · Marketing: reel de Lightroom (v5) y nombres de los videos

Qué se hizo (pedido: «haz el video de Lightroom y empieza a ponerles nombres a
los videos y a ponerle metadatos con la descripción y el primer comentario»):
- **v5 · Encuentra en Lightroom las fotos que eligió tu cliente** (30,4 s):
  copiar la lista en Uphotox, Biblioteca, tecla `\`, Texto · Nombre de
  archivo · Contiene, pegar. La ventana de Lightroom es un dibujo nuestro. De
  la captura de Uphotox se quitaron la fecha y los botones que no hacen falta.
- **Nombres:** los reels se entregan en `Downloads/uphotox-videos/` como
  `<fecha de publicación> <nombre>.mp4`, con título, descripción, palabras
  clave y primer comentario dentro del archivo, y un `.txt` igual. Lo hace
  `D:/reels/uphotox/v/_r/publicar.py`. Se quitaron las copias con el nombre
  viejo (los originales siguen en `D:/reels/uphotox/v/`).
- **Ojo:** TikTok no lee esos metadatos ni deja programar el primer
  comentario: se pone a mano al salir cada video.
- **Comprobado:** control técnico sin errores, revisión independiente (apto;
  sus cuatro mejoras se aplicaron después, sin otra revisión), volumen a −14
  LUFS y metadatos leídos de vuelta. Los pasos coinciden con el manual de
  Uphotox, pero no se probaron dentro de Lightroom. Sin programar.

### 27 dic 2026 · v0.39.0 · Carteles en el Panel para pedir ideas

**Pedido:** carteles que salgan de vez en cuando en el Panel de los estudios
para recoger feedback: «¿echas de menos alguna función?», que la escriban,
la marquen o la pongan ahí.

**Hecho:**
- **Superadmin → Carteles** (`/admin/carteles`): tres tipos, encuesta
  (opciones para marcar, una o varias, y «Otra» para escribir), idea libre
  (un cuadro) y enlace (botón a una pantalla de Uphotox). A quién le sale
  (todos, los que prueban, los que pagan; solo la dueña o todo el equipo;
  todos los estudios o algunos), fechas opcionales y «vuelve a salir a los
  N días». Vista previa tal cual sale en el Panel; en cada cartel, recuento
  por opción con barras y lo que escribieron; encender/apagar desde la
  lista; borrar.
- **En el Panel** sale uno a la vez, el más nuevo que le toque a cada
  persona, debajo de «Primeros pasos». «Ahora no» lo esconde esos días; una
  encuesta contestada ya no vuelve; una idea libre vuelve pasado ese tiempo,
  por si tienen otra. Las respuestas con texto te llegan por correo (con
  copia, las mismas direcciones que las llamadas) y si contestas, le llega a
  quien la escribió.
- Dos carteles encendidos de inicio: «¿Qué te gustaría que Uphotox hiciera
  por ti?» (cobrar depósitos, WhatsApp automático, contratos con firma,
  galería de entrega, Google Calendar en los dos sentidos, edición con IA, y
  «Otra») y «¿Echas de menos algo en Uphotox?».

**Decisiones:** dentro del Panel (no en todas las pantallas) y uno a la vez
para no cansar; también le sale a Lente Libre y al equipo de cada estudio.

**Dónde:** migración `20261227170059_platform_notices.sql`;
`apps/app/lib/notices.ts` (reglas, probadas en `__tests__/notices.test.ts`),
`lib/notices-data.tsx`, `app/actions/notices.ts`,
`components/panel-notice.tsx`, `app/admin/carteles/`.

**Comprobado:** pruebas unitarias; prueba del navegador nueva `carteles`
(crear limitada a un estudio temporal, contestar en el Panel, correo,
«Ahora no», el siguiente cartel, resultados, apagar y borrar) y de nuevo
`guias`, `acompanamiento`, `anuncios` y `modulos`, en local.

### 27 dic 2026 · Entregas, fase 1: subir las fotos finales (en la v0.39.0, módulo apagado)

Qué se hizo (pedido: «un módulo donde los estudios puedan entregar las fotos
aquí mismo», con almacenamiento que crezca según haga falta):
- **Decidido:** seguir con Cloudflare R2 (se paga por lo guardado y las
  descargas son gratis), solo fotos, 90 días por defecto (30, 90 o 365), 100 GB
  incluidos, +100 GB por $5 al mes y 5 GB en la prueba. Comparativa, costes y
  fases en `docs/plan-entrega.md`.
- **Módulo `deliveries` («Entregas»), apagado para todos**, también para los
  estudios nuevos, hasta que el cliente pueda descargar (fases 2 y 3).
- **Bloque «Entrega» en la tarjeta** → «Preparar entrega» → `/entregas/<id>`:
  se arrastran los JPG finales (hasta 80 MB) y se guardan **sin comprimir**.
  La misma foto se salta; una corregida con el mismo nombre sustituye a la
  anterior cuando ha llegado completa.
- **Tope de espacio** que manda el servidor (`register_delivery_photos`, un
  bloqueo por estudio): los miembros no pueden escribir el tamaño de las fotos
  ni darse gigas. Barra de espacio en `/entregas`, en la entrega y en
  Ajustes → Entregas, donde también se eligen los días.
- **Trabajo diario:** borra las subidas de entregas que no terminaron.
- **Base de datos:** `20261227165720_deliveries.sql`, ya aplicada; solo añade.
  Quien tenía permisos de galerías tiene ahora los de entregas.
- **Comprobado:** la migración entera en una transacción deshecha antes de
  aplicarla (permisos, tope, otro estudio, borrados), pruebas unitarias y
  `pruebas/entregas.mjs` con archivos reales en R2.
- **Falta:** guía de primera vez y tema del manual (van con la fase 2: el
  manual es público y todavía no se puede prometer).

### 27 dic 2026 · Marketing: tres reels nuevos (v2, v3 y v4)

Qué se hizo (pedido: «apruebo los tres guiones con el mismo estilo del reel
anterior»):
- **v2 · Pega tu lista de precios** (31,6 s), **v3 · Tipos de clientes**
  (30,8 s) y **v4 · Así elige sus fotos tu cliente** (32,4 s): voz del clon,
  capturas reales de estudios de demostración (ya borrados) y fotos de bebé
  hechas con IA, siempre dentro del teléfono.
- **Dónde están:** `Downloads/uphotox-videos/uphotox-v2|v3|v4-reel.mp4`, cada
  uno con su `.txt` para publicar. Proyectos en `D:/reels/uphotox/v/`, con un
  constructor común en `v/_r/`.
- **Decisiones:** Lente Libre Photography y Memories by Lisi aceptaron que se
  use su nombre; sale al final de v2 y v4, no en v3 (es de humor sobre
  clientes). No se compran seguidores.
- **Comprobado:** control técnico sin errores, revisión independiente antes y
  después de generar los videos, y volumen a −14 LUFS. La voz no se ha
  escuchado de principio a fin: Osvaldo los vio y los aprobó.
- **Programados en TikTok** (@uphotox.app, conectado a HeyGen), 7 p. m. de
  Miami: v4 el 29 dic, v3 el 4 ene y v2 el 11 ene. Públicos, con
  comentarios, duetos y Stitch, marcados como «Tu marca» y contenido con IA.
  Se ven y se cancelan desde HeyGen. Descripciones nuevas para TikTok, con las
  palabras que busca un fotógrafo en la primera línea y 5 hashtags.
- **Fallo de la app encontrado, sin arreglar:** el botón «Añadir…» de «Crear
  con IA» se corta en el teléfono (en «Pendientes»).

### 27 dic 2026 · v0.37.1 · Burbuja de ayuda («si necesitas ayuda, aquí estoy»)

Qué se hizo (pedido: «algo como recuerda que si necesitas ayuda aquí estoy,
con un iconito bonito»):
- **Burbuja flotante** abajo a la derecha en todas las pantallas de la app
  (`components/help-bubble.tsx`): un bocadillo cian con un destello que abre
  el mismo chat de «Ayuda» (el del menú lateral sigue). Se esconde mientras
  el chat está abierto.
- **Globito de recuerdo**, sin IA (0 tokens): a los 25 segundos en una
  pantalla, como mucho una vez cada 3 días y nunca en los 3 días después de
  usar «Ayuda», ni durante una guía, ni en un navegador automático. El texto
  depende de la pantalla («¿Dudas con tu formulario de reserva?
  Pregúntame», «¿Quieres que tus clientes elijan hora solos?…») y en el
  resto rota entre frases generales («Recuerda: si necesitas ayuda, aquí
  estoy»). Botón «Preguntar» y ×; se esconde solo a los 15 segundos. Reglas
  en `lib/help-nudge.ts` (probadas); fechas en localStorage
  `uphotox:ayuda-globito` y `uphotox:ayuda-abierta`.
- Propuesta de la fase 2 del asistente (avisos por reglas sin IA, preguntas
  más baratas mandando solo los temas del manual que tocan, leer datos y
  hacer cosas con confirmación) en `docs/plan-asistente.md`, con las
  decisiones que faltan del usuario.

Versión 0.37.1 (no 0.38.0) porque la sesión del superadmin tiene preparada
la 0.38.0 (acompañamiento) sin publicar; este commit lleva solo lo de la
burbuja.

Cómo se comprobó: pruebas unitarias `help-nudge.test.ts`, `assistant.test.ts`
y `tours.test.ts`; tipos y Biome; prueba del navegador `asistente` (39
comprobaciones, 4 nuevas: la burbuja, el globito de la pantalla, «Preguntar»
abre el chat y lo aplaza) contra el servidor de pruebas.

### 27 dic 2026 · Cobros: versión ligera, todo dentro de Uphotox

**Decisión de Osvaldo.** Que el estudio haga lo mínimo y no entre nunca en
Stripe.
- Cada estudio sigue necesitando su cuenta de Stripe, porque la ley de
  EE. UU. obliga a verificar a quien cobra con tarjeta. Pero solo hace un
  alta de ~5 min dentro de Uphotox, una vez, y no crea contraseña de Stripe.
- Saldo, transferencias al banco (automáticas cada día, o pago instantáneo),
  pagos, devoluciones, disputas y documentos de impuestos se ven en una
  pantalla «Pagos» de Uphotox, con las piezas incrustadas de Stripe Connect.
- Stripe sigue respondiendo por las pérdidas porque cobramos directo en la
  cuenta del estudio.

**Cambios en la documentación:**
- `docs/plan-pagos.md` ya no lleva el panel completo de Stripe del plan
  anterior. Ahora tiene la lista de componentes incrustados y las **tres
  comprobaciones del sandbox** antes de programar:
  1. si los componentes funcionan con cuentas v2 (si no, cuentas v1 con
     `controller`);
  2. si Stripe le cobra a Uphotox por cuenta activa;
  3. qué tipo de panel usar, que no se puede cambiar después.
- **«Activar cobros» paso a paso**, pedido por Osvaldo. Antes del
  formulario de Stripe, unas tarjetas: la 0, «Ten a mano», con SSN o EIN,
  fecha de nacimiento, dirección, banco, móvil, web o Instagram, y la
  licencia por si acaso. Luego una por cada parte (negocio, tú, banco,
  revisar), que se marcan solas, y una tarjeta de estado al terminar.
  Uphotox no ve ni guarda el SSN ni el banco. Queda por comprobar en el
  sandbox si Stripe acepta ITIN.
- `CLAUDE.md` y `docs/funciones-para-videos.md` (🔜 cobros), al día.
- **Sandbox «Uphotox desarrollo»** (`acct_1UrKivDD74pOkwEb`), creado el
  27 dic desde el panel, copiando la configuración de la cuenta real. En la
  cuenta UPHOTOX, **Connect ya estaba activado**; queda «confirmar la
  integración» (tipo de cuenta y quién responde por las pérdidas), que se
  hace después de las comprobaciones. Falta que Osvaldo ponga la clave
  secreta del sandbox (`sk_test_…`) en `apps/app/.env.local`.
- **Comprobaciones hechas en el sandbox** (27 dic, por encargo de Osvaldo):
  - la clave `sk_test` del sandbox está en `apps/app/.env.local`; se
    copió del portapapeles sin imprimirla;
  - cuentas v2 con `dashboard: "none"` y Stripe responsable de comisiones
    y pérdidas → funciona;
  - con `express`, esa combinación no se admite;
  - las Account Sessions v1 con la cuenta v2 funcionan con todos los
    componentes;
  - Checkout en la cuenta del estudio, bien;
  - Uphotox no puede escribir el SSN o el ITIN (lo hace solo Stripe);
  - Uphotox no paga nada a Stripe por estudio ni por transferencia;
  - el ITIN vale.

  Detalle en `docs/plan-pagos.md` §6. Queda una cuenta de prueba en el
  sandbox (`acct_1UrKkpDD74XlwPMw`). «Confirmar la integración» en la cuenta
  real se hace al publicar 5a, cuando la app cree la primera cuenta de
  verdad. Allí no se ha pulsado nada: el botón crea una cuenta conectada
  real.
- Decidido también: apuntar pagos de fuera **si el estudio quiere**
  (interruptor y formas de pago propias) y el **depósito configurable**
  (fijo o porcentaje, por estudio y por tipo de sesión).

### 27 dic 2026 · v0.38.0 · Acompañamiento de los estudios que empiezan

**Pedido:** hacerles marketing a los que prueban Uphotox esos 7 días para
que se sientan acompañados, con consejos según lo que ha hecho Lente
Libre; al estilo GoHighLevel, si alguien pasa 2 días sin actividad o sin
terminar los primeros pasos, que le llegue algo para tener una llamada de
15 minutos con Osvaldo (aviso a osvaldo@upgradixagency.com con copia a su
Gmail) y un calendario para agendarla («sé lo confuso que puede ser»); y
pedir opinión y avisar de los días de cortesía al alargar una prueba.

**Hecho:**
- **Superadmin → Acompañamiento** (`/admin/acompanamiento`): estudios
  nuevos (día, días que quedan, última entrada, qué tienen hecho, último
  consejo y si abrió el botón, el siguiente; botón de WhatsApp con un
  primer mensaje según lo que le falta, «El de hoy», interruptor de sus
  consejos), consejos (lista con enviados y clics; editor con vista previa,
  «Enviarme una prueba», borrar), llamadas agendadas (con «Hecha» y
  «Cancelar») y tu horario, y opiniones.
- **Consejos por correo** de «Osvaldo de Uphotox» (si contestan te llega
  a ti): uno al día como mucho, cada uno una vez, el primer mes. El del día
  0 sale al crear el estudio; el resto con el cron de las 14:00 UTC (9:00
  en Miami). Diez escritos con los números reales de Lente Libre (147
  galerías enviadas, la mitad elige en 3 días, 42 de 103 con extras a $20,
  27 pidieron la galería completa de $100, 200 clientes importados, sus 10
  etapas). Cada uno con condición (sin ofertas, sin galería…; nunca de un
  módulo apagado). «¿Lo dejamos listo juntos?» sale cuando lleva 2 días sin
  entrar o con «Primeros pasos» pendiente (y sin llamada), cualquier día
  del mes, antes que los demás. Baja con un clic al pie.
- **Llamada de 15 minutos** (`/llamada`): horas libres de tu horario menos
  las ya agendadas (y tus citas de Google Calendar si pones
  `PLATFORM_CALENDAR_ICS_URL`), en la hora del estudio; dejan WhatsApp y
  qué quieren; correo a ti (con copia) y a la dueña, los dos con la cita
  para el calendario (.ics). También debajo de «Primeros pasos» en el
  Panel.
- **Tu opinión** (`/opinion`): nota 1–5 y dos preguntas; te llega por
  correo y la ves en el panel.
- **Días de cortesía**: al cambiar la prueba en la ficha del estudio, la
  casilla «avisarle por correo» (marcada) manda «Te regalamos N días más»
  con la petición de opinión y la llamada.
- Manual de usuario (`primeros-pasos.md`, `correos.md`), mapa de funciones,
  `docs/plan-superadmin.md`, `docs/funciones-para-videos.md`, CLAUDE.md.

**Decisiones:** dentro de Uphotox y no con Calendly (sabe de qué estudio
es, no hay otra plataforma); los estudios de cortesía no reciben nada; los
correos de prueba `@resend.dev` no los manda el cron; el nombre y los
números de Lente Libre salen en los consejos (confirmarlo con Eliza).

**Dónde:** migraciones `20261227151318_platform_tips.sql` y
`20261227151536_platform_calls.sql`; `apps/app/lib/tips.ts`,
`lib/setup-call.ts` (reglas, probadas en `__tests__/tips.test.ts`),
`lib/tips-data.tsx`, `lib/setup-call-data.tsx`, `lib/feedback-notify.tsx`,
`lib/courtesy-notify.tsx`, `app/admin/acompanamiento/`,
`app/(authenticated)/llamada/`, `app/(authenticated)/opinion/`,
`app/consejos/`, plantilla `packages/email/templates/platform-note.tsx`;
`lib/email.ts` admite copia y adjuntos.

**Después:** borrados los dos estudios de pruebas que quedaron del 14 dic
(«Estudio CRM 1797289965405» y «Estudio Catálogo 1797291819829»: sin fotos
ni archivos; sus cuentas de prueba `@resend.dev` siguen, sin estudio).

**Comprobado:** 432 pruebas unitarias; prueba del navegador nueva
`acompanamiento` en local (todo, con Resend falso, que ahora guarda copia,
responder-a y adjuntos); pasada completa del navegador en local (ver abajo).

### 27 dic 2026 · Plan de cobros y registro de funciones para los videos

**Plan de cobros (`docs/plan-pagos.md`).** Es el paso 5, contado por fases:
- **5a** conectar Stripe en Ajustes → Pagos;
- **5b** «Pedir un pago» desde la tarjeta, con enlace `/pagar/<código>` por
  WhatsApp o correo, y «Apuntar un pago» de fuera (efectivo, Zelle);
- **5c** depósito en el formulario, con el hueco retenido 30 min;
- **5d** pagar en la galería las fotos extra y la galería completa;
- **5e** plazos, devoluciones e ingresos del mes.

Comprobado en la documentación de Stripe:
- la página de pago de Stripe dura como mínimo 30 min y como máximo 24 h,
  así que los 30 min del hueco retenido son su mínimo;
- el alta incrustada en Uphotox para cuentas v2 está en vista previa
  privada, así que se empieza con la página de alta de Stripe
  (Account Links v2);
- para cobrar con tarjeta, la cuenta necesita `defaults.profile.business_url`.

Faltan las decisiones de Osvaldo y sus tareas: activar Connect, el perfil de
plataforma, el sandbox y los permisos de la clave (punto 7 del plan). No hay
código todavía.

**Registro de funciones para los videos (`docs/funciones-para-videos.md`).**
Lo pidió Osvaldo para que la sesión de videos sepa qué enseñar. Recoge todas
las funciones publicadas, con:
- qué hace;
- el dolor que quita;
- cómo grabarla;
- su estado: ✅ se promete, 🟡 existe pero no se promete, 🔜 próximamente.

También dice lo que no sale nunca y lleva una tabla «Últimas altas». La regla
está en `CLAUDE.md`: cada versión que cambie algo visible actualiza su
entrada. `D:/reels/uphotox/CLAUDE.md` apunta a este archivo en «Antes de
nada, lee».

### 27 dic 2026 · Marketing con agentes: contenido, estudios e informe diario

- **Encargo de Osvaldo**: llevar el marketing como orquestador, con agentes y
  tareas programadas, y reportarle resultados.
- **TikTok, a mano**: se volvió a probar a seguir una cuenta desde el navegador
  y TikTok lo borró al recargar. No se insiste, por el riesgo de bloqueo. La
  lista de embajadores se abre en «Para hoy»: a quién seguir (hasta 10 al día),
  con comentario preparado; a quién escribir a los 2 días, y un recordatorio a
  los 5.
- **25 estudios nuevos** con contacto publicado en su web (17 con correo, 8 con
  formulario), cada uno con su mensaje preparado y **sin enviar**. Los correos
  se comprobaron en la web de 14; faltan Arianna's, Sandy Cruz y Studio7.
- **Informe diario**: tarea en la nube «Uphotox · informe diario de
  embajadores», de lunes a viernes a las 8:12 (Nueva York),
  https://claude.ai/code/routines/trig_01Lndqf6MHTrYtfE28fDoBM9. Lee la lista y
  escribe el informe en la misma página; no envía ni publica nada. Una primera
  versión corrió bien; la actual, solo informe, se estrena el 28 dic.
- **Contenido**: carruseles «6 meses» (13 ene) y «7 preguntas» (27 ene) en
  `Descargas/uphotox-instagram/6-…` y `7-…`, textos en `textos-enero.md`,
  generados con `D:/reels/uphotox/ig/build-enero.mjs`. Guiones de tres reels
  revisados en `D:/reels/uphotox/v/v2`, `v3` y `v4` (`GUION.md`, `script.txt`),
  pendientes del visto bueno de Osvaldo.

### 27 dic 2026 · Embajadores: estudios latinos en TikTok

- **Decisión de Osvaldo**: un año gratis a cambio de videos usando la app.
  Se empieza por TikTok (`@uphotox.app`), porque Instagram sigue en revisión.
- **Lista de trabajo** privada con 21 cuentas de TikTok (enlace, mensaje
  personalizado y estado que se guarda):
  https://claude.ai/artifact/RcE9KwFe95KFV5TN6j65T4. Los perfiles se abrieron
  uno a uno; falta confirmar la ciudad de Rocfort Photo.
- **Plan** actualizado en `docs/plan-marketing.md`, apartado 5: qué recibe y
  qué graba cada estudio, reglas y ritmo.
- **Sin hacer**: no se siguió ni se escribió a nadie. TikTok no guardó el
  seguimiento hecho desde el navegador, así que se sigue a mano.
- **Comprobado** en el navegador: la lista carga, «Copiar mensaje» avisa de que
  copió y el estado se guarda. A ancho de móvil (375 px) se vio con datos de
  prueba. «Añadir un estudio» no se probó.

### 27 dic 2026 · Plan de marketing y kit de Instagram

- **Encargo**: Osvaldo quiere abrir Instagram y preparar la publicidad de
  Uphotox para fotógrafos latinos.
- **Plan** en `docs/plan-marketing.md`: público, tono, calendario de cuatro
  semanas (desde el 4 de enero), «Estudios fundadores», prueba de anuncios y
  qué medir.
- **Nombre**: `@uphotox` está ocupado en Instagram y en TikTok por personas
  ajenas; se propone `@uphotox.app` en los dos (el 27 dic no mostraba cuenta).
- **Kit** en `Descargas/uphotox-instagram/`: foto de perfil, cinco portadas de
  destacadas, portada del reel, dos carruseles de 7 imágenes y `textos.md`.
  Se genera con `D:/reels/uphotox/ig/build.mjs`. Revisado a ojo, imagen por
  imagen; nada publicado.
- **Detectado**: no se guarda de dónde viene cada estudio que se registra;
  hace falta antes de pagar anuncios. Sin cambios en el código.

### 17 dic 2026 · v0.37.0 · Las pantallas ya no se quedan congeladas al cargar

- **Por qué**: viendo trabajar a su esposa, Osvaldo notó que al pulsar un
  tablero (y en otras partes) la app se quedaba quieta hasta saltar a la
  pantalla nueva ya cargada. Causa: ninguna pantalla tenía `loading.tsx`,
  así que Next esperaba la respuesta entera sin enseñar nada.
- **Barra arriba** (`components/navigation-progress.tsx`, en el layout
  raíz): un clic en cualquier enlace interno la arranca (si tarda más de
  120 ms), avanza sola hasta ~90 % y se completa al cambiar la dirección; si
  hay un esqueleto en pantalla (`PendingMark`) sigue hasta que llegan los
  datos; a los 15 s se rinde. `startNavigationProgress()` para un
  `router.push` que no venga de un clic (no se usa aún).
- **Menú**: el icono de la opción pulsada gira mientras carga
  (`LinkStatusIcon`, `useLinkStatus` de Next) y en el móvil el menú se
  cierra al tocar (antes se quedaba abierto encima).
- **Esqueletos** (`components/page-skeleton.tsx` + `loading.tsx`): Panel (y
  el de reserva para pantallas sin uno propio), Tableros, tablero (columnas
  y tarjetas; una sola columna en el móvil), Clientes, ficha de cliente,
  Galerías, galería (cifras y cuadrícula de fotos), Agenda (mes), Marketing
  (todas sus pestañas) y Ajustes (todas sus secciones). Cada uno lleva
  `data-skeleton` con su nombre.
- **Cómo se comporta Next** (comprobado): el `loading.tsx` de una carpeta
  envuelve a sus hijas, así que en `next dev` (sin precarga) al entrar en
  Clientes se ve un instante el esqueleto del Panel y luego el suyo. En
  producción Next precarga los esqueletos de los enlaces visibles y sale el
  propio al momento: comprobado con `next build` + `next start`. La
  precarga son ~28 peticiones pequeñas al abrir el Panel (15–26 ms cada una,
  sin consultas a la base). Cambiar solo los parámetros (días de la Agenda)
  no vuelve a mostrar el esqueleto: el calendario se queda y corre la barra.
- **Velocidad**: medido desde este PC contra la base (cada consulta cruza
  internet, en Vercel es mucho menos): Panel ~600 ms → ~460 ms al juntar sus
  tres esperas en un `Promise.all`; la ficha de cliente pide el cliente,
  sus tareas, el equipo y las etiquetas a la vez. Tablero con 80 tarjetas
  ~300 ms; el resto 270–440 ms. Vercel (`iad1`) y Supabase (`us-east-1`)
  están en la misma región.
- **Prueba nueva** `pruebas/carga.mjs`: con Chrome en conexión lenta, abre
  las 10 pantallas desde el menú o la lista y comprueba barra (< 300 ms),
  icono girando, su esqueleto, y luego la pantalla real sin barra ni
  esqueleto; «Siguiente» en la Agenda sin esqueleto; en el móvil el menú se
  cierra. Contra una versión de producción (`next start` o `--produccion`) comprueba además que el
  primer esqueleto es el propio. Capturas `capturas/carga-*.png`.
- Docs: CLAUDE.md (regla «Loading feedback»), `.interface-design/system.md`
  («Carga de pantallas»), mapa de funciones, CHANGELOG, `LATEST_NEWS`.

### 16 dic 2026 · Stripe con clave restringida

- Osvaldo creó en el panel de Stripe (cuenta UPHOTOX) la clave restringida
  «uphotox-app» (`rk_live_…`): escritura en Customers, Checkout Sessions y
  Customer portal; lectura en Prices, Products, Promotion codes, Coupons y
  Subscriptions.
- Comprobada sin crear nada: las lecturas que hace la app dan 200; las
  escrituras con un parámetro inventado dan 400 (tiene permiso), y el saldo,
  los cargos y los payouts dan 403. Products y refunds devolvieron 400 al
  escribir: puede que Stripe valide antes del permiso; la app no los escribe.
- `STRIPE_SECRET_KEY` de producción en Vercel cambiada por la restringida
  (PATCH sin mostrar el valor) y producción vuelta a desplegar: Ready, el
  webhook responde 400 sin firma, `/sign-in` 200.
- La clave ya no está en `apps/app/.env.local` (línea comentada). Falta:
  borrar la clave completa «uphotox» en Stripe y el pago real de prueba.

### 16 dic 2026 · Stripe en real (cuenta UPHOTOX)

- La cuenta nueva de Stripe «UPHOTOX» (`acct_1UnOEM…`, EE. UU., activada:
  cobros y pagos encendidos) ya cobra en producción. Con su clave live se
  corrió `node tools/stripe/configurar.mjs --webhook
  https://app.uphotox.com/api/stripe/webhook`: producto Uphotox
  (`prod_Vp2ynbHAIBe4Bn`), precios `uphotox_mensual` $19 y
  `uphotox_anual` $190, portal de cliente y webhook
  (`we_1UnOsXDUxc0fRVBo3Gj8WEgp`, los 12 eventos).
- `STRIPE_SECRET_KEY` y `STRIPE_WEBHOOK_SECRET` puestos en Vercel
  (`uphotox-app`, solo producción, tipo sensible; los valores no salieron
  por pantalla) y redeploy de producción. Comprobado: el webhook sin firma
  responde 400 «Firma no válida» (sin claves sería 503).
- En `apps/app/.env.local` las claves live quedaron comentadas: con ellas el
  servidor de pruebas y `suscripcion` crearían clientes reales. Falta el
  sandbox de la cuenta UPHOTOX para probar en local.
- Revisión del panel de Stripe (en el Chrome del usuario), cambiado:
  descriptor del extracto «UPGRADIX» → «UPHOTOX» (también el abreviado);
  recibos de pagos y reembolsos encendidos e idioma de los correos español
  (Latinoamérica); correos de pago fallido y de tarjeta a punto de caducar
  encendidos, con la página de Stripe para cambiar la tarjeta; aviso 7 días
  antes de terminar la prueba y antes de cada renovación; enlace al portal
  en los correos; mensaje «prueba finalizada» en el extracto; datos
  públicos con correo de soporte y enlaces a /terminos, /privacidad y
  /ayuda, mostrados en el pago. Ya estaban bien: logo, icono y color
  (#00def2), reintentos inteligentes (8 en 2 semanas; tras el primer fallo
  vencida, al agotarlos cancelada) y el portal. No se pudo guardar
  «una suscripción por cliente» en Checkout (la app ya lo impide).
- La clave «uphotox» es de acceso completo y Stripe no deja recortar sus
  permisos: hay que crear una restringida nueva (escritura: Customers,
  Checkout Sessions, Customer portal; lectura: Prices, Products,
  Promotion codes, Coupons, Subscriptions).
- Pendiente del usuario: pago real de prueba y reembolso, y la clave
  restringida.

### 16 dic 2026 · v0.36.0 · Aviso de versión nueva y borrado de fotos a los 60 días

Qué se hizo (pregunta: «cómo avisar de que tiene que refrescar porque salió
una actualización» y «lo del espacio en R2»; R2 tenía 3,0 GB y 37.042
archivos de 143 galerías, 1,5 GB al mes al ritmo de Lente Libre):
- **Aviso de versión nueva**: `next.config.ts` mete en cada build
  `NEXT_PUBLIC_APP_BUILD` (el commit en Vercel, «dev» en local), igual en
  las páginas y en el servidor. `GET /api/version` (pública en `proxy.ts`,
  `no-store`) responde ese build y `LATEST_NEWS` (`lib/app-version.ts`:
  versión y 1–5 frases para los estudios). `components/update-notice.tsx`
  pregunta cada 5 min y al volver a la pestaña (no más de una vez por
  minuto, solo con la pestaña visible); si el build es otro, abajo a la
  derecha (arriba en el móvil) sale «Hay una versión nueva de Uphotox» con
  las novedades si son nuevas para esa página (o una frase genérica si es
  un arreglo), «Actualizar» recarga y la X lo deja para luego (hasta otra
  versión). Nunca recarga sola. En el layout de la app y en la galería del
  cliente (`audience="client"`: sin novedades, «tus favoritas ya están
  guardadas»). No en el formulario de reserva: recargar borraría lo escrito.
  Regla nueva en CLAUDE.md (Releases): reescribir `LATEST_NEWS` en cada
  versión con cambios visibles.
- **Borrado de fotos a los 60 días** (lo que faltaba de las galerías: la UI
  ya entendía `purged_at`, nadie lo escribía): `photosDeleteDate` /
  `isPurgeDue` en `lib/gallery.ts` (60 días desde `submitted_at`, o desde
  `expires_at` si el enlace caducó abierto; nunca borradores).
  `lib/gallery-purge.ts`, llamado por el cron diario `/api/cron/purge`
  (3:30 UTC, en la app, que ya tiene las claves de R2; no hacía falta la
  API): busca las vencidas (100 por día como mucho) y llama por cada una a
  la RPC nueva `purge_gallery_photos` (migración
  `20261216164150_purge_gallery_photos.sql`, solo service role): en una
  transacción pone `purged_at` y mete sus archivos en `storage_deletions`,
  y vuelve a mirar las fechas, así una galería reabierta mientras tanto no
  se toca. Borra también las filas de fotos sin `uploaded_at` de más de un
  día (el trigger encola sus archivos). Después el cron vacía la cola
  (reintenta solo si algo falla). Si la parte de galerías falla, se anota
  y sigue con el resto.
- La fecha se ve antes: en la galería del estudio, «Las fotos se borran del
  almacenamiento el (fecha) (60 días después de elegir/caducar). Los nombres
  y la selección se quedan.»; el cliente, al abrir su enlace después de
  confirmar, «Podrás verlas aquí hasta el (fecha).» Después: «ya se
  borraron» y el enlace «ya no está disponible» (ya existían).
- Las primeras galerías reales que se borran: la del 18 oct el 17 dic; 20
  en diciembre, 77 en enero, 30 en febrero.
- Manual: `galerias.md` («Cuándo se borran las fotos» y una pregunta) y
  `primeros-pasos.md` («Cuando hay una versión nueva»); mapa de funciones.
- Pregunta de Stripe: cuenta nueva «Uphotox» dentro de la misma
  organización de Stripe de Upgradix (mismo login y misma empresa), no
  mezclarla con la cuenta de la agencia (ver Pendientes).

Cómo se comprobó:
- Pruebas unitarias: `gallery.test.ts` (fechas de borrado) y
  `app-version.test.ts` nuevo; 408 en total.
- Pruebas del navegador nuevas: `galeria-borrado` (16: cuatro galerías con
  archivos reales en R2; antes del cron la fecha en el estudio y en el
  cliente; el cron borra las dos vencidas y la subida a medias de R2, deja
  la reciente; filas y selección se quedan; «ya se borraron» y «ya no está
  disponible»; la RPC rechaza una galería no vencida y está cerrada a los
  miembros) y `version-nueva` (9: `/api/version` pública, nada con el mismo
  build, novedades con otro, «Más tarde», frase genérica con las mismas
  novedades, «Actualizar» recarga, aviso del cliente en su galería). Más
  `galeria`, `suscripcion` (27) y `guias` en verde; `npm run build` bien.
- `suscripcion` dejó de pasar por un cambio de Stripe, no de Uphotox: su
  página de pago ahora va dentro de marcos propios, cambia de orden entre
  cargas (Apple Pay, Link, Amazon Pay, Cash App, Klarna) y lleva un hCaptcha
  invisible, así que rellenar la tarjeta por coordenadas ya no sirve. La
  prueba sigue comprobando que «Mensual» abre la página de Stripe y crea el
  cliente; el pago se hace por la API con la tarjeta de prueba y el evento
  llega al webhook firmado con un secreto local que `servidor.mjs` da a la
  app (`lib/stripe-local.mjs`); contra producción lo manda Stripe. El
  webhook sin firma ahora responde 400 en local (antes 503).
- Al correr `galeria-borrado` en local, el cron borró además 3 filas de
  fotos de otros estudios que nunca terminaron de subirse (sin
  `uploaded_at`, de más de un día): es lo que hará cada noche.

### 15 dic 2026 · v0.35.0 · Importar el Google Calendar a la Agenda

Qué se hizo (pregunta: «si exporto desde mi Google Calendar las sesiones y
eventos, ¿se pueden importar en esta agenda?»; elegida la opción de importar
el archivo como bloqueos, antes de la sincronización con Google del paso 6):
- **Agenda → «Importar»** (solo con «Bloquear días y crear eventos para todo
  el equipo»): se sube el .zip que descarga Google (Configuración →
  Importar y exportar → Exportar) o un .ics. Se lee en el navegador y sale
  una vista previa con casillas: título, día y hora en la zona del estudio,
  «se repite», «libre en el otro calendario» y el calendario si hay varios
  (cada uno con su botón para marcarlo entero). Los «libres» salen
  desmarcados. Abajo dice qué queda fuera y por qué.
- Entran como **bloqueos de todo el estudio** (por defecto: «Buscar hueco» y
  el formulario de reserva no ofrecen esas horas, que era el riesgo: un
  cliente reservando encima de una sesión que solo estaba en Google) o como
  eventos. No como sesiones: Google no trae el cliente.
- **Lector** (`lib/ics-import.ts`, puro): líneas plegadas y texto escapado;
  descripciones HTML de Google a texto («Lugar:» + descripción en las
  notas); horas con zona (TZID, también nombres de Windows de Outlook), sin
  zona (la del calendario o la del estudio) y en UTC; días enteros a las
  00:00 del estudio; sin fin → un día o una hora; DURATION. Repeticiones de
  un año por delante: diaria (con días de la semana), semanal, mensual (día
  del mes, «2.º lunes», «último viernes»; los meses sin día 31 no cuentan),
  anual; COUNT, UNTIL, EXDATE y ocurrencias movidas (RECURRENCE-ID). Lo que
  no sabe leer (BYSETPOS…) se cuenta, no se adivina. Fuera: lo pasado, lo
  cancelado y lo que viene de Uphotox (UID `@uphotox.com`, el enlace iCal).
  Máximo 1000 por archivo. `lib/zip.ts` abre el .zip con
  `DecompressionStream` (sin librerías).
- **Sin duplicados**: columna `calendar_events.import_uid` (UID del evento,
  «uid#inicio» para cada repetición; única por estudio; migración
  `20261215190939_calendar_import.sql`, solo se escribe al insertar).
  `importCalendarEvents` (`app/actions/calendar.ts`) vuelve a comprobarlo
  todo, coloca los días enteros en la zona del estudio e inserta en tandas
  de 200 con `upsert … ignoreDuplicates`; el aviso dice cuántos se añadieron
  y cuántos ya estaban.
- Guía de la Agenda con el paso «Importar»; manual (`agenda.md`, sección
  «Importar lo que tienes en Google Calendar»); mapa de funciones.

Cómo se comprobó:
- 18 pruebas unitarias nuevas (`ics-import.test.ts`: zonas, días enteros,
  repeticiones, cambio de hora de marzo, excepciones, el .zip guardado y
  comprimido); 399 en total.
- Prueba del navegador nueva `agenda-importar` (18 comprobaciones): vista
  previa (5 filas, el «libre» desmarcado, 1 pasado · 1 cancelado · 1 de
  Uphotox fuera), 4 bloqueos guardados con hora y zona correctas y la
  semana repetida sin la excluida, «Buscar hueco» sin esas horas ni el día
  de vacaciones, el .zip con un evento nuevo como «Eventos» añade solo 1
  («4 ya estaban»), y un miembro sin el permiso no ve «Importar». También
  `agenda`, `guias` y `reserva-fecha` en verde.
- Advisors de Supabase sin avisos nuevos.

### 15 dic 2026 · v0.34.0 · Guías de cada pantalla y arreglos en el móvil

Qué se hizo (pedido: «qué más podemos mejorar antes de la salida, sobre todo
en el móvil… y un walkthrough la primera vez que entra en cada módulo, como
el de la galería»):
- **Revisión en el móvil** (390 px, estudio temporal con datos, las 37
  pantallas con captura y medida de desbordes): ninguna se sale de ancho ni
  da errores. Se arreglaron 6 cosas:
  - Ajustes → Agenda: horas cortadas («09:00 a 06:00» sin AM/PM): casillas
    más anchas;
  - la Agenda abre en «Lista» en el móvil (por el navegador del teléfono,
    `userAgent` en `agenda/page.tsx`); la semana enseñaba 3 días cortados;
  - el «⋯» del tablero quedaba solo en una línea;
  - «Mini sesiones: fechas concretas» se salía de su caja;
  - la vista previa del correo (Marketing) tenía un hueco blanco: ahora
    mide lo que mide el correo (iframe sin scripts y del mismo origen);
  - la galería prometía «las fotos se borran solas a los 60 días», que no
    existe: ahora dice que se guardan hasta quitarlas o eliminar la
    galería (el borrado automático sigue pendiente en Galerías).
  - El rol «OWNER» en inglés del Panel se deja: los nombres de los roles
    van en inglés por decisión anterior.
- **Guías de primera vez** (driver.js, el mismo estilo que la guía de la
  galería del cliente, CSS compartido en `components/tour/tour.css`): 14
  guías (Panel, Tableros, tablero, tarjeta, Clientes, ficha, Galerías,
  galería, Agenda, Marketing, Tareas, Ofertas, Formulario, Equipo), de 3 a
  10 pasos y un último paso que enseña el botón «Guía».
  - Pasos en `apps/app/lib/tours.ts`; apuntan a marcas `data-tour="…"` en
    cada pantalla. Los pasos sin elemento visible se saltan (permisos,
    módulos apagados, listas vacías, móvil), así que la misma guía vale para
    cada rol y tamaño.
  - Sale sola la primera vez (no si hay otro diálogo abierto; la de la
    tarjeta corre dentro de su panel, que no se cierra mientras dura la
    guía). «Guía» en la cabecera, y en la tarjeta, la repite.
  - Se guarda por cuenta en la tabla `tours_seen` (cada uno lee y escribe
    solo lo suyo), no por dispositivo: vista en el ordenador, no sale en el
    móvil.
  - No sale sola en navegadores automáticos ni con localStorage
    `uphotox:guias` = `off`; el arnés de pruebas lo pone salvo
    `browser(…, { guides: true })`, así no tapa lo que las pruebas pulsan.
    El arnés también acepta `userAgent` (para probar el móvil de verdad).
- Manual: «Las guías de cada pantalla» en Primeros pasos; Agenda dice que
  en el móvil abre en «Lista». CLAUDE.md y mapa de funciones al día.

Cómo se comprobó:
- `__tests__/tours.test.ts` (44): cada paso apunta a una marca que existe,
  cada guía tiene su pantalla, textos cortos y sin HTML. 381 pruebas
  unitarias en verde.
- Prueba nueva del navegador `guias` (32 comprobaciones): la del Panel sale
  sola, recorre todos los pasos y se guarda; no vuelve a salir; «Guía» la
  repite; la del tablero y la de la tarjeta (Escape cierra la guía, no la
  tarjeta); en un iPhone con la misma cuenta no sale otra vez; otra persona
  en el móvil la ve con «El menú» en el botón y sin el buscador; la base de
  datos no deja escribir filas de otro. También los arreglos del móvil.
- Batería completa del navegador en local con el servidor de pruebas
  (Resend y Gemini falsos, sin la de Ofertas con IA): 26 pruebas, unas 725
  comprobaciones, todo bien. En la primera pasada fallaron `compartir`
  (pasajero: bien al repetirla), `guias` (comprobaba el guardado sin
  esperar a la petición: ahora espera) y `marca`: la portada de la vista
  previa se carga en diferido y, con «Fecha y hora», el formulario creció y
  la dejó fuera de la pantalla de la prueba; ahora se desplaza hasta ella.
  Los avisos «Encountered a script tag» son solo de desarrollo (selector de
  tema), ya conocidos.

### 15 dic 2026 · v0.33.0 · Ayuda: manual de usuario y asistente con IA (fase 1)

Qué se hizo (pedido: «empieza la fase 1 del asistente de ayuda»,
`docs/plan-asistente.md`):
- **Manual de usuario** en `apps/app/content/manual/` (13 temas, unas 24
  mil palabras, para la dueña del estudio): primeros pasos, tableros,
  clientes, agenda, ofertas, formulario de reserva, galerías, editor,
  marketing, equipo, ajustes, correos y plan. Escrito leyendo las pantallas
  (los botones y textos tal cual salen) y el mapa de funciones. Índice en
  `lib/manual.ts`. Formato mínimo (títulos `##`, listas, negrita, enlaces) que
  pinta `components/markdown-text.tsx` sin HTML; los enlaces solo pueden ir
  a pantallas de la app (`APP_LINKS` en `lib/assistant.ts`) y una prueba lo
  vigila (`manual.test.ts`).
- **Centro de ayuda público** en `/ayuda` y `/ayuda/<tema>` (también en
  `uphotox.com/ayuda`, enlace «Ayuda» en el pie de la web).
- **«Ayuda» en el menú lateral** (encima del usuario): un panel de chat
  (`components/assistant-sheet.tsx`) con preguntas sugeridas según la
  pantalla, respuesta que llega poco a poco, enlaces y botones «Llévame
  ahí» solo a pantallas que el estudio tiene, conversación guardada en el
  navegador, «Nueva conversación», «Hablar con soporte» (correo a
  `SITE.email`) y «Centro de ayuda». En el menú de usuario, «Centro de
  ayuda».
- **Servidor** `app/api/assistant/route.ts`: Gemini Flash
  (`gemini-flash-latest`, la clave de «Crear con IA») en streaming
  (`geminiStream` en `lib/gemini.ts`). El prompt fijo (instrucciones + el
  manual entero) va primero y siempre igual, para que Gemini lo cobre a
  precio de caché; detrás, el contexto del estudio (`studioContextText`:
  rol, permisos, módulos encendidos y apagados, formulario y su modo de
  fecha, primeros pasos sin hacer, días de prueba, la pantalla en palabras,
  nunca ids ni datos de clientes) y la pregunta. Solo mismo origen y JSON;
  pregunta de 1000 caracteres como mucho y las 10 últimas intervenciones.
- **Control de gasto**: módulo nuevo **`assistant`** («Asistente de ayuda»),
  encendido en todos los estudios; tabla `assistant_runs` (solo el
  servidor: tokens, caché, coste, modelo real); `studios.assistant_monthly_limit`
  (100 preguntas al mes por defecto, mes UTC, solo cuentan las respondidas)
  y 5 por minuto por persona.
- **Panel de plataforma**: sección «Asistente de ayuda» en la ficha del
  estudio con el uso por mes (preguntas, fallidas, tokens, coste) y el tope
  mensual, que queda en el registro de cambios.
- **Regla nueva en `CLAUDE.md`**: cada función nueva o cambiada actualiza su
  tema del manual, igual que el mapa de funciones.

Tarifa de Gemini Flash confirmada (ai.google.dev, 15 dic): $0,75 entrada,
$0,075 caché y $3,75 salida por millón de tokens hasta el 31 dic; **el 1
ene 2027 se duplica**. Tarifas en `ASSISTANT_PRICES`. **Coste medido**: cada
pregunta manda unos 35.700 tokens (el manual entero); sin caché cuesta unos
2,8 centavos (5,5 desde enero), con caché medio centavo. La caché implícita
de Google entra solo a veces (0 de 4 preguntas desde la app al probar), así
que el peor caso es ~$2,80 al mes por estudio con 100 preguntas. Opciones si
crece el uso, en `docs/plan-asistente.md` (caché explícita o manual más
corto).

Dónde: migración `20261215005643_assistant.sql` (módulo, tope, tabla,
`platform_assistant_usage`, `platform_set_assistant_limit`);
`lib/assistant.ts`, `lib/assistant-data.ts`, `lib/mini-markdown.ts`,
`lib/manual.ts`, `lib/manual-data.ts`, `lib/first-steps-data.ts` (la carga
de «Primeros pasos», ahora compartida con el Panel), `lib/gemini.ts`,
`components/assistant-sheet.tsx`, `components/markdown-text.tsx`,
`app/api/assistant/route.ts`, `app/(marketing)/ayuda/`,
`app/admin/estudios/[studioId]/components/assistant-form.tsx`,
`updateAssistantLimit` en `app/admin/actions.ts`; `next.config.ts` lleva los
archivos del manual a las rutas que lo leen. Pruebas: `servidor.mjs` también
hace de Gemini falso (`GEMINI_ASSISTANT_URL`, apunta lo que se le pregunta
en `capturas/gemini.jsonl`).

Cómo se comprobó: 337 pruebas unitarias (nuevas: `assistant.test.ts`,
`mini-markdown.test.ts`, `manual.test.ts`); tipos y Biome de los archivos
tocados; prueba del navegador nueva **`asistente`** contra el Gemini falso
(35 comprobaciones: panel, sugerencias, respuesta en streaming, enlaces solo
a pantallas, «Llévame ahí», lo que llega a Gemini —manual entero, contexto
del estudio, nada de clientes—, registro de tokens y coste, conversación
guardada, topes del mes y por minuto, solo JSON, panel de plataforma con uso
y tope, módulo apagado, centro de ayuda público) y `modulos`, `ajustes`,
`web`, `equipo`, `suscripcion`, `tableros` y `crm` (todas bien; `equipo`
falló una vez por tiempos de la propia prueba y pasó al repetirla). Pasada
real con Gemini (`ASISTENTE_REAL=1`): respuesta correcta en español con sus
enlaces, modelo `gemini-3.8-flash`. Las páginas 404 de dentro de la app dan
en desarrollo el aviso de React «Encountered a script tag» (ya pasaba; no es
de este cambio). El primer despliegue falló en Vercel: allí las pruebas corren
con `NODE_ENV=production` y `manual.test.ts` (que lee los archivos con
`node:fs`) necesitaba `// @vitest-environment node`; arreglado en el commit
siguiente, que es el que lleva la etiqueta v0.33.0.

Detectado al escribir el manual (no se tocó):
- La pantalla de una galería dice «Las fotos se borran solas 60 días
  después de que el cliente elija», pero ese borrado no está hecho
  (`gallery-workspace.tsx`). El manual no lo promete.
- Ajustes → Canales todavía llama «Campañas» a Marketing en su texto.
- Algunas etiquetas siguen en inglés: las opciones del tema («Light»,
  «Dark», «System») y las etiquetas ocultas «Toggle Sidebar» / «Toggle
  theme».
- Los correos de etapa y de galería al cliente llevan la dirección de la
  dueña como «responder a»: si el cliente responde, le llega a ella.
- Si la dueña elige plan con menos de unas 49 horas de prueba, el primer
  cobro es inmediato (`stripeTrialEnd`).


### 15 dic 2026 · v0.32.0 · Fecha y hora en el formulario (paso 4 del lanzamiento)

Qué se hizo (pedido: «el paso 4 si puedes»):
- **Ajustes → Formulario de reserva → «Fecha y hora»**
  (`booking_forms.schedule_mode`): sin fecha (como antes), **reserva
  directa** (el cliente elige una hora libre de la agenda y la tarjeta entra
  con la fecha) o **solicitud** (propone una hora libre; la tarjeta queda
  «por confirmar», `cards.session_pending`). Solo con el módulo Agenda.
- Paso nuevo **«Fecha y hora»** en `/reservar/<dirección>`, después del
  paquete: horas libres de 14 en 14 días (`loadBookingSlots` →
  `lib/booking-slots.ts`, con las mismas reglas que «Buscar hueco»).
- **Nadie se queda la misma hora**: `submitBooking` comprueba la hora
  (`checkSlot`) y `submit_booking` la vuelve a mirar con un bloqueo por
  estudio (`pg_advisory_xact_lock`); si se ocupó, error `P0003` y el
  cliente elige otra.
- **Mini sesiones** (`session_types.booking_dates`): un tipo de sesión solo
  en fechas y horas concretas, en turnos seguidos de su duración sin margen;
  se editan en Ajustes → Agenda.
- **«Confirmar fecha»** en la ficha de la tarjeta y en la agenda (las fechas
  por confirmar salen en flare en el tablero y con borde discontinuo en la
  agenda). El recordatorio «días antes de la sesión» espera a la
  confirmación.
- Correo **«Nueva reserva»** con la fecha reservada o propuesta.

Incidente (15 dic): la otra sesión (seguridad) borró sin querer casi todo
`apps/` y `packages/` al quitar un worktree con enlaces a `node_modules`.
Se recuperó: los archivos de git desde el último commit, el
`package-lock.json` y `npm ci`, `apps/app/.env.local` desde el historial
local de VS Code (todas las claves), `apps/api/.env.local` rehecho con las
claves de la app, el enlace de Supabase (`supabase link`) y este paso 4,
rehecho desde el registro de la sesión (la migración ya estaba aplicada).
`apps/web/.env.local` (la web de plantilla que no se usa) no se recuperó.

Dónde: migración `20261215000000_booking_schedule.sql`;
`lib/booking-slots.ts`, `lib/calendar.ts` (`freeSlots` con `dates`,
`toBookingDates`, `slotEnd`), `app/actions/booking.ts`,
`app/reservar/[slug]/components/booking-form.tsx` (`DateStep`),
`ajustes/formulario/booking-form-editor.tsx` (`ScheduleField`),
`ajustes/agenda-settings.tsx` (`MiniDates`), `confirmCardSession` en
`app/actions/cards.ts`.

Cómo se comprobó: 304 pruebas unitarias; pruebas del navegador (contra el
Resend falso) `reserva-fecha` nueva (16 comprobaciones: modos, reserva
directa, hora ocupada, rechazo de la base, mini sesión, solicitud y
confirmación, correos «Nueva reserva», mini sesiones en Ajustes), `reserva`,
`agenda`, `tableros` y `ajustes`.

Pendiente de esto: con muchos días, la lista de horas es larga en el móvil
(se podría elegir primero el día); depósito al reservar (paso 5).


### 14 dic 2026 · v0.31.0 · Auditoría de seguridad

Revisión completa de la seguridad (cabeceras, TLS, DNS, Supabase Auth,
dependencias, rutas públicas, acciones del servidor, inyección). Resumen y
lista de capas en **`docs/seguridad.md`** (nuevo).

Qué se arregló:
- **Redirección abierta tras entrar** (medio): `?next=/%09/evil.com` pasaba el
  filtro y llevaba a otra web después de un login real.
  `packages/auth/redirect.ts` ahora resuelve la ruta y exige el mismo origen
  (también `/.//evil.com`). Pruebas `safe-redirect.test.ts` y
  `recuperar-contrasena.mjs`.
- **Alta de miembros** (medio): la política de `studio_members` dejaba a un
  gestor de equipo insertar cualquier `user_id` sin estudio (cuentas a medio
  registrar o superadmins) y después borrarlo con «Eliminar». Migración
  `20261214225747_team_member_insert_guard.sql` (aplicada): solo cuentas
  creadas hace menos de 10 minutos, sin entrar nunca y que no sean
  superadmin (`private.is_new_member_account`); un gestor no puede editar su
  propia fila. `removeMember` nunca borra a un superadmin. Prueba en
  `equipo.mjs`.
- **Next.js 16.1.6 → 16.5.1** en todos los paquetes (fallos críticos:
  request smuggling en rewrites, caché de imágenes) y `npm audit fix`. Lo que
  queda en `npm audit` es de herramientas que no se publican (`apps/web`,
  `apps/email`, plugins de build de Sentry, Arcjet sin clave).
- **CSP con nonce** en todas las páginas (`lib/csp.ts`, probado; aplicada en
  `proxy.ts`), `Permissions-Policy`, sin `X-Powered-By`. La raíz llama a
  `connection()` para que todas las páginas lleven el nonce, y el script de
  tema de `next-themes` lo recibe por `DesignSystemProvider`. El formulario
  de reserva sigue pudiendo incrustarse (`frame-ancestors *` solo ahí).
- **Captcha (Turnstile)** listo en registro, entrada y «olvidé mi
  contraseña» (`packages/auth/components/captcha.tsx`; el componente pasó a
  `packages/design-system/components/turnstile.tsx`): manda el token a
  Supabase, que lo comprueba cuando se active allí. En la reserva, además,
  se comprueba que el token se resolvió en nuestro dominio. **Sin claves no
  cambia nada.**
- **Contraseñas**: mínimo 8 con letras y números en Supabase (aplicado) y en
  las acciones; el generador de «Crear usuario» siempre cumple.
- **Tope de IA** del Editor: cuenta las fotos en cola por su coste estimado
  y solo envía las que caben (`photosWithinLimit`). «Crear con IA» exige el
  módulo Ofertas.
- **Reservas anónimas** ya no cambian fechas de la ficha (solo añaden).
- **Webhook de entrada**: rechaza estudios con la suscripción cerrada
  (`acceptsClients`, misma regla que `billingPublicOpen`); nombre y título en
  una línea. **`.ics`**: escapa un `\r` suelto y quita caracteres de control.
- **Cron y callback del Editor**: secreto comparado en tiempo constante
  (`lib/bearer.ts`).
- **DNS**: `_dmarc.uphotox.com` = `v=DMARC1; p=none` y `v=spf1 -all` en el
  dominio raíz (añadidos con la CLI de Vercel; comprobados en dns.google).

Pruebas del navegador:
- Entran con `signInAs` (enlace mágico por `/auth/confirm`, generado con la
  clave de servicio) en vez del formulario de contraseña, para que sigan
  funcionando con el captcha activo. `userClient` igual (`verifyOtp`).
- Fallan si la CSP bloquea algo (`cspViolations`, del registro de Chrome), y
  las imágenes fallidas apuntan su dirección.
- Pasada sobre un **build de producción** (`next start -p 3005` con el
  Resend falso) y `galeria`/`suscripcion` sobre `servidor.mjs` (puerto 3000):
  la vuelta de Stripe va a `NEXT_PUBLIC_APP_URL` y el CORS de R2 solo admite
  `localhost:3000`.

Decidido con el usuario: Turnstile en todo (él crea las claves), contraseñas
de 8 con letras y números (sin la de contraseñas filtradas), DMARC en
vigilancia.

### 14 dic 2026 · Pruebas sin gastar correos (Resend falso)

Por qué: Resend avisó del 80 % de la cuota (plan gratis: 100 correos al día
y 3000 al mes, compartidos con los correos reales de los estudios). Las
pruebas del navegador mandaban correos de verdad (a `delivered+…@resend.dev`,
que cuentan igual) y hoy dos sesiones corrieron varias pasadas completas.

Qué se hizo:
- `tools/pruebas-navegador/servidor.mjs`: arranca la app (`next dev -p
  3000`) con `RESEND_BASE_URL` apuntando a un Resend falso local
  (127.0.0.1:3999) que contesta como el de verdad y guarda cada correo en
  `capturas/correos.jsonl`. La app funciona igual (envíos «enviados»), pero
  nada sale.
- `correr.mjs` no corre contra localhost sin ese servidor ni contra
  producción sin `--con-correo`; `recuperar-contrasena` (ese correo lo manda
  Supabase) solo corre con `--con-correo`.
- Documentado en `docs/mapa-funciones.md` («Correr las pruebas») y
  `CLAUDE.md`.

Cómo se comprobó: `campanas` contra el servidor nuevo: 39 comprobaciones
bien, 3 correos guardados en el archivo y ninguno enviado a Resend.


### 14 dic 2026 · v0.30.0 · Agenda (paso 3 del lanzamiento)

Qué se hizo (pedido: «empieza el paso 3 con la agenda»):
- **Módulo `calendar` («Agenda»)** que el superadmin enciende por estudio;
  encendido en todos los estudios y por defecto en los nuevos. Permisos
  nuevos `calendar.view` (se dio a quien ya tenía `boards.view`) y
  `calendar.manage` (bloqueos y eventos para cualquiera); cada persona puede
  crear sus propios bloqueos y eventos.
- **`/agenda`**: mes, semana (48 px por hora, como la retícula), día y
  lista de 30 días; las semanas empiezan en domingo (EE. UU.). Sesiones =
  tarjetas con fecha (duración del tipo de sesión o la del estudio; las de
  00:00 son de día entero), color por tablero, horas cerradas y días
  bloqueados rayados, línea de «ahora», filtro por persona. Pulsar una hora
  o «Nueva» crea una sesión (tarjeta con fecha y responsable: `createCard`
  acepta `sessionAt` y `assignedTo`), un bloqueo o un evento; pulsar una
  sesión enseña sus datos y «Abrir la tarjeta».
- **Bloqueos y eventos**: tabla `calendar_events` (RLS, `require_module`).
  Un bloqueo del estudio cierra los huecos; el de una persona solo la marca
  ocupada.
- **Horario y reglas** en `studios.calendar_*` (horario por día con hasta 3
  tramos, duración por defecto, margen, sesiones a la vez, antelación mínima
  y días hacia delante) y `session_types.duration_minutes`; se cambian en
  **Ajustes → Agenda**.
- **«Buscar hueco»** (`findFreeSlots` → `freeSlots`, regla pura con
  pruebas): las horas libres de 14 en 14 días; al elegir una se abre «Nueva
  sesión». Es la misma regla que usará el formulario de reserva (paso 4).
- **Enlace privado de calendario** por persona (`calendar_feeds`,
  `GET /api/agenda/<token>.ics`, público con el token): «Mis citas» o «Todo
  el estudio», botón «Añadir a Google Calendar», iPhone/Outlook (webcal) y
  «Cambiar el enlace». Repite las reglas de RLS (módulo, suscripción,
  `calendar.view`, solo lo asignado a quien tiene «Solo datos asignados»).
- **Marketing**: disparador «Días antes de la sesión» (campos `{fecha}` y
  `{hora}`), plantillas «Recordatorio de la sesión» (correo 2 días antes) y
  «Aviso al equipo: coordinar la sesión» (tarea 5 días antes). Las tareas
  automáticas guardan ahora su tarjeta (`card_id`).

Decisiones:
- La agenda no tiene tabla de citas propia: las sesiones siguen siendo las
  tarjetas (una sola verdad); solo bloqueos y eventos van aparte.
- Las sesiones sin hora, los eventos y los bloqueos de una persona no
  quitan huecos; los bloqueos del estudio, sí.
- Google Calendar: por ahora solo el enlace iCal (de ida, Google lo
  refresca cada pocas horas). La sincronización de ida y vuelta espera la
  verificación de Google (paso 6).

Dónde: migración `20261214200000_calendar.sql`; `lib/calendar.ts`,
`lib/ical.ts`, `lib/calendar-data.ts`, `app/actions/calendar.ts`,
`app/(authenticated)/agenda/`, `app/(authenticated)/ajustes/agenda/`,
`app/api/agenda/[token]/route.ts`; disparador en `lib/campaigns.ts`.

Cómo se comprobó: 285 pruebas unitarias (nuevas `calendar.test.ts`,
`ical.test.ts` y el disparador en `campaigns.test.ts`); prueba del
navegador nueva `agenda` (34 comprobaciones: vistas, bloqueo, sesión desde
la agenda, «Buscar hueco», enlace .ics con sus dos alcances y el cambio de
enlace, miembro restringido y RLS, Ajustes → Agenda, plantilla de
recordatorio, módulo apagado) y las de módulos, marketing, tableros,
equipo, ajustes y CRM. Advisors de Supabase sin avisos nuevos.

Nota: mientras tanto otra sesión estaba subiendo Next.js a 16.5.1 y
endureciendo la seguridad (CSP, captcha) en la misma carpeta; esos cambios
no van en esta versión.


### 14 dic 2026 · v0.29.1 · Video de presentación en la web

- **Qué**: sección «Uphotox en un minuto» en `uphotox.com`, justo debajo
  de la portada, con el video de 52 s (el clon de HeyGen de Osvaldo + escenas
  animadas del flujo: ofertas con IA, formulario, tablero y correo de etapa,
  galería, Lightroom, fechas importantes y automatización, equipo, plan). El
  botón «Cómo funciona» de la portada pasa a «Ver el video» (`#video`).
- **Dónde**: `app/(marketing)/inicio/page.tsx` (constante `VIDEO`),
  archivos en `apps/app/public/video/` (`uphotox-presentacion.mp4` 8,7 MB
  comprimido para web, `.jpg` portada, `.vtt` subtítulos para lectores de
  pantalla, apagados por defecto porque el video ya los lleva quemados).
- **`proxy.ts`**: el `matcher` ya no pasa por el proxy los `.mp4`, `.webm` y
  `.vtt` (como imágenes y fuentes). Sin eso, en el host `uphotox.com` toda
  ruta que no es página se redirige a `app.uphotox.com`, y el video habría
  venido de otro origen (bloqueado por COEP `require-corp`).
- **El video se hace fuera del repo** (`D:/reels/uphotox/v/r1/`, skill
  `editor-motion`): guion revisado contra el código por un subagente,
  montaje HyperFrames y auditoría de `video-revisor`. Para cambiarlo, se
  rehace allí y se sustituyen los tres archivos de `public/video/`.
- **Prueba**: `web` amplía con el video (portada, pista de subtítulos,
  controles, sin reproducción automática, enlace desde la portada) y con que
  `uphotox.com/video/…` responde 200 sin redirigir. Local: 21 comprobaciones
  bien.
- **Ojo**: los videos de referencia (`apps/web/video ref/`, ~330 MB) no se
  suben al repo.

### 14 dic 2026 · v0.29.0 · Web de Uphotox y primeros pasos (paso 2 del lanzamiento)

- **Decidido por el usuario**: la empresa es **Upgradix LLC**, de
  **Florida**; el contacto público es **su correo de Upgradix**; sin botón de
  WhatsApp en la web.
- **Web dentro de la misma app** (sin proyecto nuevo): grupo
  `app/(marketing)` con `/inicio`, `/terminos` y `/privacidad`, públicos en
  `proxy.ts`. En `uphotox.com` la raíz muestra `/inicio`, `www` lleva a
  `uphotox.com` y cualquier otra dirección a `app.uphotox.com` (donde vive la
  sesión). El dominio se lee de la cabecera `Host` (en local `nextUrl` trae
  el del servidor).
- **Inicio**: la escena principal es una sesión («Mateo · Smash Cake») que
  cruza el tablero de «Reserva recibida» a «Entregada» mientras aparecen lo
  que pasó en cada etapa (correo, fotos elegidas, Lightroom): una sola
  animación al cargar, quieta con «reducir movimiento». Luego «Lo que deja de
  estar repartido» (hoy → con Uphotox), funciones, tres pasos, precio ($19 o
  $190, 7 días sin tarjeta) y preguntas. Solo cuenta lo que ya existe (sin
  agenda ni depósitos).
- **Legales** (`lib/site.ts` con empresa, estado y correo): términos (prueba,
  plan y cancelación al final del periodo, datos y fotos de los clientes
  responsabilidad del estudio con permiso de los padres para menores,
  CAN-SPAM, IA, uso aceptable, sin garantías, límite de responsabilidad,
  Florida / Miami-Dade) y privacidad (datos, proveedores: Supabase, Vercel,
  Cloudflare, Resend, Stripe, Google Gemini, OpenAI; solo cookies de sesión;
  plazos; derechos; menores; y la frase de «Limited Use» que pide Google
  para la futura conexión con Calendar). **Conviene que un abogado los
  revise** antes de crecer.
- **Primeros pasos** en el Panel de la dueña (`lib/first-steps.ts`,
  probado): WhatsApp, logo y color, ofertas, formulario encendido, primer
  tablero, equipo (opcional) y plan; se marcan solos, «Ocultar» lo guarda en
  el navegador. Mientras se ve, sustituye al aviso «Añade tu WhatsApp».
- **Comprobado**: 258 pruebas de código (nueva `first-steps.test.ts`);
  prueba del navegador nueva **`web`** (16 bien: inicio, enlaces al
  registro, preguntas, legales, dominio `uphotox.com` / `www` / resto, y los
  primeros pasos marcándose y ocultándose); `ajustes` ajustada (el WhatsApp
  ahora sale en los primeros pasos). Revisado con capturas en escritorio y
  móvil. Suite completa en local: 24 pruebas bien (`preguntas-por-paquete`
  falló una vez esperando que la lista se refrescara y pasó al repetirla).


### 14 dic 2026 · v0.28.0 · Prueba gratis y plan de Uphotox (paso 1 del lanzamiento)

Decidido por el usuario: **$19/mes** (o $190/año) y **7 días gratis sin
tarjeta**; el Editor, apagado por defecto. Plan: `docs/plan-lanzamiento.md`.

- **Base de datos** (migración `20261214160000_studio_billing`): en
  `studios`, `billing_status` (trialing/active/past_due/canceled/comp),
  `trial_ends_at` (7 días desde que se crea), periodo, intervalo, ids de
  Stripe, código promo y el último correo de prueba enviado; solo los
  escribe el servidor. `private.billing_open` dentro de `has_permission`:
  un estudio cerrado no ve sus datos (RLS) pero no se borra nada. Función
  `platform_set_studio_billing` (prueba hasta un día o cortesía, con
  registro). Los **3 estudios que había** (prueba, Lente Libre, Memories by
  Lis) quedaron de **cortesía**. Módulos por defecto sin `editor`.
- **App**: reglas puras en `lib/billing.ts` (probadas); `getStudioContext`
  lleva el estado y sin permisos si está cerrado; `requireStudio` manda a
  **`/plan`** (página aparte que funciona cerrada): mensual o anual con
  Stripe Checkout (códigos de promoción; durante la prueba el primer cobro
  espera a que termine), vuelta con sincronización inmediata y «Gestionar
  mi plan» (portal de Stripe). Aviso arriba de la app y «Mi plan» en el
  menú de usuario. `moduleAvailable` exige el plan abierto; formulario y
  galería, 7 días de gracia (`"public"`). Webhook `/api/stripe/webhook`
  (firma; siempre vuelve a leer la suscripción de Stripe). Correos de la
  prueba desde el cron diario de limpieza (`lib/billing-notify.tsx`).
  Superadmin: sección «Suscripción» y estado en la lista.
- **Stripe**: SDK `stripe` 23 (API 2026-11-18). `tools/stripe/configurar.mjs`
  crea el producto «Uphotox», los precios (`uphotox_mensual`,
  `uphotox_anual`) y el portal, y con `--webhook <url>` el webhook. Sin
  `STRIPE_SECRET_KEY` la app funciona y «Elegir plan» dice que los pagos aún
  no están listos.
- **Sandbox de Stripe** «Uphotox» (cuenta de Upgradix): clave en
  `apps/app/.env.local`; `tools/stripe/configurar.mjs` creó el producto, los
  precios ($19 y $190) y el portal.
- **Comprobado**: 255 pruebas de código (nuevas: `billing.test.ts`, notas
  del superadmin, `moduleAvailable` con gracia); prueba del navegador nueva
  **`suscripcion`** (27 bien: prueba de 7 días, aviso, `/plan`, cierre al
  terminar y RLS, formulario abierto en la gracia y cerrado después,
  correos una sola vez, superadmin prueba/cortesía con registro, webhook
  sin firma, y **pago real en el sandbox con la tarjeta de prueba**: vuelve
  a «¡Gracias! Plan activo», estudio activo mensual, primer cobro al
  terminar la prueba, y «Gestionar mi plan» abre el portal de Stripe). Los
  campos de tarjeta de Stripe están en marcos seguros: la prueba hace clic y
  escribe en su posición. Suite completa en local: todo bien (`ajustes`
  ajustada al Editor apagado; `tableros` falló una vez el correo «tarjeta
  movida» y pasó al repetir). Advisors: solo el aviso de siempre.


### 14 dic 2026 · Plan de lanzamiento (agenda, cobros, suscripción) — sin código

Eliza ya promociona Uphotox. El usuario pidió analizar qué falta para que un
estudio lleve todo su flujo en Uphotox y para cobrarle. Plan completo en
**`docs/plan-lanzamiento.md`**: qué damos hoy, comparación con Pixieset,
HoneyBook, Dubsado, Studio Ninja y GoHighLevel, lo que falta por bloques
(lanzamiento comercial, agenda, depósitos con Stripe Connect, contratos y
galería de entrega), costes de infraestructura y precio, orden de trabajo y
notas técnicas de Stripe.

- **Decidido**: Editor apagado por defecto para estudios nuevos; orden
  cobro de Uphotox → web → agenda → depósitos; páginas y correos para
  clientes solo en español por ahora; 0 % de comisión sobre los depósitos.
- **Precio**: el usuario quiere validar barato ($15–19). Propuesto $19/mes
  de lanzamiento (para siempre a quien entre ahora), $190/año, 14 días
  gratis sin tarjeta; pendiente de confirmar.
- **Costes** (comprobados el 14 dic): Supabase está en el **plan gratis**
  (sin copias de seguridad diarias); Vercel Hobby **no permite uso
  comercial**. Al cobrar: Vercel Pro $20 + Supabase Pro $25 + Cloudflare
  $5 + dominio ≈ $51/mes fijos (≈ $71 con Resend Pro); ~$1–2 por estudio.
  Con $19 bastan 3–4 estudios para cubrirlo.


### 7 dic 2026 · Superadmin: anuncios en galerías y formularios · v0.27.0
**Pedido**: desde el superadmin, poner anuncios en las galerías (y en el
formulario de reserva) que los estudios mandan a sus clientes: una barra
arriba, fina pero llamativa, tipo marquesina, para anunciar Upgradix
(automatización, webs, agentes de IA) a esos clientes.

**Qué se hizo**
- Base de datos (`20261207174853_platform_announcements.sql`): tabla
  `platform_announcements` (texto ≤160, enlace solo https, texto del
  enlace, dónde se ve, estudios — null = todos —, fechas, encendido,
  clics; solo clave de servicio) y RPC `platform_announcement_click`, que
  suma el clic y devuelve el enlace solo si está encendido.
- Reglas puras en `lib/announcements.ts` (probadas): estado (apagado,
  programado, activo, terminado), qué se ve en cada página y estudio (hasta
  3, los más nuevos), enlace https, UTM, velocidad de la marquesina.
- Barra `components/announcement-bar.tsx`: oscura (encaja con cualquier
  color de estudio), etiqueta «Anuncio» con un punto que late, el texto
  pasando de derecha a izquierda, enlace en dorado que abre en otra
  pestaña, se para al pasar el ratón, quieta con «reducir movimiento» y
  × para ocultarla durante la visita (sessionStorage). Va en la galería del
  cliente (`/g/<código>`) y en el formulario (`/reservar/<dirección>`), no
  en las pantallas de «no disponible» ni en el formulario incrustado en la
  web del estudio.
- Clics: `/a/<id>` (pública en `proxy.ts`) cuenta y redirige al enlace
  guardado con `utm_source=uphotox`, `utm_medium=gallery|booking`,
  `utm_campaign=anuncio-<id>`.
- Panel: «Anuncios» en el menú del superadmin; lista con estado, dónde, a
  qué estudios, fechas, clics e interruptor; editor (`nuevo` y `<id>`) con
  vista previa en directo y borrar con confirmación.
- Documentado en `docs/plan-superadmin.md`, `docs/mapa-funciones.md` y
  `CLAUDE.md`.

**Prueba**: 6 pruebas de reglas; prueba del navegador nueva `anuncios`
(21 comprobaciones en local: crear limitado a un estudio temporal, vista
previa, barra en galería y formulario, no en el incrustado, clic contado
con UTM, id inventado 404, ocultar y que siga oculto al recargar, apagar
desde la lista, enlace muerto al apagar, borrar). Capturas en escritorio y
móvil revisadas. Compilación de app y API con 241 + 8 pruebas en verde;
revisor de seguridad de Supabase: solo el aviso de siempre.

### 6 dic 2026 · v0.26.0 · Módulos por estudio, «Marketing» y «Fechas importantes»

Pedido del usuario tras ver la v0.25: (1) todo lo que se construye debe
poder encenderse por estudio desde el superadmin; (2) no le gustó Campañas y
Seguimientos separados («nadie va a crear seguimientos»), hay que guiarse por
GoHighLevel; (3) «Familia» no se entendía: ¿se rellena sola? (no: Lente
Libre tenía 0 personas, las preguntas del formulario eran texto libre).
Decidió: un módulo y un menú; «Fechas importantes»; interruptores para CRM,
Ofertas y Formulario; que el formulario las rellene, sin tocar el formulario
de Lente Libre.

- **Módulos** (migración `20261206213000_modules_crm_catalog_booking`):
  `crm`, `catalog`, `booking` nuevos en `studios.modules` (encendidos en todos
  los estudios y por defecto); `has_permission` cuenta `tasks.*` como de
  `campaigns`; trigger `private.require_module('<módulo>')` en las tablas de
  cada módulo (client_tags/people/activities, tasks, session_types, packages,
  package_products, extras, card_extras, booking_forms, booking_questions):
  bloquea escrituras de miembros con el módulo apagado (el service role y las
  cascadas pasan). En la app: `MODULES` con `requires` (Marketing → CRM,
  Formulario → Ofertas; `withRequirements` en la acción del superadmin y el
  formulario de acceso enciende/apaga los dos), `requireModule()` en las
  páginas, `module` en el menú y en los apartados de Ajustes; el formulario
  público se cierra con `moduleAvailable` (booking y catalog); la tarjeta
  oculta «Paquete» sin Ofertas; la ficha del cliente sin CRM muestra solo
  datos y sesiones, y la lista oculta estados y etiquetas.
- **Marketing** (módulo `campaigns`): menú único con pestañas
  (`campanas/components/marketing-tabs.tsx`): Automatizaciones (`/campanas`),
  Envíos (`/campanas/envios`), Tareas (`/campanas/tareas`, antes
  `/seguimientos`, que redirige). Sin `campaigns.manage` el menú abre en
  Tareas. Una automatización manda el correo, crea una tarea o las dos
  (`email_campaigns.send_email`, `task_title`, `task_assignee`; `subject` y
  `body` pueden ser null si solo crea tareas); editor «Qué hace»
  (`ActionsEditor`); plantilla nueva «Aviso al equipo: escribir por
  WhatsApp» (solo tarea) y «Bebé en camino» crea además «Llamar a {nombre}».
  El cron recorre todos los estudios con Marketing: correos solo con el
  canal encendido, tareas siempre (`tasks.campaign_id` + `occurrence`, una
  vez por cliente y fecha; para la dueña si no se elige a nadie). El Panel
  muestra «Tus tareas de hoy»; el contador del menú va en «Marketing».
- **Fechas importantes**: la sección de la ficha (`important-dates.tsx`) y
  todos los textos; en el formulario de reserva cada pregunta de texto o
  fecha tiene «Guardar en la ficha del cliente» (`booking_questions.fills`:
  nombre del niño/a, fecha de nacimiento, fecha prevista de parto).
  `peopleFromAnswers` (`lib/booking.ts`) arma las fechas (el nombre sale de
  la pregunta «nombre», si no del título de la tarjeta) y
  `saveBookingPeople` (`lib/booking-people.ts`) las guarda tras la reserva
  sin duplicar (un hijo con el mismo nombre solo recibe la fecha si no tenía;
  el bebé en camino se actualiza). El formulario de Lente Libre no se tocó:
  para usarlo, el estudio cambia «¿Cuándo es su cumpleaños?» a tipo fecha y
  marca «Fecha de nacimiento», y en Embarazadas pregunta la fecha prevista.
- **Comprobado**: 235 pruebas de código (nuevas: módulos y dependencias,
  `tasks.manage` → Marketing, fechas desde el formulario); prueba del
  navegador nueva `modulos` (superadmin: interruptores y dependencias; sin
  CRM, Marketing, Ofertas o Formulario: menú, páginas, base de datos y
  formulario cerrado; y todo de vuelta); `crm`, `campanas` (tareas de las
  automatizaciones, pestañas, quien no gestiona va a Tareas), `reserva` (la
  reserva rellena «Fechas importantes») y `ajustes` ampliadas; el resto de
  la suite (ofertas, preguntas, compartir, fechas, galería, marca, equipo,
  tableros…) en local, todo bien (`buscador` falló una vez esperando la
  página y pasó al repetirla). Advisors de Supabase: solo el aviso de
  siempre (contraseñas filtradas).


### 6 dic 2026 · v0.25.1 · El logo no salía en los correos

- **Qué pasaba**: en los correos (prueba de campaña de Lente Libre) el logo
  salía roto o como un recuadro negro con letras apenas visibles. Los logos se
  guardaban como **WebP** (`compress-image.ts` elegía WebP si el navegador
  podía): Outlook no lo abre y otros (p. ej. el proxy de imágenes de Gmail)
  pintan su transparencia de negro; el logo de Lente Libre es negro sobre
  transparente, de ahí el recuadro negro. Afectaba a todos los correos con
  logo (campañas, avisos de etapa, galería lista), no solo a campañas.
- **Arreglo**: opción `png` en `compressImage` (sustituye a `alpha`); el logo
  se sube siempre como PNG de 600 px con transparencia, y si pasa de 500 KB se
  reintenta a 400 px (`components/brand-image-field.tsx`). La portada y las
  fotos de sesión siguen en JPEG.
- **Logos ya subidos**: los 3 que había en WebP (estudios 6, 24 Lente Libre y
  34 Memories by Lis) se convirtieron a PNG con sharp (mismo tamaño y
  transparencia), se cambió `brand_logo_path` y se borró el WebP viejo
  (script de un solo uso, fuera del repo).
- **Comprobado**: prueba del navegador `marca` (68 bien) ahora exige que el
  logo se guarde como PNG; tipos y Biome de los archivos tocados.


### 6 dic 2026 · Campañas de correo y canales (v0.25.0)
**Pedido**: publicar la v0.24.0 para ver el CRM, y tener ya canales que se
encienden y **campañas de correo**: según la etapa, el cumpleaños del niño o
la fecha de parto de una embarazada.

**Qué se hizo**:
- Publicada la **v0.24.0** (push de `main` y la etiqueta; las dos apps de
  Vercel en READY).
- Migraciones `email_campaigns` y `campaign_send_subject`: módulo nuevo
  **«campaigns»** (encendido en todos los estudios, se apaga desde el panel
  de plataforma) con el permiso `campaigns.manage`; en `studios`,
  `email_campaigns_enabled` y `postal_address` (no se enciende sin
  dirección); en `clients`, `unsubscribed_at` y `email_token` (enlace de
  baja); relación nueva **«Bebé en camino»** (`expected`, la fecha es la
  prevista de parto); tablas `email_campaigns` y `email_campaign_sends`
  (cada correo, escrito solo por el servidor, una vez por cliente y fecha).
- **Ajustes → Canales**: interruptor del correo con la dirección postal
  (CAN-SPAM) y el remitente; WhatsApp, Instagram y Messenger
  «Próximamente».
- **Campañas** (`/campanas`, menú propio): cinco plantillas (meses y
  cumpleaños, bebé en camino, pedir reseña, temporada, en blanco); editor
  con destinatarios (etapa, etiqueta, estado, tipo de sesión, familia, con
  la cuenta en vivo) o disparador (días antes de los 3/6/9/12 meses y
  cumpleaños, días antes o después del parto, días tras entrar en una
  etapa), texto con {nombre} {hijo} {edad} {sesion} {estudio}, botón (con
  atajo al formulario de reserva), vista previa con la marca, «Enviarme
  una prueba» y «Enviar ahora»; informe de cada campaña.
- Envío: lotes de 100 con la API de lotes de Resend y cabecera de baja de
  un clic; si Resend corta por el cupo, lo que falta queda en cola. Cron
  diario `/api/cron/campaigns` a las 14:00 UTC (9–10 h en Miami): pone en
  cola las automáticas del día (y de los 2 días anteriores si falló) y
  envía todo lo pendiente.
- Baja: `/baja/<token>` (con la marca del estudio, también para volver a
  recibirlas) y `POST /api/baja/<token>`; la ficha del cliente lo muestra
  («me pidió volver» para `clients.manage`) y el historial enseña cada
  campaña recibida.
- Código: `lib/campaigns.ts` (reglas, 🧪 `campaigns.test.ts`),
  `lib/campaign-send.ts`, `lib/campaign-data.ts`, `lib/campaign-presets.ts`,
  `app/actions/campaigns.ts`, `channels.ts`, `unsubscribe.ts`, plantilla
  `packages/email/templates/campaign.tsx`.

**Cómo se comprobó**: tipos, Biome, 227 pruebas de código; prueba del
navegador nueva `campanas` (28 comprobaciones) con correos de verdad a
`delivered+…@resend.dev`: canal rechazado sin dirección y encendido con
ella, envío a «Entregado» (cuenta 1 · 1 sin correo · 1 dado de baja; sale
solo a quien toca), dos automáticas (Teo cumple 6 meses en 7 días; Luna
nace en 45 días) que el cron manda una sola vez, historial del cliente,
página de baja y un clic, y permisos. Las pruebas de lo que se tocó
(crm, equipo, ajustes, tableros, reserva, buscador, fechas), en local en el
puerto 3005: bien; `ajustes` se actualizó por la sección nueva «Canales» y
`tableros` falló una vez esperando el correo «tarjeta movida» y pasó al
repetirla. Build de producción correcto. Capturas revisadas de
Canales, Campañas, el editor y la ficha (de ahí salió un arreglo: «Bebé en
camino» decía «nació el»).

### 4 dic 2026 · CRM, fase 1: ficha del cliente y seguimientos (v0.24.0)
**Pedido**: convertir Clientes en un CRM sencillo (seguimientos, campañas,
correos con Resend…) y pensar bien cómo hacerlo.

**Decisiones del usuario**: público = estudios en EE. UU. (~1000 clientes o
menos); los clientes escriben sobre todo por WhatsApp (WhatsApp Business,
contestan varias personas), también Instagram y Messenger; cada estudio
conecta sus canales; empezar por la fase 1.

**Plan** (`docs/plan-crm.md`): fase 1 ficha y seguimientos (hecha); 2
bandeja de conversaciones con Instagram y Messenger; 3 WhatsApp por
«coexistencia» (hace falta que Uphotox sea Tech Provider de Meta); 4
segmentos y campañas **solo por correo** (Meta no entrega plantillas de
marketing de WhatsApp a números de EE. UU. desde abril 2025; Resend gratis
no alcanza: 100/día); 5 automatizaciones (cumpleaños, reseñas,
reactivación) con un cron del Worker de Cloudflare.

**Qué se hizo**:
- Migraciones `crm_phase1` y `tasks_keep_on_card_delete`: tablas
  `client_tags`, `client_people` (familia con fecha de nacimiento),
  `client_activities` (lo que apunta el equipo en el historial) y `tasks`
  (seguimientos), con RLS; permiso nuevo `tasks.manage`. Borrar una tarjeta
  ya no borra su seguimiento (se queda sin la tarjeta).
- **Ficha del cliente** `/clientes/<id>` (la lista ya no abre un panel):
  estado calculado, valor en sesiones (paquete + extras a precios de
  Ofertas), contacto, etiquetas al instante, familia con edad y próximo
  hito (3, 6, 9, 12 meses y cumpleaños), seguimientos del cliente,
  sesiones, datos e **historial** (notas, llamadas, WhatsApp, correos,
  reuniones + los movimientos, correos y galería de sus tarjetas + los
  seguimientos hechos).
- **Seguimientos** `/seguimientos` (menú con el número de pendientes de hoy
  o atrasados): atrasados, hoy, próximos, sin fecha y hechos (7 días);
  «Míos», «Encargados a otros» y, con `tasks.manage`, «Todo el equipo».
  Cualquiera puede encargar uno a otro miembro. Al lado, **próximas fechas**
  de 30 días con «Crear seguimiento».
- Lista de clientes: «Nuevo cliente» sin tarjeta, filtros por estado y por
  etiqueta, búsqueda también por hijos y etiquetas.
- Código: reglas puras `lib/crm.ts` (🧪 `crm.test.ts`, 15 pruebas), datos
  `lib/crm-data.ts`, acciones `app/actions/crm.ts` y `app/actions/tasks.ts`,
  componentes `components/tasks.tsx` y `clientes/[clientId]/`. Las frases del
  historial de una tarjeta pasaron a `lib/card-history.ts` (las usan la
  tarjeta y la ficha).

**Cómo se comprobó**: tipos, Biome en los archivos tocados, 211 pruebas de
código; prueba del navegador nueva `crm` (29 comprobaciones: crear cliente,
etiquetas, familia, nota, seguimiento con contador, «Hoy», marcar hecho,
filtros, búsqueda por el hijo, RLS de un miembro sin permisos, la tarjeta
borrada conserva su seguimiento y otro estudio no ve nada); la batería
completa en local (19 pruebas): bien salvo `galeria` y `marca`, que cargan
fotos de R2 y no pueden pasar en el puerto 3005 (el CORS del bucket solo
admite localhost:3000; no tocan nada de este cambio); `compartir` pasó al
arrancar el servidor con `NEXT_PUBLIC_APP_URL=http://localhost:3005`, y
`telefono-cliente` y `tipos-de-sesion` pasaron al repetirlas (fallo puntual
de Chrome y de tiempo). Build de producción correcto.
Capturas revisadas de la ficha, Seguimientos y la lista. Ojo: en este PC el
puerto 3000 lo usa otro proyecto (ABAR); las pruebas se corrieron contra
`APP_URL=http://localhost:3005`.

### 30 nov 2026 · Mapa de funciones y pruebas del navegador en el proyecto
**Pedido**: un «feature map» para encontrar fallos fácilmente.

**Qué se hizo**:
- **Las pruebas del navegador se guardan ahora en el proyecto**
  (`tools/pruebas-navegador/`). Antes vivían en una carpeta temporal de
  Windows que se puede borrar al reiniciar. La parte común (Supabase,
  Chrome sin ventana, PASS/FAIL) está en `lib/entorno.mjs` y cada prueba en
  `pruebas/<nombre>.mjs`, en español: buscador, tableros, equipo,
  telefono-cliente, zona-horaria-al-crear, recuperar-contrasena, fechas,
  ajustes, marca, ofertas, ofertas-en-lista, tipos-de-sesion, ofertas-con-ia,
  preguntas-por-paquete, arrastrar-preguntas, reserva, compartir y galeria.
  `node correr.mjs` las corre todas y dice BIEN o MAL por prueba
  (`--produccion` para producción, `--sin-ia`, o solo las que se nombren);
  la salida completa queda en `capturas/registros/`. Guía:
  `tools/pruebas-navegador/README.md`. Fuera de Biome a propósito (son
  scripts densos).
- Guardadas también cuatro antiguas que no estaban en la pasada final:
  **galería de punta a punta** (subir a R2, enviar, el cliente elige y
  confirma, borrar; en producción en los dos dominios), recuperar la
  contraseña, teléfono en «Añadir cliente» y zona horaria al crear el
  estudio.
- **Mapa de funciones** (`docs/mapa-funciones.md`): cada pantalla y acción
  con su dirección, permiso, archivos y la prueba que la vigila; correos,
  tareas automáticas y, al final, los huecos ordenados por riesgo. Regla
  nueva en `CLAUDE.md`: cada función nueva o cambiada actualiza su fila y
  tiene prueba.
- **Dos pruebas nuevas** para los huecos más grandes: `tableros` (38
  comprobaciones: crear tablero desde la plantilla, añadir, configurar y
  borrar etapa, añadir cliente, el cliente recibe el correo de la etapa,
  mover con «Mover a…» y arrastrando, una fotógrafa la mueve y la dueña
  recibe «tarjeta movida», sin permiso no puede editar, notas, historial,
  borrar tarjeta con el cliente conservado, móvil con una etapa a la vez,
  renombrar y borrar el tablero) y `equipo` (24: crear una fotógrafa con
  «solo asignados» y sin «Ver clientes», que solo vea su tarjeta, que no
  llegue a Clientes, Equipo ni Ajustes ni por la dirección, que la base de
  datos le niegue leer lo ajeno, editar otra tarjeta, borrar clientes o
  darse permisos, que otro estudio no vea nada, apagar «solo asignados» y
  borrarla).
- Al cruzar el mapa con el código: **el borrado automático de las fotos de
  galerías a los 60 días no está hecho** (ya estaba en Pendientes, pero
  `CLAUDE.md` lo daba por hecho; corregido).

**Comprobado en local**: las 18 pruebas en verde con `node correr.mjs`, con
las mismas comprobaciones que antes de moverlas. Una vieja (galería) fallaba
porque el título del diálogo se muestra en mayúsculas: arreglada la prueba,
no la app. Al revisar si una fotógrafa con «solo asignados» podía leer todos
los clientes, resultó que la base de datos ya lo limita bien a los de sus
tarjetas; queda como comprobación en `equipo`.

### 30 nov 2026 · v0.23.1 · La búsqueda abre la tarjeta
**Pedido**: al buscar un cliente en el buscador general y tocar el
resultado, llevaba al tablero pero no abría la ficha (el panel lateral de la
tarjeta).

**Causa**: el enlace de cada resultado (`app/(authenticated)/search/page.tsx`)
iba a `/tableros/<id>` sin `?tarjeta=<id>`; el tablero ya sabía abrir una
tarjeta con ese parámetro (lo usan Clientes y Galerías).

**Qué se hizo**:
- El resultado enlaza a `/tableros/<id>?tarjeta=<id>`: se abre la tarjeta
  con el cliente (nombre, correo, teléfono).
- Mismo fallo en el correo a la dueña cuando alguien mueve una tarjeta
  (`lib/notify.tsx`, plantilla `stage-moved.tsx`): el botón pasa a
  «Abrir tarjeta» y abre esa tarjeta. Revisados los demás enlaces a
  tableros: los que apuntan a una tarjeta ya llevaban el parámetro.

**Comprobado en local**: tipos, Biome, 196 pruebas. Navegador,
`verify-search.mjs`, 7 comprobaciones: buscar por nombre del cliente desde
otro tablero (el enlace lleva la tarjeta, se abre su panel con nombre y
teléfono), buscar por título una tarjeta de otro tablero, volver a buscar y
abrir otra (abre la nueva, no la anterior), y en el móvil. Cada tablero de
prueba tiene una segunda tarjeta, para que no valga «se abrió alguna».

### 29 nov 2026 · v0.23.0 · «Ofertas» y vista en lista
**Pedido**: donde dice «Catálogo», poner «Ofertas», y permitir otras vistas
(en lista).

**Qué se hizo**:
- **Nombre**: «Catálogo» pasa a «Ofertas» en todo lo que ve el estudio
  (menú de Ajustes, título, índice de Ajustes, «Todavía sin ofertas»,
  textos del formulario y de la tarjeta, mensajes). La página está ahora en
  `/ajustes/ofertas` (carpeta movida con git) y `/ajustes/catalogo`
  redirige ahí, para que no se rompa ningún enlace guardado. En el código
  sigue llamándose catálogo (`lib/catalog.ts`, `catalog-editor.tsx`…).
- **Vista en lista** («Tarjetas» / «Lista», arriba a la derecha): una tabla
  con cada sesión (foto, nombre, cuántos paquetes, estado) y sus paquetes
  debajo (precio, fotos, libro y canvas, activo o desactivado; lo
  desactivado atenuado) y otra con los extras. Las mismas acciones que en
  tarjetas: editar (los mismos diálogos), desactivar o activar, quitar,
  «Añadir paquete» en cada sesión y «Añadir extra». La vista elegida se
  recuerda en ese navegador. En el móvil la tabla se desplaza dentro de su
  caja.
- Código: `ListView`, `ViewSwitch` y `ExtraDialog` (sacado del panel de
  extras para usarlo en las dos vistas) en `ajustes/ofertas/catalog-editor.tsx`;
  redirección en `ajustes/catalogo/page.tsx`.

**Comprobado en local**: tipos, Biome, 196 pruebas. Navegador,
`verify-list.mjs`, 27 comprobaciones (menú «Ofertas», cambiar de vista,
filas con sus datos, orden, se recuerda al recargar, editar, añadir,
desactivar y activar desde la lista, diálogos de sesión y extra, volver a
tarjetas, móvil). Actualizadas al nuevo nombre y repetidas las demás
pruebas del navegador (`verify-catalog.mjs` comprueba también que la
dirección vieja lleva a la nueva).

### 29 nov 2026 · v0.22.0 · Crear el catálogo con IA (fase 4)
**Pedido**: la fase 4 del plan de formularios, la IA, sin importar Typeform
(«dudo que los otros estudios lo usen»).

**Qué se hizo** (Ajustes → Catálogo → «Crear con IA»):
- El estudio pega su lista de precios y/o sube hasta 4 capturas (se
  comprimen en el navegador para caber en una petición). Gemini Flash (el
  mismo proveedor que el Editor) devuelve un JSON con un esquema fijo:
  tipos de sesión (con su texto si el material trae promoción), paquetes
  (precio, fotos, libro y canvas con medida, qué incluye), extras (de una
  sesión o de todas), preguntas por sesión (como mucho una «título de la
  tarjeta») y comunes, y avisos de lo que no pudo leer.
- **Nada se guarda sin revisar**: la propuesta sale marcada en una lista;
  lo que el estudio ya tiene sale como «Ya lo tienes» y no se puede añadir;
  desmarcar una sesión quita sus paquetes y preguntas. «Añadir 3 tipos de
  sesión, 7 paquetes…» crea solo lo marcado. Si no había formulario, se
  crea apagado con esas preguntas.
- El servidor no se fía de nada: limpia lo que devuelve la IA y lo que
  manda el navegador (longitudes, precios entre 0 y 99.999, tipos de
  pregunta, medidas, nada de preguntar teléfono ni correo, que el
  formulario ya pide) y vuelve a comparar con el catálogo del momento.
- Cada uso queda en `catalog_ai_runs` (migración `catalog_ai_runs`:
  tokens, imágenes, si salió bien; solo escribe el servidor; lo ven los que
  tienen «Ajustes»). Tope: 20 usos al día por estudio.
- La clave `GEMINI_API_KEY` se añadió en Vercel (`uphotox-app`,
  producción); sin ella el botón dice que no está disponible.
- Código: `lib/catalog-ai.ts` (prompt, esquema, limpieza, comparación,
  selección; con pruebas), `lib/gemini.ts`, `app/actions/catalog-ai.ts`,
  `ajustes/catalogo/catalog-ai.tsx`, `lib/booking-form-setup.ts` (crear
  el formulario, sacado de `booking-settings.ts` para usarlo también aquí).

**Fallos encontrados por las pruebas antes de publicar**:
- Al pulsar «Añadir», el libro y el canvas de los paquetes se perdían (el
  servidor no reconocía las medidas en el formato que devuelve el
  navegador). Corregido, con una prueba de la vuelta completa.
- Una vez la IA leyó «$455» en una captura que decía «$450» (lo mezcló con
  otra sesión del texto). Se reforzó la instrucción (copiar cada precio tal
  cual, sin tomarlo de otra sesión) y la revisión avisa de comprobar los
  precios; en las pasadas siguientes los leyó bien.
- La IA dejaba sin descripción el paquete de Navidad cuando venía en un
  párrafo de promoción («20 minutos en nuestro set…»). Se le explicó qué va
  al paquete y qué a la sesión, y la descripción pasó a ser obligatoria en
  el esquema (vacía si no hay nada): 3 de 3 pasadas bien.
- En una de unas 12 pasadas la IA propuso solo la sesión que el estudio ya
  tenía (no se pudo reproducir). Si pasa, basta con «Volver» y «Proponer»
  otra vez; queda anotado por si se repite.

**Comprobado en local**: tipos, Biome, 196 pruebas (13 nuevas de la IA).
Navegador con Gemini de verdad, `verify-ai.mjs`, 30 comprobaciones: lista
de precios + una captura con otra sesión (la lee de la imagen), reconoce la
sesión y el paquete que el estudio ya tiene, libro y canvas con medidas,
extras, condiciones como casilla, ninguna pregunta de contacto, desmarcar
una sesión y un paquete, lo añadido en la base de datos (sin repetir nada,
la decoración ligada a Smash Cake, formulario creado apagado, un solo
título por lista), el uso registrado con sus tokens, el tope de 20 al día
sin llamar a la IA, permisos. La IA tarda unos 15–25 s y gasta unos 2.000
tokens de entrada y 2.000 de salida por uso. Repetidas las demás pruebas del
navegador.

### 29 nov 2026 · v0.21.0 · Preguntas según el paquete y desactivar sin borrar
**Pedido** (con capturas del Typeform): Retratos lleva las tres ofertas
digitales ($345, $485, $685) elija digitales o impresas; las sesiones de
temporada (Navidad) se tienen que poder desactivar en vez de quitar; y las
sesiones de 12 fotos son «estudio o exterior» mientras que las de 20
incluyen los dos, así que esa pregunta depende del paquete (por eso el
Typeform tenía condiciones).

**Qué se hizo**:
- **Preguntas según el paquete** (migración `question_packages`:
  `booking_questions.package_ids`, solo se añade la columna; un check impide
  ponerla en las preguntas comunes). En el diálogo de una pregunta de un
  tipo de sesión con más de un paquete: «¿Con qué paquetes se pregunta?» →
  «Con todos» / «Solo con algunos» y las casillas de sus paquetes. La lista
  dice «Solo con: …». El formulario la pregunta solo con esos paquetes y el
  servidor (`checkBooking`) hace lo mismo: no exige una obligatoria que el
  cliente no vio y descarta su respuesta si cambió de paquete. Reglas en
  `lib/booking.ts` (`asksWith`, `askedQuestions`, `packageCondition`).
- **Desactivar / Activar** en el catálogo (sesiones, paquetes y extras;
  icono del ojo). Usa el mismo `archived_at` de antes, ahora llamado
  «Desactivado» en todas partes (también en la tarjeta). Las sesiones
  desactivadas salen abajo como paneles completos, editables, con su
  explicación; en Ajustes → Formulario siguen sus preguntas («Navidad ·
  desactivado»). «Quitar» sigue borrando lo que no se usa.
- **Arreglo de la v0.20.0**: el editor de preguntas seguía limitando la
  ayuda a 300 caracteres (la base de datos ya admitía 1000), así que no se
  podían guardar las condiciones largas desde Ajustes. Ahora usa el mismo
  límite (`MAX_QUESTION_HELP`) y la prueba guarda 857 caracteres desde el
  editor.
- **Lente Libre** (datos, `load-ll-2.mjs`): Retratos con $485 y $685
  digitales (además del $345); «¿Dónde quieres la sesión?» solo con los
  paquetes de 12 fotos en Niños, Embarazadas y Retratos.

**Comprobado en local**: tipos, Biome, 183 pruebas (nuevas: preguntas según
el paquete, la condición del editor, la respuesta oculta descartada en el
servidor). Navegador, `verify-conditions.mjs`, 35 comprobaciones: crear la
pregunta con dos paquetes, sin marcar ninguno no deja, la lista lo dice,
editar la conserva, «Con todos» la quita; las condiciones de 857 caracteres
se guardan desde el editor; la base de datos no deja paquetes en una común;
desactivar Navidad y un paquete (no salen en el formulario, siguen
editables, pestaña «· desactivado»), activarlos de nuevo; cliente en el
móvil: con 20 fotos no sale la pregunta, con 12 sí y es obligatoria, la
reserva lleva la respuesta y, si cambia a 20, la tarjeta no la lleva.
Repetidas las demás pruebas del navegador (formulario, catálogo, Ajustes,
marca, compartir, foto y texto, arrastre, fechas).

### 28 nov 2026 · v0.20.0 · Foto y texto por tipo de sesión; el formulario de Lente Libre
**Pedido**: tras comparar con el Typeform, en vez de condiciones: foto y
texto por tipo de sesión, y cargar en Uphotox el catálogo y las preguntas
reales de Lente Libre. Las bodas no están conectadas: se dejan fuera.

**Qué se hizo**:
- **Foto y texto por tipo de sesión** (migración `session_type_photo`:
  `session_types.description` y `photo_path`, solo se añaden columnas).
  En Ajustes → Catálogo el lápiz de cada tipo abre «Editar tipo de sesión»
  (nombre, texto, foto). La foto va al bucket público `studio-brand`
  (`<estudio>/session-<uuid>.jpg`, comprimida a 1200 px); cambiarla o
  quitarla borra la anterior; borrar el tipo borra su foto, archivarlo la
  conserva. En el formulario: la foto en la lista de sesiones y el texto al
  elegir la sesión.
- **Casillas de aceptación con las condiciones completas**: la ayuda de una
  pregunta pasa de 300 a 1000 caracteres (misma migración) y, en una casilla
  de aceptación, sale encima de la casilla.
- **Lente Libre** (datos, no código; script `load-ll-typeform.mjs` en el
  scratchpad, solo añade):
  - Tipos de sesión en el orden del Typeform (Navidad primero), con las
    fotos del Typeform y el texto de la promo de Navidad.
  - Paquetes que faltaban: «Mini sesión navideña» ($199, 5 fotos), Niños
    $685 y $785 (libro 8x11 + canvas 16x20), Embarazadas $585 y las tres
    con libro ($395, $525, $725 con canvas).
  - Formulario **apagado** `/reservar/lente-libre` con el destino del
    webhook de Make, correo obligatorio y el mensaje de gracias del
    Typeform. Preguntas: dónde quiere la sesión (Niños, Embarazadas,
    Retratos), nombre, edad y cumpleaños del niño (Niños, Smash Cake; en
    Navidad nombre y edad), tiempo de embarazo, las dos condiciones del
    Typeform como casillas (entrega de fotos; depósito y cancelación) y
    «¿Tienes alguna duda?».
  - Sin tocar: Retratos (solo $345, el Typeform tenía un fallo ahí) y los
    extras: lo decide el estudio (en Pendientes).
- Código: `app/actions/catalog.ts`, `ajustes/catalogo/catalog-editor.tsx`
  (`TypeHeader`, `TypeDialog`), `components/brand-image-field.tsx` (tipo
  «session»), `lib/brand-files.ts`, `lib/catalog-data.ts`,
  `reservar/[slug]/components/booking-form.tsx`.

**Comprobado en local**: tipos, Biome, 180 pruebas (una nueva: la ayuda de
1000). Navegador, `verify-types.mjs`, 41 comprobaciones: guardar el texto
(con emojis y saltos de línea), subir, cambiar y quitar la foto (el archivo
viejo se borra, comprimida a 1200 px), la miniatura en el catálogo; en el
móvil la foto solo en la sesión que la tiene, el texto al elegirla y no en
otra, nada se sale de la pantalla, las condiciones encima de la casilla;
límites de la base de datos (texto y ayuda de 1000, la foto solo en la
carpeta del estudio); un miembro sin «Ajustes» y otro estudio no pueden
cambiar nada; borrar un tipo sin paquetes borra su foto y archivar uno con
paquetes la conserva. Repetidas las pruebas del formulario, catálogo,
Ajustes, marca y compartir.

### 28 nov 2026 · Comparación con el Typeform de Lente Libre
**Pedido**: ver qué condiciones usa de verdad el Typeform antes de programar
las condiciones («si responde X, pregunta Y»).

**Cómo**: con un token de Typeform de solo lectura (`TYPEFORM_TOKEN` en
`apps/app/.env.local`) se leyó «Agendar Lente Libre Miami» (41 preguntas,
35 reglas) y se simuló el recorrido de cada tipo de sesión (scripts en el
scratchpad, sin código en el repo).

**Qué se vio**:
- Las rutas que se usan hoy dependen solo del **tipo de sesión** (qué
  preguntas salen: nombre, edad y cumpleaños del niño; tiempo de embarazo) y,
  en Niños y Embarazadas, de **«digitales» o «impresas»** (qué lista de
  ofertas sale). Uphotox ya cubre lo primero (preguntas por tipo) y lo segundo
  con todos los paquetes del tipo en una sola lista.
- Las únicas condiciones de verdad por respuesta (invitaciones de boda, video
  de boda) están en la rama de **bodas, que ya no se puede alcanzar** (no hay
  opción «Boda»). Tampoco se alcanzan: Día de las Madres, San Valentín,
  «Sesión de estudio», maquillaje, la pregunta de regalos y dos listas de
  ofertas de estudio ($375/$455 y $395/$525).
- **Fallo en el Typeform**: «Retratos (solo adultos)» acaba en la lista de
  ofertas de Niños digital ($345…, «fotos con los padres y hermanos») elija
  lo que elija, y ve el extra de Smash Cake.
- Lo que el Typeform tiene y Uphotox no: **foto por tipo de sesión**, un
  **texto por tipo** (la promo de Navidad: qué incluye, $199) y el nombre del
  niño dentro de la pregunta («¿Qué edad va a cumplir Sofía?»).

**Conclusión**: las condiciones no hacen falta para dejar el Typeform; lo que
falta es foto y texto por tipo de sesión y cargar el catálogo y las preguntas
reales de Lente Libre.

### 28 nov 2026 · v0.19.0 · Compartir el formulario: QR y en tu web
**Pedido**: empezar la fase 3 del formulario. Orden propuesto: primero lo
pequeño y útil enseguida (QR y código para insertar), después condiciones
(«si responde X, pregunta Y») y varios formularios.

**Qué se hizo** (Ajustes → Formulario de reserva → bloque «Compartir»):
- **QR** del enlace del formulario, con descarga en PNG de 1200 px (para
  imprimir) y en SVG. Librería `uqr` (pequeña, sin dependencias).
- **Código para la web del estudio**: un iframe con el formulario
  (`?embed=1`) y un script corto. Dentro de otra web el formulario no
  tiene los botones fijos abajo ni ocupa toda la pantalla: avisa a la
  página de su altura (el iframe crece con cada paso, sin barra de
  desplazamiento propia) y, al pasar de paso, la página sube hasta el
  principio del formulario. El script solo hace caso a mensajes de ese
  iframe y de la dirección de Uphotox. Sin script, el formulario se ve
  igual con 900 px de alto.
- Seguridad: solo `/reservar` deja de enviar `X-Frame-Options` (el resto
  de la app sigue sin poder meterse en otra web). El formulario no usa
  sesión, así que no hay nada que robar metiéndolo en otra página.
- Código: `lib/booking-share.ts` (con pruebas, incluida una que ejecuta el
  script), `ajustes/formulario/share-form.tsx`, `useEmbedFrame` en
  `reservar/[slug]/components/booking-form.tsx`, `proxy.ts`.

**Fallo encontrado por las pruebas antes de publicar**: al editar, la
función que sube la página se llamaba a sí misma (en la página normal del
formulario, al enviar la reserva, se habría colgado). Lo detectó la prueba
de la web insertada; corregido y repetidas todas las pruebas.

**Comprobado en local**: tipos, Biome, 179 pruebas. Navegador, 26
comprobaciones: el QR descargado (PNG y SVG) se lee con un lector de QR y
lleva al formulario; el formulario dentro de otra web (otra dirección) se
carga, toma su altura, sube la página al cambiar de paso, se completa una
reserva entera desde dentro (tarjeta creada) y se ajusta a «¡Reserva
recibida!»; en su propia página los botones siguen fijos; cabeceras
correctas. Repetidas las pruebas del formulario (62), arrastre (9), Ajustes
(19), marca (68) y catálogo (39). En local salieron avisos solo de
desarrollo: el de hidratación de la barra lateral (ya en Pendientes) y una
vez «Unable to find drag handle» de la librería de arrastrar en el tablero
(mensaje solo de desarrollo; esa parte no se tocó).

### 28 nov 2026 · v0.18.1 · La portada pasa al formulario
**Pedido**: el usuario preguntó si, en términos de ingeniería, estaba bien
que la marca fuera un apartado aparte, cuando todo parecía del formulario.
Respuesta: el logo y el color sí son del estudio (los usan el formulario,
la galería y los correos; un estudio sin formulario también los necesita),
pero la portada solo se usa en el formulario, así que es de cada
formulario. Pidió hacerlo así.

**Qué se hizo**:
- Columna `booking_forms.cover_path` (la portada ya puesta del estudio de
  prueba se copió a su formulario). El archivo sigue en el mismo almacén.
- Ajustes → Formulario de reserva: bloque «Apariencia» a todo el ancho con
  la portada (subir, cambiar, quitar), la vista previa del formulario con
  el logo y el color del estudio, y el enlace «cambiar logo o color».
- Ajustes → Marca: solo logo y color; vista previa de los tres sitios
  (formulario, galería, correo) y aviso de que la portada está en el
  formulario. La tarjeta de Ajustes ya no dice «Portada».
- Código común: `lib/brand-files.ts` (comprobar y subir),
  `components/brand-image-field.tsx`, `components/brand-previews.tsx`.

**Incidente (10:36–10:41)**: la primera migración borraba
`studios.brand_cover_path`, pero el código publicado (v0.18.0) todavía la
leía, así que la galería del cliente y el formulario público fallaron unos
5 minutos. Se volvió a crear la columna (vacía) con otra migración y
producción se recuperó (comprobado). Regla nueva en CLAUDE.md: nunca borrar
ni renombrar algo que lee el código publicado; primero se publica el código
nuevo y después se borra. Con la v0.18.1 ya publicada, la columna vacía se
borró (migración `20261128162325_drop_studio_cover_column.sql`) y el
formulario público siguió respondiendo.

**Aviso de hidratación**: se reprodujo cargando 36 páginas seguidas (3
veces). Viene de los identificadores de Radix de los menús del pie de la
barra lateral; no tiene que ver con la marca y no rompe nada. En
producción la misma prueba dio 36 de 36 sin aviso: solo pasa en el modo de
desarrollo. Queda en Pendientes con baja prioridad.

**Comprobado en local**: tipos, Biome, 171 pruebas; navegador: marca y
portada 68 de 68 (logo y color en Marca con sus tres vistas previas,
portada en el formulario con su vista previa, que también sale en Marca,
quitar la portada borra el archivo y el formulario público deja de
mostrarla); repetidas las del formulario, el arrastre y Ajustes.

### 28 nov 2026 · v0.18.0 · La marca del estudio
**Pedido**: seguir con la fase 2 del formulario: la marca del estudio
(logo, color y foto de portada).

**Qué se hizo**:
- **Ajustes → Marca** (`/ajustes/marca`, nuevo apartado del submenú y
  tarjeta en `/ajustes` con su estado): subir, cambiar y quitar el logo y
  la foto de portada; elegir el color entre 9 propuestos, o escribir uno
  (#a1b2c3) o elegirlo con el selector; vista previa de móvil que cambia al
  momento y botón «Guardar color». Avisa si el color es demasiado pálido.
- **Dónde se ve**: formulario de reserva (portada arriba solo en el primer
  paso, ocupando todo el ancho en el móvil; logo en todos los pasos, en
  «¡Reserva recibida!» y en «Reservas cerradas»; color en botones, barra de
  pasos y opciones elegidas), imagen al compartir el enlace (la portada),
  galería del cliente (logo y color, también en las pantallas de galería
  cerrada o caducada) y correos al cliente (logo arriba en los avisos de
  etapa y en «Tus fotos están listas»). Sin logo sale el nombre como antes;
  sin color, el cian de Uphotox. La app del estudio no cambia de color.
- **Color legible**: el color rellena botones y marcas; para los textos se
  oscurece solo lo necesario hasta leerse bien sobre el fondo claro (norma
  WCAG), y el texto de los botones es blanco u oscuro según el color.
- **Imágenes**: se comprimen en el navegador (logo a 600 px manteniendo la
  transparencia; portada a 1600 px en JPEG: una foto de 3,5 MB quedó en
  40 KB en la prueba). Guardadas en Supabase Storage, en un almacén público
  `studio-brand` (los correos y las páginas públicas necesitan enlaces que
  no caduquen), cada estudio en su carpeta; solo quien tiene
  `settings.manage` sube o borra, solo PNG/JPEG/WebP (no SVG) y hasta
  1 MB. Al cambiar o quitar una imagen se borra la anterior.
- Código: `lib/brand.ts` (reglas del color, con pruebas),
  `lib/brand-assets.ts`, `app/actions/brand.ts`,
  `components/studio-brand.tsx` (`BrandStyle`, `StudioMark`),
  `ajustes/marca/`; la compresión pasó a `lib/compress-image.ts`.
  Migración `20261128135704_studio_brand.sql`.
- Pendiente menor: si algún día se borra un estudio entero, sus archivos de
  marca no se borran solos.

**Comprobado**: tipos, Biome, 171 pruebas (13 nuevas del color y 2 del logo
en los correos). En el navegador, 57 comprobaciones: subir logo y portada
desde Ajustes (tamaño, formato, transparencia, carpeta del estudio, se ven
con la protección COEP), cambiar el logo borra el anterior, colores
propuestos y escrito a mano, aviso de color pálido, la app sigue en cian;
formulario en un móvil (color, logo, portada a todo el ancho, imagen al
compartir, la portada desaparece en el paso 2), galería del cliente (logo y
color); permisos (otra carpeta, SVG, color o ruta inválidos, miembro sin
permiso); quitar el logo y volver al cian. Repetidas en local las pruebas
del formulario (62), de Ajustes (19, ya con «Marca»), del catálogo (39) y de
las fechas (19). Compilación de producción correcta.

**Forma de trabajo nueva** (pedida por el usuario): cada tarea se prueba
entera en local; en producción solo se mira que Vercel publique bien, y al
terminar el bloque de trabajo se hace una sola pasada con todas las pruebas
en https://app.uphotox.com.

### 27 nov 2026 · v0.17.0 · Ajustes por apartados y preguntas que se arrastran
**Pedido**: mover las preguntas del formulario arrastrándolas (ratón o
dedo), con los puntitos que indican que se pueden arrastrar; y que Ajustes
no tenga todo amontonado en una página, sino un submenú con sus apartados.

**Arrastrar preguntas** (Ajustes → Formulario de reserva):
- Cada pregunta tiene un asa de puntitos a la izquierda. Se arrastra con el
  ratón, con el dedo (mantener pulsado un instante y mover) o con el
  teclado (espacio, flechas, espacio). El nuevo orden se ve al momento y se
  guarda solo; se quitaron las flechas de subir/bajar.
- Misma librería que los tableros (`@hello-pangea/dnd`). Acción
  `reorderBookingQuestions` (guarda la lista entera; si alguien cambió las
  preguntas a la vez, pide recargar).
- Detalle técnico: el desenfoque de fondo del panel hacía que la tarjeta
  arrastrada se dibujara fuera de sitio (desaparecía); ese panel ya no lo
  lleva. Dibujarla en una capa aparte lo arreglaba con el ratón pero
  rompía el arrastre con el dedo, así que se descartó.

**Ajustes por apartados**:
- Páginas: `/ajustes/estudio` (nombre, WhatsApp, zona horaria),
  `/ajustes/catalogo`, `/ajustes/formulario`, `/ajustes/entrada`
  (webhook), `/ajustes/galerias` y `/ajustes/editor` (solo con su módulo;
  si no, «no encontrada»).
- Menú lateral: al entrar en Ajustes se despliega el submenú con los
  apartados, con el activo marcado.
- `/ajustes`: una tarjeta por apartado con su estado (falta el WhatsApp,
  sin catálogo, formulario encendido/apagado, entrada activa, precio de la
  foto extra). En el móvil se ven una debajo de otra.
- El aviso «Añade tu WhatsApp» del Panel lleva a Ajustes → Estudio, y el
  enlace del límite de gasto del Editor a Ajustes → Editor.
- Lista de apartados: `apps/app/lib/settings-sections.ts`; marco común:
  `ajustes/section-shell.tsx`.

**Comprobado**: tipos, Biome, 156 pruebas. En local: arrastre con ratón
(el nuevo orden se ve al instante, se guarda y sigue al recargar), con
teclado y con el dedo en un navegador de móvil, y el formulario público
pregunta en el nuevo orden; Ajustes: tarjetas y estados, submenú (no sale
fuera de Ajustes), cada apartado en su página con su miga de pan y marcado
en el submenú, guardar el nombre desde Estudio, módulo Editor apagado (sin
tarjeta, sin submenú, página no encontrada), móvil, y un miembro sin
`settings.manage` no ve Ajustes. Repetidas las pruebas del formulario (62
de 62), del catálogo (39 de 39) y de las fechas (19 de 19). **En
producción**, tras publicar: Ajustes 18 de 18, arrastre 9 de 9, formulario
62 de 62 y fechas 19 de 19, sin errores en el navegador. Estudios
temporales borrados.

### 27 nov 2026 · v0.16.0 · Formulario de reserva propio (fase 2, primera parte)
**Qué es**: cada estudio tiene su enlace `app.uphotox.com/reservar/<dirección>`
para que sus clientes reserven, construido sobre el catálogo (v0.14.0).

**Cómo funciona para el cliente** (por pasos, pensado para el móvil):
1. Elige el tipo de sesión (con «Desde $485»).
2. Elige el paquete (precio, fotos, libro/canvas, descripción) y los
   extras de esa sesión, con el total. Si la sesión no tiene paquetes ni
   extras, este paso no sale.
3. Responde las preguntas de esa sesión y las comunes.
4. Deja nombre, WhatsApp (si no pone código de país, se añade el del
   WhatsApp del estudio) y correo (obligatorio o no, según el estudio).
5. «¡Reserva recibida!» con el resumen y un botón para escribir al
   estudio por WhatsApp con el mensaje ya escrito.

**Qué recibe el estudio**: una tarjeta en la etapa elegida, `source = 'form'`,
con el tipo de sesión, el paquete y los extras ya puestos (la galería los
usa directamente), las respuestas en las notas y el título «Mateo · Smash
Cake» (la pregunta marcada como «da el título»; si no hay, el nombre del
cliente). Si el cliente ya existía (mismo correo o teléfono) se reutiliza y
se completa su teléfono o correo. Correo «Nueva reserva» a la dueña (con
botones «Abrir la tarjeta» y «Escribir por WhatsApp»). Al cliente no se le
envía ningún correo.

**Decisiones**
- Un formulario por estudio; la dirección es única entre estudios y se
  propone a partir del nombre del estudio.
- Se crea **apagado** con preguntas sugeridas según el nombre de cada
  sesión (Smash Cake: nombre del bebé, cuándo cumple un año, temática;
  Niños y familia: nombre, edad, cumpleaños; Embarazadas: semanas, si
  vienen pareja o hijos; Navidad: quiénes salen…) y comunes (fecha que le
  gustaría, cómo nos conoció, dudas). Todo se puede cambiar.
- Antispam: campo trampa, tiempo mínimo de 3 s, 20 reservas cada 10 minutos
  por formulario, y Cloudflare Turnstile listo para cuando haya claves.
  En `/reservar` no se envía la cabecera COEP (si no, el navegador
  bloquearía Turnstile).
- Las respuestas se guardan también aparte (`booking_submissions`) para
  usarlas más adelante (cumpleaños, IA).

**Dónde está**
- Migración `20261128025952_booking_forms.sql`: `booking_forms`,
  `booking_questions`, `booking_submissions`, origen `form` en tarjetas y
  la función `submit_booking` (solo la llama el servidor; una reserva
  enviada dos veces no se duplica).
- Reglas puras: `apps/app/lib/booking.ts` (20 pruebas en
  `__tests__/booking.test.ts`). Datos: `lib/booking-data.ts`. Correo:
  `lib/booking-notify.tsx` + `packages/email/templates/booking-received.tsx`.
  Antispam: `lib/turnstile.ts`.
- Página pública: `app/reservar/[slug]`. Acción: `app/actions/booking.ts`.
- Ajustes: `app/(authenticated)/ajustes/formulario` y
  `app/actions/booking-settings.ts`; resumen en Ajustes.

**Comprobado**: tipos, Biome en los archivos tocados, 156 pruebas; revisor de
seguridad de Supabase sin avisos nuevos. Prueba de punta a punta en local
(62 de 62) con un navegador del tamaño de un móvil: crear el formulario
desde Ajustes (preguntas sugeridas, sesión archivada fuera), cerrado para
el público y «Vista previa» para la dueña, elegir etapa, añadir una casilla
de aceptación y encenderlo; reservar un Smash Cake con extra (avisos de lo
que falta en cada paso, total $685, «¡Reserva recibida!» y WhatsApp), la
tarjeta con paquete y extra, el cliente reutilizado por correo, las
respuestas, el correo a la dueña y el historial; una sesión sin paquetes
(Navidad) con un número de España; campo trampa (no crea nada), la misma
reserva dos veces (una tarjeta), paquete de otra sesión rechazado, límite
de envíos, formulario apagado y estudio pausado; permisos (un miembro sin
`settings.manage` no lo cambia, otro estudio no ve nada, un visitante no
puede llamar a la función). La prueba del catálogo (39 de 39) sigue
pasando. **En producción** (https://app.uphotox.com, tras publicar), la
misma prueba: 62 de 62, sin errores en el navegador. Estudios temporales
borrados.

### 27 nov 2026 · v0.15.0 · Fechas y horas en la zona horaria del estudio
**El problema** (más grande de lo apuntado en Pendientes): Vercel genera
las páginas en hora UTC y el navegador en hora local. Comprobado en
producción con una sesión a las 20:00 del 27 nov (Miami):
- el tablero la mostraba como **«28 nov, 01:00»** a cualquier hora del día
  (las `suppressHydrationWarning` ocultaban el aviso y React se quedaba con
  el texto del servidor);
- la lista de clientes, «28 nov 2027»;
- la lista de galerías, la galería del estudio (con error #418), «Hasta el
  …» del cliente y del correo «Tus fotos están listas», y el último cliente
  recibido en Ajustes salían con un día de más por la noche.

**Qué se hizo**
- Migración `20261128010855_studio_timezone.sql`: `studios.timezone`
  (por defecto `America/New_York`, los dos estudios están en Miami), con
  un disparador que rechaza nombres que Postgres no conoce.
- `apps/app/lib/dates.ts` (12 pruebas): `formatInZone`, `dayKey`,
  `isDayOnly`, `startOfDay` y la conversión del campo de fecha
  (`toZonedInput` / `zonedTimeToIso`, con los cambios de horario: la hora
  que no existe al adelantar el reloj pasa a la siguiente). `session-date.ts`
  recibe la zona.
- La zona llega a los componentes con `useTimeZone()` (`components/time-zone.tsx`,
  puesto en el layout de la app), a las páginas del servidor con
  `getStudioContext().studio.timeZone`, a la página del cliente en sus datos
  y al correo de la galería desde `studios.timezone`.
- Cambiados: tarjeta del tablero (y se quitó `suppressHydrationWarning`),
  historial y campo de fecha de la tarjeta, lista y ficha de clientes,
  revisión de la importación, lista de galerías, galería del estudio
  (cliente y galería completa), página del cliente, correo «Tus fotos están
  listas», Ajustes (último cliente recibido).
- **Ajustes → Ajustes del estudio**: selector «Zona horaria». El alta
  (`/onboarding`) manda la zona del navegador al crear el estudio.
- Se dejan igual a propósito: el panel de superadmin (ya formateaba en UTC),
  el consumo mensual del Editor (mes UTC, igual que la facturación) y la
  importación CSV (lee las fechas en la zona del navegador).

**Comprobado**: tipos, Biome en los archivos tocados, 136 pruebas. En local,
con el navegador en hora de Madrid (servidor en Miami), 19 de 19: tablero
«27 nov, 20:00», clientes, galería del estudio, lista de galerías, Ajustes y
página del cliente sin error de hidratación; el campo de fecha muestra
20:00, guardar sin tocarlo no mueve la hora y escribir 10:30 guarda 15:30
UTC; cambiar la zona a España en Ajustes hace que el tablero muestre la hora
de Madrid; la base rechaza una zona inventada. Alta de un estudio desde un
navegador en Chicago → `America/Chicago`. La prueba del catálogo (39 de 39)
sigue pasando. Estudios temporales borrados.

**Comprobado en producción** (https://app.uphotox.com, servidor en UTC,
navegador en hora de Miami): las mismas 19 comprobaciones pasan (antes del
arreglo fallaban 7: el tablero decía «28 nov, 01:00»), y el alta desde
Chicago guarda `America/Chicago`. Lente Libre y el otro estudio quedan en
`America/New_York` (Miami). Estudios temporales borrados.

### 27 nov 2026 · v0.14.1 · Catálogo de Lente Libre y arreglo de sugerencias
**Catálogo de Lente Libre** (no tenía ninguno; datos del estudio, sin
código): cargado con las ofertas que enseña hoy su Typeform (tarjetas que
llegaron por Make). Niños y familia: 12 digitales $345, 12 en libro 6x6
$385, 20 digitales $485, 20 en libro 8x8 $585. Smash Cake: 12 + libro 6x6
$485, 20 + libro 8x8 $625, 26 + libro 8x11 + lienzo 16x20 $825. Embarazadas:
12 editadas $375, 20 editadas $455. Retratos (solo adultos): 12 digitales
$345. Navidad: sin paquetes (su Typeform no trae oferta). Extras:
decoración personalizada Smash Cake $200 (solo Smash Cake), maquillaje
$180, sesión Milk Bath $100. Ninguna tarjeta cambia hasta que alguien
pulse «Usar» y «Guardar».

**Prueba en seco sobre sus 291 tarjetas** (solo lectura): 76 de 78 del
Typeform reciben su paquete exacto (2 no traen «Sesión:»; las 14 de
Navidad, solo el tipo); de las 200 del CSV, 107 reciben sugerencia (las
demás tienen precios viejos, como $315, o no traen oferta). Aviso: en las
del CSV no hay «Sesión:», así que la sugerencia sale solo del precio y las
fotos (p. ej. «$625- 20 FOTOS en alta calidad» → Smash Cake 20 + libro 8x8):
mirar antes de pulsar «Usar».

**Arreglado** (`lib/catalog.ts`): esa prueba destapó que, sin tipo de
sesión reconocido, la sugerencia podía traer un extra de un solo tipo (la
decoración de Smash Cake) que luego «Guardar» rechazaba. Ahora sin tipo
solo se proponen extras para todas las sesiones. Prueba nueva, y sobre las
291 tarjetas: 170 sugerencias, 0 que no se puedan guardar.

**Comprobado**: tipos, Biome en los archivos tocados, 124 pruebas. La
v0.14.0 pasó en producción (https://app.uphotox.com) la prueba completa del
catálogo (39 de 39, estudios temporales borrados) y la de galerías en las
dos direcciones (subir, enviar, el cliente elige y confirma; tarjetas sin
paquete siguen leyendo las notas).

**Visto de paso**: después de las 19:00 de Miami la consola muestra el
error de React #418 en la galería (estudio y cliente): es el fallo de
fechas ya apuntado en Pendientes (servidor en UTC, navegador en hora
local), no del catálogo.

### 27 nov 2026 · v0.14.0 · Catálogo de sesiones, paquetes y extras (fase 1 de formularios)
**Qué se hizo**
- **Base de datos** (`20261127235458_catalog.sql`): tablas `session_types`,
  `packages` (precio, `photo_count` nulo = sin límite, `description`),
  `package_products` (libros y canvas, medida como se vende) y `extras`
  (precio, para todas las sesiones o solo un tipo); `cards.session_type_id`,
  `cards.package_id` y `card_extras`. La clave compuesta
  `(package_id, session_type_id, studio_id)` hace que el paquete de una
  tarjeta sea siempre de su tipo de sesión. Todo con RLS: el catálogo lo
  leen todos los miembros y lo cambia quien tiene `settings.manage`; los
  extras de una tarjeta se ven con la tarjeta y los cambia `cards.edit`.
  Las claves son «no action»: lo que está en uso no se puede borrar.
- **Ajustes → Catálogo** (`/ajustes/catalogo`, `catalog-editor.tsx`): un
  panel por tipo de sesión con sus paquetes (diálogo con nombre, precio,
  fotos incluidas, libros/canvas y qué incluye), extras aparte. «Quitar»
  borra si nada lo usa y, si no, archiva (`removeCatalogEntry`); lo
  archivado se puede «Recuperar». Acciones en `app/actions/catalog.ts`. En
  Ajustes, sección «Catálogo» con el resumen y el botón para abrirlo.
- **Tarjeta**: bloque «Paquete» (`card-package.tsx`) con tipo de sesión,
  paquete, extras y total; se guarda con «Guardar» (`updateCard`, que
  comprueba la elección con `choiceProblem` antes de escribir nada y
  sincroniza `card_extras`). Si las notas traen la oferta (Typeform: «Sesión:»,
  «Oferta:», «Extras:»; CSV: «Paquete:»), propone lo que reconoce con
  «Usar» (`recognizeFromNotes`: un paquete solo si hay exactamente uno
  activo con ese precio y esas fotos, y del tipo de sesión si las notas lo
  dicen; los extras por precio y, si empatan, por palabras del nombre).
- **Galerías**: al crear la galería de una tarjeta con paquete, las fotos
  incluidas y el libro/canvas salen del paquete (`loadCardPackage`); sin
  paquete se leen las notas como antes. «Añadir lo del paquete» en la
  galería también usa el paquete.
- Reglas puras en `apps/app/lib/catalog.ts` (22 pruebas en
  `__tests__/catalog.test.ts`, con notas reales de Lente Libre).

**Decisiones**: el catálogo es parte fija de la app (no un módulo que se
apaga); el paquete de una tarjeta nunca se cambia solo, la sugerencia
necesita un clic; lo archivado sigue visible en las tarjetas que lo tienen,
marcado «(archivado)»; sin guardar todavía el precio congelado en la
tarjeta (se hará con los pagos).

**Comprobado**: tipos, Biome en los archivos tocados y 123 pruebas. En el
navegador (servidor de desarrollo del usuario en el puerto 3000, sin
tocarlo; estudios temporales ya borrados), 39 de 39: crear tipos (el
repetido se rechaza), paquete con libro, editarlo (precio y canvas 20x16 →
16×20), medida mala rechazada sin perder nada, extras (uno solo para Smash
Cake), sugerencia en una tarjeta con notas reales («Usar» → total $875,
quitar maquillaje → $695, guardado), galería creada con 12 incluidas, libro
6×6 y canvas 16×20 (las notas solo decían el libro), archivar lo usado y
borrar lo no usado, recuperar; RLS: una ayudante ve el catálogo pero no lo
cambia y sí puede poner extras a una tarjeta, otro estudio no ve nada, y la
base rechaza el tipo de otro estudio, un paquete de otro tipo y un paquete
sin tipo. Asesor de Supabase: sin avisos nuevos.

**Aprendido**: `npx ultracite fix` sobre todo el repo reescribe ~115
archivos CRLF del PC; pasar Biome solo a los archivos de la tarea.

### 27 nov 2026 · v0.13.0 · La app pasa a app.uphotox.com
**Qué se hizo** (sin tocar código; todo es configuración):
- **Vercel** (proyecto `uphotox-app`): dominio `app.uphotox.com` añadido
  (el DNS de `uphotox.com` ya lo lleva Vercel, así que se activó solo con
  certificado). `NEXT_PUBLIC_APP_URL` y `NEXT_PUBLIC_WEB_URL` (producción y
  preview) = `https://app.uphotox.com`, y se volvió a publicar.
  `uphotox.com` y `www.uphotox.com` redirigen (308, conservando la ruta) a
  `app.uphotox.com`. `uphotox-app.vercel.app` sigue sirviendo la app.
- **Supabase Auth**: Site URL = `https://app.uphotox.com` (los correos de
  confirmar registro y restablecer contraseña enlazan ahí); Redirect URLs
  con `app.uphotox.com`, `uphotox-app.vercel.app` y `localhost:3000`.
- **Cloudflare R2**: el usuario añadió `https://app.uphotox.com` al CORS del
  bucket `uphotox-galerias` (la clave de la app no puede cambiarlo).
- **Sin cambiar**: la API (`uphotox-api.vercel.app`, la dirección que usa
  Make), el `APP_CALLBACK_URL` del Editor (sigue en `uphotox-app.vercel.app`,
  que funciona) y el logo de los correos de Supabase.
- Con `NEXT_PUBLIC_APP_URL` nuevo, todos los enlaces que genera la app
  (correos de etapa, galería lista, selección recibida, invitaciones del
  equipo, enlace de la galería para el cliente, vista previa al compartir)
  usan `app.uphotox.com`, también si el estudio trabaja desde la dirección
  vieja. Los enlaces ya enviados con la dirección vieja siguen valiendo.

**Comprobado en producción** (estudio temporal ya borrado, galerías borradas
desde la app para vaciar R2): en **cada** dirección, entrar, crear galería,
subir 3 fotos directo a R2, ver miniaturas, enviar al cliente; la página del
cliente carga las fotos en **las dos** direcciones y la selección se confirma
desde la otra. El enlace «Ver como cliente» usa `app.uphotox.com` desde las
dos. El enlace de restablecer contraseña (como lo arma el correo) abre
`app.uphotox.com/update-password` con sesión. La vista previa al compartir
(og:image) apunta a `app.uphotox.com` en ambas. CORS de R2 comprobado con
una consulta previa (PUT y GET) para las tres direcciones.

**A tener en cuenta**: la sesión va por dirección; quien entre por primera
vez en `app.uphotox.com` tiene que iniciar sesión. Para sumar otro dominio:
Vercel, Redirect URLs de Supabase y CORS de R2 a la vez (ver CLAUDE.md).

### 27 nov 2026 · v0.12.1 · Teléfono al añadir un cliente (fase 0 de formularios)
**Qué se hizo**: el formulario rápido «Añadir cliente» del tablero
(`quick-add.tsx`) pide nombre, teléfono / WhatsApp, correo (ahora dice
«opcional») y título. `createCard` (`app/actions/cards.ts`) guarda el
teléfono del cliente (máx. 40 caracteres, como la ficha). Un cliente puede
quedar sin correo: no recibe los avisos automáticos (la tarjeta sigue
mostrando el icono de «sin correo») y se le escribe por WhatsApp desde la
ficha.

**Comprobado**: Biome, tipos y 101 pruebas. En el navegador, con un estudio
temporal ya borrado: añadir «Rosa Solo WhatsApp» con solo el teléfono crea
el cliente con su teléfono y sin correo, y su tarjeta.
Publicado (app y API en READY, etiqueta `v0.12.1`) y la misma prueba pasó en
`https://uphotox-app.vercel.app`.

**Otros datos del día**: `uphotox.com` ya está comprado; `uphotox.com`
redirige a `www.uphotox.com`, que abre la app. Queda pendiente pasar todo
a ese dominio (ver Pendientes). Había un servidor de desarrollo en el
puerto 3000 que no era mío; la prueba se hizo contra él sin tocarlo.

### 27 nov 2026 · Plan de formularios de reserva propios (sin código)
El usuario confirmó que Typeform → Make → Uphotox funciona (78 clientes de
Lente Libre, el último el 26 nov, sin errores). El otro estudio de prueba
agenda por WhatsApp y no encontró dónde poner el teléfono al añadir un
cliente (el formulario rápido solo pide nombre, correo y título; el
teléfono está dentro de la tarjeta). Pidió analizar un módulo para que cada
estudio cree su formulario de reserva. Quedó el plan en
`docs/plan-formularios.md`: opciones (formularios de fuera, propio, propio
con IA, bot de WhatsApp), recomendación (propio por fases sobre un catálogo
de servicios y paquetes, con la IA como acelerador), fases y direcciones
públicas. Pendiente de que el usuario decida.

### 15 nov 2026 · v0.12.0 · Quién pidió la galería completa y filtros en Galerías
**Qué pidió el usuario**: saber en el programa qué clientes pidieron la
galería completa sin editar (antes «La quiero» solo abría WhatsApp y no
quedaba nada) y más filtros en Galerías, con los criterios a mi elección.

**Qué se hizo**
- Migración `20261115230816_full_gallery_requests`:
  - `galleries.full_gallery_requested_at` y `full_gallery_delivered_at`
    (no se puede entregar sin haberla pedido).
  - Permiso de escritura para el estudio y un índice para el filtro.
  - Dos tipos nuevos en el historial: `full_gallery_requested` y
    `full_gallery_delivered`.
- Cliente: «La quiero» llama a `requestFullGallery`
  (`app/actions/client-gallery.ts`, con el cliente administrador y solo si
  la selección está confirmada y el estudio la ofrece). Se anota una sola
  vez, queda en el historial («El cliente pidió la galería completa sin
  editar») y avisa por correo a la dueña y a la responsable (plantilla
  `full-gallery-requested`, `notifyFullGalleryRequested`). El cliente ve
  «¡Anotado!…»; sin WhatsApp, el botón «La quiero» también funciona.
- Estudio: bloque «Galería completa» en cada galería
  (`components/full-gallery-status.tsx`, acción `setFullGalleryStatus`).
  Sale cuando el cliente ya pudo pedirla o si alguien la pidió. Permite
  «Marcar como pedida» (si la pidió por WhatsApp), «Marcar como entregada»,
  «Quitar» y «Deshacer entrega». Las fechas se escriben en el navegador,
  para evitar el desfase de día del servidor en UTC.
- **Filtros en Galerías** (`galerias/components/gallery-list.tsx`, reglas en
  `lib/gallery-list.ts` con pruebas): Todas, Sin enviar, Esperando al
  cliente, Caducan pronto (7 días), Caducadas, Selección recibida, Con
  extras, Con libro o canvas, Galería completa por entregar y Galería
  completa entregada.
  - Cada filtro con su número (los vacíos, atenuados).
  - Buscador por cliente o sesión, sin acentos ni mayúsculas.
  - Etiquetas en cada fila («Galería completa · por entregar», «+2
    extras», «Libro o canvas»).
  - El filtro queda en la dirección (`?filtro=full-requested`).
  - Las filas se calculan en el servidor y el navegador solo filtra.
- Móvil: los filtros van en una fila deslizable y el estado debajo del
  nombre (antes las filas se apretaban).

**Comprobado**: Biome, tipos y 101 pruebas (6 nuevas). Prueba completa en el
navegador con un estudio temporal de 5 galerías, ya borrado (16 de 16, sin
errores):
- El cliente pulsa «La quiero» → queda anotado, ve «¡Anotado!» y sigue así
  al recargar.
- Los números de cada filtro son correctos.
- «Galería completa por entregar» muestra la suya y el filtro queda en la
  dirección.
- La búsqueda «carla» encuentra su galería.
- En otra galería, «Marcar como pedida» y «Marcar como entregada» → sale en
  «Galería completa entregada» (también abriendo `?filtro=full-delivered`).
- El historial de la tarjeta lo muestra y el correo al equipo quedó
  registrado.
- Capturas en escritorio y móvil.

Publicado (app y API en READY, etiqueta `v0.12.0`) y la misma prueba pasó en
`https://uphotox-app.vercel.app` (16 de 16, estudio temporal borrado).

### 13 nov 2026 · Plan del módulo Turnos y pagos (sin código)
**Qué pidió el usuario**: un módulo para contar los turnos de las empleadas
(y de Eliza, la dueña) por semana, como fotógrafa o como ayudante, para
pagarles sin confusiones; que sirva también a otros estudios.

**Respuestas de la dueña**: se paga por turno según la oferta (12 fotos no es
lo mismo que 20); una fotógrafa y una ayudante por sesión; Eliza también se
paga sus turnos; la propina se reparte entre las dos; pago semanal, se cierra
y se paga el lunes; casi no hay turnos fuera del tablero; las empleadas
tendrán usuario.

**Decisiones** (detalle en `docs/plan-turnos.md`)
- Los turnos salen de la tarjeta («Equipo de la sesión»: fotógrafa,
  ayudante, tarifa reconocida en la oferta y propina), no de una hoja aparte.
- La función va en el turno, no en el rol de la app; el importe se congela
  al guardar; una semana pagada queda cerrada (se puede reabrir).
- Tarifario configurable por estudio con palabras para reconocer la oferta
  (no mira el precio, que cambia); reparto de propina configurable.
- Módulo `payroll` encendible por estudio; permisos `payroll.shifts` y
  `payroll.manage`; cada persona ve solo lo suyo en «Mis turnos».
- Descartado: hoja manual y fichaje por horas.

**Comprobado**: solo documentación; revisado contra el esquema actual
(`cards.assigned_to`, `session_at`, catálogo de permisos y módulos).

### 3 nov 2026 · v0.11.0 · Ajustes de galerías: contraportadas y galería completa
**Qué pidió el usuario**: la dueña aclaró que el libro 6×6 no lleva
contraportada; quiere que sea configurable para que sirva a otros estudios.
Además, avisar al cliente de que puede tener la galería completa sin editar
(con retoque de color mínimo) por $100, cuando confirme su selección; también
opcional por estudio.

**Qué se hizo**
- Migración `20261103122626_book_formats_full_gallery`:
  - Tabla `book_formats` (medidas de libro del estudio con `back_cover`).
    RLS: la ven todos los miembros y la cambia quien tiene `settings.manage`.
  - Columna `gallery_products.back_cover`, copiada del formato al crear el
    producto (las medidas sin formato llevan contraportada).
  - `studios.full_gallery_price` (vacío = no se ofrece) y
    `full_gallery_note`.
  - `submit_gallery_selection` solo pide contraportada si el libro la lleva.
- Migración `20261103122720_canvas_never_back_cover`: un disparador pone
  `back_cover = false` en todo lo que no es libro. Hacía falta porque la
  versión publicada antes (v0.10.0) insertaba canvas sin esa columna, y la
  nueva regla los habría rechazado hasta publicar. Probado en una
  transacción deshecha.
- Reglas en `lib/gallery-products.ts` (`withBookFormats`, sin
  contraportada en `choiceProblem`, `missingChoices`, `choiceSummary` y
  `productsIntro`) y `fullGalleryOffer` en `lib/gallery.ts`, con pruebas.
- **Ajustes → Galerías** (`ajustes/gallery-settings.tsx`, acciones en
  `app/actions/gallery-settings.ts`):
  - Precio por foto extra (era un pendiente).
  - Galería completa sin editar: interruptor, precio y «Qué incluye».
  - Libros: medida + «Lleva contraportada», con quitar. Cambiar un formato
    actualiza los libros de esa medida en las galerías en borrador o
    abiertas (con el cliente administrador, tras comprobar
    `settings.manage`); las confirmadas no cambian.
- Cliente: los libros sin contraportada solo piden la portada (maqueta y
  paso «Portada»). Tras confirmar aparece la tarjeta «Galería completa» con
  el precio y el botón «La quiero: escribir por WhatsApp» (mensaje: «Me
  interesa la galería completa sin editar de «…»»).
- El correo que sale al confirmar, si la etapa avisa, incluye la oferta con
  el botón «La quiero».
- Estudio: «Libro 6×6 · sin contraportada» en «Paquete»; en «Libro y canvas»
  solo la portada.

**Comprobado**: Biome, tipos y 95 pruebas (nuevas: formatos, libro sin
contraportada y oferta; correo con la oferta). Prueba completa en el
navegador con un estudio temporal, ya borrado (22 de 22, sin errores):
- En Ajustes se añade el 6×6 sin contraportada y se guardan la oferta ($100)
  y el precio de extras ($25).
- Encender, apagar y quitar el 8×8 cambia el libro de otra galería abierta.
- Al crear la galería, el 6×6 sale «sin contraportada» y el precio de
  extras es $25.
- El cliente solo elige la portada y confirma.
- Ve la oferta y el botón abre WhatsApp con el mensaje.
- El estudio ve «Libro 6×6 · portada IMG_0001».
- Cambiar el 6×6 después no toca la galería confirmada.

Publicado (app y API en READY, etiqueta `v0.11.0`) y la misma prueba pasó en
`https://uphotox-app.vercel.app` (22 de 22, estudio temporal borrado). Después
se configuró **Lente Libre** (como haría Ajustes → Galerías):
- Libros: 6×6 sin contraportada, 8×8 y 8×11 con ella. Las galerías abiertas
  con 6×6 (g47 y g55) quedaron sin contraportada; la confirmada (g54) no se
  tocó.
- Galería completa sin editar: $100, «Todas las fotos de tu sesión sin
  editar, solo con un retoque de color mínimo.»

### 25 oct 2026 · v0.10.0 · Libros y canvas: el cliente elige portadas en la galería
**Qué pidió el usuario**: algunos paquetes incluyen libros de distintas
medidas; los padres deben elegir portada y contraportada entre sus favoritas,
y si la portada es horizontal el 8×11 sale 11×8 (las cuadradas, sin
problema). Las ofertas con canvas traen también un libro 8×11. Decidido con
él: la contraportada **debe coincidir** en orientación con la portada; la
portada también va dentro del libro (es una de las favoritas); el canvas lo
elige el cliente solo si su oferta lo incluye y entre sus elegidas; todo se
elige al escoger las favoritas.

**Qué se hizo**
- Tabla `gallery_products` (migración `20261026005704_gallery_products`):
  libro o canvas de cada galería, medida en pulgadas como se vende (lado
  corto primero) y lo elegido (`photo_id` = portada o foto del canvas,
  `back_photo_id` = contraportada), con claves compuestas a las fotos de la
  misma galería. RLS como `gallery_photos`; el estudio añade y quita, pero
  solo la página del cliente (service role) escribe lo elegido. Un
  disparador borra la elección si el cliente quita el corazón a esa foto, y
  `submit_gallery_selection` no confirma (código `23514`) si falta algo o
  la contraportada no coincide.
- Reglas puras en `apps/app/lib/gallery-products.ts` (leer productos de las
  notas, medida final según la orientación, qué foto vale para cada hueco,
  qué falta, resúmenes y la frase para el cliente), con pruebas.
- Página del cliente: chips «Libro 8×11» / «Canvas 16×20» en el paquete; el
  botón de abajo pasa a «Continuar» y abre «Tu libro y tu canvas»
  (`product-picker.tsx`): maqueta con la forma real, portada, contraportada
  (las que no valen salen grises) y foto del canvas; se guarda al tocar.
  Etiquetas sobre las fotos elegidas y resumen al confirmar y después.
- Galería del estudio: en «02 Paquete» la lista de productos (quitar, añadir
  libro/canvas con medida, «Añadir lo de la oferta»), y la sección «Libro y
  canvas» con miniaturas, medida final y «Copiar portadas y canvas».
- Correos: «Tus fotos están listas» explica lo que tendrá que elegir;
  «Selección recibida» trae una línea por producto.

**Comprobado**: Biome, tipos y pruebas (13 nuevas: reglas y correos). Prueba
completa en el navegador con un estudio temporal (ya borrado, galería
eliminada desde la app para vaciar R2): crear la galería desde la tarjeta lee
«libro 8x11» y «canva 16x20»; se suben 5 fotos (3 horizontales y 2
verticales); el cliente elige 4, la base de datos no deja confirmar sin
portadas, portada horizontal → «Horizontal · 11×8», las verticales y la
propia portada no valen como contraportada, canvas vertical → «16×20»; una
portada vertical borra la contraportada horizontal; quitar el corazón a la
contraportada la borra; al confirmar sale el resumen, la tarjeta pasa a
«Escogidas» y el estudio ve lo elegido. Capturas en escritorio y móvil, sin
errores en el navegador.
Publicado (app y API en READY, etiqueta `v0.10.0`) y la misma prueba completa
pasó en `https://uphotox-app.vercel.app` (28 de 28; estudio temporal borrado).

**Nota**: el servidor local de pruebas tiene que ir en el puerto 3000; el
CORS del bucket de R2 solo admite ese puerto en local.

### 20 oct 2026 · Superadmin: fase 2, acceso por estudio · v0.9.0
**Pedido**: seguir con la fase 2 del panel de superadmin: decidir a qué
tiene acceso cada estudio.

**Qué se hizo**
- Base de datos (`20261021022119_platform_access.sql`): en `studios`,
  `modules` (`galleries`, `editor`; por defecto los dos),
  `editor_platform_limit` (tope de IA al mes, null = sin tope),
  `suspended_at` y `suspended_reason`. El estudio las lee pero no puede
  cambiarlas (sus permisos de edición van columna a columna).
  `private.has_permission` ahora exige además estudio activo y el módulo
  del permiso encendido: **todas las reglas de seguridad lo aplican sin
  tocar ninguna**. Tabla `platform_audit` (solo clave de servicio) y
  función `platform_set_studio_access`, que cambia el acceso y lo apunta en
  la misma transacción (un guardado sin cambios no apunta nada).
- App: catálogo `MODULES`, `moduleOf`, `withModules`, `toModules` y
  `moduleAvailable` en `lib/permissions.ts`. `getStudioContext()` quita
  los permisos de módulos apagados (ninguno si está pausado) y
  `requireStudio()` manda a `/estudio-pausado` (mensaje y «Cerrar
  sesión»). Menú, páginas (404) y botones se ajustan solos. Equipo oculta
  los grupos de permisos de módulos apagados sin borrarlos. Ajustes oculta
  el Editor si está apagado y avisa del tope del plan.
- Tope: `spendingLimit()` y `limitReachedMessage()` en `lib/editor.ts`
  (manda el más bajo entre el del estudio y el de la plataforma); lo usan
  las acciones del Editor y la página de limpieza (`SpendingNotice`).
- Lo que va con clave de servicio: la galería del cliente y sus acciones
  muestran «Esta galería no está disponible» (estado `paused`), el enlace
  «Elegir mis fotos» de los correos desaparece y el webhook de la API
  responde 403 «El estudio está pausado en Uphotox» (y lo anota).
- Panel: sección **Acceso** en `/admin/estudios/<id>`
  (`components/access-form.tsx`, acción `app/admin/actions.ts`) con
  interruptores de módulos, tope, pausa con mensaje y el registro debajo;
  aviso de estudio pausado en la ficha y chips en la lista («Pausado»,
  «Sin Editor», «Tope IA $15.00»).

**Prueba**
- Base de datos con un estudio temporal, entrando como su dueña y como
  fotógrafa: con Galerías apagadas no ven ni crean galerías pero sí
  tableros; pausado no ven nada y el estudio sigue leyendo su ficha; el
  estudio no puede cambiar su acceso, ni llamar a la función, ni leer el
  registro.
- Navegador (Playwright, local): el superadmin apaga Galerías y pone tope
  $15 → la dueña no tiene Galerías en el menú, `/galerias` da 404, Ajustes
  muestra el tope y Equipo no muestra el grupo; el enlace del cliente dice
  «no está disponible». Pausa con mensaje → la dueña solo ve la página de
  pausa con el mensaje y puede cerrar sesión. Reactivar lo devuelve todo.
  El registro muestra cada cambio con quién y cuándo.
- Webhook en local: 403 pausado (con el error anotado), 201 activo.
- Todo lo temporal borrado. Compilación de app y API con 76 + 8 pruebas en
  verde; revisor de seguridad de Supabase: solo el aviso de siempre.

### 20 oct 2026 · Superadmin: fase 1, ver todos los estudios · v0.8.0
**Pedido**: otro estudio va a empezar a usar Uphotox y el usuario quiere un
panel de superadmin para ver lo que hace cada estudio y, más adelante,
decidir a qué tiene acceso, sin romper nada. Se propuso una capa aparte en
tres fases; el usuario aceptó lo recomendado: cuenta aparte, módulos
apagables Galerías y Editor (fase 2) y empezar por la fase 1 (solo lectura).

**Qué se hizo**
- Base de datos (`20261021012454_platform_admins.sql`): tabla
  `platform_admins` (solo la clave de servicio; sin reglas, invisible desde
  el navegador) y tres funciones de recuento que solo puede llamar la clave
  de servicio: `platform_studio_stats(since)` (por estudio: miembros,
  tableros, tarjetas, clientes, galerías enviadas y elegidas, fotos,
  almacenamiento en R2, coste de IA desde una fecha y total, última
  actividad), `platform_stage_counts(target_studio)` y
  `platform_studio_usage(target_studio, since)` (Editor por mes). En SQL
  porque la API de datos corta en 1000 filas. **Ninguna regla de seguridad
  de los estudios se ha tocado.**
- App: `lib/platform.ts` (`isPlatformAdmin()`, `requirePlatformAdmin()`:
  comprueba la tabla y devuelve el cliente admin; a los demás, 404).
  `requireStudio()` y `/onboarding` mandan a `/admin` a un superadmin sin
  estudio (para los demás no cambia nada). Textos y formatos puros en
  `lib/platform-format.ts` (tiempo relativo, bytes, meses, plurales y la
  frase de cada movimiento; probados).
- Páginas en `app/admin/` (fuera de `(authenticated)`, que exige estudio),
  con su menú lateral (`components/platform-sidebar.tsx`, «Superadmin» en
  violeta): `/admin` (totales y tabla de estudios) y
  `/admin/estudios/<id>` (resumen, equipo con último acceso, embudo de
  tableros, últimos 40 movimientos, galerías, Editor por mes y ajustes).
  Solo lectura: no cambia nada de ningún estudio.
- Cuenta `osvaldo+admin@upgradixagency.com` creada sin estudio y dada de
  alta en `platform_admins`. Su contraseña de prueba se anuló (y se
  cerraron sus sesiones): el usuario pone la suya con «¿Olvidaste tu
  contraseña?».
- Plan y cómo dar o quitar acceso: `docs/plan-superadmin.md`.

**Prueba**: funciones con datos reales (2 estudios) y, sin clave de
servicio, «permission denied» en la tabla y en las funciones. En el
navegador (local, puerto 3005): sin sesión `/admin` lleva al login; con la
cuenta superadmin, `/`, `/tableros` y `/onboarding` llevan a `/admin`; la
lista y las dos fichas muestran los datos; un estudio que no existe o un id
que no es número dan 404. Quitando la fila de `platform_admins`, `/admin`
y la ficha dan 404 y `/` va al alta normal (la fila se volvió a poner).
Revisor de seguridad de Supabase: solo el aviso de siempre. Compilación y
65 pruebas de la app en verde; Biome limpio en los archivos nuevos.

### 18 oct 2026 · Editor: edición completa, exigencia y modelo · v0.7.0
**Pedido** (el usuario y su esposa, que prueba el editor): una edición
completa, todo menos la cara (piel, ropa, pelo, decoración, fondo), con una
barra de exigencia y la posibilidad de elegir los modelos más caros. Diseño
aprobado con «1 yes 2 yes».

**Qué se hizo**
- Base de datos (`20261018214900_editor_modes.sql`): `edit_photos.mode`
  (`fondo` / `completa`), `level` (1–3), `model` (`gpt` / `nbpro`, solo con
  exigencia 1) y `winner` (el modelo que se quedó, lo escribe el servidor);
  `studios.editor_mode`, `editor_level`, `editor_model` (valores por
  defecto). Los miembros solo insertan modo, exigencia y modelo; al volver a
  soltar una foto sin enviar o al rehacerla, los cambia el servidor.
- Motor (`services/editor/engine/lib/pipeline.mjs`): `MODELS` (GPT Image 2 y
  Nano Banana Pro, con su tamaño por modo: 8 MP y 4K en edición completa,
  entrada de 3072 px). Exigencia 1 = un modelo (por defecto GPT en fondo y
  Nano Banana Pro en completa); 2 = los dos a la vez y el revisor se queda
  con el de mejor nota (empate: el de por defecto); 3 = además una segunda
  pasada con lo que el revisor aún vio mal, que solo se queda si no baja la
  nota. `info.json` lleva `mode`, `level`, `chosen`, `passes` y cada
  candidato con su nota y coste. El Worker (`src/index.ts`) valida y pasa
  `mode`, `level` y `model`.
- App: reglas en `lib/editor.ts` (`EditChoice`, etiquetas, `estimatedCost`,
  `toChoice`, `editLabel`; probadas), selector común
  `components/edit-choice-fields.tsx` (modo, barra de exigencia 1–3, modelo
  y coste estimado por foto) encima de la zona de subida, en «Rehacer» y en
  Ajustes → Editor. Cada tarjeta y el visor dicen cómo se editó la foto
  («Edición completa · mejor de 2: Nano Banana Pro»).

**Prueba**: motor en local con una foto real a tamaño completo, edición
completa y exigencia 3: los dos modelos con nota 7, se quedó Nano Banana Pro
y su segunda pasada; 248 s y $1,47 (GPT tuvo que repetir porque movió el
encuadre: $0,97 en vez de $0,48). Resultado bien: sin trípodes ni cables,
suelo limpio, la familia y las caras iguales. Las colas de Cloudflare dejan
hasta 15 minutos por foto, así que cabe de sobra. Compilación y 56 pruebas
de la app en verde; `tsc` del Worker y Biome limpios. Sin probar en el
navegador.

**Costes estimados por foto** (análisis y revisión incluidos; un reintento
cuesta esa llamada otra vez): solo fondo GPT $0,19 / Nano Banana Pro $0,15;
edición completa GPT $0,50 / Nano Banana Pro $0,26; exigencia 2 en completa
$0,76; exigencia 3 en completa ~$1,26.

### 18 oct 2026 · Editor: cara flotante y prototipo de edición completa
**Cara flotante** (DSCF2845, al rehacer con la nota «quita a la persona…»):
la IA quitó a la madre, pero el localizador marcó también su cara como
«cara a proteger» y el montaje la dejó original, flotando. Arreglo en
`composite.mjs` (`facesThatStay`): una cara solo se protege si en la salida
de la IA sigue habiendo una persona ahí. Reproducido con las mismas zonas de
producción (3 caras): ya no queda la cara. Publicado como v0.6.2.

**El prompt**: el usuario preguntó qué se manda a la API. Es `editPrompt`
(`services/editor/engine/lib/prompts.mjs`): «retoca SOLO fondo y suelo», la
lista de arreglos del analista más la nota del estudio, «en general» quitar
equipo y extender el fondo, y «conserva exactamente» los decorados y a cada
persona (salvo la mano o la persona que se pide quitar).

**Edición completa** (pedido: limpiar piel, ropa, decoración, fondo, todo
menos la cara; modelos caros y perfeccionistas; nivel de exigencia):
- Motor: modo de montaje `rostros` (todo de la IA salvo las caras de quienes
  se quedan, con borde suave) y `fullEditPrompt` / `fullReviewPrompt`.
- Resolución: GPT Image 2 acepta tamaños propios hasta ~8 MP (probado
  2336×3504); Nano Banana Pro 4K devuelve 3392×5056 (17 MP).
- Prototipo con DSCF6322 y DSCF7325 (entrada de 3072 px):
  GPT Image 2 8 MP $0,48 y ~80 s; Nano Banana Pro 4K $0,24 y ~30 s; las
  cuatro con nota 7. A tamaño real: caras idénticas y sin costura; piel y
  ropa con textura natural; Nano Banana Pro algo más nítido (deja una línea
  suave en una pared); GPT limpia mejor los brillos del suelo. Resultados en
  `FOTOS PARA PRUEBA DE EDICON\resultados-edicion-completa\`.
- Propuesta de pantalla (por confirmar): modo «Solo fondo» / «Edición
  completa»; exigencia 1 (un modelo a elegir), 2 (los dos modelos, gana el
  mejor según el revisor), 3 (además, segunda pasada con lo que el revisor
  vio mal).

### 18 oct 2026 · Editor: visor a pantalla completa · v0.6.1
**Pedido del usuario**: en la v0.6.0 la foto mostraba la lupa pero al
pulsarla no pasaba nada (antes se abría en otra pestaña); mejor que se
amplíe ahí mismo.

**Qué se hizo**: `edit-photo-viewer.tsx`, como el visor de la galería del
cliente: un clic corto en la tarjeta abre la foto en grande (mantener
pulsado sigue mostrando la original); un clic en el visor carga el archivo a
tamaño real y lo centra en el punto pulsado (`focusOf` descuenta las bandas
de `object-contain`), otro clic vuelve. «Ver original» (a tamaño real usa
`original.jpg`, firmado también en la página), «Zonas», las acciones de
revisión (`ReviewActions` exportado) y flechas o ← → entre fotos. Además,
las fotos sin `before.jpg` (limpiadas antes de la v0.6.0) ya no muestran una
imagen rota.

**Además (pedidos del usuario al probar la v0.6.0)**
- Una foto aprobada seguía con la etiqueta «Revisar» (el aviso del revisor):
  ahora, aprobada o descartada, cuenta como respondida (página de limpieza y
  `/editor`).
- **Quitar a una persona entera**: el usuario pidió en una nota de DSCF2845
  «quita a la persona que está sosteniendo la niña… deja solo las 2 niñas».
  Antes el montaje protegía a todas las personas (nota 3). Ahora el
  localizador marca como `helper` también a una persona que los arreglos
  piden quitar, las cajas de caras son solo de quienes se quedan, y las
  instrucciones de edición lo permiten. Probado en este PC con esa foto y
  esa nota: la madre desaparece entera, las niñas intactas, nota 7; GPT
  movió el encuadre al primer intento y se reintentó solo ($0,37).

**Comprobado**: 52 pruebas y `npm run build` de la app; tipos del Worker;
Biome sin avisos. El visor no se pudo probar en el navegador (la página
necesita la sesión del usuario).

### 18 oct 2026 · Editor: fase 3 (revisar, descargar, ajustes) · v0.6.0
**Primera prueba real (v0.5.1)**: 7 fotos de la galería 7, todas
terminadas (notas 6 a 10; $1,51, ~$0,21 por foto). Comentario repetido del
revisor: queda la línea de la junta del suelo. El usuario: «lo hizo
bastante bien menos una foto».

**Qué se hizo**
- Migración `20261018194632_editor_review.sql` (aplicada): en
  `edit_photos`, `review_status` (pendiente, aprobada, descartada), `note`,
  `reviewed_at`, `downloaded_at` (los miembros solo pueden cambiar la
  revisión y la descarga); en `studios`, `editor_helpers`,
  `editor_framing`, `editor_monthly_limit`, `editor_keep_days`; el
  disparador de borrado incluye `before.jpg`. Asesores: sin avisos nuevos.
- Motor: guarda también la original a tamaño de vista previa
  (`before.jpg`) y, con «Enderezar y encuadrar», la versión encuadrada:
  `styleFraming` (giro por las líneas del fondo + recortes medios del
  estudio: arriba 8,5 %, abajo 0, izquierda 2 %, derecha 3,5 %, sin cortar
  cabezas ni brazos; sin IA). En las 12 fotos de la prueba coincide un
  89,6 % con el editor, igual que la IA con ejemplos (medido con los
  mismos recortes de los que salen esas medias).
- Worker: pasa `framing` al motor y, al terminar cada foto, avisa a la app
  (`APP_CALLBACK_URL` en `wrangler.jsonc`) → `app/api/editor/callback`
  (pública, con `EDITOR_TOKEN`) guarda el resultado y, cuando no queda
  ninguna en la nube, manda el correo «Fotos limpias listas»
  (`packages/email/templates/editor-ready.tsx`, `lib/editor-sync.tsx`).
  La página también lo manda si el aviso se perdió.
- App: tarjetas de revisión (`edit-photo-card.tsx`: mantener pulsado para
  la original, zonas, tamaño real, aprobar, rehacer con nota, descartar,
  deshacer), «Aprobar las listas», descarga a la carpeta de la sesión
  (`download-panel.tsx`, File System Access en Chrome/Edge; Descargas en el
  resto), aviso del límite de gasto, y *Ajustes → Editor*
  (`editor-settings.tsx`). Acciones nuevas: `reviewEditPhotos`,
  `redoEditPhoto`, `editDownloads`, `markEditDownloaded`,
  `updateEditorSettings`; el límite se comprueba al enviar y al rehacer.
- Borrado automático: `app/api/cron/purge` cada día a las 3:30 UTC
  (`apps/app/vercel.json`), con `CRON_SECRET`: borra las fotos del editor
  pasados los días del estudio y las subidas a medias de más de 2 días, y
  vacía `storage_deletions`.

**Publicado como v0.6.0** (con permiso del usuario): `CRON_SECRET` generado
y puesto en Vercel (`uphotox-app`, Production) y en `apps/app/.env.local`.
En producción: `/api/editor/callback` responde 401 sin token y 200 con él;
`/api/cron/purge` 401 sin clave y 200 con ella (0 fotos borradas: ninguna
caducada). Detalle visto después: las 7 fotos limpiadas con la v0.5.1 no
tienen `before.jpg`, así que al mantener pulsado salía una imagen rota;
arreglado en local (se queda la foto limpia y dice «Sin vista de la
original»), pendiente de publicar.

**Comprobado**: 4 pruebas nuevas (52 en total) y `npm run build` de la app;
tipos del Worker; Biome sin avisos; el motor en este PC con DSCF6279 real y
encuadre + nota: 111 s, $0,19, devuelve `before`, `framed` y
`framed-preview`, giro 1,5°, la nota llega a las instrucciones. Visto: en
esa foto las molduras se doblan junto al columpio (anotado en Pendientes).

### 18 oct 2026 · Editor: primera prueba real y arreglos · v0.5.1
**Qué pasó** (galería 7, 7 fotos de 11–16 MB): todas subieron a R2 en el
primer intento, pero ninguna entró en la cola: el Worker contestaba **401
«No autorizado»** (registro de Vercel: «Editor service answered 401»).
Comprobado también desde este PC con el token de `.env.local`: 401, cuando
una hora antes daba 404 (autorizado). Causa: al reconstruirse el Worker
(Workers Builds, tras corregir el directorio raíz) se borraron sus
variables, que estaban guardadas como texto y no como **Secret**; `wrangler
deploy` sustituye las variables de texto del panel. En el segundo intento 3
subidas se cortaron y el original de DSCF2799 quedó con 0,1 MB (se arrastró
una copia pequeña).

**Arreglos**
- `wrangler.jsonc`: `keep_vars: true`, para que un despliegue no borre las
  variables puestas en el panel.
- Al confirmar, cada foto que no entra dice por qué: clave rechazada
  (401/403), servicio caído, no llegó completa, copia pequeña (< 512 KB) o
  más de 80 MB (`UnsentPhoto` en `app/actions/editor.ts`).
- Si el original ya está en R2 con el mismo tamaño, no se vuelve a subir
  (va directo a la cola: `ready`).
- Subidas a R2 con dos reintentos.
- Las fotos «sin subir» ya no salen como fichas vacías: franja «Sin
  terminar de enviar» con «Reintentar envío» (llama a
  `confirmEditUploads` con las que ya están en R2) y «Quitar»
  (`removeEditPhotos`: borra filas y archivos; nunca las que el servicio
  está limpiando, que escribiría después).
- En el navegador se lee el tamaño del JPEG de su cabecera (`jpegSize` en
  `lib/editor.ts`, sin descodificar) y se rechazan las copias de menos de
  3000 px de lado largo.

**Comprobado**: 2 pruebas nuevas de `jpegSize` (48 en total) y una prueba
con los JPG reales (7728 px aceptados, la copia de 1600 px rechazada);
build de la app y tipos del Worker sin errores; Biome sin avisos.

### 18 oct 2026 · Editor: ajuste de exportación para Lightroom
- `apps/app/public/lightroom/uphotox-limpieza-fondos.lrtemplate`: ajuste
  preestablecido de exportación «Uphotox - Limpieza de fondos» (JPEG calidad
  95, sRGB, tamaño completo sin redimensionar, nombre original, sin marca de
  agua ni enfoque de salida, metadatos de cámara sí, caras y ubicación no;
  va a `Escritorio\Uphotox para limpiar` y sobrescribe al repetir). Se
  descarga desde la página de limpieza (sale con la próxima publicación);
  copia en el escritorio del usuario.
- Para importarlo: *Archivo → Exportar* → panel izquierdo de ajustes
  preestablecidos → clic derecho en *Ajustes preestablecidos del usuario* →
  *Importar…*.
- Escrito a mano (no se pudo probar en Lightroom): al importarlo hay que
  comprobar que el diálogo muestra esos valores.
- Workers Builds falló una vez: el usuario puso `/services/editor/*` como
  directorio raíz; va `/services/editor`, y el `*` solo en las rutas de
  compilación.

### 18 oct 2026 · Editor: fase 2 en la app · v0.5.0
**Decisiones del usuario**
- **Sin confirmar el coste antes de empezar**: en su lugar, el estudio ve su
  **consumo** (por galería y por mes; más adelante en créditos).
- Lightroom: las fotos limpias se guardarán **en la carpeta de la sesión** y
  se añaden con «Sincronizar carpeta…», para que queden al lado de su
  original (Lightroom muestra cada foto en su carpeta). Escrito en
  `docs/plan-editor.md`.

**Qué se hizo**
- Migración `20261018175841_editor.sql` (aplicada): `edit_photos` (una por
  foto elegida; estado, nota y comentario del revisor, intentos) y
  `edit_usage` (coste de cada intento; se conserva aunque se borre la foto,
  para el consumo). RLS con `editor.access`; el estado y el coste solo los
  escribe el servidor. Al borrar fotos o galerías, sus archivos de `editor/`
  van a `storage_deletions` (disparador). Asesores de Supabase: sin avisos
  nuevos.
- `@repo/storage/editor` (rutas en R2) y `readObjectText`.
- `app/actions/editor.ts`: registrar originales y dar enlaces de subida
  directa a R2 → confirmar que llegaron y mandarlos al Worker → leer el
  estado (`status.json`) y guardar resultado y coste. `lib/editor.ts`:
  emparejar por nombre con la selección (sin distinguir mayúsculas ni
  extensión), leer el estado del servicio con desconfianza (notas y costes
  raros se descartan), consumo del mes (9 pruebas).
- Pantallas: **«Limpiar fondos»** en la galería (si hay elegidas y permiso
  «Usar el editor») → `/galerias/[id]/limpieza`: arrastrar las elegidas a
  tamaño completo, progreso de subida, lista con estado en vivo (cada 10 s
  mientras haya fotos en la nube; se puede cerrar la página), vista previa
  limpia, nota del revisor, coste por foto, de la galería y del mes. Menú
  **Editor** (ya no «Pronto») → `/editor`: consumo de este mes y del pasado,
  selecciones por limpiar y galerías en el editor.
- Motor y Worker: una foto que falla informa de lo que ya costó.

**Comprobado**: 9 pruebas nuevas (46 en total) y `npm run build` de la app
sin errores; tipos del Worker sin errores; Biome sin avisos.

**Publicado como v0.5.0** (con permiso del usuario): `EDITOR_URL` y
`EDITOR_TOKEN` añadidos al proyecto `uphotox-app` de Vercel (Production);
subida a `main` con la etiqueta `v0.5.0`; Vercel publica la app y Workers
Builds el servicio. Falta la prueba con una galería real (necesita la sesión
del usuario).

### 18 oct 2026 · Editor: servicio en Cloudflare (fase 1, sin desplegar)
**Decisión del usuario**: procesar en **Cloudflare** (opción B), en la misma
cuenta que R2, para no sumar plataformas. Google Cloud Run descartado.

**Qué se hizo**
- `services/editor/` (proyecto aparte, como `tools/fondo-lab`, para que
  Vercel no instale sus dependencias):
  - **Worker** `uphotox-editor` (`src/index.ts`): `POST /photos` con token
    pone la foto en una cola; el consumidor lee el original de R2 (enlace
    directo al bucket, sin claves), se lo pasa a un contenedor y guarda el
    resultado, las vistas previas, `info.json` y `status.json` junto al
    original. Reintenta si el contenedor no responde.
  - **Motor** (`engine/`, Docker): el proceso de la prueba en Node.
    `lib/pipeline.mjs` hace una foto entera con GPT Image 2: análisis →
    zonas y caras → recorte de personas → edición (reintenta si la API
    falla o mueve el encuadre más de un 3 %) → montaje a 40 MP → revisor →
    encuadre si hay ejemplos. Ahora **conserva los datos de la cámara (EXIF)
    y el perfil de color**. Contenedor de 2 vCPU y 8 GB, dos fotos a la vez,
    hasta 4 contenedores.
  - `scripts/try.mjs`: prueba de punta a punta contra el servicio publicado
    (sube a `editor/pruebas/`, espera, descarga y borra).
- El laboratorio usa ahora los mismos pasos del motor (una sola copia del
  proceso); los modelos de recorte se movieron a
  `services/editor/engine/models/`.
- `EDITOR_URL` (vacío) y `EDITOR_TOKEN` (generado) añadidos a
  `apps/app/.env.local`.
- Descartado reintentar cuando «la IA cambia poco»: en DSCF7758 (fondo
  blanco) una salida buena cambia el fondo solo 3–5 niveles de media, así
  que no hay un umbral fiable; el revisor marca lo que quede mal.

**Comprobado**
- Montaje del motor idéntico al anterior, píxel a píxel (DSCF6322), y ahora
  con EXIF y perfil de color.
- Servidor del motor en este PC con DSCF6322 real, como lo llamará el
  Worker: 105 s, $0,19, brazo de ayuda quitado, un solo puño, nota 6/10,
  5152×7728 con EXIF e ICC.
- Worker: tipos sin errores y empaquetado (`wrangler deploy --dry-run`,
  58 KB); el contenedor no se construyó aquí (no hay Docker): lo hará
  Cloudflare.
- Laboratorio: informe completo regenerado (12 fotos, 36 opciones, 260
  imágenes); Biome sin avisos.

**Publicado** (mismo día): el usuario activó el plan Workers de pago,
conectó el repositorio con Workers Builds (raíz `services/editor`) y puso
los tres secretos. Worker: https://uphotox-editor.osvaldo-ac2.workers.dev
(`EDITOR_URL` en `apps/app/.env.local`). Cloudflare construyó el
contenedor y creó la cola sola.

**Prueba en la nube** (`npm run try` con DSCF6322): 135 s de principio a fin
(120 s en el motor, incluido el arranque del contenedor), $0,186, un intento,
nota 6/10, brazo de ayuda quitado, 5152×7728 con EXIF y perfil de color;
los archivos de prueba se borraron de R2 (0 objetos en `editor/`). El
resultado quedó en `FOTOS PARA PRUEBA DE EDICON\sin editar\resultados-editor\`.

### 18 oct 2026 · Editor: plan del módulo
Plan propuesto en `docs/plan-editor.md` (pendiente de aprobar). Resumen:
- Parte de una galería confirmada: el estudio sube los originales de las
  fotos elegidas (emparejados por nombre), una cola los limpia con GPT Image 2
  y el proceso de la prueba, se revisan antes/después (aprobar, rehacer con
  nota, descartar) y se descargan a una carpeta para Lightroom.
- Ajustes del editor: enderezar y encuadrar (apagado), quitar manos de ayuda
  (encendido), límite de gasto al mes, días que se guardan las fotos.
- Se procesa en un trabajador en Google Cloud Run con Cloud Tasks (Vercel se
  queda corto de memoria y tiempo); el código de la prueba pasa a
  `packages/editor-engine`.
- Coste estimado: **~$7 por sesión de 30 fotos**, casi todo GPT Image 2;
  ~8–10 minutos.
- Fases: motor y trabajador → datos y subida → revisión y descarga → prueba
  real → plugin de Lightroom Classic.
- Para venderlo: Vercel Pro (Hobby es no comercial) y aviso a los clientes
  en el contrato.

Datos revisados para el plan: `gallery_photos.picked_at` (elegidas), el
permiso `editor.access` ya existe, `storage_deletions` y la tarea diaria
pendiente de Galerías sirven también para el editor.

### 18 oct 2026 · Editor: decisiones y encuadre automático opcional
**Decisiones del usuario**: se limpian **solo las fotos que el cliente elige
en la galería**, con **GPT Image 2**. El usuario pidió también enderezar y
encuadrar, como opción en los ajustes del módulo.

**Cómo se hizo el encuadre** (opcional en el laboratorio: `--encuadre gpt2`)
- **No lo hace la IA de imagen**: si GPT reencuadra, el montaje con las
  personas originales deja de cuadrar y la foto vuelve a 2K. Es geometría:
  se calcula aparte y se aplica con código al resultado de 40 MP.
- **Estilo del estudio**: de las 12 fotos de `editadas/` se recupera el
  recorte y el giro reales del editor (`matchEditorCrop`, correlación
  0,89–0,99). El editor casi no gira (10 de 12 entre −0,5° y +0,5°; una a
  1,7°), recorta sobre todo arriba (5–17 %), conserva el borde de abajo y
  quita poco de los lados; la proporción es libre. DSCF5554 se exportó
  ampliada: se busca también la escala.
- **Enderezar**: líneas rectas casi verticales del fondo (transformada de
  Hough, sin personas ni decorados), descartando manchas con textura y
  líneas que no coinciden. Primer intento (perfil de columnas) proponía
  2–5° donde el editor puso ~0,5°: descartado. Ahora: error medio 0,23°
  frente a 0,32° si no se endereza nunca; DSCF6279 sale a 1,5° (editor
  1,7°). Si no hay líneas claras (papel liso), no gira.
- **Recortar**: Gemini Flash ve 6 recortes reales del estudio (primero del
  mismo set) con su rectángulo y sus números (cuánto recorta por lado) y
  propone el de la foto; nunca ve el del editor para esa foto.
  **Coincidencia media con el editor: 90 %** (sin recortar 84 %; recorte
  medio del estudio 88 %). Mejora poco sobre el recorte medio: con muchos
  más ejemplos (el catálogo de Lightroom del estudio) debería afinar más.
  ~$0,012 por foto.
- Informe: fila «Encuadre automático» en cada foto (rectángulo rosa del
  editor y azul de la IA sobre la original, resultado encuadrado y versión
  del editor) y resumen arriba.

**Dónde**: `tools/fondo-lab/lib/framing.mjs` (`matchEditorCrop`,
`estimateTilt`, `applyFraming`, `drawFramings`), `lab.mjs`
(`suggestFraming`, `frameAll`, `cropStyle`), `lib/prompts.mjs`
(`FRAMING_*`), `lib/providers.mjs` (`geminiJson` acepta texto e imágenes
intercalados), `lib/report.mjs`.

**Comprobado**: recortes del editor recuperados en las 12 fotos; giro y
recorte comparados con el editor en las 12; DSCF6279 enderezada sin
esquinas negras (esquinas con color de fondo, molduras verticales);
informe con 12 filas de encuadre y 260 imágenes, ninguna falta; Biome sin
avisos. Coste del encuadre: ~$0,30 en dos pasadas.

**En el módulo**: ajuste «Enderezar y encuadrar» apagado por defecto. En
el plugin de Lightroom, mejor enviarlo como ajuste de recorte (el fotógrafo
lo mueve si no le gusta) que cortar la foto; los recortes que el estudio
ya tiene en su catálogo son el entrenamiento.

### 18 oct 2026 · Editor: gana GPT Image 2 y se quitan las manos de ayuda
**Votos de la ronda 2** (12 fotos, fondo completo): **GPT Image 2 8**, Nano
Banana 2 3, Nano Banana Pro 1. En la ronda 1 hubo empate (4/4/3): con el
fondo completo gana claramente GPT Image 2 (~$0,18 y ~70 s por foto).

**Manos de ayuda** (el usuario confirma que quitarlas es habitual): la mano
o el brazo de un padre o asistente que entra en la foto para sujetar al niño
es la **única parte de una persona que se quita**.
- El analista la anota como arreglo («Remove the helper's…») y el
  localizador le da un recuadro de tipo `helper`. El localizador también
  devuelve ahora el recuadro de cada cara: **las caras nunca vienen de la
  IA**, aunque estén cerca de la mano.
- Dentro del recuadro, el montaje toma de la IA lo que era persona en la
  original y dejó de serlo (el brazo), más lo que la IA redibujó a su lado.
  Lo amplía lo suficiente para traer entera la mano del niño que sujetaba la
  del adulto: GPT la redibuja un poco más abajo y, sin ampliar, salían **dos
  puños**.
- Las instrucciones de edición dicen ahora que se quite esa mano y se
  rehaga la piel o la ropa del niño donde la tocaba.

**Resultado en DSCF6322**: brazo quitado en los tres modelos, con un solo
puño y el brazo del niño natural. Revisor IA: de 3/4/3 a 7/5/7 (NB2/Pro/GPT).
Diferencia en la cara del bebé respecto a la original: 0,5–0,6 sobre 255
(solo la recompresión JPEG).

**Dónde**: `tools/fondo-lab/lib/composite.mjs` (`helperRegions`, `flood`,
`growAndFeather`), `lib/prompts.mjs` (tipo `helper`, `faces`) y `lab.mjs`.
Las ediciones de DSCF6322 son las de antes (el arreglo ya pedía quitar el
brazo); solo se rehicieron zonas, montaje y revisión (~$0,03).

**Comprobado**: recortes a tamaño real de la mano y del brazo del niño en
los tres modelos; cara medida; informe completo regenerado (12 fotos, 212
imágenes, ninguna falta); Biome sin avisos.

**Coste**: la prueba entera va por **~$5,30** (ediciones, análisis y zonas
~$5,07, más las revisiones de cada ronda).

### 18 oct 2026 · Editor: modo «fondo completo» en el montaje
**Votos de la ronda 1** (11 fotos): Nano Banana 2 4, GPT Image 2 4, Nano
Banana Pro 3. Empate: ningún modelo gana claramente. En DSCF7325 (papel beige
liso) **los tres salieron mal**.

**Por qué falló DSCF7325**: la IA limpió bien la foto entera, pero el montaje
solo tomaba sus píxeles dentro de los recuadros del localizador (franja de
arriba, bordes de la derecha y suelo). El centro del fondo quedaba original y
se veían bordes rectos y saltos de tono donde acababa cada recuadro.

**Decisión** (el usuario lo dejó a mi criterio): tomar de la IA **todo lo que
no sea persona ni decorado**, como propuso el usuario. Es el nuevo modo por
defecto, `completo`; el anterior sigue como `--modo zonas`.
- Se protegen las personas de la original **y** las que dibujó la IA (se
  recorta también su salida), con un margen fino: la silueta algo distinta
  de la IA nunca aparece como borde fantasma.
- Un ajuste de color de baja frecuencia (calculado solo en el fondo que la
  IA no cambió mucho) conserva la luz de la original y evita un halo de otro
  tono alrededor de las personas. Lo que la IA quitó (focos, pies de luz)
  toma la luz de su entorno.
- Los decorados siguen protegidos como antes (solo se acepta un cambio
  grande de color).

**Resultado** (revisor IA, ronda 1 → ahora): DSCF7325 pasa de 5/5/4 a 7/6/7
(NB2/Pro/GPT); DSCF7758 de 9/8/10 a 10/10/10; el resto igual o un punto
arriba o abajo (el revisor varía entre ejecuciones). Visto a tamaño real:
caras y pelo idénticos, sin halo, y desaparece la costura del suelo. Dentro
de las personas la diferencia con la original es de 0,4–0,65 sobre 255
(solo la recompresión JPEG) en los tres modelos. En paredes con molduras el
fondo viene de la copia de 2K de la IA: a tamaño real es algo más suave que
el original; a tamaño de web no se nota.

**Dónde**: `tools/fondo-lab/lib/composite.mjs` (`protectPeople`,
`wholeBackground`, `colourField`, `correctedColour`); modo en `lab.mjs`
(archivos `<modelo>-completo-*`); el informe es la **ronda 2** (votos y orden
nuevos) en `lib/report.mjs`.

**Comprobado**: montaje rehecho en las 12 fotos sin coste de edición (solo
revisión, ~$0,10); hojas de contacto y recortes a tamaño real de DSCF7325,
DSCF7339, DSCF7047 y DSCF6279; diferencia medida dentro de las personas en
todas; el informe enlaza 212 imágenes sin faltar ninguna; Biome sin avisos.

**Siguiente**: ronda 2 de votos → reintento automático cuando un modelo no
cambia nada (Nano Banana Pro en DSCF7339) o mueve el encuadre (NB2 en
DSCF6298) → separar a cada persona para quitar manos de ayuda (DSCF6322).

### 18 oct 2026 · Editor: prueba de concepto de limpieza de fondos con IA
**Decisiones (con el usuario)**
- Primer trabajo del módulo Editor: **limpiar fondo y suelo con IA sin tocar
  a las personas**, probando varios modelos (de barato a caro). Se usará
  primero en el estudio y después se venderá con Uphotox.
- Lightroom Classic. Hoy la limpieza va después del color, pero puede ir antes.
- Las familias dieron permiso para la prueba. Claves `GEMINI_API_KEY` y
  `OPENAI_API_KEY` en `apps/app/.env.local` (de pago: Google no entrena con
  ellas).

**Qué se hizo**
- Herramienta `tools/fondo-lab` (Node, fuera de la app): analista (Gemini
  Flash) → localizador de zonas («quitar» o «suavizar» y decorados) → recorte
  de personas en el PC (MODNet) → edición con **Nano Banana 2, Nano Banana
  Pro y GPT Image 2** sobre una copia de 2048 px → **montaje a 40 MP**: se
  alinea y se iguala el color de la salida, y solo se usan sus píxeles en las
  zonas de problemas; personas y decorados quedan originales → revisor IA →
  informe para votar a ciegas.
- 12 fotos reales (pared con molduras y columpio, papel marrón, fondo blanco
  infinito, set de dinosaurios), con su versión del editor para comparar.
  Resultados en `FOTOS PARA PRUEBA DE EDICON\resultados-ia\` (fuera del
  repositorio).

**Resultados del revisor IA** (falta el voto del estudio, que es el que vale)

| Modelo | Nota media | Coste por foto | Tiempo por foto |
| --- | --- | --- | --- |
| Nano Banana 2 (2K) | 6,7 (11 de 12; una rechazada) | $0,10 | ~28 s |
| Nano Banana Pro (2K) | 5,7 | $0,14 | ~33 s |
| GPT Image 2 (alta) | 6,5 | $0,18 | ~78 s |

Coste total de la prueba: **$5,16**.

**Hallazgos**
- Los modelos redibujan la foto entera y a 2K: sin el montaje cambiarían
  caras y perderían resolución. Con el montaje, la cara del bebé de DSCF6279
  difiere del original 1,95 de media (solo la recompresión JPEG).
- Gemini mantiene el encuadre (escala 0,99–1,00); GPT Image 2 lo mueve 1–2 %
  (se alinea). Nano Banana 2 cambió una vez el encuadre un 13 % (DSCF6298):
  ahora se **rechaza sola** cualquier salida que se mueva más de un 3 %.
- Los modelos redibujan los decorados (flores, columpio): se protegen con los
  recuadros del localizador y solo se aceptan cambios grandes de color (una
  franja azul tapada).
- Arrugas, costuras y brillos son cambios suaves que un umbral descarta: en
  las zonas de «suavizar» se usa la IA entera.
- Nano Banana Pro a veces devuelve la foto sin cambios (DSCF7310): habrá que
  reintentar.
- **Quitar la mano de un adulto** que sujeta al bebé (DSCF6322) choca con
  «no tocar personas»: la IA la quitó, pero el montaje la protege. Hace falta
  separar a cada persona (pendiente).
- Tu editor además recorta y ajusta el color; la prueba no lo hace.
- El recorte BiRefNet (MIT, mejor pelo) no cupo en memoria con el disco C:
  lleno; se usa MODNet (Apache-2.0). En un servidor iría BiRefNet. Las
  máscaras de objetos de Gemini no sirven (lentas y en un formato raro); sus
  recuadros sí.
- El disco C: tenía 30 MB libres durante la prueba (la caché de npm ocupa
  ~10 GB; `npm cache clean --force` la vacía); al terminar tenía 13 GB.

**Dónde está el código**: `tools/fondo-lab/` (`lab.mjs`, `lib/prompts.mjs`,
`lib/providers.mjs`, `lib/segment.mjs`, `lib/align.mjs`,
`lib/composite.mjs`, `lib/report.mjs`, `README.md`). Los modelos descargados
van en `tools/fondo-lab/models/` (ignorado por Git).

**Comprobado**: 36 ediciones sin errores; el informe se abrió en el
navegador (12 fotos, 60 imágenes sin fallos; votar, ver zonas, revelar y
borrar votos funcionan; votos dejados a cero); Biome sin avisos en la
herramienta.

**Siguiente**: votos del estudio → elegir modelo (o modelo barato con
reintento en el caro) → diseñar el módulo en Uphotox (cola en paralelo,
reintentos, revisión antes/después, recorte en servidor) → plugin de
Lightroom Classic.

### 18 oct 2026 · Borrada la cuenta vacía de lis…@gmail.com
A petición del usuario, para que ella se registre de cero. Antes de borrar
se comprobó que la cuenta no había entrado nunca y que solo tenía su fila de
acceso, su identidad y su perfil: ningún estudio, miembro, tablero, tarjeta,
cliente, galería, evento ni archivo apuntaba a ella. Se borró con la API de
administración de Supabase (`auth.admin.deleteUser`, que arrastra perfil,
identidad y sesiones). Totales antes → después: usuarios 7 → 6 y perfiles
7 → 6; estudios, miembros, tableros, etapas, tarjetas, clientes, eventos,
galerías, fotos, integraciones y archivos sin cambios. Quedan solo los
registros de Supabase y de Resend de los correos ya enviados, que no son
parte de la base de datos.

### 18 oct 2026 · v0.4.1 · Correos de cuenta que funcionan en cualquier dispositivo
**Qué se hizo** (el usuario lo pidió tras el diagnóstico del 15 oct; la
usuaria afectada pidió el enlace y lo abrió en el mismo iPhone, pero el
correo se abre en el navegador de la app de correo, que es otro):
- **Plantillas de Supabase** «Confirm signup» y «Reset password»: ahora en
  español, con el logo y los colores de Uphotox, y el enlace va a
  `/auth/confirm?token_hash=…` (funciona desde cualquier navegador, caduca
  en 1 hora y solo sirve una vez). Aplicadas con la Management API; copia de
  referencia y cómo cambiarlas en `docs/supabase-auth-emails/`. La copia de
  las plantillas anteriores quedó en el scratchpad de la sesión (eran las de
  inglés por defecto).
- **Registro con un correo que ya tiene cuenta**: antes decía «Revisa tu
  correo» y no llegaba nada (Supabase no envía para no revelar qué correos
  existen). Ahora dice «Ese correo ya tiene una cuenta. Entra con tu
  contraseña o usa «¿Olvidaste tu contraseña?»…». Se detecta porque el
  usuario vuelve sin `identities`. Decisión: se acepta que así se puede
  saber si un correo está registrado, porque ayuda más a los estudios que lo
  que expone.
- **Errores en español**: `authErrorMessage()` en `packages/auth/errors.ts`
  traduce por código los errores de Supabase al entrar, crear cuenta, pedir
  enlace y cambiar contraseña (p. ej. «Correo o contraseña incorrectos…»,
  «Por seguridad, espera 50 segundos antes de pedir otro correo.»). Lo
  desconocido sale como «Algo salió mal…», nunca en inglés.

**Comprobado**: Biome, tipos y 37 pruebas (6 nuevas de los mensajes). En
producción, con usuarios temporales ya borrados: el enlace nuevo de confirmar
cuenta abierto sin cookies (otro dispositivo) entra en la app con sesión y
confirma el correo; el de restablecer contraseña pedido desde el formulario
y abierto en otro navegador deja poner la contraseña nueva y entrar; los dos
enlaces fallan si se usan dos veces; Supabase envía los dos correos con las
plantillas nuevas (registros de Auth con estado 200).
Publicado (app y API en READY, etiqueta `v0.4.1`) y comprobado en
`https://uphotox-app.vercel.app`: registro con un correo existente → «Ese
correo ya tiene una cuenta…»; contraseña mal → «Correo o contraseña
incorrectos…»; dos enlaces seguidos → «Por seguridad, espera 49 segundos…».

### 15 oct 2026 · «No llega el correo» al crear cuenta y error al recuperar contraseña (diagnóstico, sin cambios)
**Qué pasaba**: el usuario creó una cuenta y no le llegó el correo; además,
un usuario (lis…@gmail.com) no podía entrar.

**Diagnóstico** (registros de Auth de Supabase y pruebas en producción):
- Crear cuenta con un correo **que ya tiene cuenta**: Supabase responde «OK»
  pero no envía nada (lo registra como `user_repeated_signup`), para no
  revelar qué correos existen. La app igual dice «Revisa tu correo», así que
  parece roto. Fue el caso de los dos intentos de hoy. Con un correo nuevo el
  correo sale bien (probado con `delivered+…@resend.dev`; usuario borrado).
- lis…@gmail.com: cuenta creada el 14 oct sin estudio. La madrugada del 15
  falló la contraseña, pidió recuperarla varias veces (dos veces «espera N
  segundos»: Supabase solo deja un correo por minuto), abrió un enlace viejo
  («caducado») y al abrir el bueno Supabase devolvió «code challenge does not
  match previously saved code verifier»: el enlace se abrió en otro navegador
  o era de un correo anterior. Es el problema de PKCE del 11 oct.
- Prueba en producción hoy: el enlace actual funciona en el mismo navegador y
  falla en otro; el enlace con `/auth/confirm?token_hash=…` funciona en
  cualquier navegador y no se puede usar dos veces.
- Si esa persona debía ser del equipo del estudio, no tenía que registrarse:
  se crea desde Equipo. Como su correo ya tiene cuenta, Equipo dirá que está
  ocupado hasta borrar esa cuenta sin estudio.

**Mejoras propuestas** (pendientes de que el usuario diga sí): cambiar las
plantillas de Supabase (y de paso pasarlas al español), y que el registro
avise «Ese correo ya tiene cuenta» cuando `user.identities` viene vacío.

**Cómo se leen los registros de Auth ahora**: la API `logs.all` desapareció;
se usa `GET /v1/projects/<ref>/analytics/endpoints/logs` con SQL de
ClickHouse: `FROM logs WHERE source = 'auth_logs'` y los campos en
`log_attributes['path']`, `['status']`, `['error']`,
`['auth_event.action']`, `['auth_event.actor_username']`.

### 13 oct 2026 · v0.4.0 publicada y comprobada en producción
**Qué se hizo**: versión 0.4.0 (`package.json`, `CHANGELOG.md`, etiqueta
`v0.4.0`) subida a GitHub; Vercel publicó la app y la API (ambas READY). Las
migraciones ya estaban aplicadas y las variables `R2_*` ya estaban en el
proyecto `uphotox-app`.

**Comprobado en https://uphotox-app.vercel.app**
- La API responde (`/health` 200); `/g/<código inexistente>` da 404 con «Este
  enlace no existe» sin pedir sesión; `/galerias` sin sesión manda al login;
  la página lleva `Cross-Origin-Embedder-Policy: require-corp`.
- Con un estudio temporal (ya borrado, sin restos en la base de datos ni en
  R2) y una galería de 4 fotos preparada por script: la página del cliente
  carga las 4 fotos desde R2 (CORS correcto para el dominio publicado),
  título «Elige tus fotos · <estudio>», la guía sale sola; elegir 3 con
  paquete de 2 → «3 / 2 · 1 extra · $20»; confirmar con comentario → página
  «¡Listo!», galería confirmada, tarjeta en «Escogidas», historial «3 fotos (1
  extra)» y aviso al equipo enviado.
- La parte del estudio (crear, subir, enviar) no se repitió en producción: el
  navegador tenía abierta la sesión real de «Lente Libre Photography» y no se
  tocó. Quedó probada en local el mismo día.

### 13 oct 2026 · Galerías: página del cliente, guía de primera visita, enviar y confirmar (sin publicar)
**Qué se hizo**
- **Enviar al cliente** (bloque «Cliente» en la página de la galería): abre
  la galería 60 días, mueve la tarjeta a la etapa marcada como «envío»
  («Enviadas para escoger») y manda al cliente el correo «Tus fotos están
  listas para elegir» (paquete, precio del extra, fecha límite y botón
  «Elegir mis fotos»). Según el estado, el bloque ofrece «Copiar enlace»,
  «WhatsApp» (mensaje ya escrito al teléfono del cliente, si trae código de
  país), «Ver como cliente», «Enviar de nuevo» / «Renovar y enviar de nuevo»
  (renueva 60 días) y, cuando el cliente confirma, la **lista para Lightroom**
  con «Copiar para Lightroom» y «Reabrir selección» (vuelve a la etapa de
  envío, sin correo).
- **Página del cliente** `/g/<código>` (sin cuenta; el código es la llave):
  cabecera con el estudio, la sesión, el paquete, el precio del extra y la
  fecha límite; pestañas «Todas / Mis favoritas»; fotos enteras en filas
  justificadas, en el orden de los archivos (dos por fila en el móvil);
  corazón en cada foto (se guarda al instante y vuelve atrás con aviso si
  falla); vista ampliada con deslizar, flechas, teclado y «Elegir esta foto»
  (muestra la miniatura al momento y la foto grande al llegar); barra fija
  abajo con «5 / 12», lo que falta o los extras con su importe, y
  «Confirmar». Al confirmar: resumen, comentario opcional y aviso de que ya no
  se puede cambiar; después la página muestra «¡Listo! Recibimos tu
  selección» con sus fotos. Caducada, sin enviar o borrada: mensaje claro con
  el WhatsApp del estudio; código inexistente: «Este enlace no existe» (404).
  Al compartir el enlace se ve el nombre del estudio y una foto de la sesión
  (no la imagen de Uphotox) y la página no aparece en buscadores.
- **Guía de primera visita** con **driver.js** 1.8.0 (MIT, ~25 KB, solo se
  descarga en esta página): oscurece la página y resalta, en 8 pasos, el
  saludo, el paquete, cómo ampliar una foto, el corazón, el contador (y que
  todo se guarda solo), «Mis favoritas», «Confirmar» y el botón «?» para verla
  otra vez. Sale sola la primera vez en cada dispositivo (se recuerda en el
  navegador) y no deja tocar la página mientras explica. Estilo de la app en
  `gallery-tour.css`.
- **Al confirmar** (función `submit_gallery_selection`, una sola transacción):
  cierra la galería, guarda el comentario, mueve la tarjeta a la etapa de
  «recibida» («Escogidas») y lo apunta en el historial («6 fotos (3
  extras)»). Después: correo de esa etapa al cliente (si avisa) y «Selección
  recibida» a la dueña y a la responsable de la tarjeta (con extras,
  comentario y botón a la galería).
- Correos de etapa: mientras la galería espera al cliente, cualquier correo de
  etapa lleva también el botón «Elegir mis fotos».
- Texto por defecto de «Enviadas para escoger» cambiado (ya no pide
  «avísanos con tu selección»); migración que lo actualiza en los tableros
  que tenían el texto original (el tablero 6 lo tenía; el otro usa el texto
  automático).
- Historial: un movimiento sin persona (el del cliente) se lee «Pasó de… a…».

**Dónde está el código**: página del cliente en `apps/app/app/g/[token]/`
(`data.ts`, `page.tsx`, `not-found.tsx`, `components/client-gallery.tsx`,
`photo-viewer.tsx`, `gallery-tour.ts` + `.css`, `gallery-unavailable.tsx`);
acciones del cliente en `app/actions/client-gallery.ts` (servicio, acotadas a
la galería del código); enviar/reabrir en `app/actions/galleries.ts`; correos
en `lib/gallery-notify.tsx` y `packages/email/templates/gallery-ready.tsx`,
`selection-received.tsx` (bloque de WhatsApp compartido en `shell.tsx`);
bloque «Cliente» en `galerias/[galleryId]/components/client-share.tsx`;
`/g` público en `apps/app/proxy.ts`; migraciones
`20261013190350_gallery_selection.sql` y `20261013191439_gallery_stage_message.sql`.

**Comprobado** en el navegador con un estudio temporal (borrado después, sin
restos en la base de datos ni en R2): crear galería (paquete de 3 leído de las
notas) y subir 8 fotos; «Enviar al cliente» → tarjeta en «Enviadas para
escoger», correo aceptado por Resend y caducidad a 60 días; como cliente, la
guía sale sola y recorre los 8 pasos (también a 390 px), elegir 5 → «5 / 3 · 2
extras · $40», vista ampliada (siguiente, elegir, cerrar) → «6 / 3 · 3 extras
· $60», «Mis favoritas» con 6; confirmar con comentario → página «¡Listo!»,
tarjeta en «Escogidas», historial «6 fotos (3 extras)» y dos correos
aceptados (cliente y equipo); en el estudio, la lista para Lightroom
`IMG_0003, …, IMG_0018`, «Copiar enlace» (con clic real) y el enlace de
WhatsApp; «Reabrir selección» → vuelve a «Enviadas para escoger» conservando
las favoritas; caducada → la página del cliente avisa y «Renovar y enviar de
nuevo» la reabre; código inexistente → 404 en español; título, vista previa
y `noindex` correctos. Biome, tipos, 31 pruebas de la app y 8 de la API, y
compilación de app y API. Revisor de Supabase sin avisos nuevos.

**Decisiones**
- Al enviar, el correo es el de la galería (no el de la etapa) para no mandar
  dos; la dueña no recibe aviso por ese movimiento.
- Reabrir no escribe al cliente: el estudio le avisa por WhatsApp.
- El cliente ve el nombre de archivo (IMG_0012) en la vista ampliada, para
  que pueda referirse a una foto al escribir al estudio.
- Si el navegador bloquea el almacenamiento local, la guía sale en cada
  visita (se puede cerrar).

### 13 oct 2026 · Galerías: Cloudflare R2 y subida de fotos (sin publicar)
**Qué se hizo**
- El usuario creó la cuenta de Cloudflare, el bucket `uphotox-galerias` con su
  CORS y la clave «Object Read & Write» solo de ese bucket. Comprobado: sube,
  lee con enlace firmado, borra en bloque y rechaza lo que no va firmado; el
  CORS deja entrar a la app y a `localhost:3000` y rechaza otras webs. Las 4
  variables `R2_*` están en `apps/app/.env.local` y en Vercel (`uphotox-app`,
  producción y preview; la clave y el secreto como *Sensitive*).
- Paquete nuevo `@repo/storage` (`packages/storage`): conexión con R2 por su
  API S3 con `aws4fetch` (enlaces firmados de subida y de descarga, tamaño de
  un archivo, borrado en bloque), rutas de cada foto (`gallery.ts`) y
  `flushStorageDeletions` (vacía la cola `storage_deletions` borrando en R2).
  Los enlaces de descarga se firman desde el inicio del día y duran 2 días:
  la misma foto tiene la misma dirección todo el día y el navegador la guarda.
- **Menú «Galerías»** (`/galerias`): lista con estado, fotos, elegidas y
  fecha. Se ve con cualquiera de los dos permisos de galerías.
- **Ficha de la tarjeta**: bloque «Galería de selección» con el estado y
  «Abrir galería», o «Crear galería» (rellena las fotos incluidas leyendo
  «12 FOTOS» de las notas y copia el precio del extra del estudio).
- **Página de la galería** (`/galerias/<id>`): resumen (fotos, elegidas,
  incluidas, extras y su importe), comentario del cliente, zona para
  arrastrar las fotos con barra de progreso, paquete editable, cuadrícula de
  miniaturas con nombre de archivo, corazón en las elegidas, filtros
  «Todas / Elegidas / Sin terminar», quitar una foto, quitar todas y
  eliminar la galería.
- **Subida**: el navegador lee cada JPG, hace la miniatura (600 px, ~32 KB) y
  deja la foto tal cual si pesa menos de 1,5 MB y no pasa de 3000 px (si no,
  la reduce a 2048 px). Registra las fotos de 24 en 24, las sube directo a
  R2 de 4 en 4 y el servidor confirma que llegaron enteras. Las repetidas se
  saltan, lo que no es JPG se rechaza con su motivo y lo fallido se reintenta
  arrastrándolo otra vez. Avisa si se intenta cerrar la página a medias.
- **Borrado**: al quitar fotos o eliminar galería, tarjeta, tablero o cliente,
  el servidor vacía la cola y borra los archivos de R2 justo después de
  responder (`lib/storage-cleanup.ts`).
- Reglas puras en `apps/app/lib/gallery.ts` con 14 pruebas: estado de la
  galería, paquete leído de las notas, lista para Lightroom, extras, nombres.

**Dónde está el código**: `packages/storage/`, `apps/app/app/actions/galleries.ts`,
`apps/app/app/(authenticated)/galerias/` (lista, página, subida y
cuadrícula), `tableros/[boardId]/components/card-gallery.tsx`,
`apps/app/components/gallery-state-chip.tsx`, `apps/app/lib/gallery.ts` y
`lib/storage-cleanup.ts`; el menú en `components/sidebar.tsx` (un elemento
puede pedir uno de varios permisos).

**Comprobado** en el navegador con un usuario temporal (ya borrado, sin
restos en la base de datos ni en R2): crear la galería desde la tarjeta (12
incluidas leídas de las notas); subir 32 archivos → «30 subidas · 1 ya estaba
· 1 con error» (el PNG), 62 archivos en R2; la foto de 6000 px quedó en 2048 px
(112 KB); miniaturas visibles sin errores de CORS; con 14 elegidas (marcadas
a mano en la base de datos) salen los corazones, el filtro y «2 · $40» de
extras, y con 15 incluidas pasa a 0; la lista y la ficha muestran «30 fotos ·
14 elegidas»; quitar una foto, quitar todas, eliminar la galería y eliminar
la tarjeta dejan R2 y la cola vacíos. Biome, tipos, 31 pruebas de la app y 8
de la API, y la compilación de app y API. Un aviso de hidratación que aparece
al cargar dos veces el mismo tablero a la vez en desarrollo también sale sin
el bloque de galería (no es de este cambio).

**Sin publicar**: no se ha hecho `git push`; se publicará como v0.4.0 cuando
el cliente pueda elegir sus fotos.

### 13 oct 2026 · Módulo Galerías: plan y base de datos
**Decisiones (con el usuario)**
- Es un módulo propio, **Galerías**; «Editor» sigue «Pronto» para la edición
  (editores externos, IA). Primera versión: galería de selección que
  sustituye a Pixieset ($10/mes, 10 GB, solo se usa para galerías y una web
  del estudio desactualizada).
- Volumen: 100–200 fotos por sesión de ~200 KB (ya salen de Lightroom en baja
  calidad, con marca de agua y el nombre original `IMG_1234.jpg`): ~30 MB por
  galería con miniaturas. La marca de agua se sigue poniendo en Lightroom.
- El cliente puede elegir extras: siempre **$20** por foto (ajuste del
  estudio que se copia a cada galería); se cobra fuera de Uphotox.
- Plazos: el enlace caduca a los **60 días** sin elegir y las fotos se borran
  **60 días** después de confirmar (o de caducar); se conserva la lista.
- Almacenamiento: **Cloudflare R2** (10 GB gratis y descargas sin coste: $0 al
  mes hasta más de 100 sesiones al mes). Supabase sigue en el plan gratis.
  Descartados: Supabase Storage (1 GB gratis no alcanza, Pro $25/mes), Google
  Drive (desde 2024 Google bloquea las imágenes de Drive en otras webs, habría
  que pasarlas por el servidor y depende de la cuenta; útil más adelante para
  los DNG de los editores y la entrega) y Amazon Photos (sin API desde 2023).
- No cancelar Pixieset hasta probar una galería real; con él se va también la
  web del estudio.

**Qué se hizo**
- Migración `20261013174108_galleries.sql`, aplicada:
  - Permisos `galleries.view` («Ver galerías y copiar la selección para
    Lightroom») y `galleries.manage` («Crear galerías, subir fotos y
    enviarlas al cliente»). Vienen marcados al crear un Photographer o un
    Editor; a los usuarios existentes hay que activárselos en Equipo.
  - `studios.extra_photo_price` (20 por defecto).
  - `board_stages.gallery_role` (`sent` / `submitted`): etapa a la que pasa la
    tarjeta al enviar la galería y al confirmar el cliente. Los dos tableros
    existentes quedaron marcados por nombre («Enviadas para escoger» y
    «Escogidas») y la plantilla «Flujo completo» lo trae al crear tableros.
  - Tablas `galleries` (una por tarjeta: código secreto del enlace, estado
    borrador/abierta/confirmada, fotos incluidas, precio del extra, fechas,
    comentario del cliente, fecha de borrado de las fotos) y
    `gallery_photos` (nombre del archivo, tamaño, subida, favorita). Una
    galería solo se ve si se ve su tarjeta.
  - `storage_deletions`: cola de rutas de R2 por borrar; la llena un trigger
    al borrar fotos, también en cascada al borrar galería, tarjeta, tablero o
    cliente.
  - Historial de la tarjeta: «envió la galería», «el cliente confirmó su
    selección», «reabrió la selección» (ya con su texto en la ficha).
- Pasos de Cloudflare dados al usuario y guardados en `docs/cloudflare-r2.md`
  (bucket privado `uphotox-galerias`, clase Standard, CORS para la app y
  localhost, clave «Object Read & Write» solo de ese bucket).
- `CLAUDE.md` y `docs/flujo-estudio.md` actualizados.

**Dónde está el código**: la migración, `packages/database/types.ts`
(regenerado), `apps/app/lib/permissions.ts`, `apps/app/lib/board-templates.ts`
+ `lib/boards.ts` (`gallery_role`), `apps/app/app/actions/cards.ts` y
`card-sheet.tsx` (historial).

**Comprobado**: migración aplicada; revisor de Supabase sin avisos nuevos
(solo el conocido de contraseñas filtradas); leídos los datos: etapas
marcadas en los dos tableros y extra = 20 en los dos estudios; Biome, tipos y
17 pruebas OK. Sin publicar (no cambia nada visible todavía).

### 11 oct 2026 · v0.3.0 · Ordenar etapas y añadir clientes arriba
**Qué se hizo**
- **Ordenar etapas**: menú `…` del tablero → «Ordenar etapas». Se arrastra cada
  etapa o se usan las flechas ↑ ↓ (más cómodo en el móvil) y se pulsa «Guardar
  orden». Todas las pantallas que listan etapas las ordenan por posición, así
  que el orden nuevo aparece solo en el tablero, «Mover a…», la importación de
  CSV («Etapa de destino»), el panel y Ajustes (entrada de clientes). Las
  etapas nuevas también salen en todos esos sitios.
- **Añadir arriba**: botón «+» en la cabecera de cada etapa; abre el formulario
  encima de las tarjetas y el cliente queda el primero. «Añadir cliente» del
  pie sigue añadiendo al final.
- Arreglo: las pruebas automáticas fallaban en el PC desde la v0.2.0 porque no
  leían `apps/app/.env.local` (en Vercel sí había variables, por eso la
  publicación salió bien). Ahora `vitest.config.mts` las carga con `loadEnv`.

**Dónde está el código**
- Acción `reorderStages` en `apps/app/app/actions/boards.ts`: solo con permiso
  de gestionar tableros, comprueba que la lista sea exactamente las etapas del
  tablero (si alguien añadió o borró una mientras tanto, pide recargar) y
  renumera las posiciones (1024, 2048…).
- Diálogo `tableros/[boardId]/components/stage-order-dialog.tsx` (abierto desde
  `board-menu.tsx`).
- `createCard` en `apps/app/app/actions/cards.ts` acepta `placement`
  (`start`/`end`); `quick-add.tsx` separa el formulario (`QuickAddForm`) del
  botón del pie, y `stage-column.tsx` añade el «+» de la cabecera.
- Sin cambios en la base de datos.

**Entrada automática desde Make (respuesta a la pregunta del usuario)**
1. En el tablero (en el ordenador): «Nueva etapa» → «Solicitud recibida»
   (nace con «Avisar al cliente» **apagado**; dejarlo así) y con «Ordenar
   etapas» subirla la primera.
2. Ajustes → Entrada de clientes: «Tablero de destino» = el tablero y «Etapa de
   entrada» = «Solicitud recibida» (al activarla se guardó la primera etapa de
   entonces, «Agendado»; hay que cambiarla a mano). Copiar la URL: es
   `https://uphotox-api.vercel.app/webhooks/clients/<código secreto>`.
3. En Make: Typeform «Watch responses» → HTTP «Make a request»: método POST,
   cuerpo JSON (Content-Type `application/json`) con `name` (obligatorio),
   `email`, `phone`, `title` (p. ej. el nombre del niño y el tipo de sesión),
   `answers` (preguntas y respuestas; van a las notas) y `external_id` = el
   «Response ID» de Typeform (evita duplicados si Make reintenta).
4. La entrada **nunca** manda correo al cliente; el aviso sale cuando se mueve
   la tarjeta a una etapa con aviso (p. ej. «Agendado»).
5. Detalles aclarados después con el usuario:
   - Los campos van en inglés: `notes`, no `notas`. Los nombres que la API no
     conoce se ignoran sin dar error, así que esa nota se perdería sin aviso.
   - `name` = solo el nombre del cliente (padre/madre/novios): el correo
     empieza con «Hola, {name}». El nombre del niño va en `title`; si está
     vacío (bodas), la tarjeta usa el nombre del cliente.
   - Typeform con varias rutas («Qué oferta desea?» repetida por tipo de
     sesión): en Make basta poner seguidas todas las versiones de la pregunta
     en `notes` (`Oferta: {A}{B}{C}…`). Solo una tiene respuesta y las vacías
     no escriben nada, así que no hace falta un if (alternativa:
     `ifempty(A; ifempty(B; C))`). Para separar líneas se escribe `\n` dentro
     del texto.
   - Si una respuesta trae comillas, el JSON se rompe y la API responde 400 (el
     error queda en Ajustes → Entrada de clientes); en ese caso, usar el
     módulo «JSON → Create JSON» de Make.

**Qué falta en esta fase (antes del siguiente módulo)**: copias de seguridad
de la base de datos, plan Pro de Vercel antes de cobrar a otros estudios,
conectar Make en producción, y opcionales (plantilla del correo de
contraseña, protección de contraseñas filtradas, base de datos aparte para
pruebas). Propuesta para el siguiente módulo: **galería de selección**
(sustituye a Pixieset y a copiar números a Lightroom; base para la IA de
preselección y edición), pendiente de que el usuario la confirme.

**Comprobado**: Biome, tipos y 17 pruebas (en modo normal y con
`NODE_ENV=production` como en Vercel). En el navegador, con un usuario temporal
ya borrado: el diálogo ordena con flechas y arrastrando, el orden se guarda y
se ve en el tablero y en la importación de CSV («01 · Solicitud recibida…»);
el «+» crea la tarjeta la primera (posición 0 frente a 1024); en el móvil el
«+» se ve en la cabecera. Sin errores en la consola.
Publicado (app y API en READY, etiqueta `v0.3.0`) y la misma prueba completa
pasó en `https://uphotox-app.vercel.app` (13 de 13, usuario temporal borrado).

### 11 oct 2026 · Enlace de «olvidé mi contraseña»: diagnóstico (sin cambios)
**Qué pasaba**: el usuario vio que el enlace del correo de recuperación «no
funcionaba».

**Diagnóstico** (reproducido en producción con usuarios temporales, ya
borrados, construyendo el mismo enlace del correo):
- Abierto en el **mismo navegador** donde se pidió: funciona entero (abre
  «Elige una contraseña nueva», guarda la contraseña y se puede entrar con
  ella).
- Abierto en **otro navegador o dispositivo** (p. ej. el móvil o la app de
  Gmail): vuelve al login con «Ese enlace no es válido o ha caducado». Es el
  diseño de seguridad de Supabase (PKCE): el código del correo solo se puede
  canjear en el navegador que guardó la clave al pedirlo.

**Solución probada pero no aplicada** (el usuario prefirió dejarlo así):
cambiar en Supabase → Authentication → Emails → Templates → «Reset password»
el enlace por
`{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/update-password`.
La ruta `/auth/confirm` ya existe en la app y con ella el cambio de contraseña
funcionó desde otro navegador. No requiere tocar código.

### 10 oct 2026 · v0.2.0 · Logo, iconos y vista previa del enlace
**Qué se hizo**
- El usuario pasó el logo y el icono (PNG con fondo blanco, hechos con IA). Se
  les quitó el fondo y se ajustó cada píxel a los colores exactos de la marca
  (bordes suaves conservados, sin el «ruido» de la IA). Maestros en
  `docs/brand/` con su guía.
- Iconos: pestaña del navegador (`app/icon.png`), iPhone
  (`app/apple-icon.png`, opaco porque iOS no admite transparencia) y Android
  (`app/manifest.ts` + `public/brand/icon-*.png`, con versión «maskable»), y lo
  mismo en la API.
- Logo (símbolo + UPHOTOX) en el menú lateral y en el login, con versión de
  corchetes blancos para el modo oscuro (`components/brand-logo.tsx`).
- Vista previa al compartir el enlace: título «Uphotox · Gestiona tu estudio de
  fotografía», la descripción y una imagen de 1200×630 hecha con las
  tipografías y el fondo de la app (`public/brand/og.jpg`, 65 KB). Textos en
  `apps/app/lib/metadata.ts`.
- La página declara idioma español (`lang="es"`).
- Versiones: nace `CHANGELOG.md`; esta es la **v0.2.0** (la v0.1.0 es la
  primera publicación del 8 oct). Etiquetas `v0.1.0` y `v0.2.0` en Git y versión
  en `package.json`.

**Arreglos encontrados al probar**
- Antes, al compartir el enlace no salía imagen: las páginas públicas
  sobrescribían la de la plantilla. Ahora todas usan `publicPageMetadata`.
- La dirección de la imagen salía mal formada en local
  (`http://http/localhost…`) por cómo la plantilla arma la URL; ahora siempre
  se construye con `NEXT_PUBLIC_APP_URL`.

**Decisiones**
- Los correos a los clientes no llevan el logo de Uphotox: van con el nombre
  del estudio.
- La web pública (`apps/web`) no se tocó; sigue siendo la plantilla y no está
  publicada.

**Comprobado**: Biome, tipos y 17 pruebas; en el navegador, el logo en login
(claro, oscuro y móvil) y en el menú; metadatos con título, descripción e
imagen; icono, icono de iPhone, manifest e imágenes responden 200.
Publicado (app y API en estado READY) y comprobado en la dirección pública: lo
que lee WhatsApp al abrir `https://uphotox-app.vercel.app` trae el título, la
descripción y la imagen `https://uphotox-app.vercel.app/brand/og.jpg`.

### 9 oct 2026 · Supabase apunta a la app publicada y envía con Resend
**Qué se hizo** (lo hizo el usuario en el panel de Supabase): Site URL
`https://uphotox-app.vercel.app`, Redirect URLs con
`https://uphotox-app.vercel.app/**` y SMTP personalizado con Resend.

**Comprobado** (con usuarios temporales, ya borrados):
- Un enlace de acceso con la dirección de la app la respeta
  (`/auth/callback`); uno con una dirección ajena cae en la Site URL. Ninguno
  lleva a localhost.
- Un registro real a `delivered+…@resend.dev` (fuera de la organización de
  Supabase) se acepta y queda registrado el envío del correo de confirmación;
  con el correo propio de Supabase eso fallaría, así que sale por Resend.

Con esto, cualquier dueña de estudio puede registrarse en la app publicada.

### 8 oct 2026 · Conexión MCP de Supabase
**Qué se hizo**: añadido el servidor MCP de Supabase para este proyecto
(`.mcp.json`, proyecto `uphotox` = `cdkosqookglkyrjazmho`, con documentación,
cuenta, base de datos, depuración, desarrollo, funciones y ramas). Aprobado en
`.claude/settings.local.json` (local, no se sube). Las «skills» de Supabase ya
estaban instaladas en el proyecto (`.claude/skills/supabase` y
`supabase-postgres-best-practices`), así que el paso 3 de Supabase no hacía
falta.

**Decisión**: el MCP sirve para consultar datos, registros, avisos y
documentación; los cambios de esquema siguen yendo por migraciones (anotado en
`CLAUDE.md`).

**Comprobado (9 oct)**: autenticada y funcionando. La dirección del proyecto es
la de Uphotox, se ven las 9 tablas (todas con RLS), las 6 migraciones
aplicadas coinciden con las del repositorio y el revisor de seguridad solo
muestra el aviso conocido de contraseñas filtradas.

### 8 oct 2026 · Uphotox publicado en Vercel
**Qué se hizo**
- Proyectos creados en el equipo «Upgradix's projects» y conectados a GitHub
  (`OsvaldoELR/uphotox`, rama `main`): `uphotox-app` (carpeta `apps/app`) y
  `uphotox-api` (carpeta `apps/api`), ambos como Next.js.
- Variables de entorno subidas desde `apps/app/.env.local` sin mostrarlas
  (producción y preview): 8 en la app y 5 en la API. Las claves secretas
  (`SUPABASE_SECRET_KEY`, `RESEND_TOKEN`) como *Sensitive*. Direcciones:
  `NEXT_PUBLIC_APP_URL`/`NEXT_PUBLIC_WEB_URL` = https://uphotox-app.vercel.app,
  `NEXT_PUBLIC_API_URL` = https://uphotox-api.vercel.app.
- El primer deploy de la app falló en las pruebas: Vercel compila con
  `NODE_ENV=production` y React cargaba su versión de producción (sin `act`),
  que rompe las pruebas de login y registro. Arreglado forzando
  `NODE_ENV=test` en `apps/app/vitest.config.mts`.

**Comprobado**
- API: `/health` responde OK; la entrada de clientes contesta 405 a GET y 404
  a un token falso.
- App: inicio de sesión real con un usuario temporal en la dirección pública;
  panel, tablero, clientes y ajustes abren sin errores (usuario borrado).
- Un `git push` publica solo (probado con el arreglo de las pruebas).

**Detalle técnico**: el proyecto `uphotoxv2` que ya existía en el equipo es de
otro repositorio (`OsvaldoELR/uphotoxv2`) y no se tocó.

### 8 oct 2026 · Herramientas de Vercel en el PC
**Qué se hizo** (siguiendo la guía oficial https://vercel.com/get-started.md):
- CLI de Vercel actualizada de 54.14.0 a **63.1.0** y con sesión iniciada como
  **osvaldo-2335**. Equipo disponible: «Upgradix's projects» (plan Hobby).
- Plugin oficial de Vercel instalado en Claude Code para todos los proyectos
  (`vercel-plugin@vercel` 0.54.1): guías, comandos de publicación y la
  conexión MCP con `https://mcp.vercel.com`.
- La conexión MCP la aporta el plugin; no se añadió otra para no duplicarla.

**Después**: la conexión MCP quedó autorizada y comprobada (búsqueda en la
documentación y lista de equipos), pero solo con la cuenta personal; para el
equipo se usa la CLI. Los proyectos se crearon en la entrada siguiente.

**Nota**: el plugin envía estadísticas mínimas de uso (nombres de las guías
usadas e identificadores aleatorios). Se desactivan con la variable de entorno
`VERCEL_PLUGIN_TELEMETRY=off`.

### 8 oct 2026 · Guía para publicar en Vercel
**Qué se hizo**: guía paso a paso en `docs/deploy-vercel.md` para publicar la
app (`apps/app`) y la API (`apps/api`) desde el panel de Vercel conectado a
GitHub: variables de entorno exactas, direcciones de Supabase, correo de
registro con Resend, dominio propio y lista de comprobación.

**Decisiones**
- Dos proyectos en Vercel desde el mismo repositorio (`uphotox-app` y
  `uphotox-api`); la web pública de la plantilla (`apps/web`) no se publica.
- Variables obligatorias: `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_APP_URL` y
  `NEXT_PUBLIC_WEB_URL` (esta última no se usa: va con la misma dirección de la
  app). `SUPABASE_SECRET_KEY` hace falta para crear usuarios en Equipo y para
  la API.
- La API se recomienda aunque no se use Make: su tarea nocturna evita que
  Supabase gratuito se pause.
- El plan gratuito de Vercel es solo para uso no comercial; para vender
  Uphotox hará falta el plan Pro.

**Estado**: la CLI de Vercel está instalada pero sin sesión, así que la
publicación la hace el usuario desde el panel (o se puede hacer por CLI tras
`vercel login`). Pendiente de hacerse.

### 8 oct 2026 · Fuera las letras japonesas (写真)
**Qué se hizo**: se quitó el adorno 写真 («fotografía» en japonés) de todas las
pantallas: encima del logo en el menú lateral y en el login, en la etiqueta
del login (ahora «Estudio fotográfico») y en la del panel (ahora solo el
nombre del estudio). El logo ya no tiene la opción de mostrarlo.

**Decisión**: ningún carácter chino ni japonés en la app (anotado en
`.interface-design/system.md`). La web pública de la plantilla (`apps/web`)
conserva el idioma chino en su selector de idiomas porque es un idioma, no un
adorno; se quita si se pide.

**Código**: `packages/design-system/components/hud/wordmark.tsx`,
`apps/app/app/(unauthenticated)/layout.tsx`, `apps/app/app/(authenticated)/page.tsx`,
`apps/app/app/(authenticated)/components/sidebar.tsx`.

**Comprobado**: búsqueda en el código (0 caracteres), login y panel en el
navegador sin ninguno, Biome y tipos sin errores.

### 7–8 oct 2026 · Módulo Clientes e importación de CSV
**Qué se hizo**
- `/clientes`: lista de clientes ordenada por próxima sesión, búsqueda por
  nombre, teléfono, correo o nombre del niño/a, y ficha con sus sesiones
  (botón «Abrir» que lleva a la tarjeta), WhatsApp/llamar/correo, edición y
  borrado (borra también sus tarjetas).
- `/clientes/importar`: archivo → columnas → revisión → destino. Adivina las
  columnas (probado con los encabezados reales del Typeform), lee fechas en
  día/mes o mes/día con hora aparte o junto, corrige dominios de correo mal
  escritos y explica cada fila que se omite.
- Tablero: `?tarjeta=<id>` abre esa tarjeta; una sesión sin hora se muestra
  solo con el día.
- Análisis del formulario de reserva guardado en `docs/flujo-estudio.md`.

**Decisiones**
- Al importar **no se envía ningún correo**; los avisos salen al mover tarjetas.
- La etapa de destino es «Agendado» por defecto (se puede cambiar).
- Título de la tarjeta = «Niño/a · Tipo de sesión»; el resto de columnas va a
  las notas como «• Pregunta: respuesta».
- Un cliente se reconoce por el mismo correo o los mismos dígitos de teléfono.
- Reimportar el mismo archivo no duplica nada (columna ID o huella de la fila).
- El formulario no guarda la fecha de la sesión (está en Google Calendar), así
  que el CSV a importar debe salir de una hoja que sí la tenga.

**Código**: `apps/app/lib/csv.ts`, `apps/app/lib/client-import.ts` (con
pruebas), `apps/app/app/actions/clients.ts`, `apps/app/app/(authenticated)/clientes/`,
migración `20261008032019_client_import.sql` (función `import_cards`).

**Comprobado**: 31 comprobaciones en el navegador, 17 pruebas automáticas y la
compilación. Datos de prueba borrados.

### 7 oct 2026 · Móvil, foto de tarjeta, Google Fotos y entrada por Make
- En el móvil: pestañas de etapas y botón «Mover a…» (no hace falta arrastrar);
  selector «Etapa» en el detalle de la tarjeta.
- Foto de la tarjeta comprimida en el navegador (p. ej. 110 KB → 8 KB), en
  almacenamiento privado; se borra con la tarjeta o el tablero.
- El enlace de entrega es un álbum de Google Fotos («Ver mi álbum» en el correo).
  La API de Google Fotos ya no permite compartir álbumes: el enlace se pega a mano.
- Entrada de clientes por webhook (Typeform → Make → Uphotox), configurable en
  Ajustes; crea cliente y tarjeta con todas las respuestas en las notas, sin
  duplicar reintentos. Solo funciona en local hasta publicar `apps/api`.
- Documentado el flujo real del estudio en `docs/flujo-estudio.md`.

### 7 oct 2026 · WhatsApp en los avisos
- Los correos al cliente ya no dicen «responde a este correo»: llevan un botón
  al WhatsApp del estudio (campo en el onboarding y en Ajustes).

### 7 oct 2026 · Estudios, equipo, tableros y correos
- Una cuenta = un estudio; cada persona pertenece a un solo estudio.
- Roles en inglés (owner, photographer, editor, assistant) más permisos
  activables por usuario, como en GoHighLevel; «solo datos asignados».
- Tableros tipo Trello con 7 etapas por defecto (Agendado → Entregadas); cada
  etapa puede avisar al cliente por correo y la dueña recibe aviso cuando otro
  mueve una tarjeta.
- Correos con Resend; seguridad por RLS en todas las tablas.

### 7 oct 2026 · Estilo visual y limpieza de la plantilla
- Estilo «mesa de luz»: el HUD de Tokyo Store en versión clara.
- Efectos animados solo en el login y la landing; dentro de la app, solo la
  retícula estática.
- Quitados los webhooks de Svix y las piezas de la plantilla que no se usan.
