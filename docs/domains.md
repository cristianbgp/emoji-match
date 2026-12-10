# Planned product domains

| Surface | Proposed URL |
| --- | --- |
| Web app | `https://emoji-match.cristianbgp.com` |
| API origin | `https://emoji-match-api.cristianbgp.com` |
| Match endpoint | `https://emoji-match-api.cristianbgp.com/api/match` |
| Swagger UI | `https://emoji-match-api.cristianbgp.com/api/docs` |
| OpenAPI contract | `https://emoji-match-api.cristianbgp.com/api/openapi.json` |

These names are proposed for this product. This work has not configured DNS, certificates or hosting. CLI 0.2.0 uses the proposed API origin as its hosted default; deploy and verify the API before publishing that version for general hosted use. The website's `SITE_URL` remains unset until the final production origin is confirmed.

The user confirmed the parent zone is active in Cloudflare. The [Worker configurations](deploy-cloudflare.md) now declare these custom domains for production; running deployment applies them. Local checks do not create DNS records or certificates, and previews use separate Workers without production routes.

The web app and API remain separate services. Forward the website's `/api/*` requests to the API service so the web client can continue making same-origin requests. The CLI connects directly to the API origin. No production CORS change is needed for the CLI.

Local direct-port development uses web `http://127.0.0.1:5173` and API `http://127.0.0.1:3001`. For CLI API mode, set `EMOJI_MATCH_API_URL=http://127.0.0.1:3001` or pass `--api-url http://127.0.0.1:3001`. With your own `OPENAI_API_KEY`, the CLI uses direct mode instead; `--api` explicitly overrides that choice.
