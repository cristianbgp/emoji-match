import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import OpenAI from "openai";
import { createEmojiMatcher } from "./matcher.js";
import { getCatalog } from "./catalog.js";

const directories: string[] = [];
async function cacheDirectory() {
  const directory = await mkdtemp(join(tmpdir(), "emoji-match-test-"));
  directories.push(directory);
  return directory;
}

function fixture(control: { choice?: string; refuse?: boolean; badVectors?: boolean; partial?: boolean } = {}) {
  const calls: { path: string; body: Record<string, any> }[] = [];
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const body = await request.json() as Record<string, any>;
    const path = new URL(request.url).pathname;
    calls.push({ path, body });
    if (path.endsWith("/embeddings")) {
      const data = body.input.map((text: string, index: number) => ({
        index,
        // Known independent geometry: pizza points at axis 0, other subjects at axis 1.
        embedding: Array.from({ length: control.badVectors ? 2 : 256 }, (_, i) =>
          i === (text.toLowerCase().includes("pizza") ? 0 : 1) ? 1 : 0),
      })).reverse();
      if (control.partial) data.pop();
      return Response.json({ object: "list", data, model: body.model, usage: { prompt_tokens: 1, total_tokens: 1 } });
    }
    if (path.endsWith("/decisions")) {
      const choices = body.questions[0].choices;
      const choice = control.choice ?? "🍕";
      return Response.json({ answers: [control.refuse
        ? { type: "refusal", name: "emoji" }
        : { type: "choice", name: "emoji", choice, confidence: 0.75,
            probabilities: choices.map((option: { value: string }) => ({
              value: option.value, probability: option.value === choice ? 0.8 : 0.2 / (choices.length - 1),
            })) }], model: "gpt-6-luna" });
    }
    throw new Error(`Unexpected request: ${path}`);
  });
  const client = new OpenAI({ apiKey: "test-key", maxRetries: 0, fetch: fetch as typeof globalThis.fetch });
  return { client, calls, control };
}

let warmCache: string;
beforeAll(async () => {
  warmCache = await cacheDirectory();
  await createEmojiMatcher({ client: fixture().client, cacheDir: warmCache }).prepareIndex();
});
afterAll(async () => { await Promise.all(directories.map((directory) => rm(directory, { recursive: true, force: true }))); });

describe("message matching through the real OpenAI SDK boundary", () => {
  it("rejects empty and oversized messages before making any paid requests", async () => {
    const fake = fixture();
    const matcher = createEmojiMatcher({ client: fake.client, cacheDir: warmCache });
    await expect(matcher.assignEmoji("   ")).rejects.toMatchObject({ code: "invalid_message" });
    await expect(matcher.assignEmoji("x".repeat(2001))).rejects.toMatchObject({ code: "invalid_message" });
    expect(fake.calls).toHaveLength(0);
  });

  it("uses the complete cached catalog and returns a validated shortlist choice", async () => {
    const fake = fixture();
    const matcher = createEmojiMatcher({ client: fake.client, cacheDir: warmCache });
    const result = await matcher.assignEmoji("  Let's order pizza  ");
    expect(result).toMatchObject({ status: "matched", emoji: "🍕", name: "pizza", message: "Let's order pizza" });
    expect(result.candidates).toHaveLength(40);
    expect(result.candidates.find((candidate) => candidate.emoji === "🍕")).toMatchObject({ similarity: 1, probability: 0.8 });
    expect(fake.calls.filter((call) => call.path.endsWith("/embeddings"))).toHaveLength(1);
    const decision = fake.calls.find((call) => call.path.endsWith("/decisions"))!.body;
    expect(decision.model).toBe("gpt-6-luna");
    expect(decision.questions[0].choices).toHaveLength(41);
    expect(decision.questions[0].instructions).toMatch(/subject/i);
    expect(await matcher.getStatus()).toMatchObject({ indexReady: true, catalogSize: getCatalog().length });
    expect(await readFile(join(warmCache, "embeddings.json"), "utf8")).not.toContain("Let's order pizza");
  });

  it("can return no suitable match without inventing an emoji", async () => {
    const fake = fixture({ choice: "__no_match__" });
    const result = await createEmojiMatcher({ client: fake.client, cacheDir: warmCache }).assignEmoji("pizza or an unrelated thought");
    expect(result).toMatchObject({ status: "no_match", emoji: null, name: null });
  });

  it("surfaces an upstream refusal as a distinct result", async () => {
    const fake = fixture({ refuse: true });
    const result = await createEmojiMatcher({ client: fake.client, cacheDir: warmCache }).assignEmoji("pizza");
    expect(result).toMatchObject({ status: "refused", emoji: null, confidence: null });
  });

  it("rejects a choice the API was never offered", async () => {
    const fake = fixture({ choice: "not-in-the-catalog" });
    await expect(createEmojiMatcher({ client: fake.client, cacheDir: warmCache }).assignEmoji("pizza"))
      .rejects.toMatchObject({ code: "invalid_response" });
  });

  it("reports a missing API key before creating an index", async () => {
    const matcher = createEmojiMatcher({ apiKey: "", cacheDir: await cacheDirectory() });
    expect(await matcher.getStatus()).toMatchObject({ configured: false, indexReady: false });
    await expect(matcher.assignEmoji("pizza")).rejects.toMatchObject({ code: "missing_key" });
  });
});

