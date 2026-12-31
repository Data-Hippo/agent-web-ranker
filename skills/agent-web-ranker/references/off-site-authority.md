# Off-Site Authority, Instant Indexing & AI Search Debugging Playbook

On-site technical optimization gets you to 95-100 on technical readiness boards in hours. Ranking on Page 1 of Google and being named by **ChatGPT (Bing/OAI-SearchBot)** and **Claude (Brave/Claude-SearchBot)** on non-brand buyer queries requires fast indexing, verified edge access, consistent external entity profiles, and referring domains.

## Why Technical 100/100 Alone Does Not Beat Incumbents on Day 1

- **Indexing latency:** Brand-new pages take days to weeks to settle in Google and Bing even after sitemap submission.
- **Domain authority gap:** Competitive 2-3 word head terms are dominated by older domains with trade-press and directory backlinks. Target **specific buyer long-tail pages first** (use-case + integration + ICP + comparison pages) while building domain authority.
- **Assistant index split:**
  - **Gemini** relies heavily on Google Search -> responds fastest to clean on-site pages + Google Search Console.
  - **Claude** relies heavily on Brave Search + independent citations + crisp buyer-language pages -> responds fast to direct answer pages, fair comparisons, Official MCP Registry, and clean canonicals (with preview hosts blocked via `X-Robots-Tag: noindex`).
  - **ChatGPT** relies heavily on Bing + `OAI-SearchBot` + third-party directories -> responds to **Bing URL Submission**, direct `sitemap-0.xml` in `robots.txt`, **IndexNow**, **ChatGPT Business Hub**, explicit vertical keywords in homepage `<title>`/`<h1>`, and category-matched directory listings.

## Debugging "ChatGPT 0/5 while Claude & Gemini are 5/5"

When Gemini and Claude already recommend your product but ChatGPT never names you on non-brand searches, run this exact 5-step diagnostic before writing more content:

1. **Run the 6-bot user-agent parity check** (included in `scripts/audit-site.mjs` and `scripts/report.mjs`):
   ```bash
   for bot in OAI-SearchBot GPTBot ChatGPT-User Googlebot bingbot ClaudeBot; do
     printf "%-14s " "$bot"
     curl -sL -A "$bot" -o /dev/null -w '%{http_code} %{size_download}B\n' https://example.com/
   done
   ```
   Confirm identical `200` status and byte sizes with zero `cf-mitigated` or `X-Robots-Tag: noindex`.
2. **Verify REAL crawler IP traffic in your CDN & edge logs:**
   A spoofed user-agent `curl` test does not prove real OpenAI IP ranges are unblocked. Inspect **Cloudflare -> Security -> Events**, **Security -> Bots** (Bot Fight Mode / AI Labyrinth), and **AI Crawl Control / AI Audit** (plus server-side `$http_log` telemetry if configured) to confirm `OAI-SearchBot`, `GPTBot`, and `ChatGPT-User` receive `200 OK` with zero `403`/`429`/`503` challenges.
3. **Check Bing Webmaster Tools URL Inspection (do not trust "Sitemap: Success" alone!):**
   Bing frequently reports `sitemap-index.xml` or `sitemap-0.xml` as `Success` with `N` discovered URLs while leaving half your best product/guide pages **discovered but uncrawled** for weeks. Inspect your core buyer pages directly and submit every uncrawled URL via Bing's **URL Submission** tool (up to 100 URLs/day). Also list direct `Sitemap: https://domain/sitemap-0.xml` right under `Sitemap: https://domain/sitemap-index.xml` in `robots.txt`.
4. **Audit third-party directory categories and descriptions:**
   Marketplaces (Software Advice, Capterra, GetApp, G2, Crunchbase) often place new B2B tools under generic buckets like "Business Intelligence" instead of your vertical category, causing ChatGPT to compare you against unrelated horizontal tools. Request category reassignment to your exact buyer vertical and standardize the opening sentence across every profile.
5. **Check homepage `<title>` and `<h1>` semantic match (and A/B test honestly):**
   If your homepage `<title>` is generic while competitors name the exact buyer category in `<title>` and `<h1>`, search retrieval ranks them first. To measure conversion impact without user-agent cloaking, serve the category-specific copy in static HTML and run a privacy-safe 50/50 first-party A/B test (`templates/ab-title-experiment.mjs`) to compare human engagement and demo conversion between variants.

