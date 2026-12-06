import { describe, expect, test } from "vitest";
import {
  answerProblem,
  answerText,
  askedQuestions,
  asksWith,
  type BookingContext,
  type BookingQuestion,
  cardTitle,
  checkBooking,
  contactProblems,
  countryCodeOf,
  normalizePhone,
  packageCondition,
  parseOptions,
  peopleFromAnswers,
  questionProblem,
  questionsFor,
  sessionProblems,
  slugify,
  slugProblem,
  templateQuestions,
  typeExtras,
  typePackages,
} from "../lib/booking";
import type { Catalog } from "../lib/catalog";
import { recognizeFromNotes } from "../lib/catalog";

const catalog: Catalog = {
  sessionTypes: [
    {
      id: 1,
      name: "Smash Cake",
      archived: false,
      description: null,
      photoUrl: null,
    },
    {
      id: 2,
      name: "Embarazadas",
      archived: false,
      description: null,
      photoUrl: null,
    },
    { id: 3, name: "Bodas", archived: true, description: null, photoUrl: null },
    {
      id: 4,
      name: "Navidad",
      archived: false,
      description: null,
      photoUrl: null,
    },
  ],
  packages: [
    {
      id: 11,
      sessionTypeId: 1,
      name: "20 fotos + libro 8x8",
      price: 625,
      photoCount: 20,
      description: null,
      products: [{ kind: "book", short: 8, long: 8 }],
      archived: false,
    },
    {
      id: 10,
      sessionTypeId: 1,
      name: "12 fotos + libro 6x6",
      price: 485,
      photoCount: 12,
      description: null,
      products: [{ kind: "book", short: 6, long: 6 }],
      archived: false,
    },
    {
      id: 12,
      sessionTypeId: 1,
      name: "Antiguo",
      price: 300,
      photoCount: 10,
      description: null,
      products: [],
      archived: true,
    },
    {
      id: 20,
      sessionTypeId: 2,
      name: "12 fotos editadas",
      price: 375,
      photoCount: 12,
      description: null,
      products: [],
      archived: false,
    },
  ],
  extras: [
    {
      id: 30,
      sessionTypeId: 1,
      name: "Decoración personalizada",
      price: 200,
      archived: false,
    },
    {
      id: 31,
      sessionTypeId: null,
      name: "Maquillaje",
      price: 180,
      archived: false,
    },
    { id: 32, sessionTypeId: null, name: "Viejo", price: 10, archived: true },
  ],
};

const question = (
  id: number,
  kind: BookingQuestion["kind"],
  extra: Partial<BookingQuestion> = {}
): BookingQuestion => ({
  id,
  kind,
  label: `Pregunta ${id}`,
  help: null,
  options: null,
  packageIds: null,
  required: false,
  role: null,
  position: id,
  sessionTypeId: null,
  ...extra,
});

const questions: BookingQuestion[] = [
  question(1, "text", {
    label: "¿Cómo se llama el bebé?",
    required: true,
    role: "title",
    sessionTypeId: 1,
  }),
  question(2, "date", {
    label: "¿Cuándo cumple un año?",
    required: true,
    sessionTypeId: 1,
  }),
  question(3, "number", {
    label: "¿Semanas?",
    required: true,
    sessionTypeId: 2,
  }),
  question(4, "choice", {
    label: "¿Cómo nos conociste?",
    options: ["Instagram", "Google"],
  }),
  question(5, "consent", {
    label: "Acepto la política de cancelación",
    required: true,
    position: 99,
  }),
];

const context: BookingContext = {
  catalog,
  countryCode: "1",
  emailRequired: true,
  questions,
  receivedAt: new Date("2026-11-28T01:15:00.000Z"),
  timeZone: "America/New_York",
};

const contact = {
  name: "  Ana   García ",
  phone: "(786) 555-1234",
  email: "ana@gmail.com",
};

