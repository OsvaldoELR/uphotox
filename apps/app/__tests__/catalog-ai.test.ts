import { describe, expect, test } from "vitest";
import {
  type CatalogProposal,
  catalogPrompt,
  cleanProposal,
  type ExistingCatalog,
  initialSelection,
  proposalSummary,
  reviewProposal,
  selectedProposal,
} from "../lib/catalog-ai";

/** What a model might send back: messy on purpose. */
const raw = {
  sessionTypes: [
    {
      name: "  Smash Cake ",
      description: "",
      packages: [
        {
          name: "**12 FOTOS** + libro 6x6",
          price: 485,
          photoCount: 12,
          description: "Pastel incluido.   Puede traer 2 vestuarios.",
          products: [
            { kind: "book", size: "6x6" },
            { kind: "book", size: "6 x 6" },
            { kind: "poster", size: "10x10" },
            { kind: "canvas", size: "grande" },
          ],
        },
        { name: "Sin precio", price: "consultar" },
        { name: "Gratis raro", price: -5 },
        { name: "20 fotos + libro 8x8", price: "625", photoCount: 0 },
      ],
      questions: [
        {
          label: "¿Cómo se llama el niño o la niña?",
          kind: "text",
          required: true,
          title: true,
        },
        {
          label: "¿Qué edad cumple?",
          kind: "number",
          required: true,
          title: true,
        },
        { label: "¿Cuál es tu WhatsApp?", kind: "text", required: true },
        { label: "Temática", kind: "choice", options: [], required: false },
        {
          label: "¿Colores?",
          kind: "multi",
          options: ["Rosa", "rosa", "Azul", ""],
          required: false,
        },
        { label: "¿Qué edad cumple?", kind: "text", required: false },
      ],
    },
    {
      name: "smash cake",
      packages: [{ name: "26 fotos + libro 8x11", price: 825, photoCount: 26 }],
    },
    {
      name: "Navidad",
      description:
        "Mini sesiones en nuestro set navideño.\n\n\n\nCupos limitados.",
      packages: [{ name: "Mini sesión", price: 199, photoCount: 5 }],
    },
    { name: "", packages: [] },
  ],
  extras: [
    { name: "Maquillaje", price: 180, sessionType: "" },
    { name: "Decoración", price: 200, sessionType: "SMASH CAKE" },
    { name: "maquillaje", price: 150 },
    { name: "Algo", price: "mucho" },
  ],
  commonQuestions: [
    {
      label: "Acepto las condiciones",
      kind: "consent",
      required: false,
      help: "Depósito de $100.",
    },
    { label: "¿Tu correo?", kind: "text", required: true },
  ],
  notes: "No vi el precio de «Sin precio».",
};

const proposal = cleanProposal(raw) as CatalogProposal;

describe("cleaning what the model returns", () => {
  test("types merged by name, empty ones dropped", () => {
    expect(proposal.sessionTypes.map((t) => t.name)).toEqual([
      "Smash Cake",
      "Navidad",
    ]);
    expect(proposal.sessionTypes[0]?.packages.map((p) => p.name)).toEqual([
      "12 FOTOS + libro 6x6",
      "20 fotos + libro 8x8",
      "26 fotos + libro 8x11",
    ]);
  });

  test("packages: price required and in range, sizes parsed, no repeats", () => {
    const [first, second] = proposal.sessionTypes[0]?.packages ?? [];
    expect(first?.price).toBe(485);
    expect(first?.description).toBe(
      "Pastel incluido. Puede traer 2 vestuarios."
    );
    expect(first?.products).toEqual([{ kind: "book", short: 6, long: 6 }]);
    expect(second?.price).toBe(625);
    expect(second?.photoCount).toBeNull();
  });

  test("questions: one title, valid kinds, no contact details, no repeats", () => {
    const questions = proposal.sessionTypes[0]?.questions ?? [];
    expect(questions.map((q) => q.label)).toEqual([
      "¿Cómo se llama el niño o la niña?",
      "¿Qué edad cumple?",
      "Temática",
      "¿Colores?",
    ]);
    expect(questions.filter((q) => q.role === "title")).toHaveLength(1);
    // A list without options becomes plain text.
    expect(questions[2]?.kind).toBe("text");
    expect(questions[3]?.options).toEqual(["Rosa", "Azul"]);
  });

  test("texts: no markdown, blank lines collapsed", () => {
    expect(proposal.sessionTypes[1]?.description).toBe(
      "Mini sesiones en nuestro set navideño.\n\nCupos limitados."
    );
    expect(proposal.sessionTypes[0]?.description).toBeNull();
  });

  test("extras: valid price, one per name, type matched by name", () => {
    expect(proposal.extras).toEqual([
      { name: "Maquillaje", price: 180, sessionType: null },
      { name: "Decoración", price: 200, sessionType: "Smash Cake" },
    ]);
  });

  test("common: a consent is always required; contact questions dropped", () => {
    expect(proposal.commonQuestions).toHaveLength(1);
    expect(proposal.commonQuestions[0]?.required).toBe(true);
    expect(proposal.notes).toBe("No vi el precio de «Sin precio».");
  });

  test("nothing usable → null", () => {
    expect(cleanProposal(null)).toBeNull();
    expect(cleanProposal("hola")).toBeNull();
    expect(
      cleanProposal({
        sessionTypes: [{ name: "" }],
        extras: [],
        commonQuestions: [],
      })
    ).toBeNull();
  });
});

