import type { Metadata } from "next";
import { priceText } from "@/lib/billing";
import { publicPageMetadata } from "@/lib/metadata";
import { SITE } from "@/lib/site";
import { LegalPage } from "../components/legal-page";

export const metadata: Metadata = publicPageMetadata({
  title: "Términos de uso · Uphotox",
  description: "Las condiciones para usar Uphotox.",
});

const TermsPage = () => (
  <LegalPage title="Términos de uso" updated="14 de diciembre de 2026">
    <section>
      <h2>1. Quiénes somos</h2>
      <p>
        Uphotox es un programa para gestionar estudios de fotografía, ofrecido
        por {SITE.company}, una empresa de {SITE.state}, Estados Unidos
        («Uphotox», «nosotros»). Al crear una cuenta o usar Uphotox aceptas
        estos términos. Si los aceptas en nombre de un estudio o empresa,
        confirmas que puedes hacerlo en su nombre. Para cualquier duda:{" "}
        {SITE.email}.
      </p>
    </section>

    <section>
      <h2>2. Tu cuenta y tu equipo</h2>
      <p>
        Para usar Uphotox necesitas ser mayor de 18 años y usarlo para tu
        negocio. Cada cuenta corresponde a un estudio. Eres responsable de lo
        que se haga con tu cuenta y con los usuarios que crees para tu equipo,
        de mantener seguras sus contraseñas y de darles solo los permisos que
        necesiten.
      </p>
    </section>

    <section>
      <h2>3. Prueba gratis, plan y pagos</h2>
      <ul>
        <li>
          Cada estudio nuevo tiene {SITE.trialDays} días de prueba gratis, sin
          dar una tarjeta.
        </li>
        <li>
          Después, el plan cuesta {priceText("month")} o {priceText("year")}{" "}
          (más los impuestos que correspondan). Se cobra por adelantado con
          tarjeta a través de Stripe y se renueva solo en cada periodo.
        </li>
        <li>
          Puedes cancelar cuando quieras desde «Mi plan». El plan sigue activo
          hasta el final del periodo ya pagado y no se cobra el siguiente. No
          devolvemos periodos parciales, salvo que la ley lo exija.
        </li>
        <li>
          Si la prueba termina sin plan o un pago no se puede cobrar, el acceso
          al estudio se pausa hasta que se pague. No borramos tus datos por eso;
          tu formulario de reserva y tus galerías siguen abiertos para tus
          clientes unos días más.
        </li>
        <li>
          Si cambiamos el precio, te avisaremos al menos 30 días antes y el
          cambio se aplicará desde tu siguiente renovación.
        </li>
      </ul>
    </section>

    <section>
      <h2>4. Tus datos y los de tus clientes</h2>
      <p>
        Lo que subes a Uphotox (clientes, fotos, ofertas, respuestas de tus
        formularios, textos) es tuyo. Nos das permiso para guardarlo, procesarlo
        y mostrarlo solo en la medida necesaria para darte el servicio.
        Trabajamos con esos datos en tu nombre y siguiendo tus indicaciones,
        como se explica en la{" "}
        <a className="text-signal-ink underline" href="/privacidad">
          política de privacidad
        </a>
        .
      </p>
      <p>
        Tú eres responsable de tener permiso para usar los datos y las fotos de
        tus clientes, incluido el consentimiento de los padres o tutores cuando
        se trate de menores, y de cumplir las leyes de privacidad que te
        apliquen.
      </p>
      <p>
        Las galerías de Uphotox sirven para que tus clientes elijan sus fotos:
        no son un archivo. Las fotos de las galerías y del Editor se borran
        pasados los plazos que se indican en la app. Guarda siempre tus
        originales por tu cuenta.
      </p>
    </section>

    <section>
      <h2>5. Correos a tus clientes</h2>
      <p>
        Uphotox envía en tu nombre los avisos de cada sesión y, si los activas,
        tus correos de marketing. Te comprometes a enviar marketing solo a
        personas que sean tus clientes o hayan aceptado recibirlo, y a cumplir
        la ley CAN-SPAM y las demás normas que apliquen. Cada correo de
        marketing incluye tu dirección postal y un enlace para darse de baja.
        Podemos detener envíos que generen quejas o rebotes.
      </p>
    </section>

    <section>
      <h2>6. Funciones con inteligencia artificial</h2>
      <p>
        Algunas funciones (crear ofertas desde tu lista de precios, el Editor de
        imágenes) usan modelos de IA de terceros. Sus resultados pueden tener
        errores: revísalos antes de usarlos o enviarlos a tus clientes.
      </p>
    </section>

    <section>
      <h2>7. Uso aceptable</h2>
      <ul>
        <li>No uses Uphotox para nada ilegal ni para enviar spam.</li>
        <li>
          No subas contenido que no tengas derecho a usar ni contenido que
          explote o ponga en riesgo a menores.
        </li>
        <li>
          No intentes acceder a datos de otros estudios, saltarte los límites
          del servicio ni dañarlo.
        </li>
      </ul>
      <p>
        Podemos suspender una cuenta que incumpla estos términos, avisándote
        cuando sea posible.
      </p>
    </section>

    <section>
      <h2>8. Disponibilidad y garantías</h2>
      <p>
        Trabajamos para que Uphotox funcione siempre y sin errores, pero se
        ofrece «tal cual» y «según disponibilidad», sin garantías de ningún tipo
        en la medida en que la ley lo permita. Podemos mejorar, cambiar o
        retirar funciones; si retiramos algo importante, te avisaremos con
        tiempo.
      </p>
    </section>

    <section>
      <h2>9. Responsabilidad</h2>
      <p>
        En la medida en que la ley lo permita, {SITE.company} no responde por
        daños indirectos, lucro cesante ni pérdida de datos, y su
        responsabilidad total frente a ti se limita a lo que hayas pagado por
        Uphotox en los 12 meses anteriores al hecho que la cause.
      </p>
    </section>

    <section>
      <h2>10. Cierre de la cuenta</h2>
      <p>
        Puedes dejar de usar Uphotox cuando quieras. Si nos lo pides en los 30
        días siguientes a cerrar tu cuenta, te entregamos una copia de tus datos
        (clientes y sesiones). Después los borramos, salvo lo que la ley nos
        obligue a guardar (por ejemplo, facturas).
      </p>
    </section>

    <section>
      <h2>11. Cambios en estos términos</h2>
      <p>
        Si cambiamos estos términos de forma importante, te avisaremos por
        correo o en la app antes de que se apliquen. Si sigues usando Uphotox
        después, aceptas la nueva versión.
      </p>
    </section>

    <section>
      <h2>12. Ley aplicable</h2>
      <p>
        Estos términos se rigen por las leyes del estado de {SITE.state},
        Estados Unidos. Cualquier disputa se resolverá en los tribunales del
        condado de Miami-Dade, {SITE.state}.
      </p>
    </section>

    <section>
      <h2>13. Contacto</h2>
      <p>
        {SITE.company} · {SITE.email}
      </p>
    </section>
  </LegalPage>
);

export default TermsPage;
