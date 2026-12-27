# Plan: asistente de ayuda con IA («Ayuda»)

Pedido del usuario (15 dic 2026), antes del paso 5 de
`docs/plan-lanzamiento.md` (depósitos). Una sesión nueva lo construye:
**leer primero `docs/bitacora.md` y este documento.**

## Qué es

Un asistente dentro de la app que **conoce todo lo que hace Uphotox** y
**guía al usuario** («¿cómo hago que los clientes elijan hora?» → explica y
lleva a la pantalla). Es el soporte y el manual de usuario a la vez.

## Decisiones del usuario (15 dic 2026)

- **Incluido en el plan de $19, con un límite** de preguntas al mes por
  estudio (propuesta: 100; el superadmin lo cambia por estudio). Cobrarlo
  aparte, solo si algún día hace falta.
- **Modelo: Gemini Flash** (`gemini-flash-latest`, la misma clave
  `GEMINI_API_KEY` que ya usa «Crear con IA», `apps/app/lib/gemini.ts`).
  Nada de modelos caros: explicar la app no los necesita.
- **Fase 1 = solo ayuda con la app.** No lee datos de clientes, tarjetas ni
  galerías; no hace cambios.

## Fase 1 (lo que se construye ahora)

1. **Manual de usuario** en español, para la dueña del estudio (no
   técnico): qué hace cada pantalla y cómo se hace cada cosa, con la ruta de
   cada pantalla. Sale de `docs/mapa-funciones.md` (que lo lista todo) y de
   lo que hay en la app. Un archivo por tema en
   `apps/app/content/manual/*.md` (Tableros, Agenda, Formulario de reserva,
   Galerías, Marketing, Ofertas, Equipo, Ajustes, Plan…). Tamaño estimado:
   15–20 mil palabras, **cabe entero en cada pregunta**: sin RAG ni
   embeddings (añadirían complicación y fallos a este tamaño).
   - Doble uso: publicarlo como centro de ayuda público en
     `uphotox.com/ayuda` (marketing; SEO). Solo describe lo que existe hoy.
2. **Contexto del estudio** (sin datos de clientes), armado en el servidor
   con `getStudioContext()`: módulos encendidos, permisos de quien
   pregunta, pantalla en la que está, y qué le falta configurar
   (`lib/first-steps.ts`: WhatsApp, marca, ofertas, formulario, tablero,
   equipo, plan). Así responde sobre *su* situación: «Tu formulario está
   apagado: Ajustes → Formulario → Fecha y hora».
3. **Respuestas con enlaces a pantallas**: el modelo solo puede enlazar
   rutas de una lista blanca (las del manual); la app las muestra como
   botón «Llévame ahí». Nunca enlaces de fuera.
4. **Interfaz**: botón «Ayuda» en la barra lateral (y en el menú de
   usuario) que abre un panel lateral (Sheet) de chat; respuesta en
   streaming; sugerencias de preguntas según la pantalla; historial de la
   conversación en el navegador (no hace falta guardarlo en la base en la
   fase 1). Si no sabe algo o el usuario lo pide: «Hablar con soporte»
   (correo de Upgradix, `lib/site.ts`).
5. **Control de gasto y abuso**:
   - Módulo nuevo **`assistant`** que el superadmin enciende por estudio
     (regla del usuario: cada área es un módulo), encendido por defecto.
   - Tabla `assistant_runs` (como `catalog_ai_runs`: studio_id, user_id,
     modelo, tokens de entrada, de caché y de salida, coste, ok), escrita
     solo por el servidor; tope mensual por estudio
     (`studios.assistant_monthly_limit`, que pone el superadmin) y un tope
     por minuto contra abusos.
   - El panel de plataforma muestra el uso y el coste por estudio.
   - El prompt fijo (instrucciones + manual) va **primero y siempre igual**
     para aprovechar la caché de Gemini (lo repetido cuesta mucho menos).
6. **Seguridad**: el texto del usuario nunca cambia las instrucciones;
   no recibe datos de clientes ni secretos; responde solo sobre Uphotox
   (lo demás lo rechaza con amabilidad); límite de longitud por pregunta y
   por respuesta.
7. **Mantenimiento** (regla nueva para `CLAUDE.md`): igual que el mapa de
   funciones, **cada función nueva o cambiada actualiza el manual**.
8. **Pruebas**: reglas puras con pruebas (armado del contexto, lista
   blanca de enlaces, topes); prueba del navegador con una respuesta
   simulada (sin gastar IA) y una pasada real corta.