describe("what the form offers", () => {
  test("packages of a type, active only, cheapest first", () => {
    expect(typePackages(catalog, 1).map((p) => p.id)).toEqual([10, 11]);
    expect(typePackages(catalog, 4)).toEqual([]);
  });

  test("extras: the type's own and every type's, active only", () => {
    expect(typeExtras(catalog, 1).map((e) => e.id)).toEqual([30, 31]);
    expect(typeExtras(catalog, 2).map((e) => e.id)).toEqual([31]);
    expect(typeExtras(catalog, null)).toEqual([]);
  });

  test("questions of a type, then the common ones, in order", () => {
    const { own, common } = questionsFor(questions, 1);
    expect(own.map((q) => q.id)).toEqual([1, 2]);
    expect(common.map((q) => q.id)).toEqual([4, 5]);
    expect(questionsFor(questions, null).own).toEqual([]);
  });

  test("a question can depend on the package («¿estudio o exterior?»)", () => {
    const where = question(6, "choice", {
      label: "¿Estudio o exterior?",
      options: ["Estudio", "Exterior"],
      required: true,
      sessionTypeId: 1,
      packageIds: [10],
    });
    const list = [...questions, where];
    expect(asksWith(where, 10)).toBe(true);
    expect(asksWith(where, 11)).toBe(false);
    expect(asksWith(where, null)).toBe(false);
    expect(asksWith(questions[0] as BookingQuestion, null)).toBe(true);
    expect(askedQuestions(list, 1, 10).map((q) => q.id)).toEqual([
      1, 2, 6, 4, 5,
    ]);
    expect(askedQuestions(list, 1, 11).map((q) => q.id)).toEqual([1, 2, 4, 5]);
  });

  test("package condition from the editor: only the type's packages", () => {
    expect(packageCondition([], [10, 11])).toBeNull();
    expect(packageCondition([10, 10, 99], [10, 11])).toEqual([10]);
    // Every id gone (another type's): asked with every package.
    expect(packageCondition([99], [10, 11])).toBeNull();
  });
});

describe("session step", () => {
  test("type and package are required when the type has packages", () => {
    expect(
      sessionProblems(catalog, {
        sessionTypeId: null,
        packageId: null,
        extraIds: [],
      })
    ).toHaveProperty("sessionType");
    expect(
      sessionProblems(catalog, {
        sessionTypeId: 1,
        packageId: null,
        extraIds: [],
      })
    ).toHaveProperty("package");
    // Navidad has no packages: nothing to pick.
    expect(
      sessionProblems(catalog, {
        sessionTypeId: 4,
        packageId: null,
        extraIds: [],
      })
    ).toEqual({});
  });

  test("archived types, other types' packages and extras are refused", () => {
    expect(
      sessionProblems(catalog, {
        sessionTypeId: 3,
        packageId: null,
        extraIds: [],
      })
    ).toHaveProperty("sessionType");
    expect(
      sessionProblems(catalog, {
        sessionTypeId: 2,
        packageId: 10,
        extraIds: [],
      })
    ).toHaveProperty("package");
    expect(
      sessionProblems(catalog, {
        sessionTypeId: 1,
        packageId: 12,
        extraIds: [],
      })
    ).toHaveProperty("package");
    expect(
      sessionProblems(catalog, {
        sessionTypeId: 2,
        packageId: 20,
        extraIds: [30],
      })
    ).toHaveProperty("extras");
    expect(
      sessionProblems(catalog, {
        sessionTypeId: 1,
        packageId: 10,
        extraIds: [32],
      })
    ).toHaveProperty("extras");
  });
});

describe("answers", () => {
  test("required, kinds and options", () => {
    const date = question(9, "date", { required: true });
    expect(answerProblem(date, "")).toBe("Responde esta pregunta.");
    expect(answerProblem(date, "2025-02-30")).toBe("Elige una fecha.");
    expect(answerProblem(date, "2025-02-28")).toBeNull();
    expect(answerProblem(question(9, "number"), "32")).toBeNull();
    expect(answerProblem(question(9, "number"), "treinta")).toBe(
      "Escribe un número."
    );
    expect(answerProblem(question(9, "number"), "")).toBeNull();
    const pick = question(9, "choice", { options: ["A", "B"] });
    expect(answerProblem(pick, "C")).toBe("Elige una de las opciones.");
    const many = question(9, "multi", { options: ["A", "B"] });
    expect(answerProblem(many, ["A", "B"])).toBeNull();
    expect(answerProblem(many, ["A", "Z"])).toBe("Elige entre las opciones.");
    expect(answerProblem(question(9, "yes_no"), "maybe")).toBe(
      "Elige sí o no."
    );
    expect(
      answerProblem(question(9, "consent", { required: true }), false)
    ).toBe("Marca la casilla para continuar.");
    expect(answerProblem(question(9, "text"), "x".repeat(201))).toContain(
      "200"
    );
  });

  test("how answers read", () => {
    expect(answerText(question(9, "yes_no"), "yes")).toBe("Sí");
    expect(answerText(question(9, "consent"), true)).toBe("Aceptado");
    expect(answerText(question(9, "multi"), ["A", "B"])).toBe("A, B");
    // A calendar day never moves with the zone.
    expect(answerText(question(9, "date"), "2025-01-18")).toBe(
      "18 de enero de 2025"
    );
  });
});