## Day-1 Fast Indexing Sequence

1. **IndexNow (instant Bing/Yandex push):**
   - Generate a 32-char hex key, host `<KEY>` at `https://domain/<KEY>.txt`, and run `scripts/ping-indexnow.mjs` after every deploy.
2. **Google Search Console (`search.google.com/search-console`):**
   - Verify domain property via DNS TXT.
   - Submit `https://domain/sitemap-index.xml`.
3. **Bing Webmaster Tools (`bing.com/webmasters`):**
   - Use one-click **Import from Google Search Console** (inherits domain verification).
   - Submit `https://domain/sitemap-index.xml`, `https://domain/sitemap-0.xml`, and `https://domain/feed.xml`.
   - Use **URL Submission** (100/day quota) to push high-value product, pricing, integration, and comparison URLs immediately.
4. **Canonical domain discipline:**
   - Pick ONE canonical domain (`https://example.ai` or `https://example.com`).
   - 301-redirect all secondary domains to the apex canonical URL and retire/delete stale staging/old sites.
   - Use the exact same canonical URL on every external profile so link equity never splits.

## Official AI Platform Registrations

1. **Official Model Context Protocol Registry (`registry.modelcontextprotocol.io`):**
   - Run `scripts/publish-mcp-registry.sh` to register `tld.domain/public-site` pointing at `https://domain/mcp`.
   - Zero DNS changes needed when using HTTP proof at `https://domain/.well-known/mcp-registry-auth`.
   - Unlocks Nagent registry bonus, InfiniteWatch `agent_directories`, and native discovery in MCP clients.
2. **ChatGPT Business Hub (`chatgpt.com/business-hub`):**
   - Claim/verify your domain profile so OpenAI links your verified brand, logo, colors, and business details directly to your domain.
3. **Anthropic Claude Directory Submission Portal (`claude.com/changelog/claude-directory-submission-portal`):**
   - Submit your live remote Streamable-HTTP MCP server (`https://domain/mcp`) as an official Claude connector.

## Third-Party Directories & `Organization.sameAs`

1. Claim category-specific listings that rank at the top of Bing and Brave for your ICP:
   - **B2B SaaS / Vertical Software:** G2, Capterra, Software Advice, GetApp, Crunchbase, LinkedIn Company Page, GitHub Organization, Wellfound, Product Hunt, Google Business Profile (for US local entity grounding).
   - **Cloud & Ecosystem Partner Directories (high-DR backlinks):** Apply to Databricks, Snowflake, AWS/Azure/GCP, and your vertical's core platform partner directories.
   - **Developer / AI Tools:** Official MCP Registry, GitHub, Product Hunt, Hacker News Show HN, npm/PyPI package READMEs linking back to your canonical domain.
2. Keep descriptions, categories, and canonical URL consistent across every profile.
3. **Never guess or hardcode unverified URLs into `Organization.sameAs`.** Only add exact live URLs that return HTTP 200 and clearly represent your brand.
4. **Seed real customer reviews early:** Even 2-5 genuine verified reviews (G2 and Capterra both support NDA-safe anonymous reviewer profiles) move category listings ahead of empty profiles in AI assistant shortlists. Never fabricate reviews.

## Link-Magnet Strategy (How to Earn Trade-Press Backlinks)

Journalists and industry analysts rarely link to product homepages, but they reliably link to **original public-data benchmarks**:

1. Take a high-interest public dataset in your vertical (government data, SEC, Census, public GitHub/arXiv telemetry, with zero private client data).
2. Publish a crisp, reproducible benchmark page on `https://domain/research/<slug>/` with clean tables, methodology, and downloadable CSV/JSON, backed by a public repo under your GitHub org.
3. Send a 5-sentence data pitch with 2 surprising findings to 3-5 niche trade publications and industry associations. Two editorial links from authoritative vertical press outweigh dozens of minor on-site edits.

## Monthly AI Citation Tracking Loop

- Run 15-20 fresh non-brand buyer questions every month in Claude, ChatGPT, and Gemini (**web search on, memory off** so your own account history does not skew results).
- Log which vendors appear AND which exact third-party URLs get cited, then prioritize getting listed or referenced on those exact domains.
