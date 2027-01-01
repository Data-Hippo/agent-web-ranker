# agent-web-ranker

An open-source, zero-dependency playbook, coding-agent skill, and CLI toolkit for auditing and optimizing websites across **technical SEO**, **AI search engines** (ChatGPT, Claude, Gemini, Perplexity, Google, Bing), and **10 AI-agent readiness leaderboards**.

Built from real production audits and live leaderboard testing. Everything in this repo uses open web standards, lean HTML, verified structured data, real endpoints, and honest distribution.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/scorecard-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/scorecard-light.svg">
  <img alt="Agent Web Ranker 50-point audit and 10 AI-agent readiness leaderboard scorecard" src="docs/scorecard-light.svg" width="100%">
</picture>

---

## Start Now: Copy-Paste This Prompt

Drop this directly into **Claude Code**, **Codex**, **Cursor**, **Windsurf**, or **Antigravity** inside your website repo:

```text
Read https://github.com/Data-Hippo/agent-web-ranker (specifically skills/agent-web-ranker/SKILL.md and references/leaderboard-mechanics.md).
1. Run `node skills/agent-web-ranker/scripts/report.mjs https://MY-DOMAIN.com --html report.html` against my live site to generate a full baseline audit, live leaderboard standings, and prioritized fix plan.
   - 9 of 10 leaderboards populate automatically via public APIs/MCP. If any board returns `-` (such as AgentReady.live, an ungraded AgentFirst domain, or a temporary rate limit), fetch or run that board in a browser when possible and re-run `report.mjs` with `--override "Board=Score|Rank|URL"` so the HTML report is as fully populated as possible with real verified scores.
