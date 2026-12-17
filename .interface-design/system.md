# Uphotox — sistema de interfaz

Dirección: **"Mesa de luz"**. El HUD cyberpunk del template Tokyo Store
(`template tokyo store/`) llevado a claro: el panel de neón deja de flotar sobre
negro y pasa a flotar sobre la mesa de luz de un fotógrafo. Brillante, preciso,
técnico; acentos con energía sobre superficies tranquilas. El cian y el magenta
del original son las tintas CMY de impresión.

Persona: dueño/a o miembro de un estudio fotográfico, en su escritorio entre
sesiones, organizando proyectos y editando. La interfaz es su herramienta diaria:
los efectos ambientales van suaves donde se trabaja y completos donde se entra.

## Tokens (packages/design-system/styles/globals.css)

| Token | Uso | Regla |
| --- | --- | --- |
| `lightbox` | Fondo (blanco frío) | `bg-background` |
| `ink` | Texto principal (azul marino) | `text-foreground` |
| `signal` | Cian de acción: rellenos, estados activos, glow | **Nunca como color de texto en claro** |
| `signal-ink` | Cian legible como texto/iconos (AA sobre blanco) | `text-signal-ink` |
| `flare` | Violeta secundario: botón secundario, acento puntual | Con moderación |
| `bloom` | Magenta | Solo atmósfera y glitch |
| `field` | Fondo de inputs (un punto más oscuro que el panel) | `bg-field` |
| `glow` / `glow-soft` | Halo cian | Sombras de interacción |
| `grid-line` / `grid-line-coarse` | Retícula 48px cian + 240px violeta | `bg-hud-grid` |

Los tokens de shadcn apuntan a estos (`primary` = `signal`, `ring` = `signal-ink`…).
Oscuro (`.dark`) = Tokyo original con los mismos nombres. Tema por defecto: claro.

Distribución: ~60 % superficie clara, ~30 % tinta/grises, ~10 % cian. Un solo
acento principal (signal); flare solo para lo secundario.

## Profundidad, forma y espaciado

- **Profundidad: solo bordes** (`border-border`, tinta al 10 %). El glow cian se
  reserva para interacción y énfasis, nunca como sombra decorativa permanente.
- **Radio**: `--radius: 0.25rem` → sm 0 · md 2px · lg 4px · xl 8px. HUD, casi recto.
- **Esquinas recortadas**: `corner-notch` (`--notch`, por defecto 12px; Panel usa
  14px) en arriba-derecha y abajo-izquierda. Mejora progresiva con `corner-shape`;
  sin soporte quedan rectas.
- **Paralelogramo**: forma de los botones, hecha con `::before` + `skewX(-18deg)`.
  No usar `clip-path` en nada que necesite glow o anillo de foco (lo recorta).
- **Base de espaciado 4px.** Página `px-4 md:px-10`, entre secciones `gap-12`,
  rejillas `gap-5`, tarjetas `p-4`, formularios en panel `p-8`.

## Tipografía y jerarquía

- **Geist Mono** = capa HUD: títulos display, etiquetas, botones, navegación, números.
- **Geist Sans** = contenido: párrafos, descripciones, valores de inputs.
- Título de página: mono black, mayúsculas, `text-4xl md:text-5xl`, `tracking-[-0.02em]`;
  el dato clave (nombre) en `text-signal-ink text-glow`.
- Etiqueta de sección: `HudLabel` — mono 10px, mayúsculas, `tracking-[0.3em]`, signal-ink.
- Label de formulario: mono 11px semibold, mayúsculas, `tracking-[0.16em]`, muted.
- Números dinámicos: `tabular` y con ceros a la izquierda (`03 ACTIVOS`, `P-01`).
- **Sin caracteres chinos ni japoneses** en ninguna pantalla (decisión del usuario, 8 oct
  2026): el 東京 de Tokyo Store no se traslada, ni como ornamento ni en etiquetas.
- Texto de la interfaz en **español**.

## Componentes

Primitivas HUD en `packages/design-system/components/hud/`:

