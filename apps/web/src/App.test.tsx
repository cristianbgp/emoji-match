// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { App } from "./App";
import * as emojiRendering from "./emoji-rendering";

function decision(message: string, emoji = "🍕", name = "pizza") {
  return {
    message, status: "matched", emoji, name, id: emoji, confidence: 0.72,
    candidates: [
      { emoji, name, id: emoji, keywords: ["food"], category: "food & drink", probability: 0.8, similarity: 0.75 },
      { emoji: "🍽️", name: "plate", id: "plate", keywords: ["meal"], category: "food & drink", probability: 0.1, similarity: 0.5 },
    ], elapsedMs: 125,
  };
}
function setup(options: { configured?: boolean; indexReady?: boolean; match?: (message: string) => Promise<Response> } = {}) {
  const transport = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input) === "/api/status") return Response.json({
      configured: options.configured ?? true, catalogSize: 1783, indexReady: options.indexReady ?? true,
      embeddingModel: "text-embedding-3-small", decisionModel: "gpt-6-luna",
    });
    if (String(input) === "/api/match") {
      const { message } = JSON.parse(String(init?.body));
      return options.match ? options.match(message) : Response.json(decision(message));
    }
    throw new Error("Unexpected API request");
  });
  vi.stubGlobal("fetch", transport);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(<QueryClientProvider client={client}><App /></QueryClientProvider>);
  return { user: userEvent.setup(), transport };
}
async function send(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.type(screen.getByRole("textbox", { name: "Message" }), text);
  const button = screen.getByRole("button", { name: "Send message" });
  await waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false));
  await user.click(button);
}
beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("the emoji conversation", () => {
  it("keeps routine guidance in the empty state and restores it for a new chat", async () => {
    const { user } = setup();
    const guidance = "Click an emoji to explore the match.";
    expect(screen.getByText(guidance)).toBeTruthy();
    await send(user, "Coffee before anything else.");
    await screen.findByRole("button", { name: "View pizza decision" });
    expect(screen.queryByText(guidance)).toBeNull();
    const input = screen.getByRole("textbox", { name: "Message" });
    const help = document.getElementById(input.getAttribute("aria-describedby")!);
    expect(help?.textContent).toContain("Shift+Enter for a new line");
    expect(help?.textContent).toContain("2,000 characters");
    await user.click(screen.getByRole("button", { name: "New chat" }));
    expect(screen.getByText(guidance)).toBeTruthy();
  });

  it("keeps the first-use credit notice visible when routine guidance disappears", async () => {
    const { user } = setup({ indexReady: false });
    const notice = "Your first message sets up the catalog using API credits.";
    await screen.findByText(notice);
    await send(user, "Coffee before anything else.");
    await screen.findByRole("button", { name: "View pizza decision" });
    expect(screen.getByText(notice)).toBeTruthy();
    expect(screen.queryByText("Click an emoji to explore the match.")).toBeNull();
  });

  it("replaces a likely unsupported emoji with a warning and keeps its name and decision accessible", async () => {
    vi.spyOn(emojiRendering, "detectEmojiRendering").mockImplementation(async (emoji) => emoji === "🛙" ? "suspect" : "rendered");
    const { user, transport } = setup({ match: async (message) => Response.json(decision(message, "🛙", "lighthouse")) });
    await send(user, "Somewhere by the sea.");
    const warning = await screen.findByRole("status");
    await waitFor(() => expect(warning.textContent).toContain("may not display correctly"));
    expect(warning.textContent).toContain("lighthouse");
    const reaction = screen.getByRole("button", { name: "View lighthouse decision" });
    expect(reaction.textContent).not.toContain("🛙");
    expect(reaction.getAttribute("aria-describedby")).toBe(warning.id);
    await user.click(reaction);
    await screen.findByText(/Your device may not support this emoji/);
    expect(screen.getByText("Decision details")).toBeTruthy();
    await user.click(screen.getByText("All candidates"));
    expect(await screen.findByRole("img", { name: /lighthouse.*may not display correctly/ })).toBeTruthy();
    expect(transport.mock.calls.filter(([path]) => String(path) === "/api/match")).toHaveLength(1);
  });

  it.each(["rendered", "unknown"] as const)("does not warn when emoji rendering is %s", async (rendering) => {
    vi.spyOn(emojiRendering, "detectEmojiRendering").mockResolvedValue(rendering);
    const { user } = setup();
    await send(user, "Pizza for dinner");
    const reaction = await screen.findByRole("button", { name: "View pizza decision" });
    expect(reaction.textContent).toContain("🍕");
    expect(screen.queryByText(/may not display correctly/)).toBeNull();
  });

  it("uses a suggested message as a draft without submitting it", async () => {
    const { user, transport } = setup();
    await user.click(screen.getByRole("button", { name: "Coffee before anything else." }));
    const input = screen.getByRole("textbox", { name: "Message" });
    expect((input as HTMLTextAreaElement).value).toBe("Coffee before anything else.");
    expect(document.activeElement).toBe(input);
    expect(transport.mock.calls.filter(([path]) => String(path) === "/api/match")).toHaveLength(0);
  });

  it("starts a fresh chat and ignores a result from the cleared conversation", async () => {
    let finish!: (response: Response) => void;
    const delayed = new Promise<Response>((resolve) => { finish = resolve; });
    const { user } = setup({ match: async () => delayed });
    await send(user, "pizza for dinner");
    await user.type(screen.getByRole("textbox", { name: "Message" }), "Another thought");
    await user.click(screen.getByRole("button", { name: "New chat" }));
    expect(screen.getByText("What’s on your mind?")).toBeTruthy();
    expect((screen.getByRole("textbox", { name: "Message" }) as HTMLTextAreaElement).value).toBe("");
    await act(async () => { finish(Response.json(decision("pizza for dinner"))); await delayed; });
    expect(screen.queryByText("pizza for dinner")).toBeNull();
    expect(screen.queryByRole("button", { name: /view pizza decision/i })).toBeNull();
  });

  it("adds a bubble immediately, clears the composer, and attaches the returned reaction", async () => {
    let finish!: (response: Response) => void;
    const delayed = new Promise<Response>((resolve) => { finish = resolve; });
    const { user, transport } = setup({ match: async () => delayed });
    await send(user, "pizza for dinner");
    expect(screen.getByText("pizza for dinner")).toBeTruthy();
    expect((screen.getByRole("textbox", { name: "Message" }) as HTMLTextAreaElement).value).toBe("");
    expect(screen.getByRole("status", { name: "Choosing an emoji" })).toBeTruthy();
    const pill = screen.getByRole("status", { name: "Choosing an emoji" }).closest("button");
    expect(pill).not.toBeNull();
    await act(async () => { finish(Response.json(decision("pizza for dinner"))); await delayed; });
    const reaction = await screen.findByRole("button", { name: /view pizza decision/i });
    expect(reaction).toBe(pill);
    await waitFor(() => expect((reaction.querySelector(".reaction-glyph") as HTMLElement).style.transform).toContain("scale(1)"));
    expect(screen.queryByRole("status", { name: "Choosing an emoji" })).toBeNull();
    expect(transport.mock.calls.filter(([input]) => String(input) === "/api/match")).toHaveLength(1);
  });

  it("opens the decision from the emoji and dismisses it with Escape", async () => {
    const { user, transport } = setup();
    await send(user, "pizza for dinner");
    const reaction = await screen.findByRole("button", { name: /view pizza decision/i });
    await user.click(reaction);
    await screen.findByText("Decision details");
    const scores = within(screen.getByLabelText("Decision scores"));
    expect(scores.getByText("Option probability")).toBeTruthy();
    expect(scores.getByText("80.0%")).toBeTruthy();
    expect(within(screen.getByRole("list", { name: "Other candidates" })).getByText("plate")).toBeTruthy();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByText("Decision details")).toBeNull());
    expect(document.activeElement).toBe(reaction);
    expect(transport.mock.calls.filter(([path]) => String(path) === "/api/match")).toHaveLength(1);
  });

  it("keeps concurrent responses attached to the correct messages when they arrive out of order", async () => {
    const pending = new Map<string, (response: Response) => void>();
    const { user } = setup({ match: async (message) => new Promise<Response>((resolve) => pending.set(message, resolve)) });
    await send(user, "pizza tonight");
    await send(user, "coffee tomorrow");
    await act(async () => { pending.get("coffee tomorrow")!(Response.json(decision("coffee tomorrow", "☕", "coffee"))); });
    const coffee = screen.getByText("coffee tomorrow").closest("article")!;
    expect(await within(coffee).findByRole("button", { name: /view coffee decision/i })).toBeTruthy();
    const pizza = screen.getByText("pizza tonight").closest("article")!;
    expect(within(pizza).getByRole("status", { name: "Choosing an emoji" })).toBeTruthy();
    await act(async () => { pending.get("pizza tonight")!(Response.json(decision("pizza tonight"))); });
    expect(await within(pizza).findByRole("button", { name: /view pizza decision/i })).toBeTruthy();
    expect(within(coffee).queryByRole("button", { name: /view pizza decision/i })).toBeNull();
  });

  it("can reopen a decision during its exit without leaving duplicate popovers", async () => {
    const { user, transport } = setup();
    await send(user, "pizza tonight");
    const reaction = await screen.findByRole("button", { name: /view pizza decision/i });
    await user.click(reaction);
    await screen.findByText("Decision details");
    await user.keyboard("{Escape}");
    await user.click(reaction);
    await waitFor(() => expect(screen.getAllByText("Decision details")).toHaveLength(1));
    expect(reaction.getAttribute("aria-expanded")).toBe("true");
    await user.click(screen.getByRole("button", { name: "Close decision" }));
    await waitFor(() => expect(screen.queryByText("Decision details")).toBeNull());
    expect(document.activeElement).toBe(reaction);
    expect(transport.mock.calls.filter(([path]) => String(path) === "/api/match")).toHaveLength(1);
  });

  it("keeps a failed bubble and retries it without losing a new draft or duplicating the message", async () => {
    let attempts = 0;
    const { user } = setup({ match: async (message) => ++attempts === 1
      ? Response.json({ error: "Please try again.", code: "service_error" }, { status: 502 })
      : Response.json(decision(message)) });
    await send(user, "pizza for dinner");
    const retry = await screen.findByRole("button", { name: "Retry reaction" });
    await user.type(screen.getByRole("textbox", { name: "Message" }), "A new draft");
    await user.click(retry);
    await screen.findByRole("button", { name: /view pizza decision/i });
    expect(screen.getAllByText("pizza for dinner")).toHaveLength(1);
    expect((screen.getByRole("textbox", { name: "Message" }) as HTMLTextAreaElement).value).toBe("A new draft");
  });

  it("keeps no-match honest and inspectable without fabricating an emoji", async () => {
    const { user } = setup({ match: async (message) => Response.json({ ...decision(message), status: "no_match", emoji: null, name: null, id: null }) });
    await send(user, "An ambiguous thought");
    await user.click(await screen.findByRole("button", { name: /view no clear match decision/i }));
    await screen.findByText("No clear match");
    expect(screen.getByText("Decision details")).toBeTruthy();
  });

  it("does not send API requests without configuration", async () => {
    const { user, transport } = setup({ configured: false });
    await screen.findByText("Connect OpenAI");
    await user.type(screen.getByRole("textbox", { name: "Message" }), "pizza");
    expect((screen.getByRole("button", { name: "Send message" }) as HTMLButtonElement).disabled).toBe(true);
    expect(transport.mock.calls.every(([input]) => String(input) === "/api/status")).toBe(true);
  });

  it("sends with Enter while preserving Shift+Enter for a new line", async () => {
    const { user, transport } = setup();
    const input = screen.getByRole("textbox", { name: "Message" });
    await user.type(input, "line one");
    await user.keyboard("{Shift>}{Enter}{/Shift}");
    await user.type(input, "line two");
    expect((input as HTMLTextAreaElement).value).toBe("line one\nline two");
    await user.keyboard("{Enter}");
    await screen.findByRole("button", { name: /view pizza decision/i });
    const call = transport.mock.calls.find(([path]) => String(path) === "/api/match")!;
    expect(JSON.parse(String(call[1]?.body)).message).toBe("line one\nline two");
  });

  it.each([
    { isComposing: true, keyCode: 13, which: 13 },
    { isComposing: false, keyCode: 229, which: 229 },
  ])("does not send while confirming IME composition: %j", async (composition) => {
    const { user, transport } = setup();
    const input = screen.getByRole("textbox", { name: "Message" });
    await user.type(input, "に");
    await waitFor(() => expect((screen.getByRole("button", { name: "Send message" }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.keyDown(input, { key: "Enter", code: "Enter", ...composition });
    expect((input as HTMLTextAreaElement).value).toBe("に");
    expect(transport.mock.calls.filter(([path]) => String(path) === "/api/match")).toHaveLength(0);
  });
});
