import { z } from "zod";
import { createApp } from "./app.js";

const config = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  HOST: z.string().default("127.0.0.1"),
}).parse(process.env);

const server = Bun.serve({ port: config.PORT, hostname: config.HOST, idleTimeout: 255, fetch: createApp().fetch });
console.log(`Emoji Match API listening at ${server.url}`);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => { server.stop(true); process.exit(0); });
}
