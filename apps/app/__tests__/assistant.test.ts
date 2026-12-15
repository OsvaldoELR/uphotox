import { describe, expect, test } from "vitest";
import {
  APP_LINKS,
  appLink,
  assistantCost,
  assistantPrompt,
  cleanRequest,
  MAX_HISTORY_CHARS,
  MAX_HISTORY_MESSAGES,
  MAX_QUESTION_CHARS,
  MAX_QUESTIONS_PER_MINUTE,
  monthStartUtc,
  quotaProblem,
  screenLabel,
  studioContextText,
  suggestionsFor,
} from "@/lib/assistant";
import { firstSteps } from "@/lib/first-steps";
import { ALL_MODULES } from "@/lib/permissions";
import { SETTINGS_SECTIONS } from "@/lib/settings-sections";

describe("links to screens", () => {
  test("only the app's own screens, without ids or queries", () => {
    expect(appLink("/ajustes/formulario")?.label).toBe(
      "Ajustes → Formulario de reserva"
    );
    expect(appLink("/ajustes/formulario/")?.href).toBe("/ajustes/formulario");
    expect(appLink("https://evil.example/ajustes")).toBeNull();
    expect(appLink("//evil.example")).toBeNull();
    expect(appLink("/tableros/42")).toBeNull();
    expect(appLink("/ajustes?x=1")).toBeNull();
    expect(appLink("javascript:alert(1)")).toBeNull();
  });

  test("a screen of a module the studio does not have is no link", () => {
    expect(appLink("/agenda", ["galleries"])).toBeNull();
    expect(appLink("/agenda", ["calendar"])?.href).toBe("/agenda");
    expect(appLink("/tableros", [])?.href).toBe("/tableros");
    // Without modules (public help center) every screen links.
    expect(appLink("/agenda")?.href).toBe("/agenda");
  });

  test("every Ajustes section is linkable", () => {
    for (const section of SETTINGS_SECTIONS) {
      expect(appLink(section.href)?.label).toContain(section.title);
    }
    expect(new Set(APP_LINKS.map((link) => link.href)).size).toBe(
      APP_LINKS.length
    );
  });
});

describe("screen and suggestions", () => {
  test("the screen in words, never with its id", () => {
    expect(screenLabel("/ajustes/agenda")).toBe(
      "Ajustes → Agenda (/ajustes/agenda)"
    );
    expect(screenLabel("/tableros/123")).toBe(
      "un tablero (sus etapas y tarjetas)"
    );
    expect(screenLabel("/clientes/9f2c")).toBe("la ficha de un cliente");
    expect(screenLabel("/galerias/5/limpieza")).toBe(
      "la revisión del Editor de una galería"
    );
    expect(screenLabel("/campanas/nueva")).toContain("crear");
    expect(screenLabel("/no-existe")).toBeNull();
    expect(screenLabel("https://x.y/")).toBeNull();
    expect(screenLabel(null)).toBeNull();
  });

  test("suggestions follow the screen and the studio's modules", () => {
    const all = ALL_MODULES;
    expect(suggestionsFor("/ajustes/formulario", all)[0]).toContain(
      "día y hora"
    );
    expect(suggestionsFor("/tableros/7", all)[0]).toContain("correo");
    expect(suggestionsFor("/", all)).toHaveLength(3);
    // Booking off: no booking questions anywhere.
    const noBooking = suggestionsFor("/ajustes/formulario", ["galleries"]);
    expect(noBooking.join(" ")).not.toContain("reserv");
    expect(noBooking.length).toBeGreaterThan(0);
  });
});

describe("studio context", () => {
  const base = {
    studioName: "Lente Libre",
    role: "owner" as const,
    permissions: [],
    onlyAssigned: false,
    modules: ["galleries", "catalog", "booking"],
    billing: { status: "trialing", trialDaysLeft: 5 },
    booking: { enabled: false, scheduleMode: "off" },
    firstSteps: firstSteps({
      billingStatus: "trialing",
      boards: 1,
      formEnabled: false,
      hasLogo: true,
      members: 1,
      modules: ["galleries", "catalog", "booking"],
      sessionTypes: 2,
      whatsapp: false,
    }),
    questionsLeft: 42,
    screen: "Ajustes → Formulario de reserva (/ajustes/formulario)",
  };

  test("the owner's set-up: modules, form, pending steps, trial", () => {
    const text = studioContextText(base);
    expect(text).toContain("Estudio: Lente Libre");
    expect(text).toContain("todos (es la dueña)");
    expect(text).toContain(
      "Módulos encendidos: Galerías, Ofertas, Formulario de reserva"
    );
    expect(text).toContain("Agenda");
    expect(text).toContain(
      "Formulario de reserva: apagado; fecha y hora: sin fecha"
    );
    expect(text).toContain("Tu WhatsApp (/ajustes/estudio)");
    expect(text).not.toContain("Tu logo");
    expect(text).toContain("quedan 5 días");
    expect(text).toContain("Preguntas que le quedan este mes: 42");
  });

  test("a member: their permissions by label, assigned only, no steps", () => {
    const text = studioContextText({
      ...base,
      role: "assistant",
      permissions: ["boards.view", "cards.move"],
      onlyAssigned: true,
      firstSteps: [],
      booking: null,
    });
    expect(text).toContain(
      "«Ver tableros y tarjetas», «Mover tarjetas entre etapas»"
    );
    expect(text).toContain("Solo datos asignados");
    expect(text).toContain("todavía no creado");
    expect(text).not.toContain("Primeros pasos");
  });
});

