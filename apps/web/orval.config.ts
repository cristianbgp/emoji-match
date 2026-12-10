import { defineConfig } from "orval";

export default defineConfig({
  emojiMatch: {
    input: "../api/openapi.json",
    output: {
      target: "./src/api/generated.ts", client: "react-query", httpClient: "fetch",
      override: {
        fetch: { includeHttpResponseReturnType: false },
        mutator: { path: "./src/api/fetcher.ts", name: "apiFetch" },
      },
    },
  },
});
