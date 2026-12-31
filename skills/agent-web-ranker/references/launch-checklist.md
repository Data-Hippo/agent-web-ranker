# Greenfield Website Day-0 Launch Blueprint

Use this checklist whenever launching a brand-new site so it starts at 95-100 technical readiness on Day 1 instead of retrofitting later.

## Architecture Decisions (Before Writing Page 1)

- **Framework:** Static-first / SSR (Astro, Next.js static/SSR, SvelteKit) deployed on Cloudflare Pages/Workers or Vercel with edge middleware. Never ship an empty `<div id="root"></div>` SPA shell for marketing or docs pages.
- **CSS, Caching & Media Budget:**
  - External hashed stylesheets (`inlineStylesheets: 'never'`), immutable cache (`max-age=31536000, immutable`).
  - Public `200 OK` HTML served with `Cache-Control: public, max-age=60` + `Vary: Accept`, plus a lightweight `fetch()` hover/viewport pre-warmer for instant Safari + Chrome navigation.
  - Zero inline SVGs > 15 KB; externalize illustrations/diagrams to `/assets/*.svg`.
  - Zero decorative `<img alt="">` elements (use CSS `background` on `<span aria-hidden="true">` or inline `<svg aria-hidden="true">` so Bing Webmaster Tools reports 0 alt-text warnings).
  - Target homepage raw HTML `< 150 KB`, `<h1>` within first 20 KB of `<body>`.
- **Single-Source Pricing:**
  - Store plan names, starting prices, and Offer JSON-LD in ONE shared module.
  - Render pricing on BOTH `/#pricing` and a dedicated `/pricing/` route from that single source; keep `/docs/*` free of duplicated numbers.
- **URL & Content Taxonomy:**
  - `/`: Explicit buyer-category `<title>` and `<h1>`, clear ICP, pricing tiers, anonymized/named outcomes, and primary CTA (`Book a demo` / `Start free` / `Contact`) in raw HTML.
  - `/pricing/`: Dedicated canonical pricing page with currency figures in raw HTML + priced `Offer` JSON-LD (omit `Offer` for custom tiers).
  - `/docs/`: Buyer-language overview, technical architecture, and real `npx` / `curl` quickstart commands.
  - `/docs/<use-case>/`: Dedicated pages titled in buyers' exact search phrases (open each with a plain 2-sentence answer: what it does, who it suits, integrations, starting price pointer).
  - `/docs/integrations/`: Named platforms, protocols, warehouses, and deployment model.
  - `/compare/<competitor>/`: Fair, public-source architectural comparisons against top 3-4 category incumbents.
  - `/contact/`: Frictionless conversion page (calendar scheduler or minimal form, zero CAPTCHA on initial load, name + work email only).
  - `/privacy/`, `/terms/`: Real trust pages linked from footer.

## Machine-Readable Surface (Generate with `scripts/scaffold-manifests.mjs`)

- [ ] `https://*.pages.dev/*` -> `X-Robots-Tag: noindex, nofollow` in `_headers` (prevents staging/preview URLs from competing with the canonical domain)
- [ ] Visible HQ city, state, and target country in footer and `/contact/` + `address` & `areaServed` in `Organization` JSON-LD
- [ ] `robots.txt` with explicit AI crawler rules + `Content-Signal` + BOTH `Sitemap: .../sitemap-index.xml` AND `Sitemap: .../sitemap-0.xml`
- [ ] `sitemap-index.xml` + `sitemap-0.xml` (only canonical, indexable URLs)
- [ ] `/feed.xml` (RSS 2.0) linked via `<link rel="alternate" type="application/rss+xml">`
- [ ] `/llms.txt` and `/llms-full.txt` (or `/site.md`)
- [ ] `/AGENTS.md` and lowercase `/agents.md` (`text/markdown; charset=utf-8`, served via middleware on macOS repos)
- [ ] `Accept: text/markdown` negotiation returning `Link: <canonical>; rel="canonical"` and `Link: </.well-known/ard.json>; rel="ard"`
- [ ] `/.well-known/security.txt` (RFC 9116)
- [ ] `/.well-known/ard.json` and `/.well-known/ai-catalog.json` (every entry has `id`, `name`, `mediaType`, `url`, no `data`)
- [ ] `/.well-known/mcp/server-card.json` and `/.well-known/mcp.json` (MCP Server Card v1.0)
- [ ] `/.well-known/agent-card.json` and `/.well-known/agent.json` (A2A)
- [ ] `/.well-known/agent-skills/index.json` (v0.2.0 with `type: "skill-md"` and build-verified `sha256:` digests)
- [ ] `/.well-known/api-catalog` (RFC 9727) + `/openapi.json` (OpenAPI 3.1.0)
- [ ] `POST /mcp` (Streamable-HTTP MCP with `outputSchema`, `2025-06-18`/`2025-03-26` negotiation, rate limit, 8 KB streaming body cap)
- [ ] `GET /ask?query=...` (grounded public Q&A)
- [ ] Browser WebMCP progressive enhancement (`navigator.modelContext.registerTool`)
- [ ] "Open in AI" popover (`templates/open-in-ai-widget.html`) linking to `.md` mirrors for ChatGPT, Claude, Gemini, Grok, Perplexity
- [ ] Top-level `Organization` JSON-LD + `@graph` `WebPage`/`WebSite`/`SoftwareApplication` + `datePublished`/`dateModified` + `ScheduleAction` + `FAQPage`

## Day-0 Post-Deploy Verification & Launch Sequence

1. Run `node skills/agent-web-ranker/scripts/report.mjs https://your-domain.com` -> confirm 0 failures and save baseline scorecard.
2. Run `node skills/agent-web-ranker/scripts/ping-indexnow.mjs --host your-domain.com --key <KEY>` -> confirm HTTP 200.
3. Run `skills/agent-web-ranker/scripts/publish-mcp-registry.sh` -> confirm `status: "active"` on `registry.modelcontextprotocol.io`.
4. Verify in Google Search Console -> one-click import to Bing Webmaster Tools -> submit `sitemap-index.xml`, `sitemap-0.xml`, and `feed.xml`, and push core subpages via Bing URL Submission.
5. Check Cloudflare Security Events & AI Crawl Control to confirm `OAI-SearchBot`, `GPTBot`, and `ClaudeBot` are allowed without challenges.
