import { describe, expect, test } from "vitest";
import {
  type Catalog,
  type CatalogExtra,
  type CatalogPackage,
  choiceProblem,
  choiceTotal,
  extraOptions,
  normalizeText,
  packageOptions,
  packageSummary,
  readOffer,
  recognizeFromNotes,
  sessionTypeOptions,
  suggestionFor,
} from "../lib/catalog";

const NINOS = 1;
const SMASH = 2;
const RETRATOS = 3;
const OLD = 4;

const pkg = (
  id: number,
  sessionTypeId: number,
  price: number,
  photoCount: number | null,
  over: Partial<CatalogPackage> = {}
): CatalogPackage => ({
  id,
  sessionTypeId,
  price,
  photoCount,
  name: `Paquete ${id}`,
  description: null,
  products: [],
  archived: false,
  ...over,
});

const extra = (
  id: number,
  name: string,
  price: number,
  sessionTypeId: number | null,
  over: Partial<CatalogExtra> = {}
): CatalogExtra => ({
  id,
  name,
  price,
  sessionTypeId,
  archived: false,
  ...over,
});

// Lente Libre's offers as their booking form shows them (Nov 2026).
const catalog: Catalog = {
  sessionTypes: [
    {
      id: NINOS,
      name: "Niños y familia",
      archived: false,
      description: null,
      photoUrl: null,
    },
    {
      id: SMASH,
      name: "Smash Cake",
      archived: false,
      description: null,
      photoUrl: null,
    },
    {
      id: RETRATOS,
      name: "Retratos",
      archived: false,
      description: null,
      photoUrl: null,
    },
    {
      id: OLD,
      name: "Navidad 2025",
      archived: true,
      description: null,
      photoUrl: null,
    },
  ],
  packages: [
    pkg(10, NINOS, 345, 12),
    pkg(11, NINOS, 385, 12, {
      products: [{ kind: "book", short: 6, long: 6 }],
    }),
    pkg(12, NINOS, 485, 20),
    pkg(20, SMASH, 485, 12, {
      products: [{ kind: "book", short: 6, long: 6 }],
    }),
    pkg(21, SMASH, 625, 20),
    pkg(22, SMASH, 825, 26, { archived: true }),
    pkg(30, RETRATOS, 345, 12),
  ],
  extras: [
    extra(100, "Decoración personalizada Smash Cake", 200, SMASH),
    extra(101, "Maquillaje", 180, null),
    extra(102, "Sesión Milk Bath", 100, null),
    extra(103, "Peinado", 180, null),
    extra(104, "Vestuario antiguo", 50, null, { archived: true }),
  ],
};

const none = { sessionTypeId: null, packageId: null, extraIds: [] };

describe("normalizeText", () => {
  test("drops accents, decoration and case, keeps lines", () => {
    expect(normalizeText("Sesión:  *Smash*  Cake\nOFERTA: $485")).toBe(
      "sesion: smash cake\noferta: $485"
    );
    expect(normalizeText("Decoraciòn")).toBe("decoracion");
  });
});

describe("readOffer", () => {
  test("price and photos from the form answer", () => {
    expect(readOffer("$485- 12 FOTOS digitales + libro 6x6")).toEqual({
      price: 485,
      photoCount: 12,
    });
    expect(readOffer("*$345* - 12 FOTOS digitales")).toEqual({
      price: 345,
      photoCount: 12,
    });
    expect(readOffer("345 - 12 fotos")).toEqual({ price: 345, photoCount: 12 });
    expect(readOffer("Recibido automáticamente el 2026-11-26")).toEqual({
      price: null,
      photoCount: null,
    });
  });
});

