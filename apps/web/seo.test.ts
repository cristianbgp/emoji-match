// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { createSeo } from "./seo";

function documentFor(options: Parameters<typeof createSeo>[0]) {
  const result = createSeo(options);
  const doc = document.implementation.createHTMLDocument();
  for (const tag of result.tags) {
    const element = doc.createElement(tag.tag);
    for (const [key, value] of Object.entries(tag.attrs ?? {})) element.setAttribute(key, String(value));
    element.textContent = String(tag.children ?? "");
    doc.head.append(element);
  }
  return { ...result, doc };
}

describe("public site metadata", () => {
  it("uses one configured origin for canonical, social images, structured data and sitemap", () => {
    const { doc, robots, sitemap, indexable } = documentFor({ siteUrl: "https://emoji.example.org" });
    expect(indexable).toBe(true);
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe("https://emoji.example.org/");
    expect(doc.querySelector('meta[property="og:url"]')?.getAttribute("content")).toBe("https://emoji.example.org/");
    expect(doc.querySelector('meta[property="og:image"]')?.getAttribute("content")).toBe("https://emoji.example.org/og/emoji-match.png");
    expect(doc.querySelector('meta[name="twitter:image"]')?.getAttribute("content")).toBe("https://emoji.example.org/og/emoji-match.png");
    expect(doc.querySelector('meta[name="robots"]')?.getAttribute("content")).toContain("index, follow");
    expect(robots).toContain("Sitemap: https://emoji.example.org/sitemap.xml");
    const xml = new DOMParser().parseFromString(sitemap!, "application/xml");
    expect(xml.querySelector("parsererror")).toBeNull();
    expect(xml.querySelector("loc")?.textContent).toBe("https://emoji.example.org/");
    const graph = JSON.parse(doc.querySelector('script[type="application/ld+json"]')!.textContent!);
    expect(graph["@graph"][1]).toMatchObject({ "@type": "WebApplication", url: "https://emoji.example.org/", name: "Emoji Match" });
    expect(graph["@graph"][1].offers).toBeUndefined();
    expect(graph["@graph"][1].aggregateRating).toBeUndefined();
  });

  it("does not invent a deployment URL or publish a sitemap before an origin is chosen", () => {
    const { doc, indexable, sitemap, robots } = documentFor({});
    expect(indexable).toBe(false);
    expect(doc.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("noindex, nofollow");
    expect(doc.querySelector('link[rel="canonical"]')).toBeNull();
    expect(doc.querySelector('script[type="application/ld+json"]')).toBeNull();
    expect(sitemap).toBeUndefined();
    expect(robots).not.toContain("Sitemap:");
    expect(robots).toContain("Allow: /");
  });

  it.each([{ development: true }, { indexable: "false" }])("keeps previews out of indexing even with a public URL: %j", (preview) => {
    const { doc, sitemap } = documentFor({ siteUrl: "https://emoji.example.org", ...preview });
    expect(doc.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe("noindex, nofollow");
    expect(sitemap).toBeUndefined();
  });

  it.each(["localhost", "api.emoji-match.localhost", "127.0.0.1", "[::1]"])("does not index local origin %s", (host) => {
    expect(createSeo({ siteUrl: `http://${host}` }).indexable).toBe(false);
  });

  it.each(["example.org", "javascript:alert(1)", "https://user:password@example.org", "https://example.org/app", "https://example.org/?x=1", "https://example.org/#fragment"])("rejects an invalid origin %s", (siteUrl) => {
    expect(() => createSeo({ siteUrl })).toThrow("SITE_URL");
  });

  it("rejects invalid indexability configuration", () => {
    expect(() => createSeo({ indexable: "yes" })).toThrow("SITE_INDEXABLE");
    expect(() => createSeo({ indexable: "true" })).toThrow("public SITE_URL");
  });
});
