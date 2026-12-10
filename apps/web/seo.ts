import type { HtmlTagDescriptor, Plugin, ViteDevServer } from "vite";

export const site = {
  name: "Emoji Match",
  title: "Emoji Match — AI Emoji Matcher for Your Messages",
  description: "Find the emoji that captures your message. Emoji Match uses AI to match your words with one emoji, with decision scores and alternative candidates to explore.",
  tagline: "Your words, in one emoji.",
  imageAlt: "Emoji Match. Your words, in one emoji. A message paired with a smiling reaction.",
};

export function createSeo(options: { siteUrl?: string; indexable?: string; development?: boolean }) {
  let url: URL | undefined;
  if (options.siteUrl?.trim()) {
    try { url = new URL(options.siteUrl.trim()); } catch { throw new Error("SITE_URL must be an absolute http(s) origin."); }
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== "/") {
      throw new Error("SITE_URL must be an http(s) origin without credentials, path, query or fragment.");
    }
  }
  if (options.indexable !== undefined && !["true", "false"].includes(options.indexable)) {
    throw new Error("SITE_INDEXABLE must be true or false.");
  }
  const canonical = url ? `${url.origin}/` : undefined;
  const local = url && (url.hostname === "localhost" || url.hostname.endsWith(".localhost") || url.hostname.startsWith("127.") || url.hostname === "[::1]");
  const indexable = !options.development && Boolean(canonical) && !local && options.indexable !== "false";
  if (!options.development && options.indexable === "true" && (!canonical || local)) {
    throw new Error("Indexable builds require a public SITE_URL.");
  }
  const asset = (path: string) => canonical ? new URL(path, canonical).href : path;
  const meta = (name: string, content: string, property = false): HtmlTagDescriptor => ({ tag: "meta", attrs: { [property ? "property" : "name"]: name, content }, injectTo: "head" });
  const tags: HtmlTagDescriptor[] = [
    { tag: "title", children: site.title, injectTo: "head" },
    meta("description", site.description),
    meta("application-name", site.name),
    meta("apple-mobile-web-app-title", site.name),
    meta("robots", indexable ? "index, follow, max-image-preview:large" : "noindex, nofollow"),
    meta("og:type", "website", true),
    meta("og:site_name", site.name, true),
    meta("og:locale", "en_US", true),
    meta("og:title", `${site.name} — ${site.tagline}`, true),
    meta("og:description", site.description, true),
    meta("og:image", asset("/og/emoji-match.png"), true),
    meta("og:image:type", "image/png", true),
    meta("og:image:width", "1200", true),
    meta("og:image:height", "630", true),
    meta("og:image:alt", site.imageAlt, true),
    meta("og:image", asset("/og/emoji-match-square.png"), true),
    meta("og:image:type", "image/png", true),
    meta("og:image:width", "1200", true),
    meta("og:image:height", "1200", true),
    meta("og:image:alt", `${site.name}. ${site.tagline}`, true),
    meta("twitter:card", "summary_large_image"),
    meta("twitter:title", `${site.name} — ${site.tagline}`),
    meta("twitter:description", site.description),
    meta("twitter:image", asset("/og/emoji-match.png")),
    meta("twitter:image:alt", site.imageAlt),
  ];
  if (canonical) {
    tags.push({ tag: "link", attrs: { rel: "canonical", href: canonical }, injectTo: "head" }, meta("og:url", canonical, true));
    const graph = {
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "WebSite", "@id": `${canonical}#website`, url: canonical, name: site.name, description: site.description, inLanguage: "en" },
        { "@type": "WebApplication", "@id": `${canonical}#app`, url: canonical, name: site.name, description: site.description,
          applicationCategory: "UtilitiesApplication", operatingSystem: "Any", browserRequirements: "Requires JavaScript and an internet connection.",
          inLanguage: "en", image: asset("/og/emoji-match.png"), featureList: ["Match a message to an emoji", "Explore decision scores and alternative candidates"],
          isPartOf: { "@id": `${canonical}#website` } },
      ],
    };
    tags.push({ tag: "script", attrs: { type: "application/ld+json" }, children: JSON.stringify(graph).replace(/</g, "\\u003c"), injectTo: "head" });
  }
  // Let crawlers read noindex on previews; blocking the page would hide that directive.
  const robots = `User-agent: *\nAllow: /\nDisallow: /api/\n${indexable ? `\nSitemap: ${canonical}sitemap.xml\n` : ""}`;
  const sitemap = indexable ? `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${canonical}</loc></url></urlset>\n` : undefined;
  return { canonical, indexable, tags, robots, sitemap };
}

export function seoPlugin(options: Parameters<typeof createSeo>[0], renderApp: (server?: ViteDevServer) => string | Promise<string>): Plugin {
  const seo = createSeo(options);
  return {
    name: "emoji-match-seo",
    transformIndexHtml: { order: "pre", handler: async (html, context) => ({ html: html.replace("<!--app-html-->", await renderApp(context.server)), tags: seo.tags }) },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.url?.split("?")[0] !== "/robots.txt") return next();
        response.setHeader("Content-Type", "text/plain; charset=utf-8");
        response.end(seo.robots);
      });
    },
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "robots.txt", source: seo.robots });
      if (seo.sitemap) this.emitFile({ type: "asset", fileName: "sitemap.xml", source: seo.sitemap });
      if (!seo.canonical) this.warn("SITE_URL is unset: built a noindex preview without canonical URL or sitemap. Set SITE_URL to the final public origin for an indexable build.");
    },
  };
}
