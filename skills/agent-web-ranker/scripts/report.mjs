#!/usr/bin/env node
// One-command website readiness report: runs the full technical + AI-agent audit,
// fetches live public leaderboard standings, builds a prioritized fix plan, and
// optionally renders a self-contained visual HTML report.
//
// Usage:
//   node scripts/report.mjs https://example.com [--html report.html] [--out report.md] [--alias old-domain.com] [--override "Board=Score|Rank|URL"] [--json] [--skip-boards] [--allow-em-dash] [--pages-dev URL]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { runAudit } from './audit-site.mjs';
import { checkLeaderboards } from './check-leaderboards.mjs';

const args = process.argv.slice(2);
const rawTarget = args[0];
if (!rawTarget || rawTarget.startsWith('-')) {
  console.error('Usage: node scripts/report.mjs https://example.com [--html report.html] [--out report.md] [--alias old-domain.com] [--override "Board=Score|Rank|URL"] [--json] [--skip-boards] [--allow-em-dash] [--pages-dev URL]');
  process.exit(2);
}

const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('-') ? args[i + 1] : null;
};

const outPath = flag('--out');
const hasHtmlFlag = args.includes('--html');
const htmlPath = flag('--html') || (hasHtmlFlag ? 'agent-web-ranker-report.html' : (outPath && /\.html?$/i.test(outPath) ? outPath : null));
const mdOutPath = outPath && !/\.html?$/i.test(outPath) ? outPath : null;
const pagesDevUrl = flag('--pages-dev');
const jsonMode = args.includes('--json');
const skipBoards = args.includes('--skip-boards');
const allowEmDash = args.includes('--allow-em-dash');

const normalizedUrl = /^https?:\/\//i.test(rawTarget) ? rawTarget : `https://${rawTarget}`;
const domain = new URL(normalizedUrl).hostname;

const FIX_HINTS = {
  'home.size': 'Externalize CSS (`inlineStylesheets: "never"`) and large SVGs to `/assets/*.svg` to stay under 250 KB.',
  'home.h1_early': 'Move `<h1>` into the first 50 KB after `<body>` so truncating scanners read your headline.',
  'home.img_alt': 'Add descriptive alt text to content `<img>` tags; render decorative art with CSS `background` or inline `<svg aria-hidden="true">` so Bing reports 0 alt-text notices.',
  'home.cache_control': 'Return `Cache-Control: public, max-age=60` + `Vary: Accept` on public `200 OK` HTML and add a hover `fetch()` pre-warmer for Safari + Chrome.',
  'jsonld.top_level_org': 'Add a top-level `@type: "Organization"` JSON-LD block (not only nested inside `@graph`) using `templates/jsonld-head.html`.',
  'jsonld.org_geo': 'Include `address` and `areaServed` in `Organization` JSON-LD and render HQ location visibly in the footer.',
  'jsonld.clean_ids': 'Strip `#.*` before appending JSON-LD `@id` fragments so no URI contains two `#` characters.',
  'jsonld.priced_offers': 'Include numeric `price` and `priceCurrency` on every JSON-LD `Offer`; describe custom tiers in page text only.',
  'robots.sitemap': 'Publish `robots.txt` with `Sitemap: https://domain/sitemap-index.xml` and `Sitemap: https://domain/sitemap-0.xml`.',
  'robots.direct_sitemap': 'Add the direct child sitemap (`Sitemap: https://domain/sitemap-0.xml`) right under `sitemap-index.xml` in `robots.txt`.',
  'robots.ai_rules': 'Add explicit `User-agent:` groups for `OAI-SearchBot`, `GPTBot`, `ChatGPT-User`, `ClaudeBot`, `Claude-User`, `PerplexityBot`, `Googlebot`, and `Bingbot`.',
  'robots.content_signal': 'Declare `Content-Signal: search=yes, ai-input=yes, ai-train=yes` (or `ai-train=no` per policy) in `robots.txt`.',
  'bots.ua_parity': 'Check Cloudflare Security Events, Bot Fight Mode, and AI Crawl Control to remove blocks/challenges on search and AI crawlers.',
  'llms.txt': 'Generate `/llms.txt` with `scripts/scaffold-manifests.mjs` summarizing product, pricing, integrations, and canonical links.',
  'agents.md': 'Serve both `/AGENTS.md` and lowercase `/agents.md` (`text/markdown; charset=utf-8`, using edge middleware on macOS repos).',
  'markdown.negotiation': 'Serve Markdown when `Accept: text/markdown` is sent, with `Vary: Accept` and `Link: <canonical>; rel="canonical"`.',
  'pricing.page': 'Publish a dedicated `/pricing/` page reusing homepage pricing data so raw HTML contains currency figures without JS.',
  'docs.install_cmd': 'Include real copyable `npx -y mcp-remote https://domain/mcp` or CLI install commands on `/docs/`.',
  'feed.xml': 'Publish an RSS 2.0 `/feed.xml` with truthful `pubDate` values and link it in `<head>`.',
  'openapi.json': 'Publish a real OpenAPI 3.1.0 spec at `/openapi.json` and link it via `/.well-known/api-catalog`.',
  'mcp.initialize': 'Deploy a real Streamable-HTTP MCP server at `POST /mcp` using `templates/mcp-server.mjs`.',
  'mcp.output_schema': 'Declare JSON Schema `outputSchema` matching `structuredContent` 1:1 on every tool returned by `tools/list`.',
  'ask.endpoint': 'Expose `GET /ask?query=...` returning grounded JSON passages from public docs.',
  'staging.noindex': 'Add `X-Robots-Tag: noindex, nofollow` on preview/staging hosts (`*.pages.dev`) so crawlers never index duplicates.',
};

