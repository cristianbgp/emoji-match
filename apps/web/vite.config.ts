import { createServer, defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { seoPlugin } from "./seo.ts";

export default defineConfig(({ command, mode }) => {
  const root = fileURLToPath(new URL(".", import.meta.url));
  const env = loadEnv(mode, root, ["SITE_", "EMOJI_MATCH_API_URL"]);
  const resolve = { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } };
  return {
    plugins: [react(), tailwindcss(), seoPlugin({ siteUrl: env.SITE_URL, indexable: env.SITE_INDEXABLE, development: command === "serve" }, async (devServer) => {
      // Vite resolves the app's TSX and aliases; no server ships in the static build.
      const server = devServer ?? await createServer({ root, configFile: false, plugins: [react()], resolve, cacheDir: ".cache/prerender", optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, watch: null, hmr: false, ws: false, preTransformRequests: false }, appType: "custom" });
      try { return (await server.ssrLoadModule("/prerender.tsx")).renderApp() as string; }
      finally { if (!devServer) await server.close(); }
    })],
    resolve,
    server: {
      allowedHosts: ["emoji-match.localhost"],
      proxy: { "/api": env.EMOJI_MATCH_API_URL ?? "http://127.0.0.1:3001" },
    },
  };
});
