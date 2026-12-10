<p align="center">
  <img src="apps/web/public/icon-192.png" alt="Emoji Match logo" width="80" height="80" />
</p>

<h1 align="center">Emoji Match</h1>
<p align="center"><strong>Your words, in one emoji.</strong></p>

Send a message and find an emoji that captures what it’s about. Click the reaction to explore the match and its alternatives.

| Your message | Example match |
| --- | --- |
| Coffee before anything else. | ☕ |
| Somewhere by the sea. | 🌊 |
| Let’s order pizza. | 🍕 |

Use it as a chat app, a terminal command, or a TypeScript library.

## Run the web app

You’ll need **Bun 1.4+**, **Node 24+**, and an **OpenAI API key**.

```sh
bun install
cp apps/api/.env.example apps/api/.env
```

Add your key to `OPENAI_API_KEY` in `apps/api/.env`, then start:

```sh
bun run dev
```

Open [Emoji Match](http://emoji-match.localhost) or the [interactive API docs](http://api.emoji-match.localhost/api/docs).

Matching uses OpenAI credits. The first match also prepares the emoji catalog; later matches reuse its cache. For direct localhost ports and setup details, see [local development](docs/development.md).

## Use the CLI

With Bun installed and `OPENAI_API_KEY` configured in your environment:

```sh
bun add --global @cristianbgp/emoji-match
emoji-match match "Coffee before anything else."
emoji-match match "Somewhere by the sea." --json
```

The published CLI **0.1.0** uses your own key. The upcoming **0.2.0** adds API mode by default, with your own key as an option. [CLI guide →](apps/cli/README.md)

## How it works

Emoji Match searches **1,783 base emojis** from Emojibase, then asks OpenAI to choose from a shortlist of 40. It can also return no clear match. Skin-tone variants are excluded and equivalent gender/hair variants are collapsed where a base exists.

[Learn how matching works →](docs/how-it-works.md)

## Explore the project

- [Core library](packages/core/README.md) — use the matcher in your own server-side code.
- [API reference](apps/api/README.md) — endpoints, schemas, and Swagger UI.
- [Development](docs/development.md) — run the monorepo and its checks.
- [Deploy to Cloudflare](docs/deploy-cloudflare.md) — Workers, R2, secrets and custom domains.
- [Brand assets](docs/brand/README.md) · [SEO setup](docs/seo.md) · [Releases](docs/releasing.md)

Built with [Emojibase](https://emojibase.dev/) and [OpenAI](https://developers.openai.com/). [MIT licensed](LICENSE).
