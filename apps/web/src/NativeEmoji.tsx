import { TriangleAlert } from "lucide-react";
import { useEmojiRendering } from "./use-emoji-rendering";

/** Names remain available when the local font cannot draw the emoji reliably. */
export function NativeEmoji({ emoji, name, decorative = true }: { emoji: string; name: string; decorative?: boolean }) {
  const rendering = useEmojiRendering(emoji);
  const warning = rendering === "suspect";
  const label = warning ? `${name} — may not display correctly on this device` : name;
  return <span className="native-emoji" aria-hidden={decorative || undefined}
    role={decorative ? undefined : "img"} aria-label={decorative ? undefined : label} title={warning ? label : undefined}>
    {warning ? <TriangleAlert className="emoji-fallback-icon" aria-hidden="true" /> : emoji}
  </span>;
}
