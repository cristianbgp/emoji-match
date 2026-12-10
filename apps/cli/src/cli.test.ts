import { describe, expect, it, vi } from "vitest";
import type { EmojiMatcher, MatchResult } from "@cristianbgp/emoji-match-core";
import { createApp } from "../../api/src/app.js";
import { runCli } from "./cli.js";

const result: MatchResult = {
  message: "Somewhere by the sea.", status: "matched", emoji: "🌊", name: "water wave", id: "1F30A",
  confidence: .72, candidates: [{ id: "1F30A", emoji: "🌊", name: "water wave", category: "travel & places", keywords: ["sea"], similarity: .8, probability: .7 }], elapsedMs: 125,
};
function setup() {
  const assignEmoji = vi.fn(async (message: string) => ({ ...result, message }));
  const prepareIndex = vi.fn(async () => ({ count: 1783, cacheHit: true }));
  const matcher: EmojiMatcher = { assignEmoji, prepareIndex, getStatus: async () => ({ configured: true, catalogSize: 1783, indexReady: true, embeddingModel: "fixture", decisionModel: "fixture" }) };
  const app = createApp(matcher);
  const transport = vi.fn(async (input: string | URL | Request, options?: RequestInit) => app.fetch(new Request(input, options)));
  const fetch = transport as unknown as typeof globalThis.fetch;
  const createDirectMatcher = vi.fn(async () => matcher);
  return { matcher, assignEmoji, prepareIndex, fetch, transport, createDirectMatcher };
}

