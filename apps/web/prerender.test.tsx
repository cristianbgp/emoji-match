import { expect, it, vi } from "vitest";
import { renderApp } from "./prerender";

it("renders the real branded empty chat without making API requests", () => {
  const fetch = vi.fn(() => { throw new Error("Prerender must not make API calls"); });
  vi.stubGlobal("fetch", fetch);
  try {
    const html = renderApp();
    expect(html).toContain("Emoji Match");
    expect(html).toContain("What’s on your mind?");
    expect(html).toContain("Send a message. Find the emoji that fits.");
    expect(html).toContain("/brand/mark.svg#mark");
    expect(html).toContain("textarea");
    expect(fetch).not.toHaveBeenCalled();
  } finally { vi.unstubAllGlobals(); }
});
