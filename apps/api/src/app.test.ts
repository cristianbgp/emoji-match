import { describe, expect, it, vi } from "vitest";
import { EmojiMatchError } from "@cristianbgp/emoji-match-core";
import type { EmojiMatcher, MatchResult } from "@cristianbgp/emoji-match-core";
import { createApp } from "./app.js";

const result: MatchResult = {
  message: "Let's order pizza", status: "matched", emoji: "🍕", name: "pizza", id: "1F355",
  confidence: 0.8, candidates: [], elapsedMs: 14,
};
function fakeMatcher(overrides: Partial<EmojiMatcher> = {}): EmojiMatcher {
  return {
    assignEmoji: async () => result,
    prepareIndex: async () => ({ count: 1791, cacheHit: true }),
    getStatus: async () => ({ configured: true, catalogSize: 1791, indexReady: true,
      embeddingModel: "text-embedding-3-small", decisionModel: "gpt-6-luna" }),
    ...overrides,
  };
}
function matchRequest(message: unknown) {
  return new Request("http://localhost/api/match", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message }),
  });
}

describe("the matching API's HTTP boundary", () => {
  it("serves Swagger UI backed by the live contract without making model calls", async () => {
    const assignEmoji = vi.fn(async () => result);
    const prepareIndex = vi.fn(async () => ({ count: 1783, cacheHit: true }));
    const app = createApp(fakeMatcher({ assignEmoji, prepareIndex }));
    const response = await app.request("http://localhost/api/docs");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    const html = await response.text();
    expect(html).toContain("<title>Emoji Match API</title>");
    expect(html).toContain('url: "/api/openapi.json"');
    expect(html).toContain("swagger-ui-dist@5.36.0/swagger-ui-bundle.js");
    const contract = await app.request("http://localhost/api/openapi.json");
    expect((await contract.json()).paths["/api/match"].post.operationId).toBe("matchEmoji");
    expect(assignEmoji).not.toHaveBeenCalled();
    expect(prepareIndex).not.toHaveBeenCalled();
  });

  it("calls the shared matcher and returns the result", async () => {
    let received: string | undefined;
    const app = createApp(fakeMatcher({ assignEmoji: async (message) => { received = message; return result; } }));
    const response = await app.request(matchRequest("  Let's order pizza  "));
    expect(response.status).toBe(200);
    expect(received).toBe("Let's order pizza");
    expect(await response.json()).toMatchObject({ emoji: "🍕", status: "matched" });
  });

  it.each(["", "   ", "x".repeat(2001), 123])("rejects invalid input without calling OpenAI (%#)", async (message) => {
    let called = false;
    const app = createApp(fakeMatcher({ assignEmoji: async () => { called = true; return result; } }));
    expect((await app.request(matchRequest(message))).status).toBe(400);
    expect(called).toBe(false);
  });

  it("reports missing credentials as an actionable setup error", async () => {
    const response = await createApp(fakeMatcher({ assignEmoji: async () => {
      throw new EmojiMatchError("missing_key", "Set OPENAI_API_KEY before matching.");
    } })).request(matchRequest("pizza"));
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ code: "missing_key", error: expect.stringContaining("OPENAI_API_KEY") });
  });

  it("does not expose upstream error details or credentials", async () => {
    const response = await createApp(fakeMatcher({ assignEmoji: async () => {
      throw new Error("Upstream failed with secret-key-do-not-print");
    } })).request(matchRequest("pizza"));
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain("secret-key");
  });

  it("preserves an explicit no-match result", async () => {
    const response = await createApp(fakeMatcher({ assignEmoji: async () => ({
      ...result, status: "no_match", emoji: null, name: null, id: null,
    }) })).request(matchRequest("ambiguous"));
    expect(await response.json()).toMatchObject({ status: "no_match", emoji: null });
  });

  it("generates the contract from the same live route definitions", async () => {
    const response = await createApp(fakeMatcher()).request("http://localhost/api/openapi.json");
    expect(response.status).toBe(200);
    const document = await response.json();
    expect(document.paths["/api/match"].post.operationId).toBe("matchEmoji");
    expect(document.paths["/api/status"].get.operationId).toBe("getMatcherStatus");
  });
});
