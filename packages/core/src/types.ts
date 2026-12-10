import type OpenAI from "openai";
import type { CatalogEmoji } from "./catalog.js";

export interface MatchCandidate extends CatalogEmoji {
  similarity: number;
  probability: number | null;
}

export interface MatchResult {
  message: string;
  status: "matched" | "no_match" | "refused";
  emoji: string | null;
  name: string | null;
  id: string | null;
  confidence: number | null;
  candidates: MatchCandidate[];
  elapsedMs: number;
}

export interface IndexResult { count: number; cacheHit: boolean }
export interface MatcherStatus {
  configured: boolean;
  catalogSize: number;
  indexReady: boolean;
  embeddingModel: string;
  decisionModel: string;
}

/** Persistence for validated catalog embeddings; contains no user messages. */
export interface EmbeddingCache {
  read(key: string): Promise<string | null>;
  write(key: string, contents: string): Promise<void>;
}

export interface MatcherOptions {
  apiKey?: string;
  /** Defaults to the OS temporary directory; may be shared by CLI and server. */
  cacheDir?: string;
  /** Override filesystem persistence, for example with an R2 bucket. Takes precedence over cacheDir. */
  cache?: EmbeddingCache;
  /** An existing OpenAI client, for custom transport settings or testing. */
  client?: OpenAI;
}

export interface EmojiMatcher {
  assignEmoji(message: string): Promise<MatchResult>;
  prepareIndex(): Promise<IndexResult>;
  getStatus(): Promise<MatcherStatus>;
}

export class EmojiMatchError extends Error {
  constructor(public readonly code: "invalid_message" | "missing_key" | "invalid_response", message: string) {
    super(message);
    this.name = "EmojiMatchError";
  }
}
