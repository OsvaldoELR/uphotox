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

**Coste estimado**: fracciones de centavo por pregunta (el manual se
cobra a precio de caché). **Confirmar la tarifa actual de Gemini Flash al
empezar** y apuntarla aquí. Con 100 preguntas al mes, céntimos por estudio.

## Fases siguientes (no ahora)

| Fase | Qué hace | Notas |
| --- | --- | --- |
| 2. Hace cosas | «Créame un tablero de bodas», «enciende el formulario»: lo prepara y el usuario confirma | Herramientas (function calling) que llaman a las acciones que ya existen, con los permisos de quien pregunta; siempre con confirmación |
| 3. Proactivo | Avisa solo: «tienes 3 fechas por confirmar», «la galería de Mateo caduca en 5 días» | Reglas de qué merece aviso, para no molestar; puede leer datos del estudio (decisión del usuario en su momento) |
| Datos del estudio | «¿Cuándo es la sesión de Mateo?» | Necesita leer datos con RLS; decidir con el usuario |
