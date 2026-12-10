# Emoji Match identity

**Your words, in one emoji.**

The mark pairs a rounded message shape with the smiling reaction attached beneath it. It describes the product's central interaction: a message becomes an emoji match. Two small lines identify the message, while the face adds the only playful detail. Transparent counters and a four-unit separation keep both shapes readable on different backgrounds.

![Identity in light and dark](identity.png)

The identity uses charcoal `#252528`, off-white `#f5f5f3`, and the existing system typeface. In the app, the mark inherits the foreground color and the name uses a restrained semibold weight. Let emojis provide expressive color. Do not add a gradient, drop shadow, glow, extra enclosing badge, or animation to the mark.

The editable vector master is [mark.svg](../../apps/web/public/brand/mark.svg). Its `mark` group is also referenced directly by the header SVG, so artwork updates remain consistent. Use a 64-unit square, retain its proportions, and leave at least eight units of clear space around it. Prefer a 24–32px mark in interface chrome; the favicon is exported specifically for smaller sizes. [wordmark.svg](../../apps/web/public/brand/wordmark.svg) is a portable lockup with system-font text. Typography is live text, so its exact rendering follows available fonts.

| Asset | Location | Use |
| --- | --- | --- |
| Adaptive SVG favicon | `apps/web/public/favicon.svg` | Charcoal in light appearance, off-white in dark appearance |
| PNG favicons | `apps/web/public/favicon-32.png`, `favicon-96.png` | Fixed charcoal tile with white mark |
| ICO favicon | `apps/web/public/favicon.ico` | Embedded 16px, 32px and 48px PNGs |
| Apple touch icon | `apps/web/public/apple-touch-icon.png` | Opaque 180px square for the platform's own mask |
| App icons | `apps/web/public/icon-192.png`, `icon-512.png` | Opaque square tiles |
| Maskable icon | `apps/web/public/icon-maskable-512.png` | Reduced mark inside the central safe zone |
| App icon vector | `apps/web/public/brand/icon.svg` | Editable source for square app exports |
| Primary Open Graph image | `apps/web/public/og/emoji-match.png` | 1200 × 630 light image; primary OG/Twitter card |
| Alternate dark image | `apps/web/public/og/emoji-match-dark.png` | 1200 × 630 dark image for manual use |
| Square sharing image | `apps/web/public/og/emoji-match-square.png` | 1200 × 1200; second OG image for square contexts |
| Sharing sources | `apps/web/public/brand/emoji-match*-og.svg` | Editable light/dark/square compositions |
| Original sharing URL | `apps/web/public/social-card.png` | Preserved as an alias of the light image |

The browser metadata and web manifest reference these checked-in assets. This supplies app identity and home-screen artwork; it does not add offline behavior. The browser favicon adapts to light/dark appearance. Social cards are static images; their appearance does not automatically follow a recipient's theme.

Run `bun run --cwd apps/web generate:brand` to regenerate the complete favicon, app-icon and sharing set from the SVG master. Sharp is a development-only asset tool and is not included in the app bundle. The generator preserves the original sharing URL for cached links.

Set the final public origin with `SITE_URL` as described in [SEO setup](../seo.md). Metadata, canonical URLs, JSON-LD, robots and sitemap are generated together; no public origin is hardcoded. A third-party crawler preview cannot be verified on localhost.