describe("recognizeFromNotes", () => {
  test("webhook card: session type, package and extras", () => {
    const notes = [
      "Sesión: Smash Cake",
      "Oferta: $485- 12 FOTOS digitales en alta calidad + *libro 6x6*, *pastel incluido*, decoración según temática elegida.",
      "Extras: Decoraciòn Personalizada - Smash Kake - 200, Maquillage - $180",
      "",
      "Recibido automáticamente el 2026-11-09T23:58:12.710Z.",
    ].join("\n");

    // Makeup and «Peinado» cost the same: the words decide (Maquillage ≈
    // Maquillaje shares no word, so neither is proposed).
    expect(recognizeFromNotes(notes, catalog)).toEqual({
      sessionTypeId: SMASH,
      packageId: 20,
      extraIds: [100],
    });
  });

  test("an extra with a unique price is found even with a typo", () => {
    const notes =
      "Sesión: Niños y familia\nOferta: $345 - 12 FOTOS\nExtras: Sesión Milk Bath - $100";
    expect(recognizeFromNotes(notes, catalog)).toEqual({
      sessionTypeId: NINOS,
      packageId: 10,
      extraIds: [102],
    });
  });

  test("the same price in two session types needs the session line", () => {
    // $345 · 12 photos exists for Niños and for Retratos.
    expect(
      recognizeFromNotes(
        "• Notas: Paquete: $345 - 12 FOTOS | Lugar: Estudio",
        catalog
      )
    ).toBeNull();
    expect(
      recognizeFromNotes(
        "Sesión: Retratos (solo adultos)\nOferta: $345 - 12 FOTOS digitales",
        catalog
      )
    ).toEqual({ sessionTypeId: RETRATOS, packageId: 30, extraIds: [] });
  });

  test("imported card without session line: a unique price and count is enough", () => {
    expect(
      recognizeFromNotes(
        "• Notas: Paquete: $625- 20 FOTOS en alta calidad | Lugar: Todas en estudio | Edad: 2",
        catalog
      )
    ).toEqual({ sessionTypeId: SMASH, packageId: 21, extraIds: [] });
  });

  test("the photo count must match too", () => {
    // $485 is Niños · 20 photos and Smash Cake · 12 photos.
    expect(
      recognizeFromNotes("Paquete: $485- 20 FOTOS en alta calidad", catalog)
    ).toEqual({ sessionTypeId: NINOS, packageId: 12, extraIds: [] });
  });

  test("an old price proposes the session type only", () => {
    expect(
      recognizeFromNotes(
        "Sesión: Niños y familia\nOferta: $315 - 12 FOTOS",
        catalog
      )
    ).toEqual({ sessionTypeId: NINOS, packageId: null, extraIds: [] });
  });

  test("archived entries and empty offers are not proposed", () => {
    expect(
      recognizeFromNotes("Paquete: $825- 26 FOTOS en alta calidad", catalog)
    ).toBeNull();
    expect(
      recognizeFromNotes(
        "Sesión: Navidad 2025\nOferta:\n\nRecibido automáticamente",
        catalog
      )
    ).toBeNull();
    expect(recognizeFromNotes(null, catalog)).toBeNull();
    expect(recognizeFromNotes("Llamar el lunes", catalog)).toBeNull();
  });

  test("without a session type, only extras for every type are proposed", () => {
    // Old CSV price: no package, no type. The Smash Cake decoration could
    // not be saved on a card without that type.
    const notes =
      "• Notas: Paquete: $315 - 12 FOTOS | Extras: Decoraciòn Personalizada - Smash Kake - 200, Sesión Milk Bath - $100";
    const recognised = recognizeFromNotes(notes, catalog);
    expect(recognised).toEqual({
      sessionTypeId: null,
      packageId: null,
      extraIds: [102],
    });
    expect(
      choiceProblem(catalog, suggestionFor(none, recognised) ?? none, none)
    ).toBeNull();
  });

  test("packages of an archived session type are not proposed", () => {
    const withOld: Catalog = {
      ...catalog,
      packages: [...catalog.packages, pkg(40, OLD, 150, 5)],
    };
    expect(recognizeFromNotes("Paquete: $150 - 5 FOTOS", withOld)).toBeNull();
  });

  test("an empty offer line does not read the next line", () => {
    expect(
      recognizeFromNotes("Sesión: Smash Cake\nOferta:\n$485- 12 FOTOS", catalog)
    ).toEqual({ sessionTypeId: SMASH, packageId: null, extraIds: [] });
  });
});

describe("suggestionFor", () => {
  const recognised = { sessionTypeId: SMASH, packageId: 20, extraIds: [100] };

  test("fills an empty card", () => {
    expect(suggestionFor(none, recognised)).toEqual(recognised);
  });

  test("completes a card of the same type without replacing its package", () => {
    expect(
      suggestionFor(
        { sessionTypeId: SMASH, packageId: 21, extraIds: [] },
        recognised
      )
    ).toEqual({ sessionTypeId: SMASH, packageId: 21, extraIds: [100] });
  });

  test("never touches a card of another type, nor repeats what it has", () => {
    expect(
      suggestionFor(
        { sessionTypeId: NINOS, packageId: null, extraIds: [] },
        recognised
      )
    ).toBeNull();
    expect(suggestionFor(recognised, recognised)).toBeNull();
    expect(suggestionFor(none, null)).toBeNull();
  });
});

