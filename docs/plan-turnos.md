# Módulo Turnos y pagos (plan)

Para llevar la cuenta de los turnos de cada persona del estudio y saber cuánto
se le paga cada semana, sin confusiones. Pensado para Lente Libre, pero
configurable para cualquier estudio. Plan del 13 nov 2026; todavía no hay
código.

## Cómo paga hoy Lente Libre (respuestas de la dueña)

- Se paga **por turno, no por horas**. El importe depende de la **oferta** de
  la sesión: no se trabaja lo mismo en una de 12 fotos que en una de 20.
- En cada sesión hay **una fotógrafa y una ayudante**, nunca más.
- Eliza (la dueña) a veces es fotógrafa y a veces ayudante (le cede la sesión
  a otra fotógrafa). **También se paga sus turnos.**
- La **propina** del cliente se reparte entre la fotógrafa y la ayudante.
- Se paga **cada semana**: se cierra el lunes y se paga el lunes.
- Casi nunca hay turnos que no sean una sesión del tablero.
- Las empleadas tendrán **usuario en Uphotox** (se crean desde Equipo).

## Idea principal: el turno sale de la tarjeta

La sesión ya está en el tablero con su fecha y su oferta. En la tarjeta se
dice **quién fue la fotógrafa y quién la ayudante** y cuánto dejó de propina;
de ahí salen los turnos con el importe de la tarifa. Nadie lleva una hoja
aparte.

- **La función va en el turno, no en la persona.** El rol de la app (Owner,
  Photographer…) no cuenta: Eliza es Owner y puede ser ayudante en una sesión
  y fotógrafa en la siguiente.
- **El importe se congela al guardar.** Si mañana cambia una tarifa, lo que ya
  está apuntado no cambia (se puede volver a aplicar a mano en la tarjeta
  mientras la semana no esté pagada).
- **Una semana pagada queda cerrada.** Sus turnos ya no se pueden cambiar; para
  corregir algo hay que reabrir la semana.
- **Cada persona ve sus turnos** y lo que va a cobrar antes del lunes: si algo
  no cuadra lo dice antes de pagar, no después.

Se descartaron una hoja de turnos manual (repite el problema: depende de que
alguien se acuerde) y el fichaje desde el móvil (sirve para pagar por horas).

## Qué configura cada estudio (Ajustes → Turnos y pagos)

- **Tarifario**: una fila por oferta (o grupo de ofertas) con su nombre, lo que
  cobra la fotógrafa, lo que cobra la ayudante y unas **palabras para
  reconocerla** en la oferta de la tarjeta. Ejemplo: «Niños · 12 fotos»,
  palabras «niños» y «12 fotos», fotógrafa $X, ayudante $Y. Se reconoce aunque
  el precio de la oferta haya cambiado ($315 → $345), porque no mira el
  precio. Una tarifa se puede archivar (deja de proponerse, los turnos viejos
  la conservan).
- **Reparto de la propina**: qué parte va a la fotógrafa (por defecto 50 %; el
  resto, a la ayudante). Sin ayudante, toda para la fotógrafa.
- **Semana de pago**: de lunes a domingo, se cierra y se paga el lunes
  siguiente (por defecto; otro estudio puede empezar la semana otro día).

Las funciones son dos fijas, **Fotógrafa** y **Ayudante**, porque así trabaja
Lente Libre. Si otro estudio necesita más (maquillaje, video), se añaden luego
sin rehacer nada (la función es un texto con una lista permitida).

## Pantallas

### 1. En la tarjeta: «Equipo de la sesión»

```
Equipo de la sesión                                   semana del 10 nov
Tarifa      [Niños · 12 fotos ▾]   (reconocida en la oferta)
Fotógrafa   [Ana ▾]          $X
Ayudante    [Eliza ▾]        $Y
Propina     [$ 40 ]   → Ana $20 · Eliza $20
                                                         [Guardar]
```

- La fotógrafa sale por defecto del **responsable** de la tarjeta.
- La tarifa sale sola de la oferta (notas y título); si no se reconoce o hay
  dos posibles, se elige a mano.
- Si la semana ya está pagada, el bloque se ve pero no se puede cambiar.
- Si cambia la fecha de la sesión, los turnos sin pagar se mueven con ella.
- Si se borra la tarjeta, se borran sus turnos sin pagar; los pagados se
  quedan (con el nombre de la sesión guardado) porque ya son historia.

### 2. Pagos (`/pagos`, para quien gestiona los pagos)

```
Semana 10–16 nov  ‹ ›                         [Cerrar y marcar pagada]
⚠ 2 sesiones de esta semana sin equipo apuntado  →
Persona   Días  Fotógrafa  Ayudante  Turnos   Propinas  Ajustes   Total
Ana        4       5          1       $420      $60      −$50     $430
Laura      3       0          4       $160      $10        —      $170
Eliza      3       2          2       $250      $40        —      $290
```

