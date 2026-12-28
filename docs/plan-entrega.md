# Plan de entrega: las fotos finales, dentro de Uphotox

Paso 7 de `docs/plan-lanzamiento.md` (Bloque D, «Galería de entrega»),
detallado el 27 dic 2026. Módulo nuevo **`deliveries`** («Entregas»), con su
interruptor en el superadmin. **Fases 1, 2 y 3 hechas el 27 dic 2026.
Módulo apagado para todos**: el servicio del ZIP
ya está desplegado y falta probar en teléfonos reales (punto 8).

## 1. Qué queremos

Hoy el estudio termina la edición, sube las fotos a un álbum de Google Fotos,
lo comparte y pega el enlace en la tarjeta («Álbum de entrega»). Queremos que
lo haga aquí: sube las fotos finales a la tarjeta, pulsa «Enviar al cliente»
y el cliente las ve y las descarga en alta, con la marca del estudio.

## 2. Decidido (27 dic 2026)

- **Almacenamiento: Cloudflare R2**, el que ya usan las galerías. Se paga por
  lo guardado ($0,015 por GB al mes, 10 GB gratis, descargas gratis) y crece
  solo, sin cambiar de plan.
- **Solo fotos** al principio; el video queda para más adelante.
- **Disponibles 90 días** por defecto; cada estudio elige 30, 90 o 365.
- **100 GB incluidos** en los $19 y **+100 GB por $5 al mes**.
- **Prueba gratis: tope de 5 GB.**

**Decidido el 28 dic 2026: temas y portada** (hecho). La página del cliente
tiene cinco temas de colores fijos (Marfil, el de partida; Rosa empolvado,
Salvia, Cielo y Noche): sale el logo del estudio, no su color de marca. Se
abre con una portada: la foto y la parte que siempre se ve las elige el
estudio. Muestra aprobada:
https://claude.ai/artifact/RxCCifBo2oqx5r7iPAgFcU (privada).

## 3. Lo que verá cada uno

| Quién | Dónde | Qué |
| --- | --- | --- |
| Estudio | Tarjeta, bloque «Entrega» | «Preparar entrega», cuántas fotos hay, si el cliente ya la abrió y cuándo caduca |
| Estudio | `/entregas/<id>` | Arrastrar las fotos finales (se guardan **sin comprimir**), ver, borrar, «Enviar al cliente», alargar la fecha |
| Estudio | `/entregas` | Lista con filtros: sin enviar, enviadas, sin descargar, por caducar |
| Estudio | Ajustes → Entregas | Días disponibles, espacio usado y «Añadir 100 GB» |
| Cliente | `/e/<código>`, sin cuenta | Las fotos, «Descargar todas», descargar una y «Disponibles hasta el…» |
| Superadmin | Ficha del estudio | Módulo, gigas usados y gigas extra puestos a mano (cortesía) |

**Correos al cliente:** «Tus fotos están listas» al enviar y «Tienes hasta el…
para descargar tus fotos» cuando quedan 7 días y aún no descargó ninguna.

El campo «Álbum de entrega» se queda para quien siga con Google Fotos. Si la
tarjeta tiene una entrega enviada, los correos llevan esa en su lugar.

## 4. Cómo se hace

### Datos

- `deliveries`: una por tarjeta, con `token`, `status` (`draft` / `sent`),
  `sent_at`, `expires_at`, `first_viewed_at`, `downloaded_at`, `purged_at`.
- `delivery_photos`: nombre, bytes (original + las dos copias), medidas,
  `crc32`, `uploaded_at`, posición.
- `studios`: `delivery_days` (30/90/365) y `storage_extra_gb` (solo lo
  escribe el servidor).
- Permisos `deliveries.view` y `deliveries.manage`; RLS como en las galerías
  (la entrega se ve si se ve su tarjeta) y `private.require_module`.
- `board_stages.gallery_role` admite también `delivered`: al enviar, la
  tarjeta pasa sola a esa etapa.

### Archivos en R2

Mismo bucket (`uphotox-galerias`), en otra carpeta, así que el CORS y las
claves actuales sirven:

```
entregas/<studio_id>/<delivery_id>/<photo_id>.jpg     original, intacto
entregas/<studio_id>/<delivery_id>/<photo_id>_p.jpg   para ver en pantalla
entregas/<studio_id>/<delivery_id>/<photo_id>_t.jpg   miniatura
```

Las copias se hacen en el navegador, como en las galerías. Ojo: el
`preparePhoto` actual **reduce** las fotos grandes; aquí el original se sube
tal cual. Al borrar filas, un trigger deja las rutas en `storage_deletions`.

### Espacio

- El tope se comprueba en el servidor al pedir los enlaces de subida, con un
  bloqueo por estudio para que dos subidas a la vez no lo salten. Al confirmar
  se mide el archivo real en R2 y, si no cuadra, se borra.
- Aviso al 80 % y al 100 %. Al llenarse **no se borra nada**: solo se deja de
  poder subir.
- Las galerías de selección no cuentan: ocupan poco y se borran solas.

