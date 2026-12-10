export type EmojiRendering = "rendered" | "suspect" | "unknown";

export const EMOJI_FONT_FAMILY = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';

export interface GlyphProbe {
  black: Uint8ClampedArray;
  white: Uint8ClampedArray;
  width: number;
}

function hasInk(pixels: Uint8ClampedArray) {
  return pixels.some((value, index) => index % 4 === 3 && value > 0);
}

function hasFixedColors(probe: GlyphProbe) {
  return hasInk(probe.black) && probe.black.length === probe.white.length &&
    probe.black.every((value, index) => value === probe.white[index]);
}

/** A heuristic, not a glyph-coverage guarantee. Monochrome emoji can be flagged too. */
export function classifyEmojiRendering(target: GlyphProbe, reference: GlyphProbe): EmojiRendering {
  // Calibrate against a widely supported color emoji. A blocked canvas or a
  // monochrome-only environment cannot establish whether the target is missing.
  if (!hasFixedColors(reference) || reference.width <= 0) return "unknown";
  if (!hasInk(target.black) || target.width <= 0) return "suspect";
  // Missing glyphs inherit the paint color. Native color emoji keep their colors.
  if (!hasFixedColors(target)) return "suspect";
  // Unsupported joined/flag sequences can render as separate colored glyphs.
  if (target.width > reference.width * 1.5) return "suspect";
  return "rendered";
}

const results = new Map<string, Promise<EmojiRendering>>();

/** Uses only local canvas pixels; no text or font information is transmitted. */
export function detectEmojiRendering(emoji: string): Promise<EmojiRendering> {
  if (typeof document === "undefined") return Promise.resolve("unknown");
  const cached = results.get(emoji);
  if (cached) return cached;
  const result = inspect(emoji);
  results.set(emoji, result);
  return result;
}

async function inspect(emoji: string): Promise<EmojiRendering> {
  try {
    await document.fonts?.ready;
    const canvas = document.createElement("canvas");
    canvas.width = 192;
    canvas.height = 64;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return "unknown";
    context.font = `32px ${EMOJI_FONT_FAMILY}`;
    context.textBaseline = "top";

    function render(text: string): GlyphProbe {
      const read = (color: string) => {
        context!.clearRect(0, 0, canvas.width, canvas.height);
        context!.fillStyle = color;
        context!.fillText(text, 8, 8);
        return context!.getImageData(0, 0, canvas.width, canvas.height).data;
      };
      return { black: read("#000000"), white: read("#ffffff"), width: context!.measureText(text).width };
    }

    return classifyEmojiRendering(render(emoji), render("😀"));
  } catch {
    // Privacy settings and unavailable canvas/font APIs must not break matching
    // or turn an inconclusive check into a definitive missing-glyph warning.
    return "unknown";
  }
}
