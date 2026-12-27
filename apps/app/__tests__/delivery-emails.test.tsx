import { render } from "@react-email/components";
import { DeliveryReadyTemplate } from "@repo/email/templates/delivery-ready";
import { describe, expect, test } from "vitest";

const props = {
  clientName: "Ana",
  deadline: "27 de marzo",
  deliveryUrl: "https://example.com/e/x",
  photoCount: 24,
  sessionTitle: "Mateo",
  studioName: "Estudio",
};

describe("the client's delivery emails", () => {
  test("«Tus fotos están listas»: how many, until when and the link", async () => {
    const html = await render(<DeliveryReadyTemplate {...props} />);

    expect(html).toContain("tus 24 fotos de «Mateo», en alta resolución");
    expect(html).toContain("27 de marzo");
    expect(html).toContain('href="https://example.com/e/x"');
    expect(html).not.toContain("Todavía no has descargado");
  });

  test("the reminder says they are still waiting", async () => {
    const html = await render(
      <DeliveryReadyTemplate {...props} photoCount={1} reminder />
    );

    expect(html).toContain("Todavía no has descargado tu foto de «Mateo»");
  });
});