describe("fixed prompt", () => {
  test("the same text for everyone: instructions, then the manual", () => {
    const manual = [
      { slug: "a", title: "Tableros", body: "## Crear\n\nTexto." },
      { slug: "b", title: "Agenda", body: "Más." },
    ];
    const prompt = assistantPrompt(manual);
    expect(prompt).toBe(assistantPrompt(manual));
    expect(prompt.indexOf("Eres «Ayuda»")).toBe(0);
    expect(prompt.indexOf("=== Tableros ===")).toBeLessThan(
      prompt.indexOf("=== Agenda ===")
    );
    expect(prompt).toContain("/ajustes/formulario");
  });
});

describe("request from the browser", () => {
  test("a question, trimmed, within its length", () => {
    expect(cleanRequest({ question: "  ¿Cómo?  " })).toEqual({
      question: "¿Cómo?",
      history: [],
      pathname: null,
    });
    expect(cleanRequest({ question: "   " })).toBeNull();
    expect(
      cleanRequest({ question: "a".repeat(MAX_QUESTION_CHARS + 1) })
    ).toBeNull();
    expect(cleanRequest(null)).toBeNull();
    expect(cleanRequest({ question: 3 })).toBeNull();
    expect(
      cleanRequest({ question: "x", history: [{ role: "system", text: "y" }] })
    ).toBeNull();
  });

  test("history: newest turns, cut, starting with a question", () => {
    const history = Array.from({ length: 15 }, (_, index) => ({
      role: index % 2 === 0 ? "user" : "assistant",
      text: index === 14 ? "z".repeat(MAX_HISTORY_CHARS + 50) : `m${index}`,
    }));
    const clean = cleanRequest({ question: "q", history, pathname: "/agenda" });
    expect(clean?.history.length).toBeLessThanOrEqual(MAX_HISTORY_MESSAGES);
    expect(clean?.history[0]?.role).toBe("user");
    expect(clean?.history.at(-1)?.text).toHaveLength(MAX_HISTORY_CHARS);
    expect(clean?.pathname).toBe("/agenda");
  });
});

describe("caps and cost", () => {
  test("month first, then the per-minute cap", () => {
    expect(
      quotaProblem({ monthUsed: 0, monthLimit: 100, minuteUsed: 0 })
    ).toBeNull();
    expect(
      quotaProblem({ monthUsed: 100, monthLimit: 100, minuteUsed: 0 })
    ).toBe("month");
    expect(quotaProblem({ monthUsed: 0, monthLimit: 0, minuteUsed: 0 })).toBe(
      "month"
    );
    expect(
      quotaProblem({
        monthUsed: 3,
        monthLimit: 100,
        minuteUsed: MAX_QUESTIONS_PER_MINUTE,
      })
    ).toBe("minute");
  });

  test("UTC month start", () => {
    expect(
      monthStartUtc(new Date("2026-12-31T23:30:00-05:00")).toISOString()
    ).toBe("2027-01-01T00:00:00.000Z");
  });

  test("cached input is cheaper; prices double in 2027", () => {
    const usage = {
      inputTokens: 40_000,
      cachedTokens: 38_000,
      outputTokens: 600,
    };
    const december = assistantCost(usage, new Date("2026-12-20T12:00:00Z"));
    // 2000 × 0.75 + 38000 × 0.075 + 600 × 3.75 per million
    expect(december).toBeCloseTo(0.0066, 6);
    expect(assistantCost(usage, new Date("2027-01-02T00:00:00Z"))).toBeCloseTo(
      december * 2,
      6
    );
    // Never more cached than sent.
    expect(
      assistantCost({ inputTokens: 10, cachedTokens: 50, outputTokens: 0 })
    ).toBeGreaterThan(0);
  });
});