- **Días** = días distintos con algún turno.
- Al pulsar una persona se ve cada turno (fecha, sesión, función, tarifa,
  importe, propina) y sus ajustes.
- **Aviso de sesiones sin equipo**: sesiones con fecha en esa semana que no
  tienen fotógrafa apuntada. Es lo que evita que un turno se quede sin pagar.
- **Ajustes**: un más o un menos con nota, para una persona y un día (bono,
  adelanto, o el raro turno que no es una sesión).
- **Cerrar y marcar pagada**: guarda un recibo por persona (totales
  congelados, quién y cuándo pagó) y bloquea los turnos y ajustes de la
  semana. **Reabrir** borra los recibos y desbloquea.

### 3. Mis turnos (`/mis-turnos`, cada persona)

La semana en curso y las anteriores: sus turnos, propinas, ajustes y el total;
las semanas pagadas marcadas como pagadas. Solo ve lo suyo. Con el módulo
encendido, todos los miembros tienen esta página (no hace falta permiso).

## Permisos y módulo

- Módulo nuevo **`payroll`** («Turnos y pagos») en `MODULES`, que el
  superadmin enciende por estudio como Galerías y Editor.
- Permisos:
  - `payroll.shifts`: apuntar el equipo y la propina en las tarjetas que ve.
  - `payroll.manage`: tarifario y reparto, ver la página de Pagos de todos,
    ajustes, cerrar y reabrir semanas.
- La Owner los tiene todos. Las empleadas, ninguno: solo ven sus turnos.
- Los importes son delicados: la base de datos (RLS) solo deja leer a cada
  persona sus propios turnos, ajustes y recibos, salvo con `payroll.manage`.

## Modelo de datos (borrador)

Todo con `studio_id`, RLS y claves compuestas como el resto (ver CLAUDE.md).

- **`pay_rates`** (tarifario): `id`, `studio_id`, `name`,
  `match_terms text[]` (todas tienen que aparecer, sin tildes ni mayúsculas;
  gana la que más palabras acierta), `photographer_amount`,
  `assistant_amount` (`numeric(10,2)`), `archived_at`, `position`.
- **`studios`**: `tip_photographer_share` (0–100, por defecto 50) y
  `pay_week_starts_on` (1 = lunes).
- **`shifts`** (turnos): `id`, `studio_id`, `card_id` (nulo si se borró la
  tarjeta después de pagar), `member_id` → `studio_members`, `role`
  (`photographer` | `assistant`), `worked_on date` (día local de la sesión),
  `label` (título de la sesión, copiado para el historial y para quien no ve
  la tarjeta), `rate_id`, `amount`, `tip`, `payout_id`, `created_by`, fechas.
  Único `(card_id, role)`: una fotógrafa y una ayudante por sesión.
- **`pay_adjustments`**: `id`, `studio_id`, `member_id`, `worked_on`,
  `amount` (con signo), `note`, `payout_id`.
- **`payouts`** (recibos): `id`, `studio_id`, `member_id`, `week_start`,
  `shifts_count`, `days`, `base`, `tips`, `adjustments`, `total`,
  `paid_at`, `paid_by`. Único `(member_id, week_start)`.
- Disparadores: no dejar cambiar ni borrar turnos o ajustes con `payout_id`;
  al borrar una tarjeta, borrar sus turnos sin pagar.
- Cerrar la semana es una función SQL (una sola transacción: crea los
  recibos y marca los turnos y ajustes), como `submit_gallery_selection`.
- `private.has_permission` añade `payroll` a la lista de módulos, y la
  restricción de `studio_members.permissions` los dos permisos nuevos.

Reglas puras en `apps/app/lib/payroll.ts`, con pruebas: reconocer la tarifa en
el texto de la oferta, repartir la propina (los céntimos sueltos van a la
fotógrafa), calcular la semana de una fecha y los totales por persona.

## Fases

1. **Fase 1 (lo necesario para pagar el lunes)**: tarifario y reparto en
   Ajustes, «Equipo de la sesión» en la tarjeta, la página de Pagos con aviso
   de sesiones sin equipo, ajustes, cierre y reapertura, y «Mis turnos».
2. **Fase 2**: enviar a cada persona su resumen por WhatsApp, exportar la
   semana a CSV, aviso semanal a la dueña (correo del domingo con lo que falta
   por apuntar).
3. **Más adelante**: cuando exista el módulo de paquetes, la tarifa saldrá
   del paquete de la tarjeta y no del texto de la oferta; más funciones
   (maquillaje, video) y pagos por tarea (escoger fotos) si algún estudio
   los necesita.

## Antes de empezar

- [ ] La **tabla de tarifas real** de Lente Libre: cada oferta con lo que
      cobra la fotógrafa y lo que cobra la ayudante.
- [ ] Confirmar el reparto de la propina (¿mitad y mitad?).
- [ ] Confirmar la semana: de lunes a domingo, pagada el lunes siguiente.
- [ ] Crear en Equipo los usuarios de las empleadas que aún no lo tengan.
