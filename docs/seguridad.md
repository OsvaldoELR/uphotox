# Seguridad de Uphotox

Qué protege la app, dónde está cada cosa y qué falta. Revisión completa hecha
el 14 dic 2026 (v0.30.0). Las reglas técnicas para escribir código nuevo
siguen en `CLAUDE.md` («Database rules», permisos, módulos).

## Capas

| Capa | Qué hay | Dónde |
| --- | --- | --- |
| HTTPS y certificados | Vercel emite y renueva los certificados (Let's Encrypt) de `app.uphotox.com`, `uphotox.com` y `www`. Solo TLS 1.2/1.3. HSTS de un año con subdominios. CAA en el DNS: solo Let's Encrypt, Google y Sectigo pueden emitir | Vercel → Domains, DNS de `uphotox.com` en Vercel |
| Cabeceras | CSP con nonce por respuesta (`strict-dynamic`, sin `unsafe-inline` en scripts), `frame-ancestors 'self'` salvo `/reservar` (se incrusta en webs de estudios), COEP/COOP/CORP, `X-Content-Type-Options`, `Referrer-Policy: no-referrer`, `Permissions-Policy` (cámara, micrófono, ubicación… apagados), sin `X-Powered-By` | `apps/app/proxy.ts`, `apps/app/lib/csp.ts` (con pruebas), `packages/security/proxy.ts` (Nosecone) |
| Base de datos | RLS en todas las tablas; el estudio y el permiso los comprueba Postgres (`private.has_permission`), la interfaz solo es comodidad. Clave de servicio solo en código de servidor, después de comprobar el permiso | `packages/database/supabase/migrations`, `CLAUDE.md` |
| Cuentas | Confirmación de correo, rotación de tokens de sesión, MFA disponible, contraseñas de mínimo 8 con letras y números (Supabase y la app), errores en español sin detalles | Supabase → Authentication, `packages/auth` |
| Bots | Cloudflare Turnstile en registro, entrada, «olvidé mi contraseña» (lo comprueba Supabase) y en el formulario de reserva (lo comprueba la app, también el dominio). Reserva: campo trampa, tiempo mínimo y 20 reservas por formulario cada 10 minutos | `packages/auth/components/captcha.tsx`, `packages/design-system/components/turnstile.tsx`, `apps/app/lib/turnstile.ts` |
| Enlaces sin cuenta | Galería `/g/<token>` y webhook: tokens de 256 bits; baja y agenda: UUID. Cada consulta con la clave de servicio va acotada a lo que ese token abre | `app/actions/client-gallery.ts`, `apps/api`, `app/api/agenda` |
| Secretos entre servicios | Cron (`CRON_SECRET`), servicio del Editor (`EDITOR_TOKEN`): comparados en tiempo constante; si falta el secreto, la ruta queda cerrada. Stripe: firma del webhook | `apps/app/lib/bearer.ts`, `app/api/stripe/webhook` |
| Correo | DKIM de Resend firmado como `uphotox.com`, SPF en `send.uphotox.com`, `v=spf1 -all` en el dominio raíz (no envía correo) y DMARC `p=none` (vigilancia) | DNS de `uphotox.com` en Vercel |
| Dependencias | `npm audit` sin fallos críticos ni altos en lo que llega a producción (ver abajo) | `package-lock.json` |

## Arreglado el 14 dic 2026

1. **Redirección abierta tras entrar** (`?next=/%09/evil.com` llevaba a otra
   web después de un login real). `safeRedirectPath` ahora resuelve la ruta y
   exige el mismo origen. Pruebas: `__tests__/safe-redirect.test.ts`,
   `recuperar-contrasena.mjs`.
2. **Alta de miembros**: un gestor de equipo podía meter en su estudio
   cualquier cuenta sin estudio (incluidos los superadmins) y después
   borrarla con «Eliminar». Ahora la política solo deja añadir una cuenta
   recién creada (10 minutos, sin haber entrado, no superadmin), un gestor no
   puede cambiar su propio acceso y `removeMember` nunca borra a un
   superadmin. Migración `20261214225747_team_member_insert_guard.sql`,
   prueba en `equipo.mjs`.
3. **Next.js 16.1.6 → 16.5.1** (request smuggling en rewrites, caché de
   imágenes sin límite y otros) y el resto de dependencias con fallos.
4. **CSP** que no había, `Permissions-Policy`, sin `X-Powered-By`.
5. **Captcha** en registro, entrada y recuperar contraseña (cuando estén las
   claves; ver Pendientes). Las pruebas del navegador entran con un enlace
   mágico (`signInAs` en `lib/entorno.mjs`) porque un Chrome automático no
   pasa un captcha.
6. **Tope de gasto de IA** del Editor: contaba solo lo cobrado; ahora cuenta
   también lo que está en cola (coste estimado) y envía solo las fotos que
   caben (`photosWithinLimit`, probado). «Crear con IA» de Ofertas exige el
   módulo encendido.
7. **Reservas anónimas** ya no cambian fechas que el estudio tiene en la
   ficha de un cliente existente (solo añaden).
8. **Webhook de entrada**: rechaza estudios con la suscripción cerrada;
   nombre y título en una sola línea.
9. **Calendario `.ics`**: un `\r` suelto ya no puede inyectar campos.
10. **Contraseñas**: mínimo 8 con letras y números (antes 6 cualesquiera).
11. **DMARC y SPF** del dominio.

## Pendientes

- **Claves de Turnstile**: crear el widget en Cloudflare → Turnstile (modo
  «Managed», dominios `app.uphotox.com`, `uphotox-app.vercel.app`,
  `localhost`). Poner `NEXT_PUBLIC_TURNSTILE_SITE_KEY` y
  `TURNSTILE_SECRET_KEY` en Vercel (`uphotox-app`) y en `apps/app/.env.local`,
  publicar, y **después** activar en Supabase → Authentication → Attack
  Protection → CAPTCHA (Turnstile, la clave secreta). En ese orden: si
  Supabase lo pide antes de que la web muestre el widget, nadie puede entrar.
- **Contraseñas filtradas** (HaveIBeenPwned): opción de Supabase, no activada.
- **DMARC**: tras unas semanas sin problemas, subir a `p=quarantine`.
- **Tope de IA en paralelo**: dos envíos lanzados en el mismo instante aún
  pueden pasarse un poco (cada uno ve la cola sin el otro). Arreglo completo:
  reservar el coste en una función SQL con bloqueo por estudio.
- **«Crear usuario» con contraseña** marca el correo como confirmado sin que
  el dueño del correo lo sepa; mejor una invitación por correo.
- **Enlaces de los correos de Supabase** (`/auth/confirm` por GET): los
  antivirus de correo que abren enlaces pueden gastarlos. Una página con
  botón lo evitaría (es un problema de uso, no de seguridad).
- **Firewall de Vercel**: sin reglas propias (el plan Hobby trae la
  protección DDoS automática). Si hay ataques, activar «Attack Challenge
  Mode» en Vercel → Firewall, que no afecta a cron ni webhooks verificados.
- **Avisos que quedan en `npm audit`**: solo herramientas de desarrollo
  (`apps/web`, `apps/email`, el CMS de next-forge) que no se publican.

## Cómo revisar

- `npx supabase db advisors --linked` (desde `packages/database`).
- `npm audit --omit=dev`.
- Cabeceras: `curl -sI https://app.uphotox.com/sign-in`.
- Las pruebas del navegador fallan si la CSP bloquea algo
  (`cspViolations` en `lib/entorno.mjs`), así que cada pantalla probada
  comprueba también la CSP.