describe("catalog index integrity", () => {
  it("persists through an injected cache and reuses it across matcher instances", async () => {
    const values = new Map<string, string>();
    const cache = {
      read: vi.fn(async (key: string) => values.get(key) ?? null),
      write: vi.fn(async (key: string, contents: string) => { values.set(key, contents); }),
    };
    const fake = fixture();
    const matcher = createEmojiMatcher({ client: fake.client, cache });
    const results = await Promise.all([matcher.prepareIndex(), matcher.prepareIndex()]);
    expect(results).toEqual(Array(2).fill({ count: getCatalog().length, cacheHit: false }));
    expect(fake.calls).toHaveLength(1);
    expect(cache.write).toHaveBeenCalledOnce();
    expect([...values.keys()][0]).toMatch(/^embeddings\/[a-f0-9]{64}\.json$/);
    const cold = fixture();
    expect(await createEmojiMatcher({ client: cold.client, cache }).prepareIndex())
      .toEqual({ count: getCatalog().length, cacheHit: true });
    expect(cold.calls).toHaveLength(0);
  });

  it.each(["{", '{"fingerprint":"old"}'])("rebuilds invalid injected cache data (%s)", async (contents) => {
    const cache = { read: async () => contents, write: vi.fn(async () => {}) };
    const fake = fixture();
    expect(await createEmojiMatcher({ client: fake.client, cache }).prepareIndex())
      .toEqual({ count: getCatalog().length, cacheHit: false });
    expect(cache.write).toHaveBeenCalledOnce();
    expect(fake.calls).toHaveLength(1);
  });

  it("does not treat storage read failures as cache misses", async () => {
    const cache = { read: async () => { throw new Error("Storage unavailable"); }, write: vi.fn() };
    const fake = fixture();
    await expect(createEmojiMatcher({ client: fake.client, cache }).prepareIndex()).rejects.toThrow("Storage unavailable");
    expect(fake.calls).toHaveLength(0);
    expect(cache.write).not.toHaveBeenCalled();
  });

  it("does not keep a successful memory index when persistence fails", async () => {
    const cache = { read: async () => null, write: async () => { throw new Error("Storage full"); } };
    const matcher = createEmojiMatcher({ client: fixture().client, cache });
    await expect(matcher.prepareIndex()).rejects.toThrow("Storage full");
    expect(await matcher.getStatus()).toMatchObject({ indexReady: false });
  });

  it("reconstructs out-of-order rows and prepares every catalog entry", async () => {
    const fake = fixture();
    const cacheDir = await cacheDirectory();
    const matcher = createEmojiMatcher({ client: fake.client, cacheDir });
    expect(await matcher.prepareIndex()).toEqual({ count: getCatalog().length, cacheHit: false });
    expect(fake.calls.filter((call) => call.path.endsWith("/embeddings"))).toHaveLength(1);
    const cached = JSON.parse(await readFile(join(cacheDir, "embeddings.json"), "utf8"));
    const pizzaIndex = cached.ids.indexOf("1F355");
    expect(cached.vectors[pizzaIndex][0]).toBe(1);
    expect(cached.ids).toHaveLength(getCatalog().length);
    const another = createEmojiMatcher({ client: fake.client, cacheDir });
    fake.calls.length = 0;
    expect(await another.prepareIndex()).toEqual({ count: getCatalog().length, cacheHit: true });
    expect(fake.calls).toHaveLength(0);
  });

  it.each(["corrupt", "stale"])("rebuilds a %s cache instead of silently reducing coverage", async (kind) => {
    const cacheDir = await cacheDirectory();
    const original = await readFile(join(warmCache, "embeddings.json"), "utf8");
    await writeFile(join(cacheDir, "embeddings.json"), kind === "corrupt" ? "{" : original.replace(/\"fingerprint\":\"[^\"]+\"/, '"fingerprint":"old"'));
    const fake = fixture();
    expect(await createEmojiMatcher({ client: fake.client, cacheDir }).prepareIndex())
      .toEqual({ count: getCatalog().length, cacheHit: false });
    expect(fake.calls).toHaveLength(1);
  });

  it.each([{ badVectors: true }, { partial: true }])("rejects incomplete or malformed embedding batches: %j", async (control) => {
    const fake = fixture(control);
    await expect(createEmojiMatcher({ client: fake.client, cacheDir: await cacheDirectory() }).prepareIndex())
      .rejects.toMatchObject({ code: "invalid_response" });
  });
});
