import type { Metadata } from "next";
import { publicPageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";
import { LegalPage } from "../components/legal-page";

export const metadata: Metadata = publicPageMetadata({
  title: "Privacidad · Uphotox",
  description: "Qué datos trata Uphotox, para qué y con quién.",
});

const PROVIDERS = [
  ["Supabase", "base de datos e inicio de sesión"],
  ["Vercel", "alojamiento de la aplicación"],
  [
    "Cloudflare",
    "almacenamiento de las fotos de galerías y del Editor, y protección contra spam en los formularios",
  ],
  ["Resend", "envío de correos"],
  [
    "Stripe",
    "cobro del plan de Uphotox (no guardamos los datos de tu tarjeta)",
  ],
  ["Google (Gemini)", "crear tus ofertas a partir de tu lista de precios"],
  ["OpenAI", "Editor de imágenes con IA, solo si tu estudio lo tiene activado"],
] as const;

const PrivacyPage = () => (
  <LegalPage title="Política de privacidad" updated="14 de diciembre de 2026">
    <section>
      <h2>1. Quién es el responsable</h2>
      <p>
        Uphotox es un servicio de {SITE.company} ({SITE.state}, Estados Unidos).
        Esta política explica qué datos tratamos, para qué y con quién.
        Contacto: {SITE.email}.
      </p>
    </section>

    <section>
      <h2>2. Datos de los estudios y su equipo</h2>
      <ul>
        <li>
          Cuenta: nombre, correo y contraseña (guardada cifrada por nuestro
          proveedor de inicio de sesión).
        </li>
        <li>
          Datos del estudio: nombre, WhatsApp, zona horaria, logo, color,
          dirección postal (si activas el marketing por correo) y ajustes.
        </li>
        <li>
          Facturación: el plan, su estado y el identificador de cliente de
          Stripe. Los datos de la tarjeta los trata Stripe directamente.
        </li>
        <li>
          Registros técnicos necesarios para la seguridad y para resolver
          errores.
        </li>
      </ul>
    </section>

    <section>
      <h2>3. Datos de los clientes de cada estudio</h2>
      <p>
        Los estudios guardan en Uphotox datos de sus clientes: nombre, teléfono,
        correo, sesiones, respuestas a su formulario de reserva, fechas
        importantes (por ejemplo, el cumpleaños de un hijo o la fecha prevista
        de parto) y fotos. Esos datos son del estudio: Uphotox los trata en su
        nombre y solo para darle el servicio. Si eres cliente de un estudio y
        quieres consultar, corregir o borrar tus datos, escribe al estudio; si
        hace falta, le ayudamos a hacerlo.
      </p>
      <p>
        Los clientes de un estudio no necesitan cuenta: reservan y eligen sus
        fotos con un enlace privado. Cada correo de marketing trae un enlace
        para darse de baja con un clic.
      </p>
    </section>

    <section>
      <h2>4. Para qué los usamos</h2>
      <ul>
        <li>Dar el servicio: tableros, formularios, galerías, correos.</li>
        <li>
          Enviarte avisos del servicio (por ejemplo, el fin de tu prueba gratis)
          y darte soporte.
        </li>
        <li>Cobrar el plan y cumplir obligaciones legales y fiscales.</li>
        <li>Proteger el servicio y evitar abusos.</li>
      </ul>
      <p>
        No vendemos datos personales, no los compartimos para publicidad y no
        usamos los datos de los clientes de un estudio para nada que no sea
        darle el servicio a ese estudio.
      </p>
    </section>

    <section>
      <h2>5. Con quién los compartimos</h2>
      <p>
        Solo con los proveedores que necesitamos para que Uphotox funcione, y
        solo lo necesario para cada función:
      </p>
      <ul>
        {PROVIDERS.map(([name, use]) => (
          <li key={name}>
            <strong>{name}</strong>: {use}.
          </li>
        ))}
      </ul>
      <p>
        También los compartiríamos si una ley o una autoridad competente nos lo
        exigiera.
      </p>
    </section>

    <section>
      <h2>6. Cookies</h2>
      <p>
        Usamos solo las cookies necesarias para mantener tu sesión iniciada. No
        usamos cookies de publicidad ni de seguimiento. En tu navegador
        guardamos algunas preferencias (por ejemplo, si ya viste la guía de la
        galería).
      </p>
    </section>

    <section>
      <h2>7. Cuánto tiempo los guardamos</h2>
      <p>
        Mientras tu cuenta esté activa. Las fotos de las galerías y del Editor
        se borran pasados los plazos que indica la app. Si cierras tu cuenta,
        borramos tus datos en un plazo de 90 días, salvo lo que la ley nos
        obligue a conservar (por ejemplo, facturas).
      </p>
    </section>

    <section>
      <h2>8. Seguridad</h2>
      <p>
        Los datos viajan cifrados, cada estudio solo puede ver los suyos (lo
        comprueba la propia base de datos) y las fotos se sirven con enlaces
        privados que caducan. Ningún sistema es perfecto: si hubiera un problema
        de seguridad que afectara a tus datos, te avisaríamos.
      </p>
    </section>

    <section>
      <h2>9. Tus derechos</h2>
      <p>
        Puedes pedirnos acceder a tus datos, corregirlos, exportarlos o
        borrarlos escribiendo a {SITE.email}. Si vives en California u otro
        estado con leyes de privacidad propias, tienes además los derechos que
        esas leyes te reconocen; no vendemos ni compartimos datos personales
        para publicidad.
      </p>
    </section>

    <section>
      <h2>10. Menores</h2>
      <p>
        Uphotox es un servicio para negocios. No recogemos a sabiendas datos
        directamente de menores de 13 años. Las fotos y datos de niños que un
        estudio sube a Uphotox son responsabilidad del estudio, que debe tener
        el permiso de sus padres o tutores.
      </p>
    </section>

    <section>
      <h2>11. Datos de Google</h2>
      <p>
        Si conectas tu cuenta de Google (por ejemplo, Google Calendar, cuando
        esté disponible), Uphotox solo usará esos datos para mostrar y
        sincronizar tus citas dentro de Uphotox, no los usará para publicidad ni
        los compartirá salvo para darte esa función.
      </p>
      <p lang="en">
        Uphotox&apos;s use and transfer of information received from Google APIs
        to any other app will adhere to the Google API Services User Data
        Policy, including the Limited Use requirements.
      </p>
    </section>

    <section>
      <h2>12. Cambios</h2>
      <p>
        Si cambiamos esta política de forma importante, te avisaremos por correo
        o en la app antes de que se aplique.
      </p>
    </section>
  </LegalPage>
);

export default PrivacyPage;
