// Execute the actual deployment bundles in workerd. No .env files or real upstreams are used.
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { unstable_readConfig } from "wrangler";

const root = resolve(import.meta.dirname, "..");
const api = unstable_readConfig({ config: join(root, "apps/api/wrangler.jsonc"), env: "" });
const web = unstable_readConfig({ config: join(root, "apps/web/wrangler.jsonc"), env: "" });
const state = await mkdtemp(join(tmpdir(), "emoji-match-cloudflare-"));
const calls = [];
async function upstream(request) {
  const path = new URL(request.url).pathname;
  const body = await request.json();
  calls.push(path);
  if (path === "/v1/embeddings") {
    return Response.json({ data: body.input.map((text, index) => ({ index,
      embedding: Array.from({ length: 256 }, (_, i) => i === (text.toLowerCase().includes("pizza") ? 0 : 1) ? 1 : 0),
    })) });
  }
  if (path === "/v1/decisions") {
    const choices = body.questions[0].choices;
    return Response.json({ answers: [{ type: "choice", choice: "🍕", confidence: 0.9,
      probabilities: choices.map(({ value }) => ({ value, probability: value === "🍕" ? 0.9 : 0.1 / (choices.length - 1) })),
    }] });
  }
  throw new Error(`Unexpected outbound request: ${path}`);
}
function start() {
  return new Miniflare(convertV4MiniflareOptions({
    resourcePersistencePath: state,
    workers: [
      {
        name: web.name, modules: true, scriptPath: join(root, "apps/web/.cache/cloudflare/worker.js"),
        compatibilityDate: web.compatibility_date,
        serviceBindings: Object.fromEntries(web.services.map(({ binding, service }) => [binding, service])),
        assets: {
          directory: resolve(root, "apps/web", web.assets.directory), binding: web.assets.binding,
          run_worker_first: web.assets.run_worker_first,
          routerConfig: { has_user_worker: true },
          assetConfig: { not_found_handling: web.assets.not_found_handling },
        },
        outboundService: () => { throw new Error("Web must not access external services"); },
      },
      {
        name: api.name, modules: true, scriptPath: join(root, "apps/api/.cache/cloudflare/worker.js"),
        compatibilityDate: api.compatibility_date, compatibilityFlags: api.compatibility_flags,
        bindings: { OPENAI_API_KEY: "fixture-only-never-a-real-key" },
        r2Buckets: Object.fromEntries(api.r2_buckets.map(({ binding, bucket_name }) => [binding, bucket_name])),
        outboundService: upstream,
      },
    ],
  }));
}
let runtime;
try {
  runtime = start();
  const get = (path) => runtime.dispatchFetch(`https://example.org${path}`);
  const page = await get("/");
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Emoji Match/);
  assert.match((await get("/favicon.svg")).headers.get("content-type"), /svg/);
  assert.deepEqual(await (await get("/api/health")).json(), { ok: true });
  assert.equal((await get("/api/unknown")).status, 404);
  assert.equal((await get("/api/docs")).status, 200);
  assert.equal((await get("/api/openapi.json")).status, 200);
  assert.equal((await (await get("/api/status")).json()).indexReady, false);
  const match = async () => {
    const response = await runtime.dispatchFetch("https://example.org/api/match", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "pizza" }),
    });
    assert.equal(response.status, 200, await response.clone().text());
    assert.equal((await response.json()).emoji, "🍕");
  };
  await match();
  assert.equal(calls.filter((path) => path.endsWith("/embeddings")).length, 2);
  await runtime.dispose();
  runtime = start(); // A fresh isolate must load the persisted R2 object.
  assert.equal((await (await get("/api/status")).json()).indexReady, true);
  calls.length = 0;
  await match();
  assert.deepEqual(calls, ["/v1/embeddings", "/v1/decisions"]);
  console.log("Cloudflare smoke check passed: assets, API binding, Swagger, fixture matching and R2 persistence across restarts.");
} finally {
  await runtime?.dispose();
  await rm(state, { recursive: true, force: true });
}
