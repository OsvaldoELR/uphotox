import { describe, expect, test } from "vitest";
import { LATEST_NEWS, readVersionInfo, updateNotice } from "@/lib/app-version";

const page = {
  build: "aaa111",
  news: { release: "0.36.0", items: ["Lo de antes"] },
};

describe("readVersionInfo", () => {
  test("keeps the build and cleans the news", () => {
    expect(
      readVersionInfo({
        build: "bbb222",
        news: {
          release: "0.37.0",
          items: ["  Nuevo  ", 3, "", "Otro", "x", "y", "z", "w"],
        },
      })
    ).toEqual({
      build: "bbb222",
      news: { release: "0.37.0", items: ["Nuevo", "Otro", "x", "y", "z"] },
    });
  });

  test("rejects answers that are not a version", () => {
    expect(readVersionInfo(null)).toBeNull();
    expect(readVersionInfo("bbb")).toBeNull();
    expect(readVersionInfo({ build: "" })).toBeNull();
    expect(readVersionInfo({ build: "x".repeat(101) })).toBeNull();
    expect(readVersionInfo({ build: "bbb", news: "nada" })).toEqual({
      build: "bbb",
      news: null,
    });
  });
});

describe("updateNotice", () => {
  test("nothing while the page runs the server's build", () => {
    expect(updateNotice(page, { build: "aaa111", news: null })).toBeNull();
    expect(updateNotice(page, null)).toBeNull();
  });

  test("a newer build with news this page has not seen lists them", () => {
    expect(
      updateNotice(page, {
        build: "bbb222",
        news: { release: "0.37.0", items: ["Importa tu calendario"] },
      })
    ).toEqual({ build: "bbb222", items: ["Importa tu calendario"] });
  });

  test("a newer build with the same news (a fix) says only that it is new", () => {
    expect(updateNotice(page, { build: "bbb222", news: page.news })).toEqual({
      build: "bbb222",
      items: [],
    });
    expect(updateNotice(page, { build: "bbb222", news: null })).toEqual({
      build: "bbb222",
      items: [],
    });
  });

  test("the shipped news are short and present", () => {
    expect(LATEST_NEWS.items.length).toBeGreaterThan(0);
    expect(LATEST_NEWS.items.length).toBeLessThanOrEqual(5);
    for (const item of LATEST_NEWS.items) {
      expect(item.length).toBeLessThanOrEqual(300);
    }
  });
});
