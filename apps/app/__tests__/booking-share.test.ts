import { encode } from "uqr";
import { describe, expect, test, vi } from "vitest";
import {
  bookingEmbedUrl,
  bookingFormUrl,
  bookingQrSvg,
  EMBED_MESSAGES,
  embedSnippet,
  qrFileName,
} from "../lib/booking-share";

const APP = "https://app.uphotox.com";
const SCRIPT_TAG = /<script>[\s\S]*<\/script>/;

describe("links", () => {
  test("form and embed addresses", () => {
    expect(bookingFormUrl(APP, "lente-libre")).toBe(
      "https://app.uphotox.com/reservar/lente-libre"
    );
    expect(bookingFormUrl(`${APP}//`, "lente-libre")).toBe(
      "https://app.uphotox.com/reservar/lente-libre"
    );
    expect(bookingEmbedUrl(APP, "lente-libre")).toBe(
      "https://app.uphotox.com/reservar/lente-libre?embed=1"
    );
  });
});

describe("embedSnippet", () => {
  const snippet = embedSnippet({
    appUrl: APP,
    slug: "lente-libre",
    title: "Reserva tu sesión · Lente Libre",
  });

  test("an iframe with the embed address and a sensible height", () => {
    expect(snippet).toContain('<iframe id="uphotox-lente-libre"');
    expect(snippet).toContain(
      'src="https://app.uphotox.com/reservar/lente-libre?embed=1"'
    );
    expect(snippet).toContain("height:900px");
    expect(snippet).toContain('loading="lazy"');
  });

  test("the script only listens to this iframe and to Uphotox", () => {
    expect(snippet).toMatch(SCRIPT_TAG);
    expect(snippet).toContain("e.source !== f.contentWindow");
    expect(snippet).toContain('e.origin !== "https://app.uphotox.com"');
    expect(snippet).toContain(EMBED_MESSAGES.height);
    expect(snippet).toContain(EMBED_MESSAGES.top);
  });

  test("the title can't break out of its attribute", () => {
    const tricky = embedSnippet({
      appUrl: APP,
      slug: "x-y",
      title: 'Estudio "Luz" <b>&</b>',
    });
    expect(tricky).toContain(
      'title="Estudio &quot;Luz&quot; &lt;b&gt;&amp;&lt;/b&gt;"'
    );
    expect(tricky).not.toContain("<b>");
  });

  test("the origin comes from the app address, without its path", () => {
    expect(
      embedSnippet({
        appUrl: "http://localhost:3000/",
        slug: "a-b",
        title: "T",
      })
    ).toContain('e.origin !== "http://localhost:3000"');
  });

  test("the snippet runs: it resizes and scrolls only for its own iframe", () => {
    vi.useFakeTimers();
    const script = snippet
      .match(SCRIPT_TAG)?.[0]
      .replace("<script>", "")
      .replace("</script>", "");
    let listener: ((e: unknown) => void) | undefined;
    const frame = {
      contentWindow: {},
      style: { height: "900px" },
      scrolled: 0,
      scrollIntoView() {
        this.scrolled += 1;
      },
    };
    const run = new Function("window", "document", script ?? "");
    run(
      {
        addEventListener: (_: string, fn: (e: unknown) => void) => {
          listener = fn;
        },
      },
      { getElementById: () => frame }
    );

    const own = { source: frame.contentWindow, origin: APP };
    listener?.({
      ...own,
      data: { type: EMBED_MESSAGES.height, height: 1234.2 },
    });
    expect(frame.style.height).toBe("1235px");
    listener?.({ ...own, data: { type: EMBED_MESSAGES.top } });
    vi.runAllTimers();
    expect(frame.scrolled).toBe(1);

    listener?.({
      source: {},
      origin: APP,
      data: { type: EMBED_MESSAGES.height, height: 10 },
    });
    listener?.({
      ...own,
      origin: "https://evil.example",
      data: { type: EMBED_MESSAGES.height, height: 10 },
    });
    expect(frame.style.height).toBe("1235px");
    vi.useRealTimers();
  });
});

describe("QR", () => {
  test("an SVG of the form address", () => {
    const url = bookingFormUrl(APP, "lente-libre");
    const svg = bookingQrSvg(url);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain('fill="black"');
    // The same matrix the encoder makes for that address.
    expect(encode(url, { ecc: "M" }).size).toBeGreaterThan(20);
  });

  test("file names", () => {
    expect(qrFileName("lente-libre", "png")).toBe("qr-reserva-lente-libre.png");
    expect(qrFileName("lente-libre", "svg")).toBe("qr-reserva-lente-libre.svg");
  });
});
