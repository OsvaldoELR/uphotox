# Funciones de Uphotox para hacer videos

Lo lee la sesión de videos (`D:/reels/uphotox`) para saber **qué se puede
enseñar, qué dolor quita y cómo grabarlo**. Creado el 27 dic 2026 (v0.37.0).

**Regla:** cada versión que cambia algo que ven los estudios o sus clientes
añade o actualiza aquí su entrada y una línea en «Últimas altas». Una
función de un plan entra en «Próximamente» y pasa a ✅ el día que se publica.

**Estado de cada función:**

- ✅ **Se puede enseñar y prometer**: está publicada para todos los estudios.
- 🟡 **Existe, pero no se promete**: en prueba o apagada por defecto.
- 🔜 **Próximamente**: planeada. No sale en ningún video hasta que exista.

**Para grabar:** el estudio demo «Tu Estudio» se crea y se borra con los
scripts de `D:/reels/uphotox/v/a1/demo/` (`sembrar.mjs`, `capturar.mjs`,
`borrar.mjs`), contra `tools/pruebas-navegador/servidor.mjs` (Resend falso:
no sale ningún correo). Nunca datos ni fotos de estudios reales. Las
pantallas y textos exactos están en el manual
(`apps/app/content/manual/*.md`) y las rutas en `docs/mapa-funciones.md`.

## Últimas altas

| Versión | Fecha | Función | Estado |
| --- | --- | --- | --- |
| 0.46.0 | 29 dic 2026 | Entregas: subir las fotos finales sin comprimir y que el cliente las descargue todas; cinco temas con portada; «Espacio» siempre a la vista en el menú | 🟡 se enciende por estudio |
| 0.45.1 | 29 dic 2026 | Agenda: eliges quién hace la sesión al crearla, avisa si esa fotógrafa ya está ocupada y su nombre sale en cada cita | ✅ |
| 0.45.0 | 28 dic 2026 | Depósito al reservar: primero se guarda la reserva y luego se pide el depósito; la fecha queda apartada unas horas | 🟡 apagado hasta probar los cobros con un estudio |
| 0.44.1 | 28 dic 2026 | Elegir un cliente que ya tienes al crear una sesión en la Agenda o en un tablero | ✅ |
| 0.42.0 | 27 dic 2026 | Pagos: «Pedir un pago» desde la tarjeta (enlace por WhatsApp o correo), apuntar Zelle o efectivo, «Falta $245» en el tablero, depósito configurable | 🟡 apagado hasta probarlo con un estudio |
| 0.40.0 | 27 dic 2026 | Pagos: activar los cobros con Stripe dentro de Uphotox (saldo, transferencias, cobros) | 🟡 apagado; aún no cobra a clientes |
| 0.39.0 | 27 dic 2026 | Carteles de Uphotox en el Panel (encuesta «¿qué te gustaría?», ideas) | interna, no es tema de video |
| 0.38.0 | 27 dic 2026 | Acompañamiento al empezar: consejos por correo, llamada de 15 minutos con Osvaldo, «Tu opinión» | ✅ |
| 0.37.1 | 27 dic 2026 | Burbuja de ayuda: «si necesitas ayuda, aquí estoy» | ✅ |
| 0.37.0 | 17 dic 2026 | La app enseña que está cargando (barra y esqueletos) | interna, no es tema de video |
| 0.36.0 | 16 dic 2026 | Aviso «Hay una versión nueva»; fotos borradas a los 60 días | interna |
| 0.35.0 | 15 dic 2026 | Importar tu Google Calendar a la Agenda | ✅ |
| 0.34.0 | 15 dic 2026 | Guías de cada pantalla | ✅ |
| 0.33.0 | 15 dic 2026 | Ayuda: manual y asistente con IA | ✅ |
| 0.32.0 | 15 dic 2026 | Fecha y hora en el formulario, mini sesiones | ✅ |
| 0.30.0 | 14 dic 2026 | Agenda | ✅ |
| 0.28.0 | 14 dic 2026 | Prueba gratis de 7 días y plan de $19 | ✅ |

---

## 1. El cliente reserva solo

### Formulario de reserva con tu marca ✅ (v0.16–0.20)
- **Qué hace:** una página tuya con tu logo, tu color y tu portada. El
  cliente elige la sesión (con foto y texto de cada tipo), el paquete, los
  extras, contesta tus preguntas y deja sus datos. Entra solo como tarjeta
  en tu tablero y te llega un correo «Nueva reserva».