| Componente | Medidas / comportamiento |
| --- | --- |
| `Button` (ui) | h-9 · px-5 · mono 12px bold mayúsculas `tracking-[0.14em]` · paralelogramo. `default` relleno signal + texto ink + glow al hover · `outline` texto signal-ink, fondo signal/8, borde signal-ink/35 · `secondary` igual en flare · `ghost`/`link` sin paralelogramo · sm h-8 px-4 11px · lg h-11 px-7 13px · press `scale(0.97)` |
| `Input`/`Textarea` (ui) | h-9 · `bg-field` · radio md · foco: borde signal-ink/60, fondo blanco, halo `0 0 0 3px glow-soft` |
| `Panel` | Vidrio `bg-card` (blanco 78 %) + `backdrop-blur-md`, borde, esquinas recortadas 14px. `interactive`: sube 4px, borde signal-ink/40, glow, línea de escaneo 2.4s. `stream`: barra data-stream arriba |
| `StudioBackdrop` | `full` solo en login y landing (atmósfera, orbes, 50 partículas, escaneo 3.2s, textura CRT). `calm` dentro de la app: **solo la retícula estática** con desvanecido en los bordes. Va dentro de un contenedor `relative isolate` |
| `CropMarks` | Esquinas de visor; **firma visual**. Marco de la zona de trabajo (`inset-3`), tarjetas (`size-3`), panel de marca (`size-8`) |
| `Wordmark` | UPHO + TOX (signal-ink con glow). sm/md/xl, `glitch` |
| `BrandLogo` (app) | Símbolo (corchetes de visor + «U» con diafragma + punto violeta) + `Wordmark`, gap 2.5. Símbolo `h-7` (sm) / `h-9` (md); en oscuro cambia a la versión de corchetes blancos. Va en el menú lateral y en el login (arriba a la izquierda en escritorio, encima del panel en móvil). El gran «UPHOTOX» del login sigue siendo solo texto |
| `HudLabel` | `── LABEL ──` (center) o etiqueta + línea (start) |
| `ScanLine` | Barrido animando solo transform |

Patrones de la app:
- **Shell**: sidebar `inset`; el `SidebarInset` es la mesa de luz (`StudioBackdrop calm`
  = retícula estática + `CropMarks inset-3`, sombra de anillo con el borde).
- **Navegación**: etiquetas de grupo mono 10px `tracking-[0.3em]` signal-ink/80;
  ítem activo con raíl `inset 2px` signal-ink; módulos aún no construidos sin URL,
  deshabilitados y con badge "PRONTO".
- **Tarjeta de proyecto**: Panel interactivo, cabecera `aspect-[16/7]` con degradado
  de una de las tres tintas (signal/flare/bloom, rotando), retícula, CropMarks e
  índice `P-01`; cuerpo con nombre mono bold.
- **Estado vacío**: Panel con borde discontinuo, icono, título mono tracked, CTA si el rol puede actuar.
- **Embudo de tablero** (`BoardPipeline`): Panel interactivo a ancho completo; una fila
  `grid-flow-col auto-cols-[minmax(6.5rem,1fr)]` de celdas separadas por `gap-px bg-border`;
  número mono black `text-xl` (signal-ink si > 0, muted/50 si 0) + nombre de etapa mono 10px
  en 2 líneas. Nunca partir el embudo en varias filas.
- **Kanban**: columna `w-72` `bg-secondary/90` con borde, cabecera sticky (índice `01`
  signal-ink, nombre mono bold 11px, icono de correo si avisa al cliente, contador, ajustes).
  Tarjeta `bg-popover` borde + `corner-notch` 8px, título sans 14px medium, cliente muted
  12px, meta mono 10px (fecha, enlace, «sin correo» en flare, días en etapa, iniciales del
  responsable). Arrastrando: `rotate-2` + anillo signal + glow. Sin hover-lift ni escaneo
  (uso repetido). **Ningún ancestro de un draggable puede tener transform, filter ni
  backdrop-filter** (rompe el `position: fixed` del arrastre), y un solo contenedor de
  scroll para todo el tablero.
