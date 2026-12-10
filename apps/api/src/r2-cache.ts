import type { EmbeddingCache } from "@cristianbgp/emoji-match-core";

/** The R2 operations used by the cache; accepts a real bucket binding or a test transport. */
export interface CacheBucket {
  get(key: string): Promise<{ text(): Promise<string> } | null>;
  put(key: string, value: string, options: { httpMetadata: { contentType: string } }): Promise<unknown>;
}

export function createR2Cache(bucket: CacheBucket): EmbeddingCache {
  return {
    async read(key) { return (await bucket.get(key))?.text() ?? null; },
    async write(key, contents) {
      await bucket.put(key, contents, { httpMetadata: { contentType: "application/json" } });
    },
  };
}
