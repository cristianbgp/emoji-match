import { createEmojiMatcher } from "@cristianbgp/emoji-match-core";
import { createApp } from "./app.js";
import { createR2Cache } from "./r2-cache.js";
import type { CacheBucket } from "./r2-cache.js";

export interface ApiWorkerEnv {
  OPENAI_API_KEY?: string;
  EMBEDDINGS: CacheBucket;
}

export function createApiWorker(factory = createEmojiMatcher) {
  let cached: { key: string; bucket: CacheBucket; app: ReturnType<typeof createApp> } | undefined;
  return {
    fetch(request: Request, env: ApiWorkerEnv): Promise<Response> | Response {
      // Empty explicitly prevents falling back to a process-wide local credential.
      const key = env.OPENAI_API_KEY ?? "";
      if (!cached || cached.key !== key || cached.bucket !== env.EMBEDDINGS) {
        cached = { key, bucket: env.EMBEDDINGS, app: createApp(factory({
          apiKey: key, cache: createR2Cache(env.EMBEDDINGS),
        })) };
      }
      return cached.app.fetch(request);
    },
  };
}

export default createApiWorker();
