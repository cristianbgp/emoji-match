import { z } from "@hono/zod-openapi";

export const ErrorSchema = z.object({ error: z.string(), code: z.string() }).openapi("ApiError");
export const MessageSchema = z.object({ message: z.string().trim().min(1).max(2000) }).openapi("MessageInput");
export const CandidateSchema = z.object({
  id: z.string(), emoji: z.string(), name: z.string(), keywords: z.array(z.string()), category: z.string(),
  similarity: z.number(), probability: z.number().nullable(),
}).openapi("MatchCandidate");
export const MatchSchema = z.object({
  message: z.string(), status: z.enum(["matched", "no_match", "refused"]),
  emoji: z.string().nullable(), name: z.string().nullable(), id: z.string().nullable(),
  confidence: z.number().nullable(), candidates: z.array(CandidateSchema), elapsedMs: z.number(),
}).openapi("MatchResult");
export const StatusSchema = z.object({
  configured: z.boolean(), catalogSize: z.number().int(), indexReady: z.boolean(),
  embeddingModel: z.string(), decisionModel: z.string(),
}).openapi("MatcherStatus");
export const IndexSchema = z.object({ count: z.number().int(), cacheHit: z.boolean() }).openapi("IndexResult");