function hintFor(id) {
  if (FIX_HINTS[id]) return FIX_HINTS[id];
  if (id.startsWith('wellknown:') || id.startsWith('schema:') || id.startsWith('skills:')) {
    return 'Run `scripts/scaffold-manifests.mjs` to generate spec-compliant `.well-known/*` manifests and exact SHA-256 skill digests.';
  }
  if (id.startsWith('head.link_')) {
    return 'Add the missing `<link>` discovery tag to `<head>` (see `templates/jsonld-head.html`).';
  }
  return 'See `skills/agent-web-ranker/references/leaderboard-mechanics.md` for remediation details.';
}

function renderHtmlReport(payload) {
  const template = readFileSync(new URL('../templates/report.html', import.meta.url), 'utf8');
  const safeJson = JSON.stringify(payload)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  const safeTitle = `Agent Web Ranker Report | ${payload.audit.origin}`
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return template
    .replace('{{PAGE_TITLE}}', safeTitle)
    .replace('{{REPORT_DATA_JSON}}', safeJson);
}

const audit = await runAudit(normalizedUrl, { allowEmDash, pagesDevUrl });
const cliAliases = [];
const cliOverrides = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--alias' && args[i + 1]) cliAliases.push(args[i + 1]);
  if (args[i] === '--override' && args[i + 1]) cliOverrides.push(args[i + 1]);
}
const alternateDomains = [...new Set([...cliAliases, ...(audit.metadata.alternateDomains || [])])];
const boards = skipBoards ? null : await checkLeaderboards(domain, { alternateDomains, overrides: cliOverrides });

const total = audit.results.length;
const scorePct = total > 0 ? Math.round((audit.counts.PASS / total) * 100) : 0;
const failures = audit.results.filter((r) => r.level === 'FAIL');
const warnings = audit.results.filter((r) => r.level === 'WARN');

const payload = {
  generatedAt: new Date().toISOString(),
  scorePct,
  audit,
  boards,
  prioritizedFixes: [
    ...failures.map((f) => ({ priority: 'CRITICAL', id: f.id, detail: f.detail, fix: hintFor(f.id) })),
    ...warnings.map((w) => ({ priority: 'HIGH', id: w.id, detail: w.detail, fix: hintFor(w.id) })),
  ],
};

if (htmlPath) {
  const fullHtml = resolve(htmlPath);
  mkdirSync(dirname(fullHtml), { recursive: true });
  writeFileSync(fullHtml, renderHtmlReport(payload), 'utf8');
  console.error(`HTML report saved to ${fullHtml}`);
}

if (jsonMode) {
  const jsonText = JSON.stringify(payload, null, 2);
  if (mdOutPath) {
    mkdirSync(dirname(resolve(mdOutPath)), { recursive: true });
    writeFileSync(resolve(mdOutPath), jsonText + '\n', 'utf8');
  }
  console.log(jsonText);
  process.exit(audit.counts.FAIL > 0 ? 1 : 0);
}

const lines = [
  `# Agent Web Ranker Report: ${audit.origin}`,
  '',
  `Generated: ${payload.generatedAt}`,
  '',
  '## Summary',
  '',
  `- **Technical Readiness:** ${scorePct}% (${audit.counts.PASS}/${total} passed, ${audit.counts.WARN} warnings, ${audit.counts.FAIL} failures)`,
  `- **Title:** ${audit.metadata.title || '(missing)'}`,
  `- **H1:** ${audit.metadata.h1 || '(missing)'}`,
  `- **Homepage HTML:** ${(audit.metadata.htmlBytes / 1024).toFixed(1)} KB (H1 at ${audit.metadata.h1Offset >= 0 ? `${(audit.metadata.h1Offset / 1024).toFixed(1)} KB` : 'missing'} after \`<body>\`)`,
  '',
];

if (boards) {
  lines.push('## Leaderboards', '', '| Board | Score | Rank |', '|---|---|---|');
  for (const b of (boards.all || [...boards.live, ...boards.manual])) {
    lines.push(`| [${b.board}](${b.url}) | ${b.score.replace(/\|/g, '/')} | ${(b.rank || '-').replace(/\|/g, '/')} |`);
  }
  lines.push('');
}

lines.push('## Prioritized Fix Plan', '');
if (failures.length === 0 && warnings.length === 0) {
  lines.push('All technical checks passed. Focus next on Wave 4 (Bing URL Submission, IndexNow, Official MCP Registry, Cloudflare crawler logs, and third-party directory consistency).', '');
} else {
  if (failures.length > 0) {
    lines.push('### Critical (Fix First)', '');
    for (const f of failures) {
      lines.push(`- **\`${f.id}\`** (${f.detail}): ${hintFor(f.id)}`);
    }
    lines.push('');
  }
  if (warnings.length > 0) {
    lines.push('### High-Leverage Polish', '');
    for (const w of warnings) {
      lines.push(`- **\`${w.id}\`** (${w.detail}): ${hintFor(w.id)}`);
    }
    lines.push('');
  }
}

lines.push('## Full Check Breakdown', '', '| Status | Check | Detail |', '|---|---|---|');
for (const r of audit.results) {
  lines.push(`| ${r.level} | \`${r.id}\` | ${r.detail.replace(/\|/g, '/')} |`);
}
lines.push('');

const markdown = lines.join('\n');
if (mdOutPath) {
  const fullOut = resolve(mdOutPath);
  mkdirSync(dirname(fullOut), { recursive: true });
  writeFileSync(fullOut, markdown, 'utf8');
  console.error(`Markdown report saved to ${fullOut}`);
}
console.log(markdown);
process.exit(audit.counts.FAIL > 0 ? 1 : 0);
