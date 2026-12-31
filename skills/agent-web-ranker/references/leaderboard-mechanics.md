# Leaderboard Mechanics & Hidden Traps (All 10 Boards)

Empirical scoring rules observed across the 10 major AI-agent readiness and technical SEO scanners. Use this as a diagnostic lookup whenever a board drops unexpected points.

## Quick Overview of All 10 Boards

| Leaderboard | URL | What it measures | Realistic Target (B2B Demo / SaaS) |
|---|---|---|---|
| **HubSpot AgentFirst** | `https://agentfirst.ai` | Findability (25), Legibility (30), Chatability (10), Convertability (35) | 95-98/100 (Top 10 globally) |
| **AvocadoScore** | `https://avocadoscore.io` | AI Readiness (18 checks), Technical SEO (12 checks), Mobile Lighthouse Speed | 100 AI / 100 SEO / 95+ Speed |
| **Agent Ready Report** | `https://agentreadyreport.com` | 41 open-standard checks (Find, Read, Use) | 100/100 (tied #1) |
| **PulseAgent** | `https://pulseagent.io` | 5-stage AI buyer journey audit | 100/100 (5/5 stages) |
| **AgentReady.live** | `https://agentready.live` | 10 core agent discovery and access checks | 100/100 (10/10 READY) |
| **Nagent** | `https://agentready.nagent.ai` | Readable (40), Findable (20), Usable (40) + MCP Registry bonus (800K+ sites) | 93-97/100 (Grade A) |
| **InfiniteWatch** | `https://infinitewatch.ai/agent-ready` | 47 technical + discovery checks | 89+/100 (99th percentile; 45/47 open-standard) |
| **HeyFeed** | `https://heyfeed.ai/en/agent-score` | Understood (40%), Actionable (35%), Payable (25%) | 87+/100 (demo-led B2B caps Payable at 50) |
| **Karumi** | `https://karumi.ai/agent-ready` | Level 1-5 Agent-Native grading across bots, ARD, MCP, pricing, demo | 83-93/100 (Level 5 Agent-Native) |
| **StartupHub** | `https://www.startuphub.ai` | Agent readiness + interactive account-gated live evaluation | Grade A/B |

---

## 1. Silent HTML Truncation Traps (Nagent 512 KB, HeyFeed 600 KB)

- **Symptom:** Your pricing, footer links (`/privacy/`, `/terms/`), chat widget, or JSON-LD exist on the page, yet scanners report them missing.
- **Root cause:** Inlined CSS bundles (`inlineStylesheets: 'always'`) or large inline SVG/Lottie animations push `<h1>`, pricing, and footer markup past scanner byte cutoffs.
- **Fix:** Serve external hashed CSS (`inlineStylesheets: 'never'` in Astro) with immutable caching, externalize large SVGs to `/assets/*.svg` (lazy-loaded), keep homepage raw HTML `< 250 KB`, and keep `<h1>` within `50 KB` of `<body>`.

## 2. HubSpot AgentFirst (`agentfirst.ai`): 100 pts

- **Findability (25):**
  - `AI assistants name the business` (10 pts): Runs 5 fresh non-brand buyer queries each on ChatGPT, Claude, and Gemini (15 total). Gemini indexes Google fast; Claude responds to Brave + crisp buyer-question pages + comparisons; ChatGPT responds to Bing index coverage (manual URL submission + direct `sitemap-0.xml`), `OAI-SearchBot` crawlability, category-matched directories, and explicit category wording in homepage `<title>` and `<h1>`.
  - `Structured data` (2 pts): Every `Offer` in homepage JSON-LD **must** have a numeric `price` and `priceCurrency`. Do NOT emit an `Offer` without a `price` for custom/enterprise tiers (describe custom tiers in page text only).
  - `Domain alias trap`: If an older domain 301-redirects to your canonical domain, include the old domain in `Organization.alternateName` and `llms.txt` so name-lookup queries resolve cleanly.
- **Legibility (30):**
  - Raw HTML without JS must clearly answer 5 buyer questions: (1) Pricing/tiers, (2) How to book/contact, (3) Integrations/tools, (4) Who it is for (explicit company sizes + personas), (5) Customer proof (named case studies or detailed anonymized deployment profiles with practice/company size, stack, starting problem, timeline, measured result, and NDA note).
- **Chatability (10):**
  - `Publishes an endpoint for agents` (4 pts): `/openapi.json`, `/.well-known/mcp.json`, `/.well-known/agent.json`, `/.well-known/agent-card.json`.
  - `Chat answers a buyer question` (4 pts): Live browser agent clicks chat, types a question, and expects a direct sourced answer **without** an email/phone gate or cookie wall.
  - `The site offers chat` (2 pts): Separate static vendor script detector (`chat_widgets`). Empirically, sites scoring `2/2` run recognized third-party chat embeds (HubSpot Chat, Zendesk, Intercom, Drift, Crisp). Custom first-party chat widgets reliably earn `0/2` detection + `4/4` answers = `8/10` (still enough for 95-98/100 Top 5 globally). **Never spoof vendor tags or cookies.** Also watch out: if you install a third-party widget that puts up a cookie banner or email gate, `Chat answers` drops `4/4 -> 2/4` for zero net gain.
- **Convertability (35):**
  - Booking/checkout link within 2 clicks from raw homepage HTML, zero CAPTCHA blocking form fill, minimal required fields (name + work email), clear open time slots.

## 3. Agent Ready Report (`agentreadyreport.com`): 100 pts (41 checks)

- Checks 41 open-standard signals across `robots.txt` explicit AI crawlers, `Content-Signal`, `Sitemap`, `Link` HTTP headers (`canonical`, `describedby`, `service-desc`, `api-catalog`, `ard`, `alternate`), `Accept: text/markdown` negotiation, `/llms.txt`, `/llms-full.txt`, `/.well-known/api-catalog`, `/.well-known/mcp/server-card.json`, `/.well-known/agent-skills/index.json`, `/.well-known/ai-catalog.json`, single `<h1>`, `lang`, structured data, Open Graph, and image `alt` text.
- **Reliable 100/100** once Waves 1-3 ship cleanly.

## 4. Nagent (`agentready.nagent.ai`): 800K+ site index

- **Biggest high-leverage checks:**
  - `AI catalogue entries are complete` (+4 pts): Reads `/.well-known/ard.json`. Every entry in `entries` MUST have `id`, `name`, `mediaType`, and **exactly one** of `url` or `data` (use `url`, omit `data`). Do NOT put partial `{ name, openapi }` objects under `"apis"`.
  - `Pricing readable` (+3 pts): Looks specifically for a reachable `/pricing` (or `/pricing/`) page whose raw HTML contains currency amounts without JS. Reuse your homepage pricing component on `/pricing/` so pricing has one source of truth.
  - `Install command in the docs` (+2 pts): Checks `/docs/` for a real `npm`, `npx`, `pip`, or `pipx` command. Include real MCP client commands (`npx -y mcp-remote https://domain/mcp` and `npx @modelcontextprotocol/inspector https://domain/mcp`).
  - `MCP tools declare their output` (+1 pt): Every tool in `tools/list` must include a JSON Schema `outputSchema` matching its `structuredContent` 1:1.
  - `MCP Registry listed` (bonus): Register `tld.domain/public-site` in `registry.modelcontextprotocol.io`.
  - `Lowercase /agents.md`: Serve both `/AGENTS.md` and `/agents.md` (`text/markdown; charset=utf-8`). **macOS gotcha:** macOS APFS is case-insensitive, so do NOT create both `AGENTS.md.ts` and `agents.md.ts` as source files; serve lowercase `/agents.md` in edge middleware instead.
- **Rate limit:** 60-minute cooldown per domain between scans.

## 5. InfiniteWatch (`infinitewatch.ai/agent-ready`): 47 checks

- **`organization_jsonld` quirk:** Checks top-level `@type: "Organization"` JSON-LD (not only nested inside `@graph`). Emit a standalone `<script type="application/ld+json">` for `Organization` alongside `@graph`.
- **`mcp_server_card`:** Expects `$schema`, `schemaVersion: "1.0"`, `serverInfo`, `protocolVersions`, `remotes`, and `<link rel="describedby" href="/.well-known/mcp/server-card.json">`.
- **`agent_skills`:** Expects Agent Skills Discovery v0.2.0 (`$schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json"`, `type: "skill-md"`, and exact `sha256:` `digest` matching each `SKILL.md` file).
- **`poppy`:** Vendor-proprietary `/.well-known/poppy.json`. Skip unless you actually use InfiniteWatch's platform; open standards alone hit ~89/100 (45/47 checks, 99th percentile).

## 6. HeyFeed (`heyfeed.ai/en/agent-score`): 80 checks

- Checks `page_size` (< 600 KB), `content_early`, `robots_ai_rules`, `content_signal`, `markdown_canonical` (`Link: <...>; rel="canonical"` on negotiated Markdown), `security_txt`, `agents_md`, `faq_content`, `offer_schema`, `trust_privacy`, `trust_terms`, and live MCP/OpenAPI.
- Demo-led B2B sites naturally cap at `Payable: 50/100` (no self-serve checkout/x402) while hitting `Understood: 98-100` and `Actionable: 100/100` (`~87/100`).

## 7. PulseAgent, AgentReady.live, Karumi, AvocadoScore & StartupHub

- **PulseAgent (`pulseagent.io`):** 5-stage AI buyer readiness audit. Hits `100/100 (5/5 stages)` once HTML is lean, booking/contact is clear, and `/mcp` + OpenAPI + `.well-known/*` are live.
- **AgentReady.live (`agentready.live`):** 10-check readiness verifier. Hits `100/100` with Waves 1-3.
- **Karumi (`karumi.ai/agent-ready`):** Checks `bots.ai-rules-explicit`, `bots.content-signals`, `discovery.ard`, live `/mcp`, and pricing reachability. Note: `demo.agent-demo` (10 pts) checks specifically for an interactive agent demo route.
- **AvocadoScore (`avocadoscore.io`):** Combines Google Lighthouse mobile speed, technical SEO (12 checks), and AI readiness (18 checks: robots for 10 AI bots, `llms.txt`, structured data with `sameAs`, `datePublished`/`dateModified`). Free tier caches per domain daily.
- **StartupHub (`startuphub.ai`):** Combines static readiness checks with an account-gated live agent evaluation.

## 8. Common Engineering Gotchas Caught in Production

- **Sitemap index stall in Bing / OpenAI:** Some crawlers read `Sitemap: .../sitemap-index.xml` and report 0 child URLs or delay child sitemap discovery. Always list BOTH `Sitemap: https://domain/sitemap-index.xml` and `Sitemap: https://domain/sitemap-0.xml` in `robots.txt`.
- **Empty `alt=""` decorative `<img>` flagged by Bing:** Bing Webmaster Tools flags `<img alt="">` as missing alt text even when wrapped in `aria-hidden="true"`. Replace decorative `<img>` artwork with CSS `background` on `<span aria-hidden="true">` or inline `<svg aria-hidden="true">`.
- **Slow link navigation & Safari `<link rel="prefetch">` gap:** Safari does not implement `<link rel="prefetch">`. Return `Cache-Control: public, max-age=60` + `Vary: Accept` on eligible `200 OK` public HTML responses (leaving `Accept: text/markdown` and private routes untouched) and pre-warm hovered/footer links via `fetch(url, { credentials: 'same-origin' })` plus hashed `/_astro/*.css` bundles.
- **Safari `focusout` popover trap:** Clicking a link inside a dropdown/popover fires `focusout` with `event.relatedTarget === null` in macOS Safari before `click` runs. Guard with `if (!related || container.contains(related)) return;` so links remain clickable in Safari.
- **Double-fragment JSON-LD `@id`:** If a helper builds `` `${url}#plans` `` and receives `https://example.com/#pricing`, it outputs invalid `https://example.com/#pricing#plans`. Always strip `#.*` before appending a fragment (`url.split('#')[0]`).
- **Hardcoded production origins in MCP proxies:** Always construct internal proxy URLs from `new URL('/api/...', request.url)` so preview deployments never mutate production endpoints.
- **Unvalidated `Idempotency-Key` headers:** Regex-validate before passing to `new Headers(...)`, or non-ASCII/CRLF input throws a 500 `TypeError`.
- **Cloudflare Pages edge propagation:** Wait 4-5 seconds after `wrangler pages deploy` before asserting the new `git-sha` meta tag live.
- **Duplicate `*.pages.dev` / preview host indexing leak:** Preview hosts return HTTP 200 with `index, follow` unless blocked, causing Brave/Claude/Google to index stale duplicates alongside your canonical domain. Always send `X-Robots-Tag: noindex, nofollow` on preview hosts.
- **Visible HQ location & entity disambiguation:** Do not put your HQ city/state/country only inside JSON-LD. Render it visibly in the footer and `/contact/` page, paired with your vertical category (for example, *"US developer workflow analytics platform, Austin, Texas"*) so search engines never confuse your brand with similarly named overseas companies.
