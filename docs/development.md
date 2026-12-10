# Local development

Emoji Match is a Bun monorepo with an independently runnable web app, API, CLI and shared matching library. Use Bun 1.4+ and Node 24+; Node is needed by the installed Portless tooling.

```text
apps/web/        React chat app
apps/api/        Hono API and OpenAPI contract
apps/cli/        Terminal command
packages/core/   Shared matching library
crew.toml        Local service workspace
```

## Start with crew

From the repository root:

```sh
bun install
cp apps/api/.env.example apps/api/.env
```

Add `OPENAI_API_KEY` to `apps/api/.env`, then run:

```sh
bun run dev
```

This builds the core and starts both services in crew:

| Service | URL |
| --- | --- |
| Web app | `http://emoji-match.localhost` |
| API | `http://api.emoji-match.localhost` |
| Swagger UI | `http://api.emoji-match.localhost/api/docs` |

The named URLs use Portless's unprivileged HTTP mode. Quit crew with **Ctrl+Q**. Its services stop, but the shared Portless proxy may remain available to other projects.

Each service loads its own environment file. Keep the OpenAI key in the API's environment; the web app does not need one. Restart the API after changing its configuration. Without a key, the web app shows setup guidance and disables matching.

## Use direct localhost ports

Build the core once:

```sh
bun run --cwd packages/core build
```

Then run these commands in separate terminals:

```sh
bun run dev:api:direct
```

```sh
bun run dev:web:direct
```

Open [the app](http://127.0.0.1:5173) or [Swagger UI](http://127.0.0.1:3001/api/docs). Vite forwards `/api/*` to the API. If you change the API's `PORT`, update the web app's `EMOJI_MATCH_API_URL` too. See each app's `.env.example` for configuration.

Rebuild the core after editing its source. The API and Vite watch their own files. Stop direct services with **Ctrl+C**.

## Generate clients and run checks

Hono/Zod routes in `apps/api/src` own the HTTP contract. Regenerate the OpenAPI document, web query client and CLI fetch client/validators together:

```sh
bun run generate
bun run test
bun run typecheck
bun run build
```

Do not edit generated API clients or `apps/api/openapi.json` by hand. Tests use controlled responses; they do not make paid OpenAI requests. Agent-run live OpenAI selection testing remains pending.

## Stack and deployment

The web app uses React, Vite, TypeScript, Tailwind CSS, shadcn/Base UI, TanStack Query and Motion. The API uses Hono and Zod on Bun. The CLI can use that API or the shared core, depending on its version and configuration; see the [CLI guide](../apps/cli/README.md).

The frontend build is static and pre-renders the empty chat. On Cloudflare, a small web Worker forwards `/api/*` through a binding to the Hono API Worker, which persists its catalog index in private R2. Local Bun/CLI keep the filesystem cache. `bun run cf:check` bundles and tests both Workers locally with fixture model responses. Follow [Cloudflare deployment](deploy-cloudflare.md) for real resources and secrets. Local checks do not configure hosting or DNS. See also [planned domains](domains.md), [SEO configuration](seo.md) and [releases](releasing.md).
