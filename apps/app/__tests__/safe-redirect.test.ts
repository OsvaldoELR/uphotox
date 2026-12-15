import { safeRedirectPath } from "@repo/auth/redirect";
import { describe, expect, test } from "vitest";

describe("safeRedirectPath", () => {
  test("keeps paths of the app, with their query and hash", () => {
    expect(safeRedirectPath("/tableros")).toBe("/tableros");
    expect(safeRedirectPath("/clientes/5?tab=x#y")).toBe("/clientes/5?tab=x#y");
    expect(safeRedirectPath("/galerias/../editor")).toBe("/editor");
  });

  test("falls back when there is nothing usable", () => {
    expect(safeRedirectPath(null)).toBe("/");
    expect(safeRedirectPath(undefined, "/update-password")).toBe(
      "/update-password"
    );
    expect(safeRedirectPath("")).toBe("/");
    expect(safeRedirectPath("tableros")).toBe("/");
  });

  test("never leads to another site", () => {
    for (const path of [
      "//evil.com",
      "/\\evil.com",
      "/\t/evil.com",
      "/\n/evil.com",
      "/\r/evil.com",
      "/.//evil.com",
      "/%2e//evil.com",
      "https://evil.com",
      "javascript:alert(1)",
    ]) {
      expect(safeRedirectPath(path), JSON.stringify(path)).toBe("/");
    }
  });

  test("a percent-encoded tab stays encoded, inside the app", () => {
    // searchParams.get() decodes %09 into a real tab, refused above; one
    // that reaches here still encoded is just part of a path on our origin.
    expect(safeRedirectPath("/%09/evil.com")).toBe("/%09/evil.com");
  });
});