describe("CLI API and own-key modes", () => {
  it("calls the real HTTP API boundary by default without requiring a local OpenAI key", async () => {
    const s = setup();
    expect(await runCli(["match", "  Somewhere by the sea.  "], { ...s, env: {} })).toBe("🌊  water wave");
    expect(s.createDirectMatcher).not.toHaveBeenCalled();
    expect(s.assignEmoji).toHaveBeenCalledWith("Somewhere by the sea.");
    const [url, request] = s.transport.mock.calls[0]!;
    expect(String(url)).toBe("https://emoji-match-api.cristianbgp.com/api/match");
    expect(request?.method).toBe("POST");
    expect(JSON.parse(String(request?.body))).toEqual({ message: "Somewhere by the sea." });
  });

  it("prints the API's full structured result with --json", async () => {
    const s = setup();
    expect(JSON.parse(await runCli(["match", result.message, "--json"], { ...s, env: {} }))).toEqual(result);
  });

  it("uses the own-key matcher automatically when OPENAI_API_KEY is set", async () => {
    const s = setup();
    expect(await runCli(["match", result.message], { ...s, env: { OPENAI_API_KEY: " own-key ", EMOJI_MATCH_CACHE_DIR: "/custom/cache" } })).toBe("🌊  water wave");
    expect(s.createDirectMatcher).toHaveBeenCalledWith({ apiKey: "own-key", cacheDir: "/custom/cache" });
    expect(s.transport).not.toHaveBeenCalled();
  });

  it("can force the API and never forwards a configured OpenAI key", async () => {
    const s = setup();
    await runCli(["match", result.message, "--api"], { ...s, env: { OPENAI_API_KEY: "private-test-key" } });
    expect(s.createDirectMatcher).not.toHaveBeenCalled();
    const [url, request] = s.transport.mock.calls[0]!;
    expect(String(url) + JSON.stringify(request)).not.toContain("private-test-key");
    expect(new Headers(request?.headers).has("Authorization")).toBe(false);
  });

  it("uses the API for blank keys and respects a local API origin", async () => {
    const s = setup();
    await runCli(["match", result.message], { ...s, env: { OPENAI_API_KEY: "  ", EMOJI_MATCH_API_URL: "http://127.0.0.1:3001/" } });
    expect(String(s.transport.mock.calls[0]![0])).toBe("http://127.0.0.1:3001/api/match");
  });

  it("lets --api-url select a server explicitly even with an own key", async () => {
    const s = setup();
    await runCli(["match", result.message, "--api-url", "https://custom.example.org"], { ...s, env: { OPENAI_API_KEY: "own-key", EMOJI_MATCH_API_URL: "https://other.example.org" } });
    expect(String(s.transport.mock.calls[0]![0])).toBe("https://custom.example.org/api/match");
    expect(s.createDirectMatcher).not.toHaveBeenCalled();
  });

  it("prepares the remote catalog through the API", async () => {
    const s = setup();
    expect(JSON.parse(await runCli(["prepare", "--json"], { ...s, env: {} }))).toEqual({ count: 1783, cacheHit: true });
    expect(String(s.transport.mock.calls[0]![0])).toBe("https://emoji-match-api.cristianbgp.com/api/prepare");
    expect(s.prepareIndex).toHaveBeenCalledOnce();
    expect(s.createDirectMatcher).not.toHaveBeenCalled();
  });

  it("prepares locally and applies --cache-dir in direct mode", async () => {
    const s = setup();
    expect(await runCli(["prepare", "--direct", "--cache-dir", "/flag/cache"], { ...s, env: { OPENAI_API_KEY: "own-key" } })).toContain("1,783");
    expect(s.createDirectMatcher).toHaveBeenCalledWith({ apiKey: "own-key", cacheDir: "/flag/cache" });
    expect(s.transport).not.toHaveBeenCalled();
  });

  it.each([
    ["match", ""], ["match", "x".repeat(2001)], ["prepare", "extra"], ["unknown"], ["--unknown"],
    ["match", "hello", "--direct"], ["match", "hello", "--api", "--direct"], ["match", "hello", "--cache-dir", "/cache"],
  ])("rejects invalid input/configuration before calling a provider: %j", async (...args) => {
    const s = setup();
    await expect(runCli(args, { ...s, env: {} })).rejects.toThrow();
    expect(s.transport).not.toHaveBeenCalled();
    expect(s.createDirectMatcher).not.toHaveBeenCalled();
  });

  it.each(["no_match", "refused"] as const)("preserves %s from the server", async (status) => {
    const s = setup();
    s.assignEmoji.mockResolvedValue({ ...result, status, emoji: null, name: null, id: null } as typeof result);
    expect(await runCli(["match", result.message], { ...s, env: {} })).toBe(status === "refused" ? "OpenAI declined this selection." : "No clear emoji match.");
  });

  it("shows API errors without retrying or falling back to a local paid call", async () => {
    const s = setup();
    s.transport.mockResolvedValue(Response.json({ error: "Service unavailable", code: "service_error" }, { status: 503 }));
    await expect(runCli(["match", result.message, "--api"], { ...s, env: { OPENAI_API_KEY: "own-key" } })).rejects.toThrow("API: Service unavailable");
    expect(s.transport).toHaveBeenCalledOnce();
    expect(s.createDirectMatcher).not.toHaveBeenCalled();
  });

  it.each([null, { emoji: "🌊" }])("validates server responses against the generated OpenAPI schema: %j", async (body) => {
    const s = setup();
    s.transport.mockResolvedValue(Response.json(body));
    await expect(runCli(["match", result.message], { ...s, env: {} })).rejects.toThrow("invalid response");
  });

  it("reports connectivity errors with a request deadline and no retry", async () => {
    const s = setup();
    s.transport.mockRejectedValue(new TypeError("fetch failed"));
    await expect(runCli(["match", result.message], { ...s, env: {} })).rejects.toThrow("Couldn't reach the Emoji Match API");
    expect(s.transport).toHaveBeenCalledOnce();
    expect(s.transport.mock.calls[0]![1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it("does not display raw HTML error bodies", async () => {
    const s = setup();
    s.transport.mockResolvedValue(new Response("<html>internal debug detail</html>", { status: 502 }));
    await expect(runCli(["match", result.message], { ...s, env: {} })).rejects.toThrow("HTTP 502");
  });

  it("rejects origins containing credentials before any HTTP request", async () => {
    const s = setup();
    await expect(runCli(["match", result.message], { ...s, env: { EMOJI_MATCH_API_URL: "https://user:secret@example.org" } })).rejects.toThrow("without credentials");
    expect(s.transport).not.toHaveBeenCalled();
  });

  it("shows help without creating a matcher or making HTTP requests", async () => {
    const s = setup();
    expect(await runCli(["--help"], { ...s, env: {} })).toContain("--api");
    expect(s.transport).not.toHaveBeenCalled();
    expect(s.createDirectMatcher).not.toHaveBeenCalled();
  });
});
