import { RotateCcw, TriangleAlert } from "lucide-react";
import { m } from "motion/react";
import type { MatchResult } from "./api/generated";
import { DecisionReaction } from "./DecisionReaction";
import { fade } from "./motion";
import { useEmojiRendering } from "./use-emoji-rendering";

export type ConversationMessage =
  | { id: string; text: string; state: "pending" }
  | { id: string; text: string; state: "resolved"; result: MatchResult }
  | { id: string; text: string; state: "error"; error: string };

export function ChatMessage({ message, onRetry }: { message: ConversationMessage; onRetry: () => void }) {
  const result = message.state === "resolved" ? message.result : null;
  const rendering = useEmojiRendering(result?.emoji ?? null);
  const warningId = `emoji-display-${message.id}`;
  return <m.article className="chat-message" aria-label="Your message"
    initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={fade}>
    <div className="message-body">
      <p className="message-bubble">{message.text}</p>
      {message.state !== "error" && <div className="message-reaction">
        <DecisionReaction result={result} rendering={rendering} warningId={warningId} />
      </div>}
    </div>
    {result?.emoji && rendering === "suspect" && <p id={warningId} className="message-display-warning" role="status">
      <TriangleAlert aria-hidden="true" /><span><span className="warning-emoji-name">{result.name}</span> may not display correctly on this device.</span>
    </p>}
    {message.state === "error" && <m.div className="message-error" role="alert"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={fade}>
      <span>{message.error}</span>
      <button type="button" className="retry-button" onClick={onRetry} aria-label="Retry reaction"><RotateCcw aria-hidden="true" />Retry</button>
    </m.div>}
  </m.article>;
}
