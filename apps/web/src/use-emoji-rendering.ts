import { useEffect, useState } from "react";
import { detectEmojiRendering } from "./emoji-rendering";
import type { EmojiRendering } from "./emoji-rendering";

export function useEmojiRendering(emoji: string | null): EmojiRendering {
  const [result, setResult] = useState<{ emoji: string; rendering: EmojiRendering } | null>(null);
  useEffect(() => {
    if (!emoji) return;
    let active = true;
    void detectEmojiRendering(emoji).then((rendering) => {
      if (active) setResult({ emoji, rendering });
    });
    return () => { active = false; };
  }, [emoji]);
  return result?.emoji === emoji ? result.rendering : "unknown";
}
