import { describe, expect, it, vi } from "vitest";
import { createR2Cache } from "./r2-cache.js";
import { createApiWorker } from "./worker.js";

describe("Cloudflare API", () => {
  it("uses R2 text objects and awaits persistence", async () => {
    const objects = new Map<string, string>();
    const bucket = {
      get: vi.fn(async (key: string) => objects.has(key) ? { text: async () => objects.get(key)! } : null),
      put: vi.fn(async (key: string, text: string) => { objects.set(key, text); }),
    };
    const cache = createR2Cache(bucket);
    expect(await cache.read("index")).toBeNull();
    await cache.write("index", '{"vectors":[]}');
    expect(await cache.read("index")).toBe('{"vectors":[]}');
    expect(bucket.put).toHaveBeenCalledWith("index", '{"vectors":[]}', { httpMetadata: { contentType: "application/json" } });
  });

  it("propagates R2 failures", async () => {
    const cache = createR2Cache({
      get: async () => { throw new Error("read unavailable"); },
      put: async () => { throw new Error("write unavailable"); },
    });
    await expect(cache.read("index")).rejects.toThrow("read unavailable");
    await expect(cache.write("index", "{}")).rejects.toThrow("write unavailable");
  });

  it("injects the Worker key and cache once per binding set", async () => {
    const factory = vi.fn(() => ({
      getStatus: async () => ({ configured: true, catalogSize: 1783, indexReady: false, embeddingModel: "test", decisionModel: "test" }),
      prepareIndex: async () => ({ count: 1783, cacheHit: true }),
      assignEmoji: vi.fn(),
    }));
    const worker = createApiWorker(factory);
    const env = { OPENAI_API_KEY: "fixture-worker-key", EMBEDDINGS: { get: async () => null, put: async () => {} } };
    const response = await worker.fetch(new Request("https://api.example.org/api/status"), env);
    expect(response.status).toBe(200);
    await worker.fetch(new Request("https://api.example.org/api/health"), env);
    expect(factory).toHaveBeenCalledOnce();
    expect(factory).toHaveBeenCalledWith({ apiKey: "fixture-worker-key", cache: { read: expect.any(Function), write: expect.any(Function) } });
    await worker.fetch(new Request("https://api.example.org/api/status"), { ...env, OPENAI_API_KEY: "rotated" });
    expect(factory).toHaveBeenCalledTimes(2);
  });

  it("reports missing Worker credentials without falling back to process credentials", async () => {
    const worker = createApiWorker();
    const response = await worker.fetch(new Request("https://api.example.org/api/status"), {
      EMBEDDINGS: { get: async () => null, put: async () => {} },
    });
    expect(await response.json()).toMatchObject({ configured: false, indexReady: false });
  });
});
