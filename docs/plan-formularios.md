# Plan: formularios de reserva propios

Planteado el 27 nov 2026. Hoy Lente Libre usa Typeform → Make → la dirección
secreta de Uphotox (78 clientes entrados, funcionando). El otro estudio que
prueba la app agenda por WhatsApp, no tiene formulario y al añadir un
cliente a mano no encontró dónde poner el teléfono (solo está dentro de la
tarjeta). La idea: que cada estudio cree en Uphotox su propio formulario de
reserva, guiado y fácil, con su enlace público.

## Las opciones

| | Qué es | A favor | En contra |
| --- | --- | --- | --- |
| A | Seguir con formularios de fuera (Typeform, Tally, Google Forms) y hacer más fácil conectarlos (guía paso a paso; Tally manda los datos sin Make) | Casi nada que programar | Cada estudio tiene que montarlo y pagarlo; no es «todo en uno»; los paquetes siguen llegando como texto suelto |
| B | Formulario propio de Uphotox, construido sobre un **catálogo de servicios y paquetes** del estudio, con plantillas | Integral; los datos llegan ordenados; una sola cuenta; base para galerías, pagos y agenda | Más trabajo (por fases) |
| C | B + **IA que arma el formulario**: el estudio describe sus servicios o pega su lista de precios (o una captura de su post de precios) y la IA propone el catálogo y el formulario, que luego se retoca | Arrancar en minutos | No sustituye al editor: la IA propone y el estudio corrige |
| D | Reservar conversando por WhatsApp (bot) | Muy natural para estudios pequeños | Otro proyecto entero (API de WhatsApp Business, plantillas, costes); para más adelante |

**Recomendación: B por fases, con C como acelerador.** A no da el servicio
integral que se busca, y D es otro producto.

## La idea clave: el catálogo hace las «rutas»

En el Typeform de Lente Libre casi todas las rutas existen porque cada tipo
de sesión tiene su propia lista de ofertas («Qué oferta desea?» repetida por
niños, smash cake, embarazadas, bodas…). Si el estudio define una vez su
catálogo:

- **Tipos de sesión** (Niños y familia, Smash Cake, Embarazada, Boda…), cada
  uno con sus preguntas propias (edad, cumpleaños, semanas, temática…).
- **Paquetes** de cada tipo: precio, fotos incluidas, digital o impreso,
  libro (medida) y canvas.
- **Extras** (decoración smash cake, milk bath, maquillaje…) con precio.

…el formulario se arma solo: «¿Qué sesión quieres?» → enseña los paquetes y
preguntas de esa sesión. No hace falta un editor de lógica complicado para
el 90 % de los casos.

Y lo más valioso: al reservar, Uphotox ya **sabe** el paquete (12 fotos,
libro 8×11, canvas 16×20). La galería se crea con eso sin leer notas, y el
catálogo sirve después para pagos y para el módulo Turnos y pagos.

## Fases

| Fase | Qué incluye | Tamaño aproximado |
| --- | --- | --- |
| 0 | ✅ Hecho (v0.12.1): teléfono en «Añadir cliente» y clientes sin correo (avisos solo por WhatsApp) | Horas |
| 1 | ✅ Hecho (v0.14.0): **Catálogo** en Ajustes: tipos de sesión, paquetes y extras. Elegir paquete en la tarjeta (propone el que reconoce en las notas); la galería lo usa en vez de leer las notas | 1–2 sesiones |
| 2 | 🟡 Casi hecha: v0.16.0 formulario por pasos, preguntas por sesión con sugeridas, tarjeta con paquete y extras, aviso por correo, «¡Reserva recibida!» con WhatsApp, antispam (Turnstile listo, faltan las claves); v0.17.0 preguntas que se ordenan arrastrando; v0.18.0 marca del estudio (logo, color y portada, también en la galería y los correos). Falta comparar con el Typeform de Lente Libre. Detalle: **Formulario con plantilla**: datos de contacto fijos (nombre, WhatsApp, correo), elegir sesión → sus paquetes, extras y preguntas, y preguntas comunes. Enlace público, página de «¡Reserva recibida!» con botón de WhatsApp, aviso al estudio y tarjeta en la etapa elegida (lo mismo que hoy hace la entrada por Make). Marca del estudio (logo, color, foto) y protección contra spam (Cloudflare Turnstile, gratis) | 2–3 sesiones |
| 3 | 🟡 En marcha. Hecho: reordenar arrastrando (v0.17.0), preguntas de cualquier tipo (v0.16.0), QR y código para insertarlo en la web del estudio (v0.19.0). Foto y texto por tipo de sesión (v0.20.0). Preguntas según el paquete elegido y desactivar sesiones de temporada (v0.21.0). Falta: **condiciones por respuesta** («si responde X, pregunta Y»; el Typeform de Lente Libre solo las usa en bodas, que no están conectadas) y **varios formularios** por estudio | 3–5 sesiones |
| 4 | ✅ Hecho (v0.22.0): **«Crear con IA»** en el catálogo, a partir de la lista de precios o capturas: propone sesiones, paquetes, extras y preguntas, y el estudio marca qué se añade. Sin importar Typeform (decisión del usuario: los otros estudios no lo usarían) | 1–2 sesiones |
| Después | Elegir fecha con la agenda real (Google Calendar), depósito al reservar (cuando haya pagos), bot de WhatsApp | — |

Lente Libre puede seguir con Typeform hasta que la fase 2 tenga todo lo que
pregunta hoy; entonces se cambia el enlace de la bio de Instagram y se
apaga Make.

## La dirección (URL)

- **Ahora**: `app.uphotox.com/reservar/lente-libre`. Cada estudio
  elige su nombre corto (único) en Ajustes.
- **Con dominio propio de Uphotox** (`uphotox.com`, ya comprado):
  `reservar.uphotox.com/lente-libre`, más corto y profesional.
- **Dominio del estudio** (más adelante, opción de pago):
  `reservas.lentelibre.com`. Vercel permite añadir dominios de clientes por
  API.
- Para vender a otros estudios ya está pendiente pasar Vercel a Pro (el plan
  gratuito no es para uso comercial).

## Preguntas que cambian según el camino

Ejemplo del usuario: en la ruta de embarazada no se pregunta «nombre del
niño» sino «tu nombre» / «nombre de la embarazada». En este modelo cada tipo
de sesión tiene sus propias preguntas y sus propios textos, así que la
pregunta que da el título de la tarjeta («¿Cómo se llama el niño o la
niña?», «¿Cuál es tu nombre?», «Nombre de los novios») se escribe por tipo
de sesión. Lo que no encaje en «tipo de sesión + sus preguntas» lo cubre el
editor libre de la fase 3 (condiciones por respuesta).

Para estar seguros antes de programar: repasar el Typeform real de Lente
Libre (35 preguntas, 6 textos y 2 finales, con muchas rutas). Desde el
enlace público no se ve la lógica; hace falta un token de Typeform de solo
lectura o exportar el formulario, y se clasifica cada pregunta en «cabe en
plantilla» o «necesita el editor libre».

## Lo que hay que decidir

1. ✅ Fase 0 hecha.
2. ✅ Se empezó por el catálogo (fase 1, v0.14.0).
3. Orden frente al módulo Turnos y pagos (`docs/plan-turnos.md`), que
   también está planeado.
4. ✅ `uphotox.com` comprado y la app en `app.uphotox.com` (v0.13.0).
