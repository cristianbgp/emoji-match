// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { useChatScroll } from "./use-chat-scroll";

let notifyResize: () => void;
const disconnect = vi.fn();
beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class {
    constructor(callback: () => void) { notifyResize = callback; }
    observe() {}
    disconnect = disconnect;
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

function Harness({ revision = 0 }: { revision?: number }) {
  const scroll = useChatScroll(revision);
  return <div ref={scroll.viewport} data-testid="viewport">
    <div ref={scroll.scrollArea} data-testid="scroll" onScroll={scroll.onScroll}>
      <section ref={scroll.content}>Messages</section>
    </div>
  </div>;
}

function setup(height = 900, viewportHeight = 300) {
  const view = render(<Harness />);
  const area = view.getByTestId("scroll");
  const frame = view.getByTestId("viewport");
  const metrics = { height, viewportHeight };
  Object.defineProperties(area, {
    scrollHeight: { configurable: true, get: () => metrics.height },
    clientHeight: { configurable: true, get: () => metrics.viewportHeight },
  });
  act(() => notifyResize());
  return { ...view, area, frame, metrics };
}

describe("the message viewport", () => {
  it("keeps the latest reaction visible after content or viewport size changes", () => {
    const { area, frame, metrics } = setup();
    expect(area.scrollTop).toBe(600);
    expect(frame.dataset.fadeTop).toBe("true");
    expect(frame.dataset.fadeBottom).toBe("false");
    metrics.height = 1100;
    metrics.viewportHeight = 240;
    act(() => notifyResize());
    expect(area.scrollTop).toBe(860);
    expect(frame.dataset.fadeBottom).toBe("false");
  });

  it("preserves the reader's position and fades only edges with hidden messages", () => {
    const { area, frame, metrics, rerender } = setup();
    area.scrollTop = 120;
    fireEvent.scroll(area);
    metrics.height = 1200;
    rerender(<Harness revision={1} />);
    act(() => notifyResize());
    expect(area.scrollTop).toBe(120);
    expect(frame.dataset.fadeTop).toBe("true");
    expect(frame.dataset.fadeBottom).toBe("true");
    area.scrollTop = 0;
    fireEvent.scroll(area);
    expect(frame.dataset.fadeTop).toBe("false");
    expect(frame.dataset.fadeBottom).toBe("true");
  });

  it("does not fade content that fits and cleans up its size observer", () => {
    const { area, frame, unmount } = setup(150, 300);
    expect(area.scrollTop).toBe(0);
    expect(frame.dataset.fadeTop).toBe("false");
    expect(frame.dataset.fadeBottom).toBe("false");
    unmount();
    expect(disconnect).toHaveBeenCalledOnce();
  });
});
