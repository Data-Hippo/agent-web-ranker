---
name: agent-web-ranker
description: >-
  Programmatically optimize existing websites or launch new websites to score 90-100 across AI-agent
  readiness leaderboards (HubSpot AgentFirst, Agent Ready Report, Nagent, PulseAgent, HeyFeed,
  InfiniteWatch, Karumi, AvocadoScore, AgentReady.live, StartupHub), technical SEO, and AI search
  engines (ChatGPT, Claude, Gemini, Perplexity). Use when launching a new site, auditing agent
  readiness, generating .well-known manifests, deploying a public MCP server, registering in the
  Official MCP Registry, submitting IndexNow/Bing/GSC sitemaps, or diagnosing why a site is not
  ranking in AI assistants or Google.
---

# Agent Web Ranker

Open-source, battle-tested engineering and distribution playbook for taking any website from baseline to top-1% across technical SEO, AI search engines, and AI-agent readiness leaderboards as fast as possible.

## Transparency & Ethics Guardrails

Every technique in this playbook relies strictly on open standards, fast HTML, accurate structured data, and real distribution:

- **Never fake endpoints.** Only expose real public capabilities (grounded docs Q&A, guide indexes, real booking/contact flows). Never ship mock checkouts, fake OAuth, or private APIs.
- **Never cloak or spoof.** Do not serve different HTML by `User-Agent`, do not spoof third-party chat tags or cookies to trick scanners, and never hide prompt-injection text for LLMs.
- **Never fabricate proof.** Do not buy or invent reviews. Use real customer quotes where approved, or honest anonymized deployment profiles clearly labeled as under NDA.
- **Measure live production.** Always run `scripts/report.mjs` or `scripts/audit-site.mjs` against the deployed production URL, not just local builds.
- **Separate technical readiness from off-site authority.** Waves 1-3 max out technical checks in hours; Wave 4 (indexing, Bing URL submission, directories, and referring domains) drives non-brand mentions in Google, ChatGPT, and Claude over days to weeks.

## Execution Workflow (5 Waves)

### Wave 1: Lean HTML, Early H1, Fast Navigation & Clean Semantics
Scanners truncate large HTML documents (Nagent ~512 KB, HeyFeed ~600 KB), causing false failures on pricing, footer trust links, JSON-LD, and chat detection.

1. Keep homepage raw HTML **under 250 KB** (ideally `< 150 KB`) and place `<h1>` within the **first 50 KB** after `<body>`.
2. Never inline giant CSS bundles or 100 KB+ SVGs/Lotties. Serve external hashed CSS (`inlineStylesheets: 'never'` in Astro) with immutable cache headers (`Cache-Control: public, max-age=31536000, immutable`) and externalize large SVGs to `/assets/*.svg`.
3. Render core product value, vertical/category keywords in `<title>` and `<h1>`, buyer ICP, starting prices, integrations, and primary conversion link (`Book a demo`, `Contact`, or `Sign up`) in raw SSR/static HTML with zero JavaScript required.
4. Serve eligible `200 OK` public HTML with `Cache-Control: public, max-age=60` + `Vary: Accept` (keeping `Accept: text/markdown` and private routes safe), paired with a lightweight `fetch()` hover/viewport pre-warmer for HTML and hashed CSS. Safari ignores `<link rel="prefetch">`, so `fetch()` pre-warming speeds up both Safari and Chrome.
5. **Avoid empty `alt=""` decorative `<img>` tags:** Bing Webmaster Tools flags `<img alt="">` as missing alt text even inside `aria-hidden="true"`. Render purely decorative art via CSS `background` on `<span aria-hidden="true">` or inline `<svg aria-hidden="true">` so every `<img>` carries meaningful descriptive alt text.
6. Ensure a dedicated `/pricing/` page (reusing the same single-source pricing module as the homepage) so crawlers checking `/pricing` find currency amounts in raw HTML without JS.

### Wave 2: Crawler Access, Sitemaps, Structured Data, Markdown & Freshness
Read [`references/leaderboard-mechanics.md`](./references/leaderboard-mechanics.md) for exact scanner rules.

