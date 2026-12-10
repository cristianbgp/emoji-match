import { defineConfig } from "orval";

export default defineConfig({
  cli: {
    input: "../api/openapi.json",
    output: {
      target: "./src/api/generated.ts", client: "fetch",
      override: {
        fetch: { includeHttpResponseReturnType: false },
        mutator: { path: "./src/api/fetcher.ts", name: "apiFetch" },
      },
    },
  },
  validation: {
    input: "../api/openapi.json",
    output: {
      target: "./src/api/schemas.ts", client: "zod",
      override: { zod: { version: 4, generateReusableSchemas: true, generate: { response: true, body: true }, generateEachHttpStatus: true } },
    },
  },
});
