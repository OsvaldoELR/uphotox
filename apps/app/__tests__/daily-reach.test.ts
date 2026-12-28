import { describe, expect, test, vi } from "vitest";

vi.mock("@/env", () => ({ env: {} }));

import { dailyReaches } from "../lib/daily-reach";

describe("dailyReaches", () => {
  test("with the real Resend, every studio", () => {
    expect(dailyReaches("ana@estudio.com", false)).toBe(true);
    expect(dailyReaches(null, false)).toBe(true);
    expect(dailyReaches("ana@estudio.com")).toBe(true);
  });

  test("with the tests' fake Resend, only the tests' studios", () => {
    expect(dailyReaches("ana@estudio.com", true)).toBe(false);
    expect(dailyReaches(null, true)).toBe(false);
    expect(dailyReaches("delivered+plan-duena-1@resend.dev", true)).toBe(true);
  });
});