describe("contact", () => {
  test("phones get the studio's country code", () => {
    expect(normalizePhone("(786) 555-1234", "1")).toBe("+17865551234");
    expect(normalizePhone("1 786 555 1234", "1")).toBe("+17865551234");
    expect(normalizePhone("+34 612 34 56 78", "1")).toBe("+34612345678");
    expect(normalizePhone("0034 612 34 56 78", "1")).toBe("+34612345678");
    expect(normalizePhone("612 34 56 78", "34")).toBe("+34612345678");
    expect(normalizePhone("555", "1")).toBeNull();
    expect(normalizePhone("", "1")).toBeNull();
  });

  test("country code of the studio's WhatsApp", () => {
    expect(countryCodeOf("17865551234")).toBe("1");
    expect(countryCodeOf("34612345678")).toBe("34");
    expect(countryCodeOf("593991234567")).toBe("593");
    expect(countryCodeOf(null)).toBe("1");
  });

  test("name, WhatsApp and email", () => {
    const options = { countryCode: "1", emailRequired: true };
    expect(contactProblems(contact, options)).toEqual({});
    expect(
      Object.keys(
        contactProblems({ name: " ", phone: "12", email: "ana@gmail" }, options)
      ).sort()
    ).toEqual(["email", "name", "phone"]);
    expect(contactProblems({ ...contact, email: "" }, options)).toHaveProperty(
      "email"
    );
    expect(
      contactProblems(
        { ...contact, email: "" },
        { ...options, emailRequired: false }
      )
    ).toEqual({});
  });
});

