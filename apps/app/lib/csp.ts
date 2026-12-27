// Content-Security-Policy of every page (proxy.ts). Pure, so it is tested.
//
// Scripts: only those carrying this response's nonce, and what they load
// themselves ('strict-dynamic': Next's chunks, Vercel Analytics, Cloudflare
// Turnstile). Next reads the nonce from the request's CSP header and puts it
// on its own <script> tags, which is why every page renders dynamically
// (app/layout.tsx). An injected <script> or inline handler never runs.
//
// The rest names exactly what the app talks to: Supabase (data, auth, brand
// images), Cloudflare R2 (gallery and Editor photos, presigned URLs) and
// Turnstile (its iframe and checks).

const R2 = "https://*.r2.cloudflarestorage.com";
const TURNSTILE = "https://challenges.cloudflare.com";
// Plan checkout and portal: a server action redirects there; listed so a
// form posted before the page's JavaScript loads isn't stopped either.
const STRIPE = ["https://checkout.stripe.com", "https://billing.stripe.com"];
// Stripe's embedded Connect components (Pagos and Ajustes → Pagos only):
// their loader script, their iframes and Stripe's images.
const CONNECT_JS = "https://connect-js.stripe.com";
const STRIPE_JS = "https://js.stripe.com";
const STRIPE_IMAGES = "https://*.stripe.com";

export interface CspOptions {
  /** Next's dev server needs eval (hot reload) and its websocket. */
  readonly dev: boolean;
  /** Other websites may put the page in an iframe (the booking form). */
  readonly framable: boolean;
  /** Fresh for every response: letters, digits, + / = only. */
  readonly nonce: string;
  /** The page shows Stripe's embedded Connect components (Pagos). */
  readonly stripeConnect?: boolean;
  /** NEXT_PUBLIC_SUPABASE_URL. */
  readonly supabaseUrl: string;
}

export const contentSecurityPolicy = ({
  dev,
  framable,
  nonce,
  stripeConnect = false,
  supabaseUrl,
}: CspOptions) => {
  const supabase = new URL(supabaseUrl).host;
  const connect = stripeConnect ? [CONNECT_JS, STRIPE_JS] : [];
  const directives: [string, string[]][] = [
    ["default-src", ["'self'"]],
    [
      "script-src",
      [
        "'self'",
        `'nonce-${nonce}'`,
        "'strict-dynamic'",
        TURNSTILE,
        ...connect,
        ...(dev ? ["'unsafe-eval'"] : []),
      ],
    ],
    ["style-src", ["'self'", "'unsafe-inline'"]],
    [
      "img-src",
      [
        "'self'",
        "blob:",
        "data:",
        `https://${supabase}`,
        R2,
        ...(stripeConnect ? [STRIPE_IMAGES] : []),
      ],
    ],
    ["media-src", ["'self'", "blob:", R2]],
    ["font-src", ["'self'", "data:"]],
    [
      "connect-src",
      [
        "'self'",
        `https://${supabase}`,
        `wss://${supabase}`,
        R2,
        TURNSTILE,
        ...connect,
        ...(dev ? ["ws:"] : []),
      ],
    ],
    ["frame-src", ["'self'", TURNSTILE, ...connect]],
    ["worker-src", ["'self'", "blob:"]],
    ["manifest-src", ["'self'"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'none'"]],
    ["form-action", ["'self'", ...STRIPE]],
    ["frame-ancestors", framable ? ["*"] : ["'self'"]],
  ];

  if (!dev) {
    directives.push(["upgrade-insecure-requests", []]);
  }

  return directives
    .map(([name, values]) => [name, ...values].join(" "))
    .join("; ");
};

const NONCE = /'nonce-([^']+)'/;

/**
 * The nonce in a policy (the request's CSP header, set by proxy.ts), for the
 * few inline scripts the app writes itself (next-themes' theme script).
 */
export const nonceFromPolicy = (policy: string | null) =>
  policy ? (NONCE.exec(policy)?.[1] ?? undefined) : undefined;

/** A random nonce: 128 bits, base64. */
export const createNonce = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
};
