import { describe, expect, it } from "vitest";
import { classifyEmojiRendering } from "./emoji-rendering";
import type { GlyphProbe } from "./emoji-rendering";

const color: GlyphProbe = {
  black: new Uint8ClampedArray([240, 180, 30, 255]),
  white: new Uint8ClampedArray([240, 180, 30, 255]), width: 32,
};
const missing: GlyphProbe = {
  black: new Uint8ClampedArray([0, 0, 0, 255]),
  white: new Uint8ClampedArray([255, 255, 255, 255]), width: 32,
};

describe("local emoji rendering checks", () => {
  it("accepts visible native color glyphs", () => {
    expect(classifyEmojiRendering(color, color)).toBe("rendered");
  });
  it("flags paint-colored missing-glyph placeholders on a color-emoji platform", () => {
    expect(classifyEmojiRendering(missing, color)).toBe("suspect");
  });
  it("flags invisible glyphs", () => {
    const empty = new Uint8ClampedArray(4);
    expect(classifyEmojiRendering({ black: empty, white: empty, width: 0 }, color)).toBe("suspect");
  });
  it("flags sequences rendered as multiple full-width glyphs", () => {
    expect(classifyEmojiRendering({ ...color, width: 64 }, color)).toBe("suspect");
  });
  it("stays inconclusive when the reference is monochrome or canvas returns no ink", () => {
    expect(classifyEmojiRendering(missing, missing)).toBe("unknown");
    const empty = new Uint8ClampedArray(4);
    expect(classifyEmojiRendering(color, { black: empty, white: empty, width: 32 })).toBe("unknown");
  });
});
