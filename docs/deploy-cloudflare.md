# Deploy to Cloudflare

Two independent Workers serve the product: `emoji-match-web` serves static files and forwards `/api/*` through a service binding to `emoji-match-api`. The API persists catalog embeddings in the private R2 bucket `emoji-match-embeddings`. Local Bun development and the CLI keep their filesystem cache.

Run commands from the repository root using Bun 1.4+ and Node 24+. Wrangler is pinned locally, without a global installation. It deploys the existing Vite output without a framework plugin. Cloudflare also offers its newer [cf CLI](https://developers.cloudflare.com/cf/).

## 1. Check and sign in

```sh
bun install --frozen-lockfile
bun run test
bun run typecheck
bun run cf:check
bun run cf:login
bun run cf:whoami
```

`cf:check` bundles the applications without deployment, then tests assets, the API binding, Swagger, fixture matching and R2 persistence across restarts in the local Cloudflare runtime. Its runtime smoke script does not load dotenv files or contact OpenAI.

Login opens your browser. Select the account that will own the product; if several accounts are available, set `CLOUDFLARE_ACCOUNT_ID` for later commands. Enable R2 in that account if necessary.

The user confirmed `cristianbgp.com` is an active Cloudflare zone. The production configs declare its two custom domains; deployment will attach them and configure their DNS/certificates. For a workers.dev-only deployment, first set top-level `routes` to `[]` in both configs. Preview already has empty routes.

Stay on the current **Workers Free** plan for now; do not upgrade or run paid model requests as part of this setup. [Workers Free permits 10 ms of CPU per request](https://developers.cloudflare.com/workers/platform/limits/#cpu-time). Loading the full index can exceed that on a cold request, so compatibility with the free CPU limit remains to be checked in production. Reuse the existing index and verify health/status first. [R2 storage/operations](https://developers.cloudflare.com/r2/pricing/) and OpenAI have separate usage charges; local checks do not create resources, change plans or call OpenAI.

## 2. Create the bucket and deploy the API

```sh
bunx wrangler r2 bucket create emoji-match-embeddings
bun run cf:deploy:api
bunx wrangler secret put OPENAI_API_KEY --config apps/api/wrangler.jsonc --env=''
```

Enter the key in Wrangler's secret prompt. Keep it out of the frontend and configuration source. Deploying does not upload `apps/api/.env` as production secrets. Keep R2 private, without a public bucket domain.

Wrangler prints the actual API URL. Replace `ACCOUNT` below with its workers.dev account subdomain:

```sh
curl -fsS https://emoji-match-api.ACCOUNT.workers.dev/api/health
curl -fsS https://emoji-match-api.ACCOUNT.workers.dev/api/status
```

Health returns `{"ok":true}`. Status should report `configured:true`, `catalogSize:1783`, initially `indexReady:false`. Neither GET calls OpenAI. Swagger is at `/api/docs`.

## 3. Prepare the index once

Choose one method before opening the web to public traffic.

**Reuse a compatible local cache:** find `embeddings.json` in `EMOJI_MATCH_CACHE_DIR`, or your OS temporary directory's `emoji-match` folder. Its JSON contains `fingerprint`. Replace the fingerprint and file path below:

```sh
bunx wrangler r2 object put emoji-match-embeddings/embeddings/FINGERPRINT.json \
  --file /absolute/path/to/embeddings.json --content-type application/json --remote
```

Recheck status. `indexReady:true` confirms that the deployed matcher accepted the fingerprint, IDs and vectors. This method makes no new model call; obsolete caches are not accepted.

**Deferred: generate a new index.** Do not run this while keeping new OpenAI spending paused. If no compatible local cache exists, stop here. When paid model usage is explicitly resumed, this command generates the catalog embeddings and persists them in R2:

```sh
curl --fail-with-body -X POST https://emoji-match-api.ACCOUNT.workers.dev/api/prepare
```

Expect `count:1783`; repeating with a valid cache returns `cacheHit:true`. A match also prepares a missing index automatically. Preparation is deduplicated per isolate; simultaneous first requests in different isolates can duplicate initial embedding work. Warm the index before public use. Keep the bucket across redeployments.

## 4. Deploy the web on workers.dev

```sh
SITE_INDEXABLE=false bun run cf:deploy:web
```

Open the printed web URL. The `API` binding already targets `emoji-match-api`; no API URL or OpenAI key belongs in frontend variables. Check `/api/status` and `/api/docs` through the web origin. Unknown `/api/*` paths should return API 404s, never the app's HTML.

Keep live matching deferred while new OpenAI spending is paused. A warm match uses one paid message embedding call and one decision call. Automated checks use fixture responses; live model access and output remain unverified until paid testing is explicitly resumed.

## 5. Connect domains and enable indexing

The production configs already declare `emoji-match.cristianbgp.com` for the web and `emoji-match-api.cristianbgp.com` for the API. `cristianbgp.com` must be active in the deployment account. Preview routes are empty and cannot attach these hostnames. Once the first deployment is working, enable the public site's SEO with:

```sh
bun run cf:deploy:api
SITE_URL=https://emoji-match.cristianbgp.com SITE_INDEXABLE=true bun run cf:deploy:web
```

[Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) manage DNS and certificates. Resolve existing conflicting hostname records before attaching domains. Check HTTPS, matching, favicon, API health/status/docs, `/robots.txt`, `/sitemap.xml`, canonical URL and OG image URL. Keep `SITE_URL` set for every subsequent production web build, in the deployment environment or the web's ignored `.env`.

Once the API domain works, prepared CLI 0.2.0's default origin will resolve. Publishing it remains a separate release; published 0.1.0 still uses a personal OpenAI key.

## Optional isolated preview

```sh
bunx wrangler r2 bucket create emoji-match-embeddings-preview
bun run --cwd packages/core build
bunx wrangler deploy --config apps/api/wrangler.jsonc --env preview
bunx wrangler secret put OPENAI_API_KEY --config apps/api/wrangler.jsonc --env preview
SITE_INDEXABLE=false bun run --cwd apps/web build
bunx wrangler deploy --config apps/web/wrangler.jsonc --env preview
```

Preview has separate Workers and a separate private bucket. Its web binds only to its API. Seed/prepare that bucket separately. Preview model calls consume credits on the configured key.

## Updates and rollback

Deploy API changes before dependent web changes. Inspect runtime errors and roll back using an existing version ID:

```sh
bunx wrangler tail --config apps/api/wrangler.jsonc --env=''
bunx wrangler rollback VERSION_ID --config apps/api/wrangler.jsonc --env=''
bunx wrangler rollback VERSION_ID --config apps/web/wrangler.jsonc --env=''
```

Rollback restores Worker code/configuration, not R2 contents. Fingerprint-specific objects let catalog versions coexist. The current prototype endpoints are public and use the server's OpenAI account; user accounts and request quotas are not implemented.
