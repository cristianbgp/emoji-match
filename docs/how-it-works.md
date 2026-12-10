# How matching works

Emoji Match selects an emoji that describes the message's subject, action, event or expressed feeling. It is not a conversational reply. Example matches in the README illustrate the idea; actual model choices can differ.

## From message to emoji

1. Load the English Emojibase catalog. The pinned dataset yields **1,783 eligible base emojis** after filtering.
2. Exclude standalone components and skin-tone variants. Collapse equivalent gender and hair variants when a base exists, while preserving distinct subjects and joined sequences such as 🏴‍☠️.
3. Embed the message with `text-embedding-3-small` at 256 dimensions. Search the full base catalog by semantic similarity, with a small boost for exact keyword matches.
4. Offer the best 40 candidates and a no-match option to OpenAI Decisions using `gpt-6-luna`.
5. Validate the choice and probabilities against the actual options. Return a catalog emoji, an explicit no-match, or a refusal.

The shortlist can miss an ideal emoji. Option probability, decision confidence and search similarity are separate signals; none is measured accuracy. The reusable implementation lives in [the core package](../packages/core/README.md).

## Preparation and caching

The first match prepares the complete catalog index if it is missing. The pinned catalog fits in one embedding batch. Later matches reuse the cached index and make one message-embedding request and one Decisions request. Preparation and matching use paid API credits; installation does not prepare the catalog.

The default cache is `emoji-match` inside the operating system's temporary directory. A fingerprint covers the catalog, model, dimensions and cache format; stale or corrupt indexes are rebuilt. The operating system may clear temporary files. Set `EMOJI_MATCH_CACHE_DIR` to a persistent absolute path if needed.

API mode uses the server's cache. Direct CLI mode can share a custom cache with the API when both run on the same machine and use the same path. Messages and keys are not stored in the embedding cache.

## In the chat app

Messages appear immediately and receive their own reaction. Clicking a reaction shows scores and alternatives from the existing result, without another model call. Messages are matched independently, and the conversation is kept in page memory only; reloading or starting a new chat clears it.

The interface uses a neutral palette, system typography, light/dark appearance and Motion for React. Loading dots and the emoji pop provide feedback, with static or fade-only alternatives for reduced motion. Its chat interaction was inspired by the [dual-chat microinteraction](https://microinteractions.cristianbgp.com/).

## Native emoji support

Emoji appearance depends on the device's fonts. A local, cached canvas heuristic checks whether a glyph looks unsupported. If it does, the app shows a warning icon and the selected emoji's name. The API result stays unchanged, and no canvas or font information is transmitted.

The detector can flag monochrome glyphs and miss some unsupported or split sequences. Inconclusive checks leave the native emoji visible. It does not use `document.fonts.check()` as a glyph-coverage test because [that method does not check individual glyph coverage](https://developer.mozilla.org/en-US/docs/Web/API/FontFaceSet/check).
