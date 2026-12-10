import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type OpenAI from "openai";
import { z } from "zod";
import { getCatalog } from "./catalog.js";
import { EmojiMatchError } from "./types.js";

export const EMBEDDING_MODEL = "text-embedding-3-small";
export const DIMENSIONS = 256;
// The pinned base catalog fits in one request (API limit: 2,048 inputs).
const BATCH_SIZE = 2048;
const catalog = getCatalog();
const fingerprint = createHash("sha256").update(JSON.stringify({
  catalog, model: EMBEDDING_MODEL, dimensions: DIMENSIONS, version: 1,
})).digest("hex");

const vectorSchema = z.array(z.number().finite()).length(DIMENSIONS);
const cacheSchema = z.object({
  fingerprint: z.literal(fingerprint),
  ids: z.array(z.string()).length(catalog.length),
  vectors: z.array(vectorSchema).length(catalog.length),
});
export type CatalogIndex = z.infer<typeof cacheSchema>;

function normalize(vector: number[]): number[] {
  const norm = Math.hypot(...vector);
  if (!Number.isFinite(norm) || norm === 0) {
    throw new EmojiMatchError("invalid_response", "OpenAI returned an unusable embedding vector.");
  }
  return vector.map((value) => value / norm);
}

export async function embed(client: OpenAI, input: string[]): Promise<number[][]> {
  const response = await client.embeddings.create({
    model: EMBEDDING_MODEL, input, dimensions: DIMENSIONS, encoding_format: "float",
  });
  const parsed = z.array(z.object({ index: z.number().int().min(0).max(input.length - 1), embedding: vectorSchema }))
    .length(input.length).safeParse(response.data);
  if (!parsed.success || new Set(parsed.data.map((row) => row.index)).size !== input.length) {
    throw new EmojiMatchError("invalid_response", "OpenAI returned an incomplete or invalid embedding batch. Try again.");
  }
  return parsed.data.sort((a, b) => a.index - b.index).map((row) => normalize(row.embedding));
}

export class EmbeddingIndex {
  private memory?: CatalogIndex;
  private preparing?: Promise<{ index: CatalogIndex; cacheHit: boolean }>;

  constructor(private readonly directory: string, private readonly getClient: () => OpenAI) {}

  async read(): Promise<CatalogIndex | null> {
    if (this.memory) return this.memory;
    let contents: string;
    try {
      contents = await readFile(join(this.directory, "embeddings.json"), "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
    let json: unknown;
    try { json = JSON.parse(contents); } catch { return null; }
    const parsed = cacheSchema.safeParse(json);
    if (!parsed.success || parsed.data.ids.some((id, i) => id !== catalog[i]?.id)) return null;
    try {
      parsed.data.vectors = parsed.data.vectors.map(normalize);
    } catch { return null; }
    this.memory = parsed.data;
    return this.memory;
  }

  async prepare(): Promise<{ index: CatalogIndex; cacheHit: boolean }> {
    if (this.preparing) return this.preparing;
    this.preparing = this.build();
    try { return await this.preparing; } finally { this.preparing = undefined; }
  }

  private async build(): Promise<{ index: CatalogIndex; cacheHit: boolean }> {
    const cached = await this.read();
    if (cached) return { index: cached, cacheHit: true };
    const client = this.getClient();
    const vectors: number[][] = [];
    for (let start = 0; start < catalog.length; start += BATCH_SIZE) {
      const descriptions = catalog.slice(start, start + BATCH_SIZE).map((entry) =>
        `${entry.name}. Category: ${entry.category}. Keywords: ${entry.keywords.join(", ")}.`,
      );
      vectors.push(...await embed(client, descriptions));
    }
    const index: CatalogIndex = { fingerprint, ids: catalog.map((entry) => entry.id), vectors };
    await mkdir(this.directory, { recursive: true });
    const temporary = join(this.directory, `embeddings-${randomUUID()}.tmp`);
    try {
      await writeFile(temporary, JSON.stringify(index), { flag: "wx", mode: 0o600 });
      await rename(temporary, join(this.directory, "embeddings.json"));
    } finally {
      await rm(temporary, { force: true });
    }
    this.memory = index;
    return { index, cacheHit: false };
  }
}
