import { describe, expect, it, vi } from "vitest";
import worker from "./worker.js";

describe("web Worker routing", () => {
  it("forwards the complete API request and preserves error responses", async () => {
    const API = { fetch: vi.fn(async (request: Request) => {
      expect(request.url).toBe("https://web.example.org/api/match?test=1");
      expect(request.method).toBe("POST");
      expect(await request.json()).toEqual({ message: "pizza" });
      return Response.json({ error: "fixture" }, { status: 502, headers: { "cache-control": "no-store" } });
    }) };
    const ASSETS = { fetch: vi.fn() };
    const response = await worker.fetch(new Request("https://web.example.org/api/match?test=1", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "pizza" }),
    }), { API, ASSETS });
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(ASSETS.fetch).not.toHaveBeenCalled();
  });

  it.each(["/", "/favicon.ico", "/api-example"])("serves assets for %s", async (path) => {
    const ASSETS = { fetch: vi.fn(async () => new Response("asset")) };
    const API = { fetch: vi.fn() };
    expect(await (await worker.fetch(new Request(`https://web.example.org${path}`), { API, ASSETS })).text()).toBe("asset");
    expect(API.fetch).not.toHaveBeenCalled();
  });

  it.each(["/api", "/api/docs", "/api/unknown"])("never serves the SPA for %s", async (path) => {
    const API = { fetch: vi.fn(async () => new Response("API", { status: 404 })) };
    const ASSETS = { fetch: vi.fn() };
    expect((await worker.fetch(new Request(`https://web.example.org${path}`), { API, ASSETS })).status).toBe(404);
    expect(ASSETS.fetch).not.toHaveBeenCalled();
  });
});