1. Publish explicit AI crawler groups (`OAI-SearchBot`, `GPTBot`, `ChatGPT-User`, `Claude-SearchBot`, `Claude-User`, `ClaudeBot`, `PerplexityBot`, `Google-Extended`, `Googlebot`, `Bingbot`, etc.) + `Content-Signal: search=yes, ai-input=yes, ai-train=yes` (or `ai-train=no` per policy) in `robots.txt`.
2. **List both `Sitemap: https://domain/sitemap-index.xml` AND the direct child `Sitemap: https://domain/sitemap-0.xml`** in `robots.txt`. Bing and OpenAI crawlers can stall on sitemap index wrappers while indexing direct child URL lists reliably.
3. Publish `/llms.txt`, `/llms-full.txt` (or `/site.md`), `/AGENTS.md`, AND lowercase `/agents.md` (`Content-Type: text/markdown; charset=utf-8`, served via edge middleware on case-insensitive macOS repos).
4. Support HTTP Markdown content negotiation (`Accept: text/markdown`) returning `Link: <https://domain/path>; rel="canonical"` and `Link: </.well-known/ard.json>; rel="ard"`.
5. Emit **top-level** `@type: "Organization"` JSON-LD (not only nested inside `@graph`) with `legalName`, `alternateName` (include legacy redirect domains), `email`, `address`, `areaServed`, `logo`, `contactPoint`, `potentialAction` (`ScheduleAction`), `knowsAbout`, and verified live `sameAs` URLs. Never emit double-fragment `@id` URIs (`#a#b`) or unpriced `Offer` objects.
6. Publish `/feed.xml` (RSS 2.0) with truthful `datePublished`/`dateModified` timestamps, `<link rel="alternate" type="application/rss+xml">`, and RFC 9116 `/.well-known/security.txt`.
7. Block staging/preview hosts (`https://*.pages.dev/*` -> `X-Robots-Tag: noindex, nofollow`) so crawlers never index stale duplicate hosts alongside your canonical domain.

### Wave 3: Real Public MCP Server, `/ask`, WebMCP & `.well-known/*` Suite
Run [`scripts/scaffold-manifests.mjs`](./scripts/scaffold-manifests.mjs) using [`templates/site.config.example.json`](./templates/site.config.example.json) to generate all discovery files automatically:

1. Deploy a real Streamable-HTTP MCP server at `POST /mcp` (start from [`templates/mcp-server.mjs`](./templates/mcp-server.mjs)):
   - Negotiate `protocolVersion` (`2025-06-18` and `2025-03-26`).
   - Declare JSON Schema `inputSchema`, **`outputSchema`** (matching `structuredContent` 1:1), and `annotations` (`readOnlyHint`, `destructiveHint`, `idempotentHint`) on every tool.
   - Enforce streaming request size caps (8 KB), rate limiting, strict URI allowlists on `resources/read`, and explicit user confirmation + validated `Idempotency-Key` on any write tool.
2. Expose `GET /ask?query=...` returning grounded JSON passages (`answered: false` and `passages: []` on unknown or out-of-scope queries).
3. Publish the complete, cross-consistent `.well-known/*` suite and link them via `<link rel="describedby">` / `<link rel="ard">` / `<link rel="api-catalog">` in `<head>`:
   - `/.well-known/ard.json` and `/.well-known/ai-catalog.json` (every entry MUST have `id`, `name`, `mediaType`, `url`, and NEVER both `url` and `data`, and no loose `"apis"` array).
   - `/.well-known/mcp/server-card.json` and `/.well-known/mcp.json` (MCP Server Card v1.0 with `$schema`, `serverInfo`, `protocolVersions`, `remotes`, `auth`).
   - `/.well-known/agent-card.json` AND `/.well-known/agent.json` (A2A card).
   - `/.well-known/agent-skills/index.json` (Agent Skills Discovery v0.2.0 with `type: "skill-md"` and exact `sha256:` digests of each `SKILL.md`).
   - `/.well-known/api-catalog` (RFC 9727) + `/openapi.json` (OpenAPI 3.1.0).
