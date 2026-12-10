import { OpenAPIHono, createRoute } from "@hono/zod-openapi";
import { swaggerUI } from "@hono/swagger-ui";
import { bodyLimit } from "hono/body-limit";
import { createEmojiMatcher, EmojiMatchError } from "@cristianbgp/emoji-match-core";
import type { EmojiMatcher } from "@cristianbgp/emoji-match-core";
import { ErrorSchema, IndexSchema, MatchSchema, MessageSchema, StatusSchema } from "./schemas.js";

const errors = {
  400: { description: "Invalid message", content: { "application/json": { schema: ErrorSchema } } },
  502: { description: "Upstream service failed", content: { "application/json": { schema: ErrorSchema } } },
  503: { description: "OpenAI is not configured", content: { "application/json": { schema: ErrorSchema } } },
};

export function createApp(matcher: EmojiMatcher = createEmojiMatcher()) {
  const app = new OpenAPIHono({
    defaultHook: (result, context) => {
      if (!result.success) return context.json({ error: "Enter a message between 1 and 2,000 characters.", code: "invalid_message" }, 400);
    },
  });

  app.use("/api/*", bodyLimit({ maxSize: 16_384, onError: (context) =>
    context.json({ error: "The request is too large.", code: "request_too_large" }, 413) }));
  app.use("/api/*", async (context, next) => {
    context.header("Cache-Control", "no-store");
    await next();
  });

  app.get("/api/health", (context) => context.json({ ok: true }));
  app.openapi(createRoute({
    method: "get", path: "/api/status", operationId: "getMatcherStatus",
    responses: { 200: { description: "Configuration and catalog status", content: { "application/json": { schema: StatusSchema } } }, ...errors },
  }), async (context) => context.json(StatusSchema.parse(await matcher.getStatus()), 200));

  app.openapi(createRoute({
    method: "post", path: "/api/match", operationId: "matchEmoji",
    request: { body: { required: true, content: { "application/json": { schema: MessageSchema } } } },
    responses: { 200: { description: "Selected emoji or explicit no-match/refusal", content: { "application/json": { schema: MatchSchema } } }, ...errors },
  }), async (context) => {
    const { message } = context.req.valid("json");
    return context.json(MatchSchema.parse(await matcher.assignEmoji(message)), 200);
  });

  app.openapi(createRoute({
    method: "post", path: "/api/prepare", operationId: "prepareEmojiIndex",
    responses: { 200: { description: "Prepared the complete catalog index", content: { "application/json": { schema: IndexSchema } } }, ...errors },
  }), async (context) => context.json(IndexSchema.parse(await matcher.prepareIndex()), 200));

  app.onError((error, context) => {
    if (error instanceof EmojiMatchError) {
      const status = error.code === "missing_key" ? 503 : error.code === "invalid_message" ? 400 : 502;
      return context.json({ error: error.message, code: error.code }, status);
    }
    // Do not expose upstream response bodies, filesystem paths, or credentials.
    return context.json({ error: "The matching service couldn't complete the request. Check your API configuration and try again.", code: "service_error" }, 502);
  });
  app.doc("/api/openapi.json", { openapi: "3.0.0", info: { title: "Emoji Match API", version: "0.1.0" } });
  app.get("/api/docs", (context, next) => {
    context.header("X-Robots-Tag", "noindex, nofollow");
    return next();
  }, swaggerUI({
    title: "Emoji Match API", url: "/api/openapi.json", version: "5.36.0",
    deepLinking: true, displayRequestDuration: true, defaultModelsExpandDepth: 0,
    validatorUrl: "",
  }));
  return app;
}