describe("options on a card", () => {
  test("archived entries only when the card already has them", () => {
    expect(sessionTypeOptions(catalog, null).map((t) => t.id)).toEqual([
      NINOS,
      SMASH,
      RETRATOS,
    ]);
    expect(sessionTypeOptions(catalog, OLD).map((t) => t.id)).toContain(OLD);
    expect(packageOptions(catalog, SMASH, null).map((p) => p.id)).toEqual([
      20, 21,
    ]);
    expect(packageOptions(catalog, SMASH, 22).map((p) => p.id)).toEqual([
      20, 21, 22,
    ]);
    expect(packageOptions(catalog, null, null)).toEqual([]);
  });

  test("extras for every type plus the type's own", () => {
    expect(extraOptions(catalog, NINOS, []).map((e) => e.id)).toEqual([
      101, 102, 103,
    ]);
    expect(extraOptions(catalog, SMASH, []).map((e) => e.id)).toEqual([
      100, 101, 102, 103,
    ]);
    expect(extraOptions(catalog, NINOS, [100, 104]).map((e) => e.id)).toEqual([
      100, 101, 102, 103, 104,
    ]);
  });
});

describe("choiceProblem", () => {
  test("accepts a consistent choice", () => {
    expect(
      choiceProblem(
        catalog,
        { sessionTypeId: SMASH, packageId: 20, extraIds: [100, 101] },
        none
      )
    ).toBeNull();
  });

  test("rejects a package or extra of another type", () => {
    expect(
      choiceProblem(
        catalog,
        { sessionTypeId: NINOS, packageId: 20, extraIds: [] },
        none
      )
    ).toBe("Ese paquete no es de este tipo de sesión.");
    expect(
      choiceProblem(
        catalog,
        { sessionTypeId: NINOS, packageId: 10, extraIds: [100] },
        none
      )
    ).toContain("es de otro tipo de sesión");
  });

  test("archived entries only if the card already had them", () => {
    expect(
      choiceProblem(
        catalog,
        { sessionTypeId: SMASH, packageId: 22, extraIds: [] },
        none
      )
    ).toContain("desactivado");
    expect(
      choiceProblem(
        catalog,
        { sessionTypeId: SMASH, packageId: 22, extraIds: [104] },
        { sessionTypeId: SMASH, packageId: 22, extraIds: [104] }
      )
    ).toBeNull();
    expect(
      choiceProblem(
        catalog,
        { sessionTypeId: OLD, packageId: null, extraIds: [] },
        none
      )
    ).toContain("desactivado");
  });

  test("unknown ids", () => {
    expect(
      choiceProblem(
        catalog,
        { sessionTypeId: 99, packageId: null, extraIds: [] },
        none
      )
    ).toBe("Ese tipo de sesión ya no existe.");
    expect(
      choiceProblem(
        catalog,
        { sessionTypeId: NINOS, packageId: null, extraIds: [999] },
        none
      )
    ).toBe("Ese extra ya no existe.");
  });
});

describe("labels and totals", () => {
  test("package summary", () => {
    expect(
      packageSummary({
        price: 725,
        photoCount: 24,
        products: [
          { kind: "book", short: 8, long: 11 },
          { kind: "canvas", short: 16, long: 20 },
        ],
      })
    ).toBe("$725 · 24 fotos · Libro 8×11 · Canvas 16×20");
    expect(
      packageSummary({ price: 99.5, photoCount: null, products: [] })
    ).toBe("$99.50 · fotos sin límite");
    expect(packageSummary({ price: 10, photoCount: 1, products: [] })).toBe(
      "$10 · 1 foto"
    );
  });

  test("total of package and extras", () => {
    expect(choiceTotal({ price: 485 }, [{ price: 200 }, { price: 180 }])).toBe(
      865
    );
    expect(choiceTotal(null, [{ price: 100 }])).toBe(100);
    expect(choiceTotal(null, [])).toBeNull();
  });
});