- **Dolor que quita:** pasar a mano lo que llega por WhatsApp o Typeform.
  Preguntar diez veces lo mismo.
- **Cómo enseñarlo:** `/reservar/<slug>` en el móvil, de punta a punta →
  la tarjeta aparece en el tablero.
- **Gancho:** «Tu cliente reserva desde su sofá y tú no escribes nada».

### Fecha y hora con la agenda real ✅ (v0.32.0)
- **Qué hace:** el cliente elige una hora libre de verdad (tu horario,
  bloqueos, margen entre sesiones) o propone una y tú la confirmas. Dos
  clientes no pueden coger la misma hora.
- **Cómo enseñarlo:** el paso «Fecha y hora» del formulario → la sesión ya
  en la Agenda; con solicitud, «por confirmar» y «Confirmar fecha».

### Mini sesiones ✅ (v0.32.0)
- **Qué hace:** un tipo de sesión solo en fechas concretas (San Valentín,
  Navidad), en turnos seguidos.
- **Cómo enseñarlo:** Ajustes → Agenda → «Mini sesiones» → el formulario
  enseña solo esos turnos.
- **Gancho:** «Mini sesiones de San Valentín sin contestar 40 mensajes».

### Compartir: enlace, QR y dentro de tu web ✅ (v0.19.0)
- **Cómo enseñarlo:** Formulario de reserva → «Compartir»: QR para la bio o
  un cartel, código para pegar en la web del estudio.

### Preguntas que se adaptan al paquete ✅ (v0.21.0)
- **Qué hace:** una pregunta sale solo con el paquete que la necesita.
- **Cómo enseñarlo:** diálogo de la pregunta, «¿Con qué paquetes se
  pregunta?».

## 2. Tus ofertas en dos minutos

### Crear tus ofertas con IA ✅ (v0.22.0)
- **Qué hace:** pegas tu lista de precios o subes capturas y Uphotox crea
  los tipos de sesión, paquetes, extras y preguntas. Tú marcas qué añadir.
- **Cómo enseñarlo:** Ajustes → Ofertas → «Crear con IA».
- **Ojo:** decir que revisas los precios antes de guardar (la IA puede leer
  mal un número en una imagen).
- **Gancho:** «Pega tu lista de precios y mira lo que pasa».

### Catálogo de sesiones, paquetes y extras ✅ (v0.14, 0.20, 0.23)
- **Qué hace:** cada tipo con foto y texto, paquetes con libro y canvas,
  extras. Desactivar los de temporada sin borrarlos.
- **Cómo enseñarlo:** Ajustes → Ofertas, en tarjetas o en lista.

## 3. Todo el estudio en un tablero

### Tablero por etapas ✅ (v0.1–0.3)
- **Qué hace:** cada sesión es una tarjeta que avanza por etapas
  (reservada, sesión hecha, galería enviada, elegidas, editando,
  entregada…). Se ven los días en cada etapa. Plantilla «Flujo completo de
  sesión».
- **Dolor que quita:** depender de la memoria y de los chats para saber en
  qué va cada cliente.
- **Cómo enseñarlo:** arrastrar una tarjeta de etapa; en el móvil, una etapa
  a la vez.

### Correo automático en cada etapa ✅ (v0.1–0.18)
- **Qué hace:** al mover la tarjeta, el cliente recibe «Novedades de tu
  sesión» con tu logo, tu color y tu botón de WhatsApp.
- **Cómo enseñarlo:** mover la tarjeta → enseñar el correo (renderizado con
  `D:/reels/uphotox/v/a1/demo/correo/render.mts`).
- **Ojo:** el cliente no responde al correo; habla por tu WhatsApp.

### Buscador ✅ (v0.23.1)
- Escribe el nombre del niño o del cliente y abre su tarjeta.

## 4. La galería para elegir fotos (reemplaza Pixieset)

### Galería de selección ✅ (v0.4, 0.10–0.12)
- **Qué hace:**
  - **El cliente**, sin crear cuenta: marca sus favoritas con un corazón,
    ve cuántas lleva incluidas y cuánto cuestan las extras, elige la
    portada y la contraportada del libro y la foto del canvas, y confirma.
  - **Uphotox**, al confirmar: mueve la tarjeta, avisa al estudio y le da
    la lista de nombres para pegar en Lightroom.
