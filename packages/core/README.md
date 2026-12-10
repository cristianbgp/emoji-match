# @cristianbgp/emoji-match-core

Server-side TypeScript library for selecting a base emoji that describes a message. Uses the full eligible Emojibase catalog, cached OpenAI embeddings and the OpenAI Decisions API.

```sh
bun add @cristianbgp/emoji-match-core
# Or: npm install @cristianbgp/emoji-match-core
```

```ts
import { createEmojiMatcher, getCatalog } from "@cristianbgp/emoji-match-core";

const matcher = createEmojiMatcher({ apiKey: process.env.OPENAI_API_KEY });
const result = await matcher.assignEmoji("Let's order pizza");
console.log(result.emoji, result.name, result.status);
```

Exports `createEmojiMatcher`, `assignEmoji`, `getCatalog`, `EmojiMatchError` and their TypeScript types. Matchers also expose `prepareIndex()` and `getStatus()`.

Requires Bun or Node 22+. Keep it out of browser bundles. The first preparation makes paid embedding requests; subsequent calls reuse a fingerprinted cache in the OS temporary directory. Set `cacheDir` to use a durable location. Messages and keys are not persisted.

Results have status `matched`, `no_match`, or `refused`, nullable emoji/name/id/confidence, the original trimmed message, candidates and elapsed time. Candidates include catalog metadata, search similarity and nullable option probability. The selected emoji always belongs to the offered catalog candidates.

Only base emojis are eligible: no skin-tone variants; equivalent gender/hair variants collapse to their base where available. Retrieval searches the whole base catalog and offers 40 candidates plus a fallback to Decisions. This does not guarantee the globally best emoji. Probability and similarity are not measured accuracy.

MIT-licensed. For the terminal command, install `@cristianbgp/emoji-match` instead. Agent-run live OpenAI selection testing remains pending; automated tests use controlled responses.

The workspace source also accepts an optional `cache` implementing `EmbeddingCache`: asynchronous `read(key): Promise<string | null>` and `write(key, contents): Promise<void>`. This overrides `cacheDir`; the matcher owns fingerprint keys and validation. The API Worker uses an R2 adapter. This addition is not yet in the published 0.1.0 package; the monorepo builds its own workspace source for deployment.
