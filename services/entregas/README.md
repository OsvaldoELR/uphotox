# Servicio de Entregas (Cloudflare)

«Descargar todas»: arma el ZIP con las fotos finales de una entrega mientras
lo envía. No guarda nada. Plan del módulo: `docs/plan-entrega.md`.

- `src/index.ts`: **Worker** `uphotox-entregas`. `GET /<código>/<parte>`
  pregunta a la app qué lleva ese ZIP (`/api/entregas/zip/…`, con el token),
  lee los originales de R2 y los manda seguidos. Si la entrega está cerrada,
  lleva al cliente a su página.
- `src/zip.ts`: los bytes del ZIP, sin comprimir (un JPG no baja de peso).
  Como el tamaño y el CRC de cada foto ya se saben, la descarga enseña su
  progreso y se puede reanudar si se corta.
- `scripts/local.mjs`: el servicio en este ordenador, para las pruebas.

Mientras la app no tenga `ENTREGAS_URL` y `ENTREGAS_TOKEN`, el botón
«Descargar todas» no sale; lo demás funciona.

## Puesta en marcha (una vez)

1. **Conectar el repositorio**: en Cloudflare, *Workers y Pages* → *Crear* →
   *Importar un repositorio* → GitHub `OsvaldoELR/uphotox`:
   - Nombre del proyecto: `uphotox-entregas` (el mismo que en
     `wrangler.jsonc`).
   - Directorio raíz: `services/entregas`.
   - Comando de compilación: vacío. Comando de despliegue: `npx wrangler deploy`.
   - Rutas de compilación (*Build watch paths*): `services/entregas/*`.
2. **Secreto** del Worker (*Configuración* → *Variables y secretos*, tipo
   *Secreto*): `ENTREGAS_TOKEN`, una clave larga al azar (32 caracteres o
   más).
3. En Vercel, proyecto `uphotox-app`, producción: `ENTREGAS_TOKEN` con el
   mismo valor y `ENTREGAS_URL` con la dirección del Worker
   (`https://uphotox-entregas.<tu-subdominio>.workers.dev`). Volver a
   desplegar la app.

## Probar

```
cd services/entregas
npm install
npm test
```

Corre el Worker en el motor local de Cloudflare: abre el ZIP y compara cada
foto, reanuda a mitad, y comprueba que falla antes que entregar una foto
rota. La prueba completa con la app es
`tools/pruebas-navegador/pruebas/entrega-descargas.mjs`.