- **Dolor que quita:** pasar a mano los números de Pixieset a Lightroom.
  Clientes que eligen 80 fotos sin saber que las extras se pagan.
- **Cómo enseñarlo:** `/g/<código>` en el móvil (con su guía de primera
  visita) → confirmar → en el estudio, «Copiar para Lightroom».
- **Gancho:** «Encuentra en Lightroom las fotos que eligió tu cliente, sin
  buscarlas de una en una».

### Galería completa sin editar ✅ (v0.11–0.12)
- **Qué hace:** después de elegir, se ofrece la galería completa por un
  precio; «La quiero» avisa al estudio.

## 5. Tus clientes y lo que viene después

### Ficha del cliente con «Fechas importantes» ✅ (v0.24, 0.26)
- **Qué hace:** estado (interesado, cliente, recurrente), sesiones,
  etiquetas, historial (notas, llamadas, WhatsApp) y las fechas del niño:
  3, 6 y 9 meses, cumpleaños, fecha prevista de parto. Las rellena el
  formulario solo.
- **Gancho:** «El bebé que fotografiaste en julio cumple 6 meses. ¿Le
  escribiste?».

### Automatizaciones de correo y tareas ✅ (v0.25–0.26, 0.30)
- **Qué hace:** plantillas listas, como estas:
  - correo a los 6 meses del bebé;
  - felicitación de cumpleaños;
  - recordatorio N días antes de la sesión;
  - pedir reseña tras la entrega;
  - tarea al equipo para coordinar la sesión.

  Cada una se manda una vez por cliente y fecha.
- **Cómo enseñarlo:** Marketing → Automatizaciones → una plantilla →
  encender.

### Envíos a quien elijas ✅ (v0.25.0)
- **Qué hace:** un correo a los clientes de una etapa, etiqueta o tipo de
  sesión, con vista previa y prueba a tu correo. Con baja de un clic.

### Tareas del equipo ✅ (v0.24, 0.26)
- **Qué hace:** «Tus tareas de hoy» en el Panel, atrasadas, encargadas a
  otros. Las crean también las automatizaciones.

### Importar clientes de una hoja (CSV) ✅
- **Qué hace:** sube tu Excel o Google Sheets de clientes ya reservados; no
  duplica si lo subes otra vez.

## 6. Agenda

### Agenda del estudio ✅ (v0.30.0)
- **Qué hace:**
  - vistas de mes, semana, día y lista, con el horario del estudio;
  - bloqueos (vacaciones) y eventos;
  - «Buscar hueco» para encontrar la primera hora libre de un tipo de
    sesión.
- **Cómo enseñarlo:** `/agenda` semana → «Buscar hueco» → nueva sesión.

### Tus citas en Google Calendar o el iPhone ✅ (v0.30.0)
- **Qué hace:** un enlace privado por persona; sus citas salen en su
  calendario del móvil (de ida, Google lo actualiza cada pocas horas).

### Importar tu Google Calendar ✅ (v0.35.0)
- **Qué hace:** subes el archivo que exporta Google (o Apple u Outlook) y lo
  ocupado bloquea esas horas en tu agenda y en el formulario.
- **Ojo:** es una copia. La sincronización de ida y vuelta es 🔜.

## 7. Equipo, marca y ayuda

### Equipo con permisos ✅
- **Qué hace:** cada persona con su rol (fotógrafa, editora, asistente) y lo
  que puede ver; «solo sus tarjetas». Usuarios sin límite en el plan.

### Tu marca en todo lo que ve el cliente ✅ (v0.18, 0.25.1)
- **Qué hace:** logo y color en el formulario, la galería y los correos (sin
  la marca de Uphotox).

### Guías de cada pantalla ✅ (v0.34.0)
- **Qué hace:** la primera vez que abres una pantalla, una guía corta te la
  enseña; «Guía» la repite.

### Ayuda con IA ✅ (v0.33.0)
- **Qué hace:** preguntas «¿cómo mando una galería?» y te contesta con los
  pasos y un botón «Llévame ahí». No lee datos de tus clientes.
- **Burbuja de ayuda (v0.37.1):** un bocadillo cian siempre abajo a la
  derecha; de vez en cuando un globito dice «¿Dudas con tu formulario de
  reserva? Pregúntame». **Cómo enseñarlo:** la pantalla tranquila, aparece
  el globito, clic en «Preguntar» y se abre el chat.