2. Walk me through the failures and warnings, then implement the safe on-site fixes in waves:
   - Wave 1: Lean HTML (< 250 KB), early <h1> (< 50 KB), explicit category title/H1, zero empty alt="" decorative <img> tags, fast public HTML caching + fetch pre-warming, dedicated /pricing/.
   - Wave 2: robots.txt (explicit AI crawlers, Content-Signal, both sitemap-index.xml and direct sitemap-0.xml), /llms.txt, /AGENTS.md + lowercase /agents.md, Accept: text/markdown negotiation, top-level Organization JSON-LD, priced Offers, /feed.xml, and X-Robots-Tag: noindex on preview hosts.
   - Wave 3: Real Streamable-HTTP POST /mcp (with outputSchema), GET /ask, complete .well-known/* suite with exact SHA-256 skill digests, WebMCP, and Open in AI links.
3. Follow strict ethics guardrails: never fake endpoints, never cloak by User-Agent, never spoof third-party chat tags/cookies, and never fabricate proof or reviews.
4. After deploying, re-run report.mjs live on production and give me the before/after delta plus the Wave 4 off-site checklist (Bing URL Submission, IndexNow, Official MCP Registry, Cloudflare crawler check, and directory consistency).
```

Launching a brand-new site from scratch? Add: *"Use `references/launch-checklist.md` and `scripts/scaffold-manifests.mjs` so we ship Wave 1-3 on Day 0."*

---

## Get a Full Report in 10 Seconds (Zero Dependencies)

Requires Node.js 20+. No `npm install` needed.

```bash
git clone https://github.com/Data-Hippo/agent-web-ranker.git
cd agent-web-ranker

# Full 49-point technical audit + live leaderboard standings + prioritized fix plan
npm run report -- https://example.com

# Generate a self-contained visual HTML dashboard you can open or share
npm run report -- https://example.com --html report.html

# Save a shareable Markdown report (or both Markdown + HTML together)
npm run report -- https://example.com --out report.md --html report.html

# Machine-readable JSON output for CI
npm run report -- https://example.com --json
```

### Other CLI commands

```bash
# Technical + 6-bot user-agent parity audit only (exits non-zero on FAIL)
npm run audit -- https://example.com

# Live public leaderboard standings only
npm run boards -- example.com

# Scaffold .well-known/* manifests, robots.txt, llms.txt, AGENTS.md, and MCP server.json
cp skills/agent-web-ranker/templates/site.config.example.json ./site.config.json
npm run scaffold -- --config ./site.config.json --out ./public --mcp-out ./server.json

# Push every sitemap URL to IndexNow (Bing / Yandex) immediately after deploy
npm run indexnow -- --host example.com --key YOUR_INDEXNOW_KEY
```

---

## Install as a Coding-Agent Skill (macOS / Linux)

```bash
./install.sh
```

This symlinks `skills/agent-web-ranker` into:

- `~/.agents/skills/agent-web-ranker` (Antigravity)
- `~/.claude/skills/agent-web-ranker` (Claude Code)
- `~/.codex/skills/agent-web-ranker` (Codex)

---

## All 10 AI-Agent Leaderboards (Ranked by Weight & Index Scale)

| # | Leaderboard | Automated in `report.mjs` | Why it matters |
|---|---|---|---|
| 1 | [HubSpot AgentFirst](https://agentfirst.ai) | Live score + rank fetched | Highest buyer & brand weight: tests non-brand mentions across ChatGPT, Claude, and Gemini (15 queries) plus legibility, chat, and demo booking |
| 2 | [Nagent](https://agentready.nagent.ai) | Live score + rank fetched | Largest public index (800K+ sites); scores ARD catalog, `/pricing`, `/docs` install commands, MCP `outputSchema`, and Official MCP Registry |
| 3 | [AvocadoScore](https://avocadoscore.io) | Live AI + SEO score fetched (keyless API) | Combines 18 AI-readiness checks, 12 technical SEO checks, and real Lighthouse mobile speed |
| 4 | [InfiniteWatch](https://infinitewatch.ai/agent-ready) | Live score fetched | Broad 8,500+ site benchmark; 47 strict open-standard checks (top-level `Organization` JSON-LD, MCP Server Card v1.0, Agent Skills v0.2.0) |
| 5 | [Agent Ready Report](https://agentreadyreport.com) | Live score + rank fetched | 41 strict open-standard checks across RFC 9727, `Accept: text/markdown`, `Content-Signal`, `Link` headers, and `.well-known/*` |
| 6 | [PulseAgent](https://pulseagent.io) | Live score + stages fetched (keyless MCP) | End-to-end 5-stage AI buyer journey audit with live Streamable-HTTP MCP verification |
| 7 | [HeyFeed](https://heyfeed.ai/en/agent-score) | Live score + stages fetched | 80 checks across Understood, Actionable, and Payable (with strict 600 KB HTML cutoff) |
| 8 | [StartupHub](https://www.startuphub.ai) | Live score + grade fetched (keyless API) | 31-check weighted rubric tied to a 24K+ AI startup intelligence directory |
| 9 | [Karumi](https://karumi.ai/agent-ready) | Live score + rank fetched | Level 1-5 Agent-Native rating with category leaderboards across curated SaaS sites |
| 10 | [AgentReady.live](https://agentready.live) | Populate via `--override` after browser scan | 10-check lightweight readiness verifier (no keyless public API) |

---

## What Is Inside (5-Wave Playbook & Hard-Won Gotchas)

- **[`SKILL.md`](./skills/agent-web-ranker/SKILL.md):** Complete 5-wave execution workflow from HTML budget to live MCP and off-site distribution.
- **[`references/leaderboard-mechanics.md`](./skills/agent-web-ranker/references/leaderboard-mechanics.md):** Exact scoring quirks and production traps across all 10 boards:
  - HTML truncation ceilings (`< 250 KB` target; Nagent ~512 KB, HeyFeed ~600 KB) and early `<h1>` (`< 50 KB` after `<body>`).
  - Listing **both** `sitemap-index.xml` and direct child `sitemap-0.xml` in `robots.txt` so Bing/OpenAI do not stall on index files.
  - Why Bing Webmaster Tools flags decorative `<img alt="">` even inside `aria-hidden="true"` (use CSS `background` or inline `<svg>` instead).
  - Fast Safari + Chrome navigation via `Cache-Control: public, max-age=60` + `Vary: Accept` + `fetch()` pre-warming (Safari ignores `<link rel="prefetch">`).
  - Top-level `Organization` JSON-LD (not only `@graph`), priced `Offer` rules, clean single-fragment `@id`s, and lowercase `/agents.md` via middleware on case-insensitive macOS repos.
  - Strict `/.well-known/ard.json`, `mcp/server-card.json`, `agent-card.json`, and Agent Skills Discovery v0.2.0 `sha256:` digest parity.
  - Preview host noindex guards (`https://*.pages.dev/*` -> `X-Robots-Tag: noindex, nofollow`) to stop duplicate-host indexing.
- **[`references/off-site-authority.md`](./skills/agent-web-ranker/references/off-site-authority.md):** Debugging `0/5` on ChatGPT while Claude/Gemini hit `5/5` (6-bot UA check, real Cloudflare Security Events & AI Crawl Control inspection, Bing URL Submission 100/day manual push, directory category/description alignment, Official MCP Registry, ChatGPT Business Hub, Claude Directory, and public-data link magnets).
- **[`references/launch-checklist.md`](./skills/agent-web-ranker/references/launch-checklist.md):** Day-0 greenfield blueprint so new sites launch at 95-100 technical readiness immediately.
- **[`templates/`](./skills/agent-web-ranker/templates/):**
  - `mcp-server.mjs`: Streamable-HTTP MCP server template (`2025-06-18` / `2025-03-26`, `outputSchema`, rate limit, streaming body cap).
  - `open-in-ai-widget.html`: Safari-safe "Open in AI" popover linking to `.md` mirrors for ChatGPT, Claude, Gemini, Grok, and Perplexity.
  - `ab-title-experiment.mjs`: Zero-flash, privacy-safe 50/50 first-party homepage `<title>` + `<h1>` A/B test helper (zero UA cloaking, honors GPC/DNT/opt-out, excludes `?ab_hero=` QA previews from analytics).
  - `report.html`: Zero-dependency visual HTML report template (light/dark mode, score ring, leaderboard cards, fix plan, filterable audit table).
  - `jsonld-head.html`, `AGENTS.md.tmpl`, `site.config.example.json`.
- **[`scripts/`](./skills/agent-web-ranker/scripts/):**
  - `report.mjs`: One-command audit + live leaderboards + prioritized Markdown/JSON report.
  - `audit-site.mjs`: 50-point live technical + 6-bot parity auditor.
  - `check-leaderboards.mjs`: Live read-only public leaderboard checker.
  - `scaffold-manifests.mjs`: Generates all `.well-known/*` manifests, `robots.txt`, `llms.txt`, `AGENTS.md`, and MCP Registry `server.json`.
  - `ping-indexnow.mjs`: Pushes sitemap URLs to IndexNow after deploy.
  - `publish-mcp-registry.sh`: macOS-safe Official MCP Registry publisher using HTTP `.well-known/mcp-registry-auth` Ed25519 proof (zero DNS edits).

---

## Transparency & Ethics

This toolkit is intentionally transparent and white-hat:

- **No user-agent cloaking:** Bots and humans receive the same canonical HTML.
- **No scanner spoofing:** Never inject fake vendor chat scripts, mock cookies, or hidden prompt text to game scores.
- **No fake endpoints:** Every MCP tool, OpenAPI route, and `/ask` endpoint must back real, public functionality.
- **No fake reviews or inflated claims:** Real proof or honest NDA-safe anonymized case studies only.
- **Read-only checks by default:** `report.mjs`, `audit-site.mjs`, and `check-leaderboards.mjs` make only read-only HTTP requests (plus read-only MCP `initialize` / `tools/list` probes).

## License

Apache License 2.0. See [LICENSE](./LICENSE).
