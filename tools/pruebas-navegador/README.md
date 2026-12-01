# Pruebas del navegador

Pruebas de punta a punta: abren un Chrome sin ventana, entran en la app como
un estudio de verdad (o como su cliente) y comprueban lo que se ve y lo que
queda en la base de datos. Qué cubre cada una y qué falta: `docs/mapa-funciones.md`.

## Antes de empezar

- Chrome instalado (o `CHROME_PATH` con su ruta).
- `apps/app/.env.local` con las claves de Supabase (las pruebas crean y borran
  usuarios con la clave secreta).
- Una vez: `npm install` en esta carpeta (instala `jsqr`, que lee el QR).
- Para probar en local, la app encendida: `npm run dev -- --filter=app` desde
  la raíz.

## Correrlas

```sh
node correr.mjs                      # todas contra http://localhost:3000
node correr.mjs buscador galeria     # solo esas
node correr.mjs --produccion         # todas contra https://app.uphotox.com
node correr.mjs --sin-ia             # sin la que llama a Gemini (~$0,01)
node pruebas/buscador.mjs            # una sola, viendo todo lo que hace
```

`correr.mjs` dice BIEN o MAL por prueba y, al final, las comprobaciones que
fallaron y los errores que dio el navegador. La salida completa de cada una
queda en `capturas/registros/<nombre>.txt` y las capturas de pantalla en
`capturas/` (la carpeta no se sube a Git).

## Qué hay que saber

- Usan la **misma base de datos que producción** (no hay otra). Cada prueba
  crea su estudio temporal («Estudio … <número>») y sus usuarios, y los
  borra al terminar aunque falle. Si una se corta a la fuerza, puede quedar
  alguno: se reconocen por el número al final del nombre.
- Los correos solo van a `delivered+…@resend.dev` (la dirección de pruebas de
  Resend), nunca a personas.
- `galeria` sube fotos de verdad a Cloudflare R2 y las borra desde la app. En
  producción la prueba se repite en los dos dominios
  (`app.uphotox.com` y `uphotox-app.vercel.app`).
- `ofertas-con-ia` llama de verdad a Gemini.
- `fechas` simula un navegador en Miami; `zona-horaria-al-crear`, uno en
  Chicago.

## Escribir una nueva

Copiar una parecida de `pruebas/` (por ejemplo `buscador.mjs`, que es corta).
Lo común está en `lib/entorno.mjs`:

- `admin`: cliente de Supabase con la clave secreta, para preparar datos y
  comprobar lo guardado.
- `browser(nombre, { width, height, mobile, touch, timezone })`: una pestaña,
  con `go`, `type`, `press` (botón que contiene un texto), `exact` (texto
  exacto), `click`, `clickAt` (clic de ratón real), `key`, `upload`, `text`,
  `path`, `images` y `shot` (captura).
- `check(texto, condición, detalle)`: escribe PASS o FAIL.
- `fail()` en el `catch` y `finish()` al final del `finally` (sale con
  código 1 si algo falló).

Al terminar: añadirla al orden de `correr.mjs` y a su fila del mapa de
funciones.
