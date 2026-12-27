-- Onboarding tips («Acompañamiento»): short emails Uphotox sends to the owner
-- of each new studio during its first days (one a day at most), so they feel
-- accompanied while they try the app. Written in the platform panel
-- (/admin/acompanamiento), sent by the daily cron and at sign-up, all with the
-- service role, so both tables are invisible to anon and authenticated.

create table public.platform_tips (
  id bigint generated always as identity primary key,
  -- Days after the studio was created (0 = the day it signs up).
  day smallint not null check (day between 0 and 30),
  -- Only sent when this holds for the studio (lib/tips.ts TIP_CONDITIONS).
  condition text not null default 'always' check (
    condition in (
      'always', 'no_whatsapp', 'no_logo', 'no_offers', 'no_form',
      'no_cards', 'no_gallery', 'not_paying'
    )
  ),
  subject text not null check (char_length(btrim(subject)) between 1 and 120),
  heading text check (char_length(btrim(heading)) between 1 and 120),
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  -- One of the app's own screens (lib/assistant.ts APP_LINKS); the email
  -- links to /consejos/ir/<send token>, which counts the click and goes there.
  button_label text check (char_length(btrim(button_label)) between 1 and 40),
  button_path text check (button_path ~ '^/[a-z0-9/_-]*$' and char_length(button_path) <= 100),
  enabled boolean not null default true,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((button_label is null) = (button_path is null))
);

comment on table public.platform_tips is 'Onboarding emails Uphotox sends to the owners of new studios, by day since sign-up and condition. Service role only.';

create index platform_tips_created_by_idx on public.platform_tips (created_by);

create trigger platform_tips_set_updated_at
before update on public.platform_tips
for each row execute function private.set_updated_at();

alter table public.platform_tips enable row level security;

-- No policies: the platform panel and the cron use the service role.
revoke all on table public.platform_tips from anon, authenticated;
grant select, insert, update, delete on table public.platform_tips to service_role;

-- ---------------------------------------------------------------------------
-- One row per tip and studio: each tip goes once (unique), and the row is
-- written before sending so two runs never send it twice.
-- ---------------------------------------------------------------------------

create table public.platform_tip_sends (
  id bigint generated always as identity primary key,
  tip_id bigint not null references public.platform_tips (id) on delete cascade,
  studio_id bigint not null references public.studios (id) on delete cascade,
  -- In the email's button link (/consejos/ir/<token>): not guessable.
  token uuid not null default gen_random_uuid() unique,
  status text not null default 'sending' check (status in ('sending', 'sent', 'failed')),
  sent_at timestamptz not null default now(),
  clicked_at timestamptz,
  unique (tip_id, studio_id)
);

comment on table public.platform_tip_sends is 'Which onboarding tip went to which studio, and whether its button was clicked. Service role only.';

create index platform_tip_sends_studio_id_idx on public.platform_tip_sends (studio_id);

alter table public.platform_tip_sends enable row level security;

revoke all on table public.platform_tip_sends from anon, authenticated;
grant select, insert, update, delete on table public.platform_tip_sends to service_role;

-- ---------------------------------------------------------------------------
-- The owner's «No quiero más consejos» link (/consejos/baja/<tips_token>),
-- also set by the platform admin. Members can read both (their own studio);
-- only the server writes them (no update grant).
-- ---------------------------------------------------------------------------

alter table public.studios
  add column tips_token uuid not null default gen_random_uuid(),
  add column tips_stopped_at timestamptz;

alter table public.studios
  add constraint studios_tips_token_key unique (tips_token);

comment on column public.studios.tips_stopped_at is 'The owner (or the platform) stopped the onboarding tips. Written by the server only.';

-- ---------------------------------------------------------------------------
-- The first tips, from what Lente Libre Photography does (its own numbers,
-- 27 dec 2026). Editable in the platform panel.
-- ---------------------------------------------------------------------------