### Descargar todas (ZIP)

- Lo hace un **Worker de Cloudflare** nuevo y pequeño (`services/entregas`),
  aparte del Editor. En cada descarga pregunta a la app qué lleva el ZIP, así
  que una entrega cerrada deja de bajarse al momento.
- El ZIP va **sin comprimir** (un JPG no baja de peso) y se envía mientras se
  lee, sin guardarlo. El `crc32` que pide el formato se calcula en el
  navegador del estudio al subir, para que el Worker solo pase los bytes.
- Entregas de más de 2 GB: en partes.

### En el móvil

Un ZIP en el iPhone acaba en Archivos, no en Fotos. En el móvil, el botón
principal es «Guardar en mis fotos», por grupos de 15 fotos o 100 MB: en el
iPhone, con el menú de compartir; en Android, como descargas, que ya salen en
su galería. El ZIP queda como segunda opción.

### Caducidad

- Al llegar la fecha se cierra el enlace. Las fotos se borran **7 días
  después**, para que el estudio pueda alargarla si el cliente se despistó
  (propuesto, por confirmar).
- El borrado va en el cron diario que ya borra las galerías.

### Cobrar el espacio extra

- Precio nuevo en Stripe, añadido a la suscripción del estudio, por cantidad.
  Quien paga al año necesita su precio anual: propuesto **$50 al año** por
  cada 100 GB, la misma regla que $19 → $190 (por confirmar).
- Los estudios de cortesía no tienen suscripción: el superadmin les pone los
  gigas a mano.
- Si quita espacio y se queda por encima, no se borra nada: no puede subir
  hasta bajar.

## 5. Lo que cuesta

Con ~0,5 GB por entrega y 20 sesiones al mes. **Es un supuesto**: hay que
medirlo con entregas reales de Lente Libre.

| | 1 estudio | 10 | 100 |
| --- | --- | --- | --- |
| 90 días | 30 GB, ~$0,45 | 300 GB, ~$4 | 3 TB, ~$45 |
| 365 días | 120 GB, ~$1,80 | 1,2 TB, ~$18 | 12 TB, ~$180 |

Un estudio que llene sus 100 GB cuesta $1,50 al mes. A 365 días, ese mismo
estudio se pasaría de los 100 GB y necesitaría espacio extra.

## 6. Fases

Cada una se prueba por separado. No se enciende a los estudios hasta tener
la 1, la 2 y la 3.

1. **Base y subida** (hecha): tablas, módulo, permisos, contador y tope, bloque en la
   tarjeta y pantalla de subida.
2. **Cliente** (hecha): `/e/<código>`, enviar, correos, descargar una a una,
   caducidad y borrado diario, y las guías de primera vez.
3. **Descargar todas** (hecha): Worker del ZIP y «Guardar en mis fotos» en el móvil.
   Con ella, el tema del manual.
   **Temas y portada** (hecho el 28 dic, después de la 3): un tema para todo
   el estudio (Ajustes → Entregas) y, si se quiere, otro por entrega.
4. **Espacio extra**: avisos de 80 % / 100 % y compra con Stripe.
5. **Después**: los mismos temas en la galería de selección (`/g`), video, y mandar a la entrega las fotos aprobadas en el Editor.

Con cada fase: mapa de funciones, manual, guía de primera vez, esqueleto de
carga, prueba del navegador y registro para videos, como pide `CLAUDE.md`.

## 7. Por comprobar antes de programar cada parte

- Fase 1: peso real de las fotos finales de Lente Libre.
- Fase 2: que R2 respete el nombre del archivo en la descarga firmada
  (`response-content-disposition`). **Comprobado**: sí, con tildes y ñ.
- Fase 3: un ZIP de 2 GB de principio a fin. **Comprobado** en local: 200
  fotos, 2 GB, todas correctas.
- Fase 3, **pendiente**: el menú de compartir con 30–40 fotos grandes en un
  iPhone real y las descargas en un Android real, antes de encender el módulo.

## 8. Lo que le toca a Osvaldo

- **Fase 3**: despliegue del Worker en Cloudflare y claves en Vercel, hechos el
  28 dic. Falta probar «Guardar en mis fotos» en un iPhone y un Android.
- **Fase 4**: nada en el panel de Stripe; el precio lo crea
  `tools/stripe/configurar.mjs`.
- Poner un aviso de gasto en Cloudflare, para enterarse si se dispara.

## 9. Archivos que comparte con otros trabajos

Tocan aquí también Acompañamiento (v0.38.0) y, más adelante, Pagos:
`packages/database/types.ts`, `apps/app/proxy.ts`, `lib/permissions.ts`,
`lib/billing.ts`, `app/admin/actions.ts`, el menú lateral, la ficha de la
tarjeta, `lib/app-version.ts`, `package.json`, `CHANGELOG.md`, `CLAUDE.md`,
`docs/bitacora.md` y `docs/mapa-funciones.md`. Por eso Entregas y Pagos van
**una detrás de otra**, no a la vez en la misma carpeta.
