import { useRef, useState } from "react";
import { ArrowUp, SquarePen } from "lucide-react";
import { LazyMotion, MotionConfig, m, useReducedMotion } from "motion/react";
import { useGetMatcherStatus, useMatchEmoji } from "./api/generated";
import { Field, FieldGroup, FieldLabel } from "./components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from "./components/ui/input-group";
import { ChatMessage } from "./ChatMessage";
import type { ConversationMessage } from "./ChatMessage";
import { fade, press, settle } from "./motion";
import { Button } from "./components/ui/button";
import { useChatScroll } from "./use-chat-scroll";

const MotionSendButton = m.create(InputGroupButton);
const loadMotionFeatures = () => import("./motion-features").then((module) => module.default);

export function App() {
  return <LazyMotion features={loadMotionFeatures} strict>
    <MotionConfig reducedMotion="user" transition={settle}><Conversation /></MotionConfig>
  </LazyMotion>;
}

function Conversation() {
  const reduce = useReducedMotion();
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const status = useGetMatcherStatus();
  const match = useMatchEmoji({ mutation: { onSuccess: () => { void status.refetch(); } } });
  const composer = useRef<HTMLTextAreaElement>(null);
  const chatScroll = useChatScroll(messages);
  const configured = Boolean(status.data?.configured);
  const canSend = configured && Boolean(draft.trim());
  const matching = messages.some((message) => message.state === "pending");

  async function reactToMessage(id: string, text: string) {
    setMessages((current) => current.map((message) => message.id === id ? { id, text, state: "pending" } : message));
    try {
      const result = await match.mutateAsync({ data: { message: text } });
      setMessages((current) => current.map((message) => message.id === id ? { id, text, state: "resolved", result } : message));
    } catch (error) {
      const description = error instanceof Error ? error.message : "Couldn't choose an emoji. Try again.";
      setMessages((current) => current.map((message) => message.id === id ? { id, text, state: "error", error: description } : message));
    }
  }

  function sendMessage() {
    const text = draft.trim();
    if (!configured || !text) return;
    const id = crypto.randomUUID();
    chatScroll.followEnd();
    setMessages((current) => [...current, { id, text, state: "pending" }]);
    setDraft("");
    composer.current?.focus({ preventScroll: true });
    void reactToMessage(id, text);
  }

  function startConversation() {
    setMessages([]);
    setDraft("");
    chatScroll.followEnd();
    composer.current?.focus({ preventScroll: true });
  }

  function tryPrompt(text: string) {
    setDraft(text);
    composer.current?.focus({ preventScroll: true });
  }

  return <div className="app-stage"><main className="chat-app">
    <header className="chat-header">
      <div className="chat-brand">
        <div className="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 64 64" focusable="false"><use href="/brand/mark.svg#mark" /></svg>
        </div>
        <h1>Emoji Match</h1>
      </div>
      <Button variant="ghost" className="new-chat-button" onClick={startConversation}
        disabled={messages.length === 0 && !draft} aria-label="New chat">
        <SquarePen aria-hidden="true" /><span>New chat</span>
      </Button>
    </header>

    <div ref={chatScroll.viewport} className="conversation-viewport">
    <div ref={chatScroll.scrollArea} className="conversation-scroll" onScroll={chatScroll.onScroll}>
      <section ref={chatScroll.content} className="conversation" data-has-messages={messages.length > 0} role="log" aria-label="Messages" aria-live="polite" aria-relevant="additions text">
        {messages.length === 0 ? <div className="chat-empty">
          <div className="empty-copy">
            <h2>What’s on your mind?</h2>
            <p>Send a message. Find the emoji that fits.</p>
            <div className="prompt-suggestions" aria-label="Message ideas">
              {["Coffee before anything else.", "Somewhere by the sea.", "A small win today."].map((prompt) =>
                <Button key={prompt} variant="outline" className="prompt-button" onClick={() => tryPrompt(prompt)}>{prompt}</Button>)}
            </div>
            <p className="empty-guidance">Click an emoji to explore the match.</p>
          </div>
        </div> :
          messages.map((message) => <ChatMessage key={message.id} message={message}
            onRetry={() => void reactToMessage(message.id, message.text)} />)}
      </section>
    </div>
    </div>

    <footer className="chat-footer">
      {status.isError && <p className="service-note" role="alert">Can’t connect to the matching service. <button className="text-action" onClick={() => void status.refetch()}>Try again</button></p>}
      {status.data && !configured && <details className="setup-details">
        <summary>Connect OpenAI</summary>
        <p>Add your API key to <code>apps/api/.env</code>, then restart the API. Your key stays on the server.</p>
      </details>}
      {configured && !status.data?.indexReady && <p className="service-note">Your first message sets up the catalog using API credits.</p>}
      <form onSubmit={(event) => { event.preventDefault(); sendMessage(); }}>
        <FieldGroup><Field>
          <FieldLabel htmlFor="message" className="sr-only">Message</FieldLabel>
          <InputGroup className="chat-composer" data-matching={matching}>
            <span className="composer-beam" aria-hidden="true" />
            <InputGroupTextarea ref={composer} id="message" name="message" rows={1} className="chat-input"
              placeholder="Write a message…" value={draft} maxLength={2000} aria-describedby="message-help"
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                const composing = event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229 || event.nativeEvent.which === 229;
                if (event.key === "Enter" && !event.shiftKey && !composing) {
                  event.preventDefault();
                  sendMessage();
                }
              }} />
            <InputGroupAddon align="inline-end">
              <MotionSendButton type="submit" size="icon-sm" variant="default" className="send-button"
                disabled={!canSend} aria-label="Send message" whileTap={reduce || !canSend ? undefined : { scale: .96 }} transition={press}>
                <m.span className="send-icon" initial={false}
                  animate={{ opacity: canSend ? 1 : .55 }} transition={fade}><ArrowUp /></m.span>
              </MotionSendButton>
            </InputGroupAddon>
          </InputGroup>
        </Field></FieldGroup>
      </form>
      <p id="message-help" className="sr-only">Enter to send. Shift+Enter for a new line. Up to 2,000 characters.</p>
    </footer>
  </main></div>;
}
