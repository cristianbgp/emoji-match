# Emoji Match API

Independent Hono application running on Bun. It calls `@cristianbgp/emoji-match-core`; the frontend and CLI 0.2.0 consume OpenAPI-generated clients. The CLI can also call the core directly using the user's own OpenAI key. The published CLI 0.1.0 is direct-only.

From the monorepo root:

```sh
bun install
bun run --cwd packages/core build
cp apps/api/.env.example apps/api/.env
# Set OPENAI_API_KEY in apps/api/.env.
bun run dev:api:direct
```

The API listens on `http://127.0.0.1:3001` by default. Override `PORT` and `HOST` in the API environment as needed. It can run without the web app. `bun run dev:api` uses the named Portless URL, and root `bun run dev` starts both services in crew.

For a built server, after installing workspace dependencies:

```sh
bun run --cwd packages/core build
bun run --cwd apps/api build
bun run --cwd apps/api start
```

The build targets Bun and keeps runtime dependencies external, including the workspace core package. Run it with installed workspace dependencies and the built core. Bun loads the API's own dotenv file from `apps/api`; the browser does not receive it.

## Endpoints

For Workers, R2, secrets and same-origin routing, follow [Cloudflare deployment](../../docs/deploy-cloudflare.md). `src/worker.ts` is the deployment entry point; `src/index.ts` remains the local Bun server. Both use the same Hono app and contract.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Process health; no model call |
| GET | `/api/status` | Configuration, catalog and index status; no model call |
| POST | `/api/match` | Match one message independently |
| POST | `/api/prepare` | Prepare/reuse the full catalog embedding cache |
| GET | `/api/openapi.json` | Contract generated from the live route definitions |
| GET | `/api/docs` | Interactive Swagger UI for the live OpenAPI contract |

Open [Swagger UI](http://127.0.0.1:3001/api/docs) with the API running. It lists the operations in `/api/openapi.json`, their input/output schemas, and a **Try it out** interface. With named development, use `http://api.emoji-match.localhost/api/docs`; the frontend's `/api/*` proxy also forwards this route.

Opening the docs or loading the contract does not call OpenAI. Executing `POST /api/match` or `POST /api/prepare` uses the same live endpoints as other clients and can consume API credits. Swagger UI's JavaScript and CSS load from jsDelivr at the pinned version 5.36.0, so viewing the UI requires access to that CDN. External Swagger validation is disabled. The docs are marked noindex.

```sh
curl http://127.0.0.1:3001/api/match \
  -H 'Content-Type: application/json' \
  -d '{"message":"Pizza for dinner"}'
```

`message` must be a string of 1–2,000 characters after trimming. A successful response contains `message`, `status`, `emoji`, `name`, `id`, `confidence`, `candidates` and `elapsedMs`. `status` is `matched`, `no_match` or `refused`; absent selections have null emoji/name/id. The shortlist exposes option probabilities and retrieval similarity for inspection.

Errors use `{ "error": "description", "code": "reason" }`: invalid input returns 400, oversized requests 413, missing OpenAI configuration 503, and matching-service failures 502. Matching and initial index preparation use paid API requests. Live OpenAI behavior remains unverified; automated tests use controlled responses.

## Contract ownership

Edit `src/app.ts` and `src/schemas.ts`, then run `bun run generate` from the monorepo root. It exports this application's `openapi.json`, then regenerates the Orval/TanStack Query client in `apps/web`. The frontend stays independent of the server implementation and its runtime dependencies.

The Vite development server proxies `/api/*` requests to this application. For a deployed frontend, configure the same path forwarding in your hosting reverse proxy. Other server-side clients and command-line tools can call the API directly.