describe("the whole response", () => {
  const input = {
    sessionTypeId: 1,
    packageId: 10,
    extraIds: [30, 31, 30],
    answers: { 1: "Mateo", 2: "2026-12-06", 4: "Instagram", 5: true },
    contact,
  };

  test("builds the card: title, choice, notes, answers", () => {
    const result = checkBooking(context, input);
    expect(result.ok).toBe(true);

    if (!result.ok) {
      return;
    }

    const { booking } = result;
    expect(booking.title).toBe("Mateo · Smash Cake");
    expect(booking.clientName).toBe("Ana García");
    expect(booking.phone).toBe("+17865551234");
    expect(booking.email).toBe("ana@gmail.com");
    expect(booking.sessionTypeId).toBe(1);
    expect(booking.packageId).toBe(10);
    expect(booking.extraIds).toEqual([30, 31]);
    expect(booking.answers.map((a) => a.question_id)).toEqual([1, 2, 4, 5]);
    expect(booking.notes).toContain("Sesión: Smash Cake");
    expect(booking.notes).toContain(
      "Paquete: 12 fotos + libro 6x6 · $485 · 12 fotos · Libro 6×6"
    );
    expect(booking.notes).toContain(
      "Extras: Decoración personalizada - $200, Maquillaje - $180"
    );
    expect(booking.notes).toContain("Total: $865");
    expect(booking.notes).toContain(
      "• ¿Cuándo cumple un año?: 6 de diciembre de 2026"
    );
    // Received at 20:15 in Miami (01:15 UTC the next day).
    expect(booking.notes).toContain("27 nov 2026, 20:15");
  });

  test("a required question of another package is not demanded", () => {
    const where = question(6, "choice", {
      label: "¿Estudio o exterior?",
      options: ["Estudio", "Exterior"],
      required: true,
      sessionTypeId: 1,
      packageIds: [11],
    });
    const withWhere = { ...context, questions: [...questions, where] };
    // Package 10: not asked, so not demanded, and a stray answer is dropped.
    const other = checkBooking(withWhere, {
      ...input,
      answers: { ...input.answers, 6: "Estudio" },
    });
    expect(other.ok).toBe(true);
    expect(other.ok && other.booking.answers.map((a) => a.question_id)).toEqual(
      [1, 2, 4, 5]
    );
    // Package 11: asked, and required.
    const missing = checkBooking(withWhere, { ...input, packageId: 11 });
    expect(missing.ok).toBe(false);
    expect(!missing.ok && missing.problems).toHaveProperty("q6");
    const answered = checkBooking(withWhere, {
      ...input,
      packageId: 11,
      answers: { ...input.answers, 6: "Exterior" },
    });
    expect(answered.ok && answered.booking.notes).toContain(
      "• ¿Estudio o exterior?: Exterior"
    );
  });

  test("the catalog reads the same choice back from the notes", () => {
    const result = checkBooking(context, input);

    if (!result.ok) {
      throw new Error("expected a valid booking");
    }

    expect(recognizeFromNotes(result.booking.notes, catalog)).toEqual({
      sessionTypeId: 1,
      packageId: 10,
      extraIds: [30, 31],
    });
  });

  test("no title question: the client's name", () => {
    const result = checkBooking(context, {
      ...input,
      sessionTypeId: 2,
      packageId: 20,
      extraIds: [],
      answers: { 3: "30", 5: true },
    });
    expect(result.ok && result.booking.title).toBe("Ana García · Embarazadas");
  });

  test("every problem at once, by field", () => {
    const result = checkBooking(context, {
      ...input,
      packageId: null,
      answers: { 1: "" },
      contact: { name: "", phone: "", email: "" },
    });
    expect(result.ok).toBe(false);
    expect(Object.keys(result.ok ? {} : result.problems).sort()).toEqual([
      "email",
      "name",
      "package",
      "phone",
      "q1",
      "q2",
      "q5",
    ]);
  });

  test("answers to questions of another type are ignored", () => {
    const result = checkBooking(context, {
      ...input,
      answers: { ...input.answers, 3: "no es un número" },
    });
    expect(result.ok).toBe(true);
  });
});

describe("titles and addresses", () => {
  test("card title fits the 120 characters", () => {
    const title = cardTitle("x".repeat(300), "Ana", "Smash Cake");
    expect(title.length).toBeLessThanOrEqual(120);
    expect(title.endsWith(" · Smash Cake")).toBe(true);
    expect(cardTitle(" ", "Ana", "Navidad")).toBe("Ana · Navidad");
  });

  test("slug from the studio's name, and its rule", () => {
    expect(slugify("Lente Libre")).toBe("lente-libre");
    expect(slugify("  Estudio Ñandú & Co. ")).toBe("estudio-nandu-co");
    expect(slugify("A")).toBe("estudio-a");
    expect(slugProblem("lente-libre")).toBeNull();
    expect(slugProblem("Lente")).not.toBeNull();
    expect(slugProblem("-lente")).not.toBeNull();
    expect(slugProblem("lente--libre")).not.toBeNull();
    expect(slugProblem("ab")).not.toBeNull();
  });
});

describe("editor", () => {
  test("options: one per line, no blanks or repeats", () => {
    expect(parseOptions(" Instagram \n\ninstagram\nGoogle  Maps\n")).toEqual([
      "Instagram",
      "Google Maps",
    ]);
  });

  test("question problems", () => {
    const base = {
      label: "¿Cómo nos conociste?",
      help: null,
      kind: "choice" as const,
      options: [],
      required: false,
      role: null,
    };
    expect(questionProblem(base)).toContain("opción");
    expect(questionProblem({ ...base, options: ["Instagram"] })).toBeNull();
    expect(questionProblem({ ...base, label: " " })).toBe(
      "Escribe la pregunta."
    );
    expect(
      questionProblem({ ...base, options: ["A"], role: "title" })
    ).toContain("título");
  });

  test("a consent box carries the studio's full conditions (up to 1000)", () => {
    const consent = {
      label: "Acepto el depósito y la política de cancelación",
      kind: "consent" as const,
      options: null,
      required: true,
      role: null,
    };
    expect(questionProblem({ ...consent, help: "a".repeat(1000) })).toBeNull();
    expect(questionProblem({ ...consent, help: "a".repeat(1001) })).toContain(
      "1000"
    );
  });

  test("templates by session type name", () => {
    expect(templateQuestions("Smash Cake")[0]?.role).toBe("title");
    expect(templateQuestions("Niños y familia")[0]?.label).toBe(
      "¿Cómo se llama el niño o la niña?"
    );
    expect(templateQuestions("Embarazadas")[0]?.kind).toBe("number");
    expect(templateQuestions("Recién nacidos")[1]?.kind).toBe("date");
    expect(templateQuestions("Retratos (solo adultos)")).toHaveLength(1);
    expect(templateQuestions("Navidad")).toHaveLength(1);
    expect(templateQuestions("Mascotas")).toEqual([]);
    for (const name of ["Smash Cake", "Niños y familia", "Bodas", "Retratos"]) {
      for (const draft of templateQuestions(name)) {
        expect(questionProblem(draft)).toBeNull();
      }
    }
  });
});

