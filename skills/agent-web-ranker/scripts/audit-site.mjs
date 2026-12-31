#!/usr/bin/env node
// Comprehensive technical SEO + AI-agent readiness auditor for any live URL.
// Usage: node scripts/audit-site.mjs https://example.com [--allow-em-dash] [--pages-dev URL] [--json]
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const CRAWLER_UAS = [
  'OAI-SearchBot',
  'GPTBot',
  'ChatGPT-User',
  'Googlebot',
  'bingbot',
  'ClaudeBot',
];

export async function runAudit(rawTarget, options = {}) {
  const { allowEmDash = false, pagesDevUrl = null } = options;
  const origin = new URL(rawTarget).origin;
  const results = [];
  const record = (level, id, detail) => results.push({ level, id, detail });
  const pass = (id, detail) => record('PASS', id, detail);
  const warn = (id, detail) => record('WARN', id, detail);
  const fail = (id, detail) => record('FAIL', id, detail);

  async function get(path, headers = {}) {
    const url = path.startsWith('http') ? path : `${origin}${path}`;
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'AgentWebRankerAudit/1.1', ...headers },
        redirect: 'follow',
        signal: AbortSignal.timeout(15000),
      });
      const text = await res.text();
      return { res, text, url, ok: res.ok };
    } catch (e) {
      return { res: { status: 0, headers: new Headers() }, text: '', url, ok: false, error: e.message };
    }
  }

  // 1. Homepage HTML budget, title, H1 placement, alt text, caching, JSON-LD, discovery links
  const home = await get('/', { Accept: 'text/html' });
  if (home.res.status === 200) pass('home.http', 'HTTP 200');
  else fail('home.http', home.error ? `Fetch error: ${home.error}` : `HTTP ${home.res.status}`);

  const htmlBytes = Buffer.byteLength(home.text, 'utf8');
  if (htmlBytes <= 250_000) pass('home.size', `${(htmlBytes / 1024).toFixed(1)} KB (<= 250 KB)`);
  else if (htmlBytes <= 500_000) warn('home.size', `${(htmlBytes / 1024).toFixed(1)} KB (approaching Nagent 512 KB cap)`);
  else fail('home.size', `${(htmlBytes / 1024).toFixed(1)} KB (exceeds 500 KB scanner truncation cap)`);

  const decodeEntities = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  const titleMatch = home.text.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const pageTitle = titleMatch ? decodeEntities(titleMatch[1].replace(/\s+/g, ' ').trim()) : '';
  if (pageTitle && pageTitle.length <= 75) pass('home.title', `"${pageTitle}" (${pageTitle.length} chars)`);
  else if (pageTitle) warn('home.title', `"${pageTitle.slice(0, 75)}..." (${pageTitle.length} chars, > 75)`);
  else fail('home.title', 'Missing <title> tag');

  const bodyIdx = home.text.indexOf('<body');
  const h1Idx = home.text.indexOf('<h1');
  const h1Offset = bodyIdx >= 0 && h1Idx > bodyIdx ? h1Idx - bodyIdx : -1;
  if (h1Offset > 0 && h1Offset <= 50_000) pass('home.h1_early', `<h1> at ${(h1Offset / 1024).toFixed(1)} KB after <body>`);
  else fail('home.h1_early', `<h1> missing or too late (offset=${h1Offset})`);

  const h1Matches = [...home.text.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
  const h1Text = h1Matches[0] ? decodeEntities(h1Matches[0][1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()) : '';
  if (h1Matches.length === 1) pass('home.single_h1', `Exactly 1 <h1> ("${h1Text.slice(0, 80)}")`);
  else fail('home.single_h1', `Found ${h1Matches.length} <h1> elements`);

  const imgTags = [...home.text.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  const emptyAltImgs = imgTags.filter((tag) => !/\balt\s*=\s*(?:"[^"]+"|'[^']+')/i.test(tag));
  if (emptyAltImgs.length === 0) pass('home.img_alt', `All ${imgTags.length} <img> tags have non-empty alt text`);
  else warn('home.img_alt', `${emptyAltImgs.length} <img> tag(s) have missing or empty alt="" (Bing flags empty alt even inside aria-hidden; use CSS background or inline SVG for decorative art)`);

  const homeCC = home.res.headers.get('cache-control') || '';
  if (/max-age=\d+/.test(homeCC) && !/no-store/i.test(homeCC) && !/max-age=0\b/.test(homeCC)) {
    pass('home.cache_control', `Cache-Control: ${homeCC}`);
  } else {
    warn('home.cache_control', `Cache-Control is "${homeCC || 'unset'}" (consider public, max-age=60 + Vary: Accept for faster navigation)`);
  }

  if (!allowEmDash) {
    const visible = home.text
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '');
    if (!visible.includes('\u2014')) pass('home.no_em_dash', 'Zero em-dashes in rendered HTML');
    else warn('home.no_em_dash', 'Found em-dash (U+2014) in homepage HTML');
  }

  // JSON-LD checks
  const jsonLdMatches = [...home.text.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  const blocks = [];
  for (const m of jsonLdMatches) {
    try {
      blocks.push(JSON.parse(m[1]));
    } catch (e) {
      fail('jsonld.parse', `Invalid JSON-LD block: ${e.message}`);
    }
  }
  const topLevelOrg = blocks.find((b) => b['@type'] === 'Organization');
  if (topLevelOrg) {
    pass('jsonld.top_level_org', 'Top-level @type Organization present');
    if (topLevelOrg.address && topLevelOrg.areaServed) {
      pass('jsonld.org_geo', 'Organization JSON-LD includes address and areaServed');
    } else {
      warn('jsonld.org_geo', 'Organization JSON-LD missing address or areaServed');
    }
  } else {
    fail('jsonld.top_level_org', 'Missing top-level Organization JSON-LD (InfiniteWatch requires top-level, not only @graph)');
  }

  const allNodes = blocks.flatMap((b) => (Array.isArray(b['@graph']) ? b['@graph'] : [b]));
  const badIds = allNodes.map((n) => n['@id']).filter((id) => typeof id === 'string' && (id.match(/#/g) || []).length > 1);
  if (badIds.length === 0) pass('jsonld.clean_ids', 'No double-fragment @id URIs');
  else fail('jsonld.clean_ids', `Invalid double-fragment @id: ${badIds.join(', ')}`);

  const unpricedOffers = [];
  for (const node of allNodes) {
    const offers = Array.isArray(node.offers) ? node.offers : node.offers ? [node.offers] : [];
    for (const o of offers) {
      if (o && o['@type'] === 'Offer' && (o.price === undefined || o.price === null || !o.priceCurrency)) {
        unpricedOffers.push(o.name || 'unnamed');
      }
    }
  }
  if (unpricedOffers.length === 0) pass('jsonld.priced_offers', 'All Offer nodes carry price + priceCurrency');
  else fail('jsonld.priced_offers', `Unpriced Offer nodes: ${unpricedOffers.join(', ')}`);

  if (home.text.includes('"dateModified"')) pass('jsonld.freshness', 'dateModified present');
  else warn('jsonld.freshness', 'Missing dateModified in JSON-LD');

  for (const rel of ['canonical', 'api-catalog', 'ard', 'service-desc']) {
    if (new RegExp(`<link[^>]+rel="${rel}"`, 'i').test(home.text)) pass(`head.link_${rel}`, `<link rel="${rel}"> present`);
    else warn(`head.link_${rel}`, `Missing <link rel="${rel}">`);
  }
  if (/rel="alternate"[^>]+type="application\/rss\+xml"|type="application\/rss\+xml"[^>]+rel="alternate"/i.test(home.text)) {
    pass('head.rss_link', 'RSS feed alternate link present');
  } else {
    warn('head.rss_link', 'Missing RSS <link rel="alternate" type="application/rss+xml">');
  }

  // 2. robots.txt, direct child sitemap, llms.txt, AGENTS.md, /agents.md, negotiated Markdown
  const robots = await get('/robots.txt');
  const sitemapUrls = [...robots.text.matchAll(/^Sitemap:\s*(\S+)/gim)].map((m) => m[1]);
  if (robots.res.status === 200 && sitemapUrls.length > 0) {
    pass('robots.sitemap', `robots.txt names ${sitemapUrls.length} Sitemap URL(s)`);
    const hasIndex = sitemapUrls.some((u) => /sitemap-index\.xml$/i.test(u));
    const hasDirect = sitemapUrls.some((u) => !/sitemap-index\.xml$/i.test(u));
    if (!hasIndex || hasDirect) {
      pass('robots.direct_sitemap', 'Direct sitemap URL listed (avoids Bing/OpenAI sitemap-index stall)');
    } else {
      warn('robots.direct_sitemap', 'Only sitemap-index.xml listed; also add direct child sitemap (e.g. Sitemap: https://domain/sitemap-0.xml) for Bing/OpenAI');
    }
  } else {
    fail('robots.sitemap', 'robots.txt missing or lacks Sitemap');
  }

  if (/User-agent:\s*(ChatGPT-User|OAI-SearchBot|Claude-User|Claude-SearchBot)/i.test(robots.text)) {
    pass('robots.ai_rules', 'Explicit AI crawler rules declared');
  } else {
    fail('robots.ai_rules', 'Missing explicit AI User-agent rules in robots.txt');
  }

  if (/Content-Signal:/i.test(robots.text)) pass('robots.content_signal', 'Content-Signal header/directive declared');
  else warn('robots.content_signal', 'Missing Content-Signal in robots.txt');

  // 2b. 6-bot user-agent parity check
  const botChecks = await Promise.all(
    CRAWLER_UAS.map(async (ua) => {
      const r = await get('/', { 'User-Agent': ua, Accept: 'text/html' });
      const mitigated = r.res.headers.get('cf-mitigated') || '';
      const xRobots = (r.res.headers.get('x-robots-tag') || '').toLowerCase();
      return {
        ua,
        status: r.res.status,
        bytes: Buffer.byteLength(r.text, 'utf8'),
        blocked: r.res.status !== 200 || Boolean(mitigated) || xRobots.includes('noindex'),
        mitigated,
      };
    }),
  );
  const blockedBots = botChecks.filter((b) => b.blocked);
  if (blockedBots.length === 0) {
    pass('bots.ua_parity', `All 6 AI/search bots (${CRAWLER_UAS.join(', ')}) returned HTTP 200 without challenges`);
  } else {
    fail('bots.ua_parity', `Blocked/challenged bots: ${blockedBots.map((b) => `${b.ua}=${b.status}${b.mitigated ? `(${b.mitigated})` : ''}`).join(', ')}`);
  }

  const llms = await get('/llms.txt');
  if (llms.res.status === 200 && llms.text.trim().length > 100) pass('llms.txt', `/llms.txt HTTP 200 (${llms.text.length} bytes)`);
  else fail('llms.txt', `/llms.txt HTTP ${llms.res.status}`);

  const agentsUpper = await get('/AGENTS.md');
  const agentsLower = await get('/agents.md');
  if (agentsUpper.res.status === 200 && agentsLower.res.status === 200) {
    pass('agents.md', 'Both /AGENTS.md and lowercase /agents.md return HTTP 200');
  } else {
    fail('agents.md', `/AGENTS.md=${agentsUpper.res.status}, /agents.md=${agentsLower.res.status}`);
  }

  const mdHome = await get('/', { Accept: 'text/markdown' });
  const mdType = mdHome.res.headers.get('content-type') || '';
  const mdLink = mdHome.res.headers.get('link') || '';
  if (mdHome.res.status === 200 && mdType.includes('text/markdown')) {
    pass('markdown.negotiation', `Accept: text/markdown returns ${mdType}`);
    if (/rel="canonical"/.test(mdLink)) pass('markdown.canonical_link', 'Canonical Link header present on Markdown response');
    else warn('markdown.canonical_link', 'Missing Link: <...>; rel="canonical" on negotiated Markdown');
  } else {
    warn('markdown.negotiation', `Accept: text/markdown returned ${mdHome.res.status} ${mdType}`);
  }

  // 3. Dedicated /pricing/, /docs/ install command, /feed.xml, /openapi.json
  const pricing = await get('/pricing/');
  if (pricing.res.status === 200 && /[$€£]\s*\d/.test(pricing.text)) {
    pass('pricing.page', '/pricing/ HTTP 200 with currency amount in raw HTML');
  } else {
    warn('pricing.page', `/pricing/ status=${pricing.res.status} (Nagent checks for /pricing with raw HTML currency)`);
  }

  const docs = await get('/docs/');
  if (docs.res.status === 200 && /\b(?:npx|npm install|pip install|pipx)\b/.test(docs.text)) {
    pass('docs.install_cmd', '/docs/ includes real npx/npm/pip command');
  } else {
    warn('docs.install_cmd', '/docs/ lacks npx/npm/pip command (Nagent +2 pts)');
  }

  const feed = await get('/feed.xml');
  if (feed.res.status === 200 && /<rss|<feed/i.test(feed.text)) pass('feed.xml', '/feed.xml HTTP 200 valid RSS/Atom');
  else warn('feed.xml', `/feed.xml HTTP ${feed.res.status}`);

  const openapi = await get('/openapi.json');
  if (openapi.res.status === 200) {
    try {
      const spec = JSON.parse(openapi.text);
      pass('openapi.json', `OpenAPI ${spec.openapi || '?'} (${Object.keys(spec.paths || {}).length} paths)`);
    } catch {
      fail('openapi.json', '/openapi.json is invalid JSON');
    }
  } else {
    warn('openapi.json', `/openapi.json HTTP ${openapi.res.status}`);
  }

  // 4. .well-known/* manifests + strict schema checks
  for (const path of [
    '/.well-known/security.txt',
    '/.well-known/api-catalog',
    '/.well-known/ard.json',
    '/.well-known/ai-catalog.json',
    '/.well-known/mcp/server-card.json',
    '/.well-known/mcp.json',
    '/.well-known/agent-card.json',
    '/.well-known/agent.json',
    '/.well-known/agent-skills/index.json',
  ]) {
    const r = await get(path);
    if (r.res.status !== 200) {
      fail(`wellknown:${path}`, `HTTP ${r.res.status}`);
      continue;
    }
    if (path.endsWith('.json') || path.endsWith('api-catalog')) {
      try {
        const json = JSON.parse(r.text);
        pass(`wellknown:${path}`, 'HTTP 200 valid JSON');
        if (path === '/.well-known/ard.json' || path === '/.well-known/ai-catalog.json') {
          const entries = json.entries || [];
          const invalid = entries.filter((e) => !e.id || !e.name || !e.mediaType || !e.url || 'data' in e);
          if (entries.length > 0 && invalid.length === 0 && !json.apis) {
            pass(`schema:${path}`, `${entries.length} valid entries (id, name, mediaType, url, no inline data)`);
          } else {
            fail(`schema:${path}`, `Incomplete entries (${invalid.length} bad, apis=${Boolean(json.apis)})`);
          }
        }
        if (path === '/.well-known/mcp/server-card.json') {
          if (json.serverInfo?.name && Array.isArray(json.remotes) && json.remotes.length > 0) {
            pass('schema:mcp_server_card', `serverInfo=${json.serverInfo.name}, remotes=${json.remotes.length}`);
          } else {
            fail('schema:mcp_server_card', 'Missing serverInfo.name or remotes[]');
          }
        }
        if (path === '/.well-known/agent-skills/index.json') {
          const skills = json.skills || [];
          let ok = skills.length > 0;
          for (const s of skills) {
            if (s.type !== 'skill-md' || !s.url || !s.digest?.startsWith('sha256:')) {
              ok = false;
              fail(`skills:${s.name || '?'}`, 'Missing type="skill-md", url, or sha256: digest');
              continue;
            }
            const sf = await get(s.url);
            const actual = `sha256:${createHash('sha256').update(sf.text, 'utf8').digest('hex')}`;
            if (sf.res.status === 200 && actual === s.digest) {
              pass(`skills:${s.name}`, 'SKILL.md HTTP 200 & SHA-256 digest verified');
            } else {
              ok = false;
              fail(`skills:${s.name}`, `Digest mismatch or HTTP ${sf.res.status}`);
            }
          }
          if (ok) pass('schema:agent_skills', `${skills.length} skills verified (v0.2.0)`);
        }
      } catch (e) {
        fail(`wellknown:${path}`, `Invalid JSON: ${e.message}`);
      }
    } else {
      pass(`wellknown:${path}`, `HTTP 200 (${r.text.trim().length} chars)`);
    }
  }

  // 5. Live MCP endpoint (POST /mcp) + outputSchema check
  try {
    const mcpPost = async (payload) => {
      const r = await fetch(`${origin}/mcp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'AgentWebRankerAudit/1.1' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });
      return { status: r.status, body: await r.json().catch(() => null) };
    };
    const init = await mcpPost({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } });
    if (init.status === 200 && init.body?.result?.serverInfo?.name) {
      pass('mcp.initialize', `server=${init.body.result.serverInfo.name} protocol=${init.body.result.protocolVersion}`);
      const list = await mcpPost({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
      const tools = list.body?.result?.tools || [];
      const missingOutput = tools.filter((t) => t.outputSchema?.type !== 'object').map((t) => t.name);
      if (tools.length > 0 && missingOutput.length === 0) {
        pass('mcp.output_schema', `All ${tools.length} tools declare outputSchema`);
      } else {
        fail('mcp.output_schema', `Missing outputSchema on: ${missingOutput.join(', ') || 'no tools'}`);
      }
    } else {
      fail('mcp.initialize', `POST /mcp HTTP ${init.status}`);
    }
  } catch (e) {
    fail('mcp.initialize', e.message);
  }

  // 6. Live GET /ask
  const askRes = await get('/ask?query=integrations');
  if (askRes.res.status === 200) {
    try {
      const data = JSON.parse(askRes.text);
      pass('ask.endpoint', `HTTP 200 answered=${data.answered}`);
    } catch {
      warn('ask.endpoint', 'GET /ask returned non-JSON');
    }
  } else {
    warn('ask.endpoint', `GET /ask HTTP ${askRes.res.status}`);
  }

  // 7. Optional staging/pages.dev noindex check
  if (pagesDevUrl) {
    const pd = await get(pagesDevUrl);
    const xRobots = (pd.res.headers.get('x-robots-tag') || '').toLowerCase();
    if (xRobots.includes('noindex')) pass('staging.noindex', `${pagesDevUrl} sends X-Robots-Tag: ${xRobots}`);
    else fail('staging.noindex', `${pagesDevUrl} missing X-Robots-Tag: noindex (duplicate index risk)`);
  }

  const counts = { PASS: 0, WARN: 0, FAIL: 0 };
  for (const r of results) counts[r.level]++;

  const rawAltNames = topLevelOrg?.alternateName
    ? (Array.isArray(topLevelOrg.alternateName) ? topLevelOrg.alternateName : [topLevelOrg.alternateName])
    : [];
  const alternateDomains = rawAltNames
    .map((v) => String(v || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''))
    .filter((v) => /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(v) && v !== new URL(origin).hostname.toLowerCase());

  return {
    origin,
    results,
    counts,
    metadata: {
      title: pageTitle,
      h1: h1Text,
      htmlBytes,
      h1Offset,
      sitemapUrls,
      alternateDomains,
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const rawTarget = process.argv[2];
  const allowEmDash = process.argv.includes('--allow-em-dash');
  const jsonMode = process.argv.includes('--json');
  const pagesDevIdx = process.argv.indexOf('--pages-dev');
  const pagesDevUrl = pagesDevIdx >= 0 ? process.argv[pagesDevIdx + 1] : null;
  if (!rawTarget || rawTarget.startsWith('-')) {
    console.error('Usage: node scripts/audit-site.mjs https://example.com [--allow-em-dash] [--pages-dev URL] [--json]');
    process.exit(2);
  }
  const audit = await runAudit(rawTarget, { allowEmDash, pagesDevUrl });
  if (jsonMode) {
    console.log(JSON.stringify(audit, null, 2));
  } else {
    console.log(`\nAgent Web Ranker Audit: ${audit.origin}\n${'='.repeat(64)}`);
    for (const r of audit.results) {
      const icon = r.level === 'PASS' ? '[PASS]' : r.level === 'WARN' ? '[WARN]' : '[FAIL]';
      console.log(`${icon} ${r.id.padEnd(36)} ${r.detail}`);
    }
    console.log(`${'='.repeat(64)}\nSummary: ${audit.counts.PASS} PASS, ${audit.counts.WARN} WARN, ${audit.counts.FAIL} FAIL`);
  }
  process.exit(audit.counts.FAIL > 0 ? 1 : 0);
}