**Coste** (tarifa confirmada en ai.google.dev el 15 dic 2026, Gemini Flash
de pago, por millón de tokens): entrada $0,75, lectura de caché $0,075,
salida (con el razonamiento) $3,75 **hasta el 31 dic 2026**; desde el **1 ene
2027 se duplica** ($1,50 / $0,15 / $7,50). La caché implícita es automática
desde 4096 tokens repetidos al principio. El manual ronda 24 mil palabras
(**unos 35.700 tokens** por pregunta, medido con `gemini-3.8-flash`, el
modelo al que apunta hoy el alias).

**Medido el 15 dic**: sin caché, una pregunta cuesta **unos 2,8 centavos**
(5,5 desde enero); leída de caché, **medio centavo** (1 desde enero). La caché
implícita de Google es «cuando puede»: con el mismo prefijo entró en 2 de 6
peticiones seguidas a la API y en ninguna de 4 desde la app (espaciadas un
minuto). Con más uso debería entrar más. Peor caso: 100 preguntas al mes ≈
$2,80 por estudio ($5,50 desde enero). Si el uso crece (más de unas 450
preguntas al mes en toda la plataforma), sale más barata la **caché
explícita** de Gemini (un `cachedContents` compartido por todos los
estudios: $0,50 por millón de tokens y hora de almacenamiento ≈ $12,6 al mes
en 2026), o acortar el manual. Las tarifas están en `ASSISTANT_PRICES`
(`lib/assistant.ts`): si Google las cambia, actualizarlas ahí. El alias
`gemini-flash-latest` no dice a qué versión apunta; cada respuesta guarda
el modelo real (`assistant_runs.model`).

## Estado

**Fase 1 hecha (v0.33.0, 15 dic 2026).** Lo que se construyó y dónde:
`CLAUDE.md` («Help assistant») y `docs/mapa-funciones.md` («Ayuda»).
Diferencias con lo planeado: el manual tiene 13 temas (unas 24 mil palabras,
algo más de lo estimado) y cabe entero en el prompt; un tema desconocido en
`/ayuda/<tema>` lleva al índice; «Hablar con soporte» abre un correo a
`SITE.email`.

## Burbuja de ayuda (v0.37.1, 27 dic 2026)

Pedido del usuario: «recuerda que si necesitas ayuda aquí estoy, con un
iconito bonito». Burbuja flotante abajo a la derecha que abre «Ayuda» y, de
vez en cuando, un globito con una frase según la pantalla. Sin IA (0
tokens). Detalle en `CLAUDE.md` y en la bitácora.

## Fase 2 propuesta (27 dic 2026, por decidir)

Medido: 5 preguntas reales desde la v0.33.0, ninguna leída de caché, 2,8
centavos cada una (el manual entero en cada pregunta). Propuesta, en este
orden:

1. **Avisos por reglas, sin IA** en la burbuja (con numerito): fechas por
   confirmar, galerías que caducan, selecciones recibidas, reservas nuevas
   sin mover, tareas atrasadas, cumpleaños próximos, formulario apagado,
   pago fallido. Cada uno con «Llévame ahí»; vistos o pospuestos. Opcional:
   correo diario de resumen.
2. **Preguntas más baratas**: un índice corto del manual + los 1–2 temas que
   tocan (por pantalla y palabras de la pregunta) en vez del manual entero:
   de ~36.000 a ~6.000–8.000 tokens, medio centavo por pregunta.
3. **Leer datos del estudio** con funciones (buscar cliente, próximas
   sesiones, galerías abiertas…) que leen con los permisos de quien pregunta.
4. **Hacer cosas con confirmación** (crear tarea, confirmar fecha, mover
   tarjeta, encender el formulario) con las acciones que ya existen; borrar,
   nunca.

Decisiones pendientes del usuario: (1) ¿puede la IA leer datos de clientes?
(2) ¿qué acciones? (3) ¿avisos solo en la app o también por correo? (4) ¿se
quita «Ayuda» del menú ahora que está la burbuja? (por ahora están los dos).

## Fases siguientes (no ahora)

| Fase | Qué hace | Notas |
| --- | --- | --- |
| 2. Hace cosas | «Créame un tablero de bodas», «enciende el formulario»: lo prepara y el usuario confirma | Herramientas (function calling) que llaman a las acciones que ya existen, con los permisos de quien pregunta; siempre con confirmación |
| 3. Proactivo | Avisa solo: «tienes 3 fechas por confirmar», «la galería de Mateo caduca en 5 días» | Reglas de qué merece aviso, para no molestar; puede leer datos del estudio (decisión del usuario en su momento) |
| Datos del estudio | «¿Cuándo es la sesión de Mateo?» | Necesita leer datos con RLS; decidir con el usuario |
