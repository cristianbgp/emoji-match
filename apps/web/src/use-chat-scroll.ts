import { useCallback, useLayoutEffect, useRef } from "react";

/** Follow new content only while the reader is already near the latest message. */
export function useChatScroll(revision: unknown) {
  const viewport = useRef<HTMLDivElement>(null);
  const scrollArea = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLElement>(null);
  const followLatest = useRef(true);

  const updateEdges = useCallback(() => {
    const area = scrollArea.current;
    const frame = viewport.current;
    if (!area || !frame) return;
    const top = Math.max(0, area.scrollTop);
    const bottom = Math.max(0, area.scrollHeight - area.clientHeight - top);
    const edges = { fadeTop: String(top > 1), fadeBottom: String(bottom > 1) };
    for (const [key, value] of Object.entries(edges)) {
      if (frame.dataset[key] !== value) frame.dataset[key] = value;
    }
  }, []);

  const reconcile = useCallback(() => {
    const area = scrollArea.current;
    if (area && followLatest.current) area.scrollTop = Math.max(0, area.scrollHeight - area.clientHeight);
    updateEdges();
  }, [updateEdges]);

  useLayoutEffect(reconcile, [revision, reconcile]);
  useLayoutEffect(() => {
    if (typeof ResizeObserver === "undefined" || !scrollArea.current || !content.current) return;
    const observer = new ResizeObserver(reconcile);
    observer.observe(scrollArea.current);
    observer.observe(content.current);
    return () => observer.disconnect();
  }, [reconcile]);

  const onScroll = useCallback(() => {
    const area = scrollArea.current;
    if (!area) return;
    followLatest.current = area.scrollHeight - area.scrollTop - area.clientHeight < 80;
    updateEdges();
  }, [updateEdges]);

  const followEnd = useCallback(() => { followLatest.current = true; }, []);
  return { viewport, scrollArea, content, onScroll, followEnd };
}
