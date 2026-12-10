# Branding and SEO

Emoji Match is a single-page tool. The production build includes the real branded empty chat in its HTML, and the browser hydrates that same React interface. No runtime frontend server, live OpenAI call, or message history is needed to generate it. The original minimal layout stays intact.

The build generates a descriptive page title and description, Open Graph and Twitter cards with image alt text, a canonical URL, WebSite/WebApplication JSON-LD, `robots.txt`, and a one-page sitemap. Structured data describes the actual app without fabricated ratings, pricing, or search actions. The favicon set, Apple touch icon, Safari pinned-tab mark and manifest all use the custom message/reaction mark.

## Choose the public subdomain

Set `SITE_URL` in the frontend's deployment build environment or `apps/web/.env` after choosing the final public origin. For example, **if this is the subdomain you choose**:

```sh
SITE_URL=https://emoji-match.cristianbgp.com bun run build
```

This is a configuration example, not an existing deployment. `SITE_URL` must be an absolute HTTP(S) origin, with no path, query, fragment or credentials. The app currently assumes hosting at the origin root. One origin drives the canonical link, `og:url`, absolute image URLs, JSON-LD IDs and sitemap URL, so they stay consistent. The setting is public; it contains no credentials.

Without `SITE_URL`, the build remains a usable **noindex preview** and omits canonical/structured-data URLs and sitemap output. Development is always noindex, even when a public origin is configured. For a staging build with a known origin, use `SITE_INDEXABLE=false`. An explicitly indexable build requires a public origin. The generated robots file lets crawlers read the page's noindex directive and excludes `/api/`; robots rules are not access control.

## Regenerate artwork

```sh
bun run --cwd apps/web generate:brand
```

The SVG master at `apps/web/public/brand/mark.svg` feeds the header, adaptive SVG favicon, PNG/ICO favicons, app icons and sharing images. The generator creates wide light/dark images (1200 × 630) and a square image (1200 × 1200), with editable SVG compositions. Primary social metadata uses the light wide card; the square card is listed as an alternate. The dark card is available for manual sharing. Platform preview themes cannot be selected through a light/dark CSS media query.

## Verify before launch

Build with the chosen origin, then inspect the built HTML's canonical URL, robots directive, OG image URLs, JSON-LD and actual initial content. Verify `/robots.txt`, `/sitemap.xml`, `/favicon.svg`, `/favicon.ico`, `/favicon-96.png`, `/site.webmanifest` and `/og/emoji-match.png` return their files on the deployment rather than an SPA fallback. Route `/api/*` to the independent API service.

After deployment, check the public URL with Search Console URL Inspection and a social preview debugger. Register the property and submit its sitemap in your own account. No deployment, domain registration, Search Console ownership, indexing or ranking is claimed by this implementation.

References: [Google JavaScript SEO](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics), [canonical URLs](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls), [Open Graph](https://ogp.me/) and [WebApplication schema](https://schema.org/WebApplication).
