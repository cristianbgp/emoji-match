import type { EmbeddingCache } from "./types.js";

/** Load filesystem support only when the default local cache is actually used. */
export function createFileCache(directory?: string): EmbeddingCache {
  async function location() {
    const [{ join }, { tmpdir }] = await Promise.all([import("node:path"), import("node:os")]);
    return { join, directory: directory ?? process.env.EMOJI_MATCH_CACHE_DIR ?? join(tmpdir(), "emoji-match") };
  }
  return {
    async read() {
      const [{ readFile }, path] = await Promise.all([import("node:fs/promises"), location()]);
      try { return await readFile(path.join(path.directory, "embeddings.json"), "utf8"); }
      catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw error;
      }
    },
    async write(_key, contents) {
      const [{ mkdir, writeFile, rename, rm }, { randomUUID }, path] = await Promise.all([
        import("node:fs/promises"), import("node:crypto"), location(),
      ]);
      await mkdir(path.directory, { recursive: true });
      const temporary = path.join(path.directory, `embeddings-${randomUUID()}.tmp`);
      try {
        await writeFile(temporary, contents, { flag: "wx", mode: 0o600 });
        await rename(temporary, path.join(path.directory, "embeddings.json"));
      } finally { await rm(temporary, { force: true }); }
    },
  };
}