- **Kanban en móvil (< md)**: nada depende de arrastrar. Barra de pestañas de etapas
  (chips con índice, nombre y contador; la activa en signal/15 con borde signal-ink) y una
  sola columna a ancho completo. Cada tarjeta tiene el botón ⇄ «Mover a…» (siempre visible
  en móvil, al pasar el ratón en escritorio) y el panel de detalle un select «Etapa». Al
  mover, el aviso ofrece «Ver etapa».
- **Añadir arriba**: en la cabecera de cada columna, botón `+` (icon ghost, siempre visible,
  también en móvil) que abre el mismo formulario rápido encima de las tarjetas y crea la
  tarjeta la primera. El botón «Añadir cliente» del pie la crea la última.
- **Ordenar etapas** (menú `…` del tablero): diálogo `sm:max-w-md` con una lista `ol` de filas
  `bg-popover` con borde: asa de arrastre (texto solo para lector de pantalla), índice mono
  signal-ink, nombre, icono de correo si avisa, y flechas subir/bajar (para el móvil). Se
  guarda con «Guardar orden» (deshabilitado si no cambió). La fila arrastrada se pinta con
  `renderClone` (portal), porque el diálogo está centrado con transform.
- **Foto de tarjeta**: miniatura `aspect-[16/9] object-cover` arriba de la tarjeta (como
  portada), comprimida en el navegador a ≤ 640 px WebP. Recuadro discontinuo «Añadir foto»
  cuando no hay.
- **Panel lateral de detalle** (Sheet derecha, `sm:max-w-lg`/`xl`): cabecera con borde,
  secciones con etiqueta mono 10px `tracking-[0.3em]` signal-ink, sin autofoco al abrir.
  Lo que se aplica al instante (etapa, foto) va en una sección propia sobre el formulario.
- **Permisos tipo GHL**: un bloque por grupo (switch del grupo = alguno activo, contador
  `x/y` mono), permisos individuales con switch indentados `pl-14`; interruptor
  «Solo datos asignados» en caja con borde y explicación.
- **Catálogo** (`/ajustes/catalogo`): un Panel por tipo de sesión (rejilla de 2 en `lg`)
  con el nombre mono bold (lápiz para renombrar en línea, `×` para quitar), filas de paquete
  `border bg-card` (nombre sans medium, resumen mono 11px signal-ink «$485 · 12 fotos · Libro
  6×6», descripción muted en 2 líneas) y «Añadir paquete» outline. Paquetes y extras se
  editan en un Dialog `sm:max-w-lg`. Lo archivado va en un `details` «Archivados (n)» con
  «Recuperar». Quitar siempre pregunta (AlertDialog) y explica que si se usa, se archiva.
- **Bloque Paquete de la tarjeta**: caja con borde dentro del formulario; etiqueta mono
  signal-ink y «Total $X» mono bold a la derecha; sugerencia «Leído en las notas» en caja
  signal/8 con borde signal-ink/35 y botón «Usar»; selects de tipo y paquete (el paquete
  muestra nombre · precio, y debajo el resumen mono); extras con Checkbox y precio mono.
- **Lista de clientes**: `ul divide-y border bg-card` como Equipo; fila = iniciales (solo
  letras) + nombre/contacto + a la derecha la sesión destacada (la próxima, o la última) con
  fecha corta y etapa en signal-ink. Orden con chips (`Próxima sesión` por defecto,
  `Recientes`, `A–Z`), mismo estilo que las pestañas del kanban móvil. La búsqueda ignora
  acentos y encuentra por nombre, correo, dígitos del teléfono y títulos de tarjeta (niño/a).
- **Ficha de cliente** (Sheet derecha): botones de contacto (WhatsApp solo si el número
  trae código de país, Llamar, Correo), sesiones como tarjetas `corner-notch` con «Abrir»
  (`/tableros/<id>?tarjeta=<id>`), formulario de datos y Eliminar (borra también sus tarjetas).