describe("compared with the studio's catalog", () => {
  const existing: ExistingCatalog = {
    sessionTypes: [{ id: 7, name: "Smash cake" }],
    packages: [{ sessionTypeId: 7, name: "12 fotos + libro 6x6" }],
    extras: [{ name: "MAQUILLAJE" }],
    questions: [
      { sessionTypeId: 7, label: "¿Cómo se llama el niño o la niña?" },
      { sessionTypeId: null, label: "Acepto las condiciones" },
    ],
  };
  const review = reviewProposal(proposal, existing);

  test("repeats are marked and not ticked", () => {
    const smash = review.sessionTypes[0];
    expect(smash?.existingId).toBe(7);
    expect(smash?.packages.map((p) => p.exists)).toEqual([true, false, false]);
    expect(smash?.questions[0]?.exists).toBe(true);
    expect(review.extras[0]?.exists).toBe(true);
    expect(review.commonQuestions[0]?.exists).toBe(true);
    const ticked = initialSelection(review);
    expect(ticked.has("t0")).toBe(true);
    expect(ticked.has("t0p0")).toBe(false);
    expect(ticked.has("t0p1")).toBe(true);
    expect(ticked.has("e0")).toBe(false);
    expect(ticked.has("c0")).toBe(false);
  });

  test("only what is ticked, never repeats", () => {
    const all = selectedProposal(review, initialSelection(review));
    expect(all.sessionTypes.map((t) => t.name)).toEqual([
      "Smash Cake",
      "Navidad",
    ]);
    expect(all.sessionTypes[0]?.packages.map((p) => p.name)).toEqual([
      "20 fotos + libro 8x8",
      "26 fotos + libro 8x11",
    ]);
    // The studio's own type keeps its text.
    expect(all.sessionTypes[0]?.description).toBeNull();
    expect(all.extras.map((e) => e.name)).toEqual(["Decoración"]);
    expect(all.commonQuestions).toEqual([]);
    expect(proposalSummary(all, ["Smash cake"])).toBe(
      "1 tipo de sesión, 3 paquetes, 1 extra y 3 preguntas"
    );
  });

  test("an unticked new type takes its packages; its extra goes to every type", () => {
    const ticked = initialSelection(review);
    ticked.delete("t1");
    const some = selectedProposal(
      reviewProposal(
        {
          ...proposal,
          extras: [{ name: "Gorro", price: 20, sessionType: "Navidad" }],
        },
        existing
      ),
      new Set([...ticked, "e0"])
    );
    expect(some.sessionTypes.map((t) => t.name)).toEqual(["Smash Cake"]);
    expect(some.extras).toEqual([
      { name: "Gorro", price: 20, sessionType: null },
    ]);
  });

  test("what the browser sends back survives cleaning again (books too)", () => {
    const chosen = selectedProposal(review, initialSelection(review));
    const withBook = {
      ...chosen,
      sessionTypes: chosen.sessionTypes.map((type, index) =>
        index === 0
          ? {
              ...type,
              packages: type.packages.map((p) => ({
                ...p,
                products: [{ kind: "book" as const, short: 8, long: 11 }],
              })),
            }
          : type
      ),
    };
    const again = cleanProposal(JSON.parse(JSON.stringify(withBook)));
    expect(again?.sessionTypes).toEqual(withBook.sessionTypes);
    expect(again?.extras).toEqual(withBook.extras);
  });

  test("an existing type with nothing new is left out", () => {
    const ticked = new Set(["t0", "t0p0"]);
    expect(selectedProposal(review, ticked).sessionTypes).toEqual([]);
  });
});

test("the prompt names the studio's types so the model reuses them", () => {
  expect(catalogPrompt(["Smash Cake", "Navidad"])).toContain(
    "«Smash Cake», «Navidad»"
  );
  expect(catalogPrompt([])).toContain("todavía no tiene tipos de sesión");
});