describe("important dates from the form («Guardar en la ficha»)", () => {
  const name = question(20, "text", { fills: "person_name" });
  const birth = question(21, "date", { fills: "birth_date" });
  const due = question(22, "date", { fills: "due_date" });

  test("a birth date with the name question makes a child", () => {
    expect(
      peopleFromAnswers(
        [name, birth],
        { 20: "  Teo  ", 21: "2026-06-03" },
        null
      )
    ).toEqual([{ name: "Teo", relation: "child", birthDate: "2026-06-03" }]);
  });

  test("without a name question the child takes the card's title answer", () => {
    expect(peopleFromAnswers([birth], { 21: "2025-12-01" }, "Mateo")).toEqual([
      { name: "Mateo", relation: "child", birthDate: "2025-12-01" },
    ]);
    expect(peopleFromAnswers([birth], { 21: "2025-12-01" }, null)).toEqual([
      { name: "Hijo/a", relation: "child", birthDate: "2025-12-01" },
    ]);
  });

  test("a due date makes a baby on the way", () => {
    expect(peopleFromAnswers([due], { 22: "2027-01-10" }, "Ana")).toEqual([
      { name: "Bebé", relation: "expected", birthDate: "2027-01-10" },
    ]);
    expect(
      peopleFromAnswers([name, due], { 20: "Luna", 22: "2027-01-10" }, null)
    ).toEqual([
      { name: "Luna", relation: "expected", birthDate: "2027-01-10" },
    ]);
  });

  test("nothing without an answer, a valid day or a marked question", () => {
    expect(peopleFromAnswers([name, birth], { 20: "Teo" }, null)).toEqual([]);
    expect(peopleFromAnswers([birth], { 21: "3 de junio" }, null)).toEqual([]);
    expect(
      peopleFromAnswers([question(23, "date")], { 23: "2026-06-03" }, null)
    ).toEqual([]);
  });

  test("checkBooking carries them, only from asked questions", () => {
    const withDates: BookingContext = {
      ...context,
      questions: [
        ...questions,
        question(24, "date", { fills: "birth_date", sessionTypeId: 1 }),
        question(25, "date", { fills: "due_date", sessionTypeId: 2 }),
      ],
    };
    const result = checkBooking(withDates, {
      sessionTypeId: 1,
      packageId: 10,
      extraIds: [],
      answers: {
        1: "Mateo",
        2: "2026-12-06",
        5: true,
        24: "2025-12-06",
        25: "2027-01-10",
      },
      contact,
    });
    expect(result.ok && result.booking.people).toEqual([
      { name: "Mateo", relation: "child", birthDate: "2025-12-06" },
    ]);
  });

  test("the answer type must suit what it fills", () => {
    const base = {
      label: "¿Cuándo nació?",
      help: null,
      kind: "text" as const,
      options: null,
      required: false,
      role: null,
    };
    expect(questionProblem({ ...base, fills: "birth_date" })).toContain(
      "fecha"
    );
    expect(
      questionProblem({ ...base, kind: "date", fills: "birth_date" })
    ).toBeNull();
    expect(
      questionProblem({ ...base, kind: "date", fills: "person_name" })
    ).toContain("texto");
  });
});