insert into public.platform_tips (day, condition, subject, heading, body, button_label, button_path) values
(0, 'always',
 'Bienvenida a Uphotox, {nombre}',
 'Así se empieza en Uphotox',
 $t$Hola {nombre}:

Soy Osvaldo, de Uphotox. Uphotox se hizo junto a Lente Libre Photography, un estudio de fotografía de verdad: lo que vas a ver es lo que su equipo usa cada día con sus clientes.

Estos días te mandaré un consejo corto al día con lo que a Lente Libre le ha funcionado. Hoy, tres cosas que se hacen en diez minutos:

1. Pon tu WhatsApp en Ajustes → Estudio. Sale en cada correo que reciben tus clientes, para que te escriban a ti.
2. Sube tu logo y elige tu color en Ajustes → Marca. Tu formulario, tus galerías y tus correos salen con tu marca, no con la nuestra.
3. Mira «Primeros pasos» en el Panel: te va diciendo qué te falta.

Si te atoras en algo, contesta este correo. Lo leo yo.

Osvaldo$t$,
 'Ver mis primeros pasos', '/'),

(1, 'no_offers',
 'Tus precios en Uphotox, en dos minutos',
 'Pega tu lista de precios',
 $t$Hola {nombre}:

Lo primero que montó Lente Libre fueron sus ofertas: cinco tipos de sesión (niños y familia, embarazo, smash cake, retratos y la mini sesión de Navidad) y sus paquetes, cada uno con su precio, cuántas fotos incluye y si lleva libro o canvas.

No tienes que escribirlos a mano. En Ajustes → Ofertas pulsa «Crear con IA» y pega tu lista de precios, o sube la captura que mandas por WhatsApp. Uphotox te propone los tipos de sesión, los paquetes y los extras; tú revisas los precios y eliges qué añadir.

Un consejo de Lente Libre: pon en el nombre del paquete lo que el cliente se lleva («12 fotos + libro 6x6»). Así nadie pregunta qué incluye.

¿Tienes sesiones de temporada, como Navidad? Desactívalas cuando acabe y vuelve a activarlas el año que viene: no se borra nada.$t$,
 'Crear mis ofertas', '/ajustes/ofertas'),

(2, 'always',
 'Así va una sesión de principio a fin',
 'El tablero de Lente Libre',
 $t$Hola {nombre}:

En Lente Libre cada sesión es una tarjeta que avanza por estas etapas:

Solicitud recibida → Agendado → Sesión realizada → Enviadas para escoger → Escogidas → En edición → Editadas → Entregadas digitales → Enviadas a imprimir → Entrega final.

Dos trucos que les ahorraron problemas:

- La primera etapa, «Solicitud recibida», no le avisa al cliente. Así nadie recibe «tu sesión está confirmada» antes de acordar la fecha. El aviso sale al pasar la tarjeta a «Agendado».
- Al empezar subieron de una vez a los 200 clientes que ya tenían agendados, con Clientes → Importar CSV. No los escribieron uno a uno, y la importación no le manda nada a nadie.

Cambia los nombres de las etapas a tu manera y decide en cuáles se le avisa al cliente por correo.$t$,
 'Abrir mis tableros', '/tableros'),

(3, 'no_gallery',
 'Tus clientes eligen sus fotos en tres días',
 'La galería para elegir',
 $t$Hola {nombre}:

Lente Libre ya ha mandado 147 galerías desde Uphotox. La mitad de sus clientes eligió sus favoritas en tres días o menos, desde el móvil y sin crear ninguna cuenta.

Cómo lo hacen:

- Suben unas 140 fotos por sesión, ya escogidas y con un ajuste básico en Lightroom. Menos fotos, menos dudas.
- El paquete de la tarjeta dice cuántas fotos incluye y la galería se lo cuenta al cliente. Cada foto de más cuesta lo que pongas en Ajustes → Galerías (en Lente Libre, $20): 42 de cada 103 clientes se llevaron alguna extra.
- Cuando el cliente confirma, «Copiar para Lightroom» te da la lista de nombres para filtrar sus fotos de una vez, sin buscarlas una a una.

Pruébalo con una sesión que tengas ahora: crea su galería desde la tarjeta y envíatela a ti primero para verla como tu cliente.$t$,
 'Ir a Galerías', '/galerias'),

