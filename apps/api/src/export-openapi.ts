import { writeFile } from "node:fs/promises";
import { createApp } from "./app.js";

const document = createApp().getOpenAPIDocument({
  openapi: "3.0.0", info: { title: "Emoji Match API", version: "0.1.0" },
});
await writeFile(new URL("../openapi.json", import.meta.url), JSON.stringify(document, null, 2) + "\n");
console.log("Generated openapi.json from Hono route definitions.");
