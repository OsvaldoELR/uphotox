import { authMiddleware } from "@repo/auth/proxy";
import { noseconeOptions, securityMiddleware } from "@repo/security/proxy";
import { type NextProxy, type NextRequest, NextResponse } from "next/server";
import { env } from "@/env";
import { contentSecurityPolicy, createNonce } from "@/lib/csp";

const securityHeaders = securityMiddleware(noseconeOptions);

// /g/<token> is the client's selection gallery: no account, the token is
// the credential (checked by the page and its actions). /reservar/<slug> is
// a studio's public booking form. /baja/<token> (and its one-click
// /api/baja/<token>) lets a client stop getting campaigns. The Editor service
// on Cloudflare calls /api/editor/callback with its own token, and Vercel's
// daily jobs (/api/cron) bring CRON_SECRET. Stripe signs its events to
// /api/stripe/webhook. /api/agenda/<token>.ics is a member's private
// calendar link, read by Google Calendar, Apple or Outlook (the token is the
// credential).
const auth = authMiddleware({
  publicRoutes: [
    "/auth",
    "/.well-known",
    "/g",
    // The client's final photos (/e/<token>), to see and download.
    "/e",
    // A payment the studio asks for (/pagar/<token>), paid on Stripe's page.
    "/pagar",
    "/reservar",
    // Clicks on the platform announcements in those pages (counted, then
    // redirected to the announcement's own link).
    "/a",
    "/baja",
    "/api/baja",
    // Uphotox's onboarding tips: the button (counted, then to the app) and
    // «No quiero más consejos» (the token in the link is the key).
    "/consejos",
    "/api/editor/callback",
    // What a ZIP of a delivery holds, asked by services/entregas (Bearer).
    "/api/entregas/zip",
    "/api/cron",
    "/api/stripe/webhook",
    // Payments on the studios' own Stripe accounts (Connect), signed too.
    "/api/stripe/connect-webhook",
    "/api/agenda",
    // Which build is live, asked by open pages (components/update-notice).
    "/api/version",
    // Uphotox's public website (landing and legal pages).
    "/inicio",
    "/terminos",
    "/privacidad",
    // The help center (the user manual), public for clients-to-be and SEO.
    "/ayuda",
  ],
});

// uphotox.com is the public website: «/» shows the landing (/inicio), the
// legal pages stay, and anything else (sign-in, the app) goes to the app's
// own domain, where its session cookies live.
const SITE_HOSTS = new Set(["uphotox.com", "www.uphotox.com"]);
const SITE_PATHS = ["/inicio", "/terminos", "/privacidad", "/ayuda"];
const APP_ORIGIN = "https://app.uphotox.com";

const sitePage = (pathname: string) =>
  SITE_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  );

/** The response for the website's domain, or null on the app's. */
const websiteResponse = (request: NextRequest) => {
  const { pathname, search } = request.nextUrl;
  // The host the visitor asked for (nextUrl may carry the server's own).
  const hostname = (request.headers.get("host") ?? "").split(":")[0] ?? "";

  if (!SITE_HOSTS.has(hostname)) {
    return null;
  }

  if (hostname.startsWith("www.")) {
    return NextResponse.redirect(
      `https://uphotox.com${pathname}${search}`,
      308
    );
  }

  // The request's headers go along: they carry the CSP nonce for the page.
  if (pathname === "/") {
    return NextResponse.rewrite(new URL(`/inicio${search}`, request.url), {
      request: { headers: request.headers },
    });
  }

  return sitePage(pathname)
    ? NextResponse.next({ request: { headers: request.headers } })
    : NextResponse.redirect(`${APP_ORIGIN}${pathname}${search}`, 307);
};

// The booking form embeds Cloudflare Turnstile (script and iframe from
// challenges.cloudflare.com), which "require-corp" would block. And studios
// put the form inside their own websites (an iframe, see lib/booking-share),
// which "X-Frame-Options: SAMEORIGIN" would block: it only creates bookings
// and asks for no session, so being framed is harmless.
const isBookingPage = (pathname: string) =>
  pathname === "/reservar" || pathname.startsWith("/reservar/");

// Pagos shows Stripe's embedded Connect components: iframes from Stripe
// ("require-corp" would block them) whose sign-in to Stripe opens a popup
// that needs the opener ("same-origin" breaks it). Only these pages.
const isStripeConnectPage = (pathname: string) =>
  pathname === "/pagos" ||
  pathname.startsWith("/pagos/") ||
  pathname === "/ajustes/pagos";

// Browser features no page uses, switched off for the page and anything it
// embeds.
const PERMISSIONS_POLICY =
  "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), browsing-topics=()";

// Refresh the Supabase session (and guard routes), then add security headers
// to whatever response auth decided on.
const proxy: NextProxy = async (request: NextRequest) => {
  const booking = isBookingPage(request.nextUrl.pathname);
  const stripeConnect = isStripeConnectPage(request.nextUrl.pathname);
  const csp = contentSecurityPolicy({
    dev: process.env.NODE_ENV === "development",
    framable: booking,
    nonce: createNonce(),
    stripeConnect,
    supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL,
  });
  // On the request too: Next takes the nonce from there for its scripts
  // (the session refresh passes the request's headers on to the page).
  request.headers.set("content-security-policy", csp);

  const response = websiteResponse(request) ?? (await auth(request));
  const { headers } = await securityHeaders();
  const skip = new Set(["x-middleware-next"]);

  response.headers.set("content-security-policy", csp);
  response.headers.set("permissions-policy", PERMISSIONS_POLICY);

  if (booking) {
    skip.add("cross-origin-embedder-policy");
    skip.add("x-frame-options");
  }

  if (stripeConnect) {
    skip.add("cross-origin-embedder-policy");
    skip.add("cross-origin-opener-policy");
  }

  for (const [key, value] of headers) {
    if (!(skip.has(key) || response.headers.has(key))) {
      response.headers.set(key, value);
    }
  }

  return response;
};

export default proxy;

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|mp4|webm|vtt)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
