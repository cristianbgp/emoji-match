# Emoji Match

A small experiment: give it a message, get one emoji that describes what the message is about.

Its custom message-and-reaction mark, favicon, app icons and sharing artwork are documented in the [brand guide](docs/brand/README.md).

The static frontend build pre-renders the real empty chat and generates its metadata. Set `SITE_URL` to the final public origin for canonical links, absolute Open Graph image URLs, structured data and sitemap output. Without it, builds stay noindex previews. See [SEO setup](docs/seo.md). Regenerate all artwork with `bun run --cwd apps/web generate:brand`.

“Let's order pizza” → 🍕. “My flight leaves tomorrow” → ✈️. These illustrate the intended behavior; live model choices can differ. The emoji summarizes the message rather than replying to it.

## What's in the monorepo

```text
packages/core/    @cristianbgp/emoji-match-core — reusable TypeScript function
apps/cli/        @cristianbgp/emoji-match  — terminal interface
apps/web/        React chat frontend
apps/api/        Hono matching API and OpenAPI contract
crew.toml        local service workspace
```

The web demo keeps a conversation in page memory, clears it on reload or with New chat, and matches each message independently. Optional message ideas fill the draft without sending it. Its interaction is inspired by the [dual-chat microinteraction](https://microinteractions.cristianbgp.com/).

The frontend uses React, TypeScript, Vite, Tailwind CSS, shadcn/Base UI and TanStack Query. [Motion for React](https://motion.dev/docs/react) handles message entrances, reaction crossfades, typing feedback, button feedback and decision popover entry/exit. Its animation features load in a separate chunk through `LazyMotion`. Reduced motion preserves short fades while removing movement and looping dots; simple color transitions remain in CSS.

Native emoji availability depends on the device's fonts. The web app runs a local, cached canvas check and shows a named warning icon when rendering looks unsupported. This is a heuristic: monochrome glyphs can be flagged, and not every missing or split sequence can be detected. Inconclusive checks leave the emoji unchanged. The matching result is preserved, and no canvas/font information is sent anywhere. `document.fonts.check()` is not used as a glyph-coverage test because [it does not check individual glyph coverage](https://developer.mozilla.org/en-US/docs/Web/API/FontFaceSet/check).

The public packages are `@cristianbgp/emoji-match` (CLI) and `@cristianbgp/emoji-match-core` (library). The core is server-side code, suitable for Bun or Node 22+. The CLI requires Bun. See [installation and releases](docs/releasing.md).

## Get started

Use Bun 1.4+ and Node 24+ (the latter is required by the installed Portless version).

```sh
bun install
bun run build
cp apps/api/.env.example apps/api/.env
```

Set `OPENAI_API_KEY` in `apps/api/.env`, then start the demo:

```sh
bun run dev
```

This builds the core and opens crew with two independent services:

| Service | Command directory | URL |
| --- | --- | --- |
| API | `apps/api` | `http://api.emoji-match.localhost` |
| Demo | `apps/web` | `http://emoji-match.localhost` |

The named URLs use Portless's unprivileged plain-HTTP mode. It does not install a startup service, change certificate trust, or write the hosts file. Portless runs its proxy as a separate local process. If `.localhost` names do not resolve in your browser, use the direct-port workflow below.

Quit crew with **Ctrl+Q**. It stops its services; the shared Portless proxy may remain running for other workspaces. Do not stop a shared proxy that other projects are using.

The web app can be explored without a key: it shows a setup message and keeps paid operations disabled. After adding or changing the key, restart the API in crew. Each service loads its environment from its own working directory; the frontend exposes no OpenAI key to the browser.

### Without Portless

Run these in two terminals:

```sh
bun run dev:api:direct
```

```sh
bun run dev:web:direct
```

Open [the local demo](http://127.0.0.1:5173). The API listens on `127.0.0.1:3001`; the Vite server proxies `/api` to it. Stop either direct service with **Ctrl+C**. Override the API's `PORT` and the frontend's `EMOJI_MATCH_API_URL` together if those ports are occupied. Rebuild the core after editing its source; Vite and the API watch their own files.

## Prepare the catalog

With a key configured, type a message and send it. It appears as a chat bubble, then receives an emoji reaction. Click that reaction for the decision scores and alternatives; this uses the existing result and makes no extra API call. The first match automatically embeds every eligible base emoji and saves a local cache; there is no separate preparation click. The pinned catalog fits in one embedding request, replacing the original 14 sequential requests. This first-time work uses paid API credits and may take longer than subsequent matches. Preparation is never an install lifecycle script.

The API and CLI use the same default cache directory, `emoji-match` inside your OS temporary directory. A fingerprint covers the catalog, embedding model, dimensions and index format; stale or corrupt caches are rebuilt. The OS may clear temporary files. Set the same absolute `EMOJI_MATCH_CACHE_DIR` for both applications if you want a durable shared location.

No messages or API keys are saved in the embedding cache.

## CLI

The upcoming CLI 0.2.0 uses the Emoji Match API by default, and calls OpenAI directly when you set your own `OPENAI_API_KEY`. The published 0.1.0 remains direct-only. The proposed public API requires deployment; use the running local API during development. See [planned domains](docs/domains.md).

```sh
cp apps/cli/.env.example apps/cli/.env
# For local API mode, uncomment EMOJI_MATCH_API_URL in apps/cli/.env.
# Or set your own OPENAI_API_KEY there to use direct mode.
bun run index:prepare
bun run match "Let's order pizza"
bun run match "I booked a flight" --json
```

The first match prepares the catalog if needed. API mode shares the server's index; direct mode uses a local cache. `--api` forces the API even with a local OpenAI key, and `--direct` explicitly selects own-key mode. The CLI loads its own configuration, not the API's dotenv file. For all options:

```sh
bun apps/cli/src/index.ts --help
```

An ordinary match prints an emoji and its name. JSON output also includes status, candidates, option probabilities, search similarity and elapsed time. Invalid input, missing configuration and API failures exit nonzero. A legitimate no-match or refusal is a structured result, not a fabricated emoji.

## Use the function

```ts
import { createEmojiMatcher } from "@cristianbgp/emoji-match-core";

const matcher = createEmojiMatcher({
  apiKey: process.env.OPENAI_API_KEY,
  // Optional: cacheDir: "/absolute/path/to/emoji-match-cache",
});

const result = await matcher.assignEmoji("Let's order pizza");
if (result.status === "matched") {
  console.log(result.emoji, result.name);
} else {
  console.log(result.status); // "no_match" or "refused"
}
```

Reuse one matcher instance in a service. For a one-off call, `assignEmoji(message, options?)` is also exported. `getCatalog()` returns the complete eligible base catalog without a key or network request. `prepareIndex()` and `getStatus()` support explicit setup and diagnostics.

Build before consuming the workspace package. To try the package in another project without publishing:

```sh
cd packages/core
bun pm pack --destination /tmp
# In the consuming project: bun add /tmp/emoji-match-core-0.1.0.tgz
```

Keep this package on the server; do not import it into browser code. The demo consumes a generated HTTP client instead.

## How selection works

1. Load the full English Emojibase dataset. The pinned version currently yields **1,783 eligible base emojis** after filtering.
2. Omit skin-tone variants and standalone components. Collapse equivalent gendered roles, activities and hair variants when a neutral/base emoji exists. Preserve distinct subjects and full joined sequences such as 🏴‍☠️.
3. Use `text-embedding-3-small` at 256 dimensions to search every eligible entry by meaning, with a small boost for exact keyword matches.
4. Send the best 40 candidates and a no-match option to a `gpt-6-luna` Decisions choice question.
5. Validate the returned choice and probabilities against the actual options. Return a catalog emoji, an explicit no-match, or a refusal.

The entire base catalog is searched, but the decision is limited to the retrieved shortlist. Retrieval can miss the ideal emoji. Option probability, decision confidence and search similarity are different signals; none is measured accuracy. New emoji glyphs also depend on the device's font.

## API contract and development

Hono/Zod routes in `apps/api/src` are the contract source. The API exports `apps/api/openapi.json`; Orval reads it to generate the frontend's TanStack Query hooks. Do not edit `apps/web/src/api/generated.ts` or the OpenAPI document by hand. `bun run generate` builds the core, exports the API contract, then regenerates the web client.

```sh
bun run generate
bun run test
bun run typecheck
bun run build
```

The API runs independently of the frontend. Match from another HTTP client with:

```sh
curl http://127.0.0.1:3001/api/match \
  -H 'Content-Type: application/json' \
  -d '{"message":"Pizza for dinner"}'
```

The response includes `status`, `emoji`, `name`, `id`, `confidence`, `candidates`, `message` and `elapsedMs`. It can also explicitly return `no_match` or `refused`. Matching uses API credits; the first match prepares the catalog cache when needed.

The local API also exposes `/api/health`, `/api/status`, `/api/prepare` and `/api/openapi.json`, with interactive Swagger UI at [`/api/docs`](http://127.0.0.1:3001/api/docs). See [the API README](apps/api/README.md) for standalone build/start commands and the endpoint reference. In production, route the frontend's `/api/*` requests to the API through your hosting reverse proxy; Vite's proxy is development-only. Treat this as a local prototype; it has no deployment configuration or user accounts.

Automated tests use controlled OpenAI responses through the real SDK transport. They verify catalog coverage and variants, index integrity and reuse, decision validation, HTTP errors and the page's user flows. **Live OpenAI selection has not been verified with a real key.**

Built with [Emojibase](https://emojibase.dev/), [OpenAI Decisions](https://developers.openai.com/api/docs/guides/decisions), and [OpenAI embeddings](https://developers.openai.com/api/docs/guides/embeddings).
