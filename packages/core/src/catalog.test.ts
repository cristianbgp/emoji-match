import { describe, expect, it } from "vitest";
import { getCatalog } from "./catalog.js";

describe("the full base emoji catalog", () => {
  it("keeps broad subject coverage and usable metadata", () => {
    const catalog = getCatalog();
    expect(catalog.length).toBeGreaterThan(1000);
    expect(catalog.find((entry) => entry.emoji === "🍕")).toMatchObject({
      id: "1F355", name: expect.stringMatching(/pizza/i), category: expect.any(String),
    });
    expect(catalog.some((entry) => entry.emoji === "✈️")).toBe(true);
    expect(catalog.every((entry) => entry.name.length > 0)).toBe(true);
    expect(new Set(catalog.map((entry) => entry.id)).size).toBe(catalog.length);
  });

  it("excludes tones and collapses gendered activities and hair variants", () => {
    const symbols = new Set(getCatalog().map((entry) => entry.emoji));
    expect(symbols.has("🧑‍💻")).toBe(true);
    expect(symbols.has("👩‍💻")).toBe(false);
    expect(symbols.has("👨‍💻")).toBe(false);
    expect(symbols.has("🏃")).toBe(true);
    expect(symbols.has("🏃‍♀️")).toBe(false);
    expect(symbols.has("🏃‍♂️")).toBe(false);
    expect(symbols.has("🧑‍🦰")).toBe(false);
    expect(getCatalog().every((entry) => !/[\u{1F3FB}-\u{1F3FF}]/u.test(entry.emoji))).toBe(true);
  });

  it("preserves meaningful joined sequences and complete presentation selectors", () => {
    const catalog = getCatalog();
    expect(catalog.find((entry) => entry.id === "1F3F4-200D-2620-FE0F")?.emoji).toBe("🏴‍☠️");
    expect(catalog.find((entry) => entry.id === "1F9D1-200D-1F4BB")?.emoji).toBe("🧑‍💻");
    expect(catalog.find((entry) => entry.id === "2708")?.emoji).toBe("✈️");
  });

  it.each(["🕵️‍♂️", "🕵️‍♀️", "🏌️‍♂️", "🏌️‍♀️", "⛹️‍♂️", "⛹️‍♀️", "🏋️‍♂️", "🏋️‍♀️"])(
    "excludes the gendered activity %s even when its base uses a different presentation selector", (emoji) => {
      expect(getCatalog().some((entry) => entry.emoji === emoji)).toBe(false);
      for (const base of ["🕵️", "🏌️", "⛹️", "🏋️"]) {
        expect(getCatalog().some((entry) => entry.emoji === base)).toBe(true);
      }
    },
  );
});