- **Asistente de importación**: pasos numerados (`01 Archivo`, `02 Columnas`, `03 Revisión y
  destino`), título mono bold con el índice en signal-ink. Zona de archivo = botón con borde
  discontinuo que acepta arrastrar. Cada columna: cabecera + 3 valores de ejemplo + select de
  destino; las columnas clave llevan el raíl `inset 2px` signal-ink. Revisión: chips de filtro
  (`Todas`, `Revisar`, `Se omiten`) y filas con estado `Lista` (signal-ink), `Revisar`
  (flare) o `Se omite` (tachada, motivo en destructive). Resultado en un Panel con borde
  signal-ink/30, sin animación.
- **Chips de estado** (`Correos activos`, `Ves solo tus tarjetas`): borde, mono 10px
  mayúsculas `tracking-[0.16em]`; signal-ink = activo, flare = requiere atención.

- **Galería del estudio** (`/galerias/<id>`): cabecera con título mono black y chip de
  estado; fila de datos `dl` con celdas separadas por `gap-px bg-border` (Fotos, Elegidas,
  Incluidas, Extras); bloque «Cliente» (`border bg-card p-4`) cuyas acciones cambian con el
  estado; zona de subida = botón con borde discontinuo que acepta arrastrar, barra de
  progreso y lista de errores en `border-destructive/30`; cuadrícula de miniaturas
  cuadradas con nombre de archivo mono 10px, corazón signal en las elegidas.
- **Página del cliente** (`/g/<código>`, sin menú ni retícula, marca del estudio y no de
  Uphotox): cabecera `bg-card` con el estudio en etiqueta mono signal-ink, sesión en mono
  black y chips del paquete; fotos **enteras** en filas justificadas (`flex-grow` por
  proporción, `--row` 7rem móvil / 11rem / 13rem) en orden de archivo; corazón redondo
  `size-10` abajo a la derecha (`bg-black/40` → `bg-signal` relleno) y anillo signal en las
  elegidas; barra fija inferior `bg-card/95 backdrop-blur` con progreso de 1px (signal, o
  flare cuando hay extras), contador mono `5 / 12` y botón «Confirmar»; vista ampliada a
  pantalla completa sobre `#0b1220` con miniatura debajo de la foto grande, flechas y
  botón píldora «Elegir esta foto». Es la única pantalla con fondo oscuro fijo.
- **Carga de pantallas**: barra de 2px `bg-signal` con glow fijada arriba de la ventana
  (escala en X, avanza sola hasta ~90 % y se completa y desvanece al llegar); el icono del
  menú pulsado pasa a `LoaderCircle` girando en signal-ink. Esqueletos: el `Header` real
  (el nombre en gris si es un dato) y bloques `bg-foreground/[0.07]` radio sm con pulso
  (sin pulso con movimiento reducido) que copian la pantalla: filas `divide-y border bg-card`,
  Panel con campos, embudo en celdas, columnas del kanban `w-72 bg-secondary/90` con
  tarjetas `corner-notch` 8px, cuadrícula de fotos cuadradas, mes de la Agenda en 7
  columnas. Sin textos ni spinners dentro; «Cargando…» solo para lector de pantalla.
- **Guía de primera visita** (driver.js, clase `uphotox-tour`): popover `bg-popover` con
  borde, radio 6px, título mono 13px mayúsculas, texto sans 15px muted, progreso «2 de 8»
  mono 10px, «Siguiente» en signal y «Atrás» con borde; capa `#0b1220` al 62 %, recorte
  con radio 6px. Sin animaciones propias.