(4, 'no_form',
 'Que reserven sin 20 mensajes de por medio',
 'Tu formulario de reserva',
 $t$Hola {nombre}:

En Lente Libre, cada reserva que llega crea sola el cliente y su tarjeta en «Solicitud recibida». Antes alguien copiaba las respuestas a mano.

En Ajustes → Formulario de reserva tienes el tuyo, con preguntas sugeridas. El cliente elige la sesión, el paquete y los extras, y contesta tus preguntas. Revísalo, enciéndelo y comparte el enlace.

Tres ideas:

- Pregunta el nombre y la fecha de nacimiento de los niños. Uphotox los guarda en la ficha del cliente, y con Marketing le puedes escribir antes de los 6 meses o del cumpleaños: la siguiente sesión casi se vende sola.
- Pon una foto en cada tipo de sesión (en Ofertas): el cliente sabe lo que reserva.
- Pon el enlace en tu bio de Instagram y en tus respuestas de WhatsApp, o imprime el código QR para el estudio.$t$,
 'Ver mi formulario', '/ajustes/formulario'),

(5, 'always',
 'Vender más sin insistir',
 'Lo que Lente Libre ofrece al final',
 $t$Hola {nombre}:

Hay ventas que se hacen solas si las ofreces en el momento justo.

- La galería completa sin editar. Cuando el cliente confirma sus favoritas, Lente Libre le ofrece todas las fotos con un retoque de color mínimo por $100. Ya la han pedido 27 clientes. Se enciende en Ajustes → Galerías, con tu precio y tu texto.
- Las fotos extra, que el cliente añade él mismo mientras elige.
- La reseña: en Marketing, una automatización puede escribirle al cliente al día siguiente de la entrega para pedirle su opinión.

Y para que vuelvan: con las fechas de nacimiento guardadas, Marketing le escribe al cliente antes de los 6 meses, del año o del cumpleaños de su bebé.$t$,
 'Ajustes de galerías', '/ajustes/galerias'),

(6, 'always',
 'Lo que se habla antes de la sesión',
 'Clientes preparados, mejores fotos',
 $t$Hola {nombre}:

En Lente Libre, unos días antes de cada sesión la fotógrafa le escribe al cliente por WhatsApp para acordar la ropa, los accesorios y la escenografía. Esa conversación evita muchos problemas el día de la sesión.

Cosas que conviene preguntar:

- La ropa de todos: dos o tres colores que combinen, sin logos ni letras grandes.
- Qué quieren que salga: un juguete, las ecografías, algo de la familia.
- Con bebés y niños: a qué hora suelen estar de mejor humor, para agendar a esa hora.
- Si viene alguien más (abuelos, hermanos, la mascota).

Uphotox te ayuda a no olvidarlo: en Marketing, «Recordatorio de la sesión» le escribe al cliente unos días antes, y «Aviso al equipo: coordinar la sesión» te deja a ti la tarea de escribirle.$t$,
 'Ver Marketing', '/campanas'),

(7, 'always',
 '¿Qué te faltó, {nombre}?',
 'Tu primera semana con Uphotox',
 $t$Hola {nombre}:

Llevas una semana con Uphotox. Me ayudaría mucho saber cómo te fue: qué te gustó, qué no se entendió y qué le falta para tu estudio.

Contesta este correo con lo que sea, aunque sea una línea. Lo leo yo, y Uphotox se va haciendo con lo que nos cuentan los estudios.

Si ya elegiste tu plan, gracias. Si todavía no, en Mi plan eliges mensual o anual cuando quieras: lo que hiciste en la prueba sigue ahí.

Osvaldo$t$,
 'Ver mi plan', '/plan');