### Primeros pasos ✅ (v0.29.0)
- **Qué hace:** en el Panel, la lista para dejar el estudio listo, con lo que
  ya está hecho marcado solo.

### No empiezas solo: llamada de 15 minutos ✅ (v0.38.0)
- **Qué hace:** los primeros días llega un consejo corto al día de Osvaldo
  (con lo que hace Lente Libre); si te atascas, agendas 15 minutos con él y
  te deja el estudio configurado. También desde «Primeros pasos».
- **Dolor que quita:** «no tengo tiempo de aprender otro programa».
- **CTA:** «Pruébalo 7 días gratis: si te atoras, te lo dejamos listo en
  una llamada».

## 8. El plan de Uphotox

### 7 días gratis sin tarjeta, luego $19 al mes ✅ (v0.28.0)
- **Datos citables:**
  - $19 al mes o $190 al año;
  - un solo plan con todo;
  - usuarios sin límite;
  - sin tarjeta para probar.
- **CTA:** «Pruébalo 7 días gratis en uphotox.com».

---

## No sale en los videos

| Función | Por qué |
| --- | --- |
| 🟡 Editor con IA (limpieza de fondos) | Apagado por defecto; sale cuando se ofrezca a todos |
| 🟡 Pagos: activar los cobros, saldo y transferencias (v0.40.0); pedir y apuntar pagos (v0.42.0) | Apagado por defecto hasta probarlo con un estudio real (Lente Libre). Ya se puede grabar con el estudio demo y el Stripe falso de `servidor.mjs`: «Ten a mano» + el alta (`/ajustes/pagos`); en la tarjeta, «Pedir un pago» → «Enviar por WhatsApp» → la página `/pagar/…` del cliente con la marca del estudio → «Pagado» y la marca «Falta $245» en el tablero; «Apuntar un pago» por Zelle. **Dolor que quita:** «llevo los depósitos de memoria y por WhatsApp; nunca sé quién me debe». **Depósito al reservar (v0.45.0):** el cliente reserva sin pagar nada → «¡Ya tenemos tu solicitud!» → paga el depósito ahí o desde el correo → «Tu reserva está confirmada». **Dolor que quita:** «me apartan la fecha y luego no aparecen» y «si pido el pago antes, se van sin dejar sus datos». **Se puede prometer** cuando pase a ✅ |
| Panel de superadmin, anuncios de la plataforma, módulos | Internos de Upgradix |
| Carga de pantallas, aviso de versión, borrado de fotos, seguridad | No son algo que el estudio «use» (como mucho, una frase: «tus fotos se borran solas a los 60 días») |
| Entrada por webhook (Make, Zapier) | Técnico; solo para un video para estudios avanzados |

## 🔜 Próximamente (no prometer)

Por orden del plan (`docs/plan-lanzamiento.md`, `docs/plan-pagos.md`):

1. **Cobrar con tarjeta**:
   - depósito al reservar, que retiene la fecha;
   - «Pedir un pago» por WhatsApp;
   - apuntar Zelle y efectivo;
   - pagar las extras en la galería;
   - plazos.

   Uphotox no se queda nada de tus cobros. Todo se ve dentro de Uphotox:
   - el saldo;
   - los pagos y las devoluciones;
   - el dinero que llega solo a tu banco cada día.

   No hace falta aprender Stripe: el alta es de 5 minutos y una sola vez.
2. Google Calendar de ida y vuelta.
3. Contrato con firma, informes.
4. **Entregas**: subir las fotos finales en alta y que el cliente las descargue
   sin Google Fotos. Hecho y encendido en algunos estudios: sube, envía, y
   el cliente descarga todo en un ZIP o lo guarda en su galería del móvil.
   La página se abre con una portada y tiene cinco temas (Marfil, Rosa
   empolvado, Salvia, Cielo, Noche) con el logo del estudio.
   **Dolor que quita:** «entrego un trabajo de cientos de dólares en una
   carpeta de Google». **Cómo enseñarlo:** en la entrega, «Tema y portada»,
   tocar los cinco temas y ver cambiar la portada en ordenador y móvil.
   Se enciende por estudio; no prometer a todos todavía.
4. Mensajes por WhatsApp, Instagram y Messenger; SMS.
