import { describe, expect, test } from "vitest";
import {
  loosePattern,
  matchesClient,
  phonePattern,
  phoneQuery,
  rankClients,
} from "../lib/client-search";

const client = (id: number, name: string, phone: string | null = null) => ({
  id,
  name,
  phone,
  email: `${id}@correo.com`,
});

describe("finding a client already in the studio", () => {
  test("accents and capitals do not matter", () => {
    expect(matchesClient(client(1, "Laura Gómez"), "gomez")).toBe(true);
    expect(matchesClient(client(1, "Laura Gomez"), "GÓMEZ")).toBe(true);
    expect(matchesClient(client(1, "Iñaki"), "inaki")).toBe(true);
    expect(matchesClient(client(1, "Laura Gómez"), "pérez")).toBe(false);
  });

  test("a phone however it is written", () => {
    const laura = client(1, "Laura", "+1 (305) 555-0199");
    expect(matchesClient(laura, "305 555 0199")).toBe(true);
    expect(matchesClient(laura, "5550199")).toBe(true);
    expect(matchesClient(laura, "786 555")).toBe(false);
    expect(phoneQuery("Ana 2024")).toBeNull();
    expect(phoneQuery("30")).toBeNull();
  });

  test("the email", () => {
    expect(matchesClient(client(7, "Ana"), "7@correo")).toBe(true);
  });

  test("database patterns keep typed wildcards literal", () => {
    expect(loosePattern("Gómez")).toBe("%G_m_z%");
    expect(loosePattern("50%_x")).toBe("%50\\%\\_x%");
    expect(phonePattern("305")).toBe("%3%0%5%");
  });

  test("names that start with it go first, no repeats, a few", () => {
    const list = [
      client(2, "Mariana"),
      client(1, "Ana Ruiz"),
      client(3, "Ana Díaz"),
      client(1, "Ana Ruiz"),
    ];
    expect(rankClients(list, "ana").map((c) => c.name)).toEqual([
      "Ana Díaz",
      "Ana Ruiz",
      "Mariana",
    ]);
    expect(
      rankClients(
        Array.from({ length: 20 }, (_, i) => client(i, `Ana ${i}`)),
        "ana"
      )
    ).toHaveLength(6);
  });
});