4. Add real, copyable MCP client connect commands (`npx -y mcp-remote https://domain/mcp` and `npx @modelcontextprotocol/inspector https://domain/mcp`) on `/docs/`.
5. Add progressive browser WebMCP (`navigator.modelContext.registerTool`) on public pages.
6. Add an "Open in AI" deep-link popover ([`templates/open-in-ai-widget.html`](./templates/open-in-ai-widget.html)) next to Markdown/agent controls with prefilled `?q=` links pointing to the current page's `.md` mirror for ChatGPT, Claude, Grok, and Perplexity, plus clipboard-copy fallback for Gemini.

### Wave 4: Official MCP Registry, Fast Indexing, Diagnostics & Off-Site Authority
Read [`references/off-site-authority.md`](./references/off-site-authority.md) for the complete distribution and AI-search debugging workflow.

1. Register `tld.domain/public-site` in the Official MCP Registry using [`scripts/publish-mcp-registry.sh`](./scripts/publish-mcp-registry.sh) (HTTP `.well-known/mcp-registry-auth` proof requires zero DNS edits).
2. Run [`scripts/ping-indexnow.mjs`](./scripts/ping-indexnow.mjs) immediately after every production deploy.
3. Verify the canonical domain in **Google Search Console**, import into **Bing Webmaster Tools** (feeds ChatGPT Search), submit `sitemap-index.xml`, `sitemap-0.xml`, and `feed.xml`, **inspect key subpages in Bing URL Inspection**, and manually push uncrawled buyer pages via Bing's **URL Submission** quota (100 URLs/day).
4. Verify real edge crawler logs (Cloudflare Security Events, Bot Fight Mode, AI Crawl Control / AI Audit, and server-side `$http_log` telemetry) to confirm `OAI-SearchBot`, `GPTBot`, `ChatGPT-User`, `bingbot`, and `ClaudeBot` receive `200 OK` without silent IP challenges.
5. Claim **ChatGPT Business Hub**, submit your MCP server to the **Claude Directory**, and claim category-matched third-party profiles (G2, Capterra, GetApp, Software Advice, Crunchbase, GitHub org, LinkedIn) using ONE consistent canonical domain, vertical category, and opening sentence. Wire verified live URLs into `Organization.sameAs`.
6. When testing sharper category keywords in homepage `<title>` and `<h1>`, use [`templates/ab-title-experiment.mjs`](./templates/ab-title-experiment.mjs) to run a privacy-safe, zero-flash 50/50 first-party A/B test without user-agent cloaking.

### Wave 5: One-Command Report & Scoreboard Verification

```bash
# 1. Generate a complete technical audit + live leaderboard scorecard + fix plan
node skills/agent-web-ranker/scripts/report.mjs https://your-domain.com

# 2. Save a visual self-contained HTML report (9/10 boards auto-populate; fill any remaining browser-verified score via --override so no rows stay blank)
node skills/agent-web-ranker/scripts/report.mjs https://your-domain.com --html report.html --override "AgentReady.live=100/100|10/10 READY|https://agentready.live/r/your-report"

# 3. Push fresh sitemap URLs to IndexNow after deploy
node skills/agent-web-ranker/scripts/ping-indexnow.mjs --host your-domain.com --key YOUR_KEY
```

## References & Templates

- **All 10 leaderboards & hidden traps:** [`references/leaderboard-mechanics.md`](./references/leaderboard-mechanics.md)
- **Off-site indexing, ChatGPT/Claude debugging & authority playbook:** [`references/off-site-authority.md`](./references/off-site-authority.md)
- **Greenfield day-0 site launch blueprint:** [`references/launch-checklist.md`](./references/launch-checklist.md)
- **Starter templates:** [`templates/`](./templates/) (`mcp-server.mjs`, `open-in-ai-widget.html`, `ab-title-experiment.mjs`, `jsonld-head.html`, `AGENTS.md.tmpl`, `site.config.example.json`)
- **Executable scripts:** [`scripts/`](./scripts/) (`report.mjs`, `audit-site.mjs`, `check-leaderboards.mjs`, `scaffold-manifests.mjs`, `ping-indexnow.mjs`, `publish-mcp-registry.sh`)