- **Libro y canvas del cliente** (paso «Tu libro y tu canvas», entre las favoritas y
  confirmar): diálogo a pantalla completa en el móvil (`h-dvh`, sin radio) y `sm:max-w-3xl`
  `90dvh` en escritorio; cabecera con borde y la frase de `productsIntro`; cada producto en
  `border bg-card p-4` con título mono bold, chip signal-ink «Horizontal · 11×8», maqueta
  (portada y contraportada con la proporción real, `object-cover`, sombra suave, recuadro
  discontinuo si falta) y miniaturas de las favoritas en filas justificadas (`--row`
  4.5rem / 6rem); la elegida con anillo signal y etiqueta signal «✓ Portada»; las que no
  valen, `opacity-30 grayscale` y deshabilitadas con el motivo en `title`. Pie fijo: en el
  móvil el mensaje («Falta elegir…» en flare o «¡Listo!») va en su línea y los botones
  debajo. En la cuadrícula principal, etiqueta signal arriba a la izquierda en las fotos
  elegidas como portada, contraportada o canvas.
- **Libro y canvas en la galería del estudio**: en «02 Paquete», lista de productos en filas
  `border bg-card` con quitar (×), botón outline «Añadir lo de la oferta: …» si las notas
  traen más, y alta con dos pestañas (Libro / Canvas) + medida («8x11»). Sección numerada
  «Libro y canvas» con una tarjeta por producto (resumen + miniaturas cuadradas
  `object-contain` de portada/contraportada) y «Copiar portadas y canvas».
- **Ajustes → Galerías**: dos Panel en rejilla (`lg:grid-cols-2`). Izquierda, formulario con
  «Precio por foto extra» y una caja con borde para «Ofrecer la galería completa sin editar»
  (interruptor; al encenderlo, precio y «Qué incluye» con el texto por defecto de marcador).
  Derecha, «Libros»: filas `border bg-card` «Libro 6×6» + interruptor «Lleva contraportada»
  + quitar (×); alta con medida + interruptor + «Añadir medida». Los interruptores de la lista
  se guardan al instante.
- **Lista de Galerías**: buscador `max-w-sm` con lupa; filtros como pestañas mono 10px con
  número («Galería completa por entregar · 2»), los de 0 al 50 % de opacidad, en una fila que
  se desliza de lado en el móvil (`overflow-x-auto`, `shrink-0`) y con salto de línea desde
  `sm`. Filas `divide-y border bg-card`: título, cliente y etiquetas mono 9px (flare =
  galería completa por entregar; signal-ink = entregada; muted = extras, libro o canvas); a la
  derecha el chip de estado y la línea de fotos y fecha, que en el móvil van debajo del nombre.
- **Galería completa (estudio)**: sección «Galería completa» en la galería con una caja
  `border bg-card p-4`: chip de estado («Pedida el 3 nov · por entregar» en flare, «Entregada
  el 5 nov» en signal-ink) y, a la derecha, los botones que tocan (outline «Marcar como
  pedida», principal «Marcar como entregada», ghost «Quitar» / «Deshacer entrega»).
- **Galería completa (cliente)**: tras confirmar, debajo de «¡Listo! Recibimos tu selección»,
  tarjeta `border bg-card p-5` con etiqueta mono signal-ink «Galería completa», título mono
  bold «¿Quieres todas las fotos de tu sesión?», descripción muted, precio mono black `text-2xl`
  a la derecha (debajo en el móvil) y botón principal «La quiero: escribir por WhatsApp».

## Movimiento

- Curva `ease-snap` = `cubic-bezier(0.23, 1, 0.32, 1)`. Nunca `ease-in` para entradas.
- Entrada: `animate-fade-in-up` (550ms, sube 24px), escalonado 60ms, máximo 12 elementos.
- Hover de superficies 300ms; botones 150–200ms.
- **Bucles ambientales (orbes, línea de escaneo, partículas, glitch) solo en login
  y landing.** Dentro de los módulos nada se mueve solo: retícula estática, y el
  movimiento únicamente como respuesta a la interacción (hover, entrada de la
  página). Decisión del usuario: en el día a día "está muy cargado".
- Todo bucle ambiental se desactiva con `prefers-reduced-motion`.
- Animar solo `transform` y `opacity`. Nada de `Math.random()` en render: usar el
  PRNG con semilla de `backdrop.tsx` (si no, falla la hidratación).
- Acciones muy repetidas (atajos, menús del tablero) sin animación decorativa.
