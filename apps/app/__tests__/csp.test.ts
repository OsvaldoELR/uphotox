import { describe, expect, test } from "vitest";
import {
  contentSecurityPolicy,
  createNonce,
  nonceFromPolicy,
} from "../lib/csp";

const supabaseUrl = "https://abc.supabase.co";
const NONCE = /^[A-Za-z0-9+/]{22}==$/;

const directives = (policy: string) =>
  new Map(
    policy.split("; ").map((part) => {
      const [name = "", ...values] = part.split(" ");
      return [name, values] as const;
    })
  );

describe("content security policy", () => {
  const policy = directives(
    contentSecurityPolicy({
      dev: false,
      framable: false,
      nonce: "abc123==",
      supabaseUrl,
    })
  );

  test("scripts need this response's nonce; no inline or eval", () => {
    const scripts = policy.get("script-src") ?? [];
    expect(scripts).toContain("'nonce-abc123=='");
    expect(scripts).toContain("'strict-dynamic'");
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(scripts).not.toContain("'unsafe-eval'");
  });

  test("no plugins, no <base> tricks, not framed by other sites", () => {
    expect(policy.get("object-src")).toEqual(["'none'"]);
    expect(policy.get("base-uri")).toEqual(["'none'"]);
    expect(policy.get("frame-ancestors")).toEqual(["'self'"]);
    expect(policy.has("upgrade-insecure-requests")).toBe(true);
  });

  test("allows what the app talks to: Supabase, R2, Turnstile", () => {
    expect(policy.get("connect-src")).toEqual(
      expect.arrayContaining([
        "https://abc.supabase.co",
        "wss://abc.supabase.co",
        "https://*.r2.cloudflarestorage.com",
      ])
    );
    expect(policy.get("img-src")).toEqual(
      expect.arrayContaining([
        "https://abc.supabase.co",
        "https://*.r2.cloudflarestorage.com",
        "blob:",
      ])
    );
    expect(policy.get("frame-src")).toContain(
      "https://challenges.cloudflare.com"
    );
  });

  test("the booking form can be embedded; dev allows hot reload", () => {
    const embedded = directives(
      contentSecurityPolicy({
        dev: true,
        framable: true,
        nonce: "n",
        supabaseUrl,
      })
    );
    expect(embedded.get("frame-ancestors")).toEqual(["*"]);
    expect(embedded.get("script-src")).toContain("'unsafe-eval'");
    expect(embedded.has("upgrade-insecure-requests")).toBe(false);
  });

  test("the page reads the nonce back from the policy", () => {
    const nonce = createNonce();
    const policy = contentSecurityPolicy({
      dev: false,
      framable: false,
      nonce,
      supabaseUrl,
    });
    expect(nonceFromPolicy(policy)).toBe(nonce);
    expect(nonceFromPolicy(null)).toBeUndefined();
    expect(nonceFromPolicy("default-src 'self'")).toBeUndefined();
  });

  test("nonces are fresh and header-safe", () => {
    const first = createNonce();
    expect(first).toMatch(NONCE);
    expect(createNonce()).not.toBe(first);
  });

  test("Stripe's embedded components only on the Pagos pages", () => {
    const plain = directives(
      contentSecurityPolicy({
        dev: false,
        framable: false,
        nonce: "abc123==",
        supabaseUrl,
      })
    );
    expect(plain.get("frame-src")).not.toContain(
      "https://connect-js.stripe.com"
    );
    expect(plain.get("img-src")).not.toContain("https://*.stripe.com");

    const connect = directives(
      contentSecurityPolicy({
        dev: false,
        framable: false,
        nonce: "abc123==",
        stripeConnect: true,
        supabaseUrl,
      })
    );
    for (const name of ["script-src", "frame-src", "connect-src"]) {
      expect(connect.get(name)).toContain("https://connect-js.stripe.com");
      expect(connect.get(name)).toContain("https://js.stripe.com");
    }
    expect(connect.get("img-src")).toContain("https://*.stripe.com");
    expect(connect.get("frame-ancestors")).toEqual(["'self'"]);
  });
});
