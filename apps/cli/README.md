# @cristianbgp/emoji-match

Bun CLI for Emoji Match, with API mode by default and an optional own-key mode.

Version 0.2.0 is prepared in this repository; the currently published 0.1.0 still uses direct mode only. The proposed public API origin requires deployment and DNS setup before API mode can work there.

Install globally with Bun 1.4+:

```sh
bun add --global @cristianbgp/emoji-match
```

The installed command is `emoji-match`. In 0.2.0, without `OPENAI_API_KEY` it calls `https://emoji-match-api.cristianbgp.com`. Set your own `OPENAI_API_KEY` to select direct OpenAI calls automatically. Your key remains on your machine and is never sent to the Emoji Match API. `--api` forces API mode even when you have a key configured; `--direct` explicitly selects own-key mode. There is no automatic fallback from a failed API request to a paid direct request.

```sh
emoji-match prepare
emoji-match match "Let's order pizza"
emoji-match match "My flight leaves tomorrow" --json
emoji-match --help
```

For direct mode, set `OPENAI_API_KEY` in the environment. When running this workspace's package scripts, Bun also loads `apps/cli/.env`; it does not load `apps/api/.env`. Use `--cache-dir /absolute/path` or `EMOJI_MATCH_CACHE_DIR` for a local cache in direct mode. API mode uses the server's cache instead.

For local development or a self-hosted API, override the origin:

```sh
emoji-match match "Somewhere by the sea." --api-url http://127.0.0.1:3001
# Or set EMOJI_MATCH_API_URL=http://127.0.0.1:3001
```

The origin must be HTTP(S), without credentials, path, query or fragment. The CLI appends `/api/match` and `/api/prepare`. HTTP calls have a two-minute deadline and no automatic retries. Responses and request payloads use the API's OpenAPI-generated types and Zod schemas. Run `bun run generate` from the monorepo root after changing the API contract.

Preparing the full base catalog makes paid embedding requests. Without an index, the first match prepares it automatically. Later matches use one message embedding and one Decisions request. Invalid input, missing credentials and API failures exit nonzero.

The package is MIT-licensed. See the [source repository](https://github.com/cristianbgp/emoji-match) for the core library, API and web demo. Agent-run live OpenAI selection testing remains pending; automated tests use controlled responses.
