#!/usr/bin/env node
// Read-only live scoreboard fetcher across 10 public AI-agent readiness leaderboards.
// Ordered by industry weight, index scale, and commercial value (not raw score).
// Uses documented public HTTP APIs, keyless MCP servers, and public leaderboard pages.
//
// Usage:
//   node scripts/check-leaderboards.mjs example.com [--alias old-domain.com] [--override "Board=Score|Rank|URL"] [--json]
import { pathToFileURL } from 'node:url';

// Canonical authority/scale ordering (1 = highest weight & buyer impact).
export const BOARD_ORDER = [
  'HubSpot AgentFirst',
  'Nagent',
  'AvocadoScore',
  'InfiniteWatch',
  'Agent Ready Report',
  'PulseAgent',
  'HeyFeed',
  'StartupHub',
  'Karumi',
  'AgentReady.live',
];

async function safeFetch(url, options = {}) {
  try {
    const r = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(15000),
      ...options,
      headers: {
        'User-Agent': 'AgentWebRankerBoardCheck/1.3',
        ...(options.headers || {}),
      },
    });
    return { ok: r.ok, status: r.status, text: await r.text() };
  } catch (e) {
    return { ok: false, status: 0, text: '', error: e.message };
  }
}

export function parseOverrides(rawList = []) {
  const map = new Map();
  for (const item of rawList) {
    const eq = String(item || '').indexOf('=');
    if (eq <= 0) continue;
    const board = item.slice(0, eq).trim();
    const rest = item.slice(eq + 1).split('|');
    const score = (rest[0] || '').trim();
    const rank = (rest[1] || '-').trim();
    const url = (rest[2] || '').trim();
    if (board && score) map.set(board.toLowerCase(), { board, score, rank, url });
  }
  return map;
}

export async function checkLeaderboards(rawDomain, options = {}) {
  const domain = String(rawDomain || '').replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase();
  if (!domain) throw new Error('Domain is required');
  const candidateDomains = [domain, ...(options.alternateDomains || [])]
    .map((d) => String(d || '').replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase())
    .filter((d, i, arr) => d && arr.indexOf(d) === i);
  const overrides = options.overrides instanceof Map ? options.overrides : parseOverrides(options.overrides || []);

  const fetched = await Promise.all([
    // 1. HubSpot AgentFirst (highest commercial & AI-assistant buyer-search weight)
    (async () => {
      for (const d of candidateDomains) {
        const url = `https://agentfirst.ai/leaderboard?q=${encodeURIComponent(d)}`;
        const r = await safeFetch(url);
        if (!r.ok) continue;
        const rows = [...r.text.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((m) => m[1]);
        const row = rows.find((tr) => tr.toLowerCase().includes(d));
        if (!row) continue;
        const text = row.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        const rankMatch = text.match(/^(\d+)\s+/);
        const pillars = text.match(/(\d+)\s+(\d+\s*\/\s*25)\s+(\d+\s*\/\s*30)\s+(\d+\s*\/\s*10)\s+(\d+\s*\/\s*35)/);
        const reportPath = row.match(/href="([^"]*\/agentgrader\/r\/[^"]+)"/i)?.[1];
        const reportUrl = reportPath ? `https://agentfirst.ai${reportPath}` : url;
        if (pillars) {
          const rankStr = rankMatch ? `#${rankMatch[1]} global` : '';
          const detail = [
            rankStr,
            `${pillars[2].replace(/\s+/g, '')} find · ${pillars[3].replace(/\s+/g, '')} leg · ${pillars[4].replace(/\s+/g, '')} chat · ${pillars[5].replace(/\s+/g, '')} conv`,
          ].filter(Boolean).join(' · ');
          return { board: 'HubSpot AgentFirst', score: `${pillars[1]}/100`, rank: detail, url: reportUrl };
        }
      }
      return { board: 'HubSpot AgentFirst', score: '-', rank: 'Not listed', url: 'https://agentfirst.ai' };
    })(),

    // 2. Nagent (largest public index: 800K+ sites)
    (async () => {
      const url = `https://agentready.nagent.ai/agent-readiness/${domain}`;
      const r = await safeFetch(url);
      const title = r.text.match(/<title>(.*?)<\/title>/i)?.[1] || '';
      const numGrade = title.match(/(\d+)\s*\(([A-F][+-]?)\)/i);
      const score = numGrade
        ? `${numGrade[1]}/100 (${numGrade[2].toUpperCase()})`
        : (title.match(/(\d+\/100)/)?.[1] || (r.error ? 'Error' : `HTTP ${r.status}`));
      const rankMatch = r.text.match(/Ranked\s+([\d,]+)(?:st|nd|rd|th)\s+of\s+([\d,]+)/i);
      const rank = rankMatch ? `#${rankMatch[1]} / ${rankMatch[2]}` : '-';
      return { board: 'Nagent', score, rank, url };
    })(),

    // 3. AvocadoScore (SEO + AI readiness + Lighthouse Speed; free keyless OpenAPI)
    (async () => {
      const r = await safeFetch('https://avocadoscore.io/api/readiness', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: domain }),
      });
      if (!r.ok) {
        return { board: 'AvocadoScore', score: '-', rank: r.status === 429 ? 'Rate limited' : `HTTP ${r.status}`, url: 'https://avocadoscore.io' };
      }
      try {
        const j = JSON.parse(r.text);
        const ai = j.ai?.score;
        const seo = j.seo?.score;
        const score = Number.isFinite(ai) ? `${ai}/100` : '-';
        const rank = [Number.isFinite(ai) ? `AI ${ai}` : null, Number.isFinite(seo) ? `SEO ${seo}` : null].filter(Boolean).join(' · ') || '-';
        return { board: 'AvocadoScore', score, rank, url: 'https://avocadoscore.io' };
      } catch {
        return { board: 'AvocadoScore', score: 'Error', rank: '-', url: 'https://avocadoscore.io' };
      }
    })(),

    // 4. InfiniteWatch (8,500+ sites, 47 checks)
    (async () => {
      const url = `https://infinitewatch.ai/agent-ready/${domain}`;
      const r = await safeFetch(url);
      const title = r.text.match(/<title>(.*?)<\/title>/i)?.[1] || '';
      const score = title.match(/(\d+\/100)/)?.[1] || (r.error ? 'Error' : `HTTP ${r.status}`);
      const pct = r.text.match(/(\d+(?:\.\d+)?)(?:st|nd|rd|th)\s+percentile/i);
      const rank = pct ? `${pct[1]}th percentile` : '-';
      return { board: 'InfiniteWatch', score, rank, url };
    })(),

    // 5. Agent Ready Report (~1,000+ sites, 41 strict open-standard checks)
    (async () => {
      const url = `https://agentreadyreport.com/sites/${domain}`;
      const r = await safeFetch(url);
      const score = r.text.match(/(\d+\/100)/)?.[1] || (r.error ? 'Error' : `HTTP ${r.status}`);
      const rank = r.text.match(/#\d[\d,]*(?:\s+of\s+[\d,]+)?/i)?.[0]?.replace(/\s+of\s+/i, ' / ') || '-';
      return { board: 'Agent Ready Report', score, rank, url };
    })(),

    // 6. PulseAgent (5-stage AI buyer journey; free keyless Streamable-HTTP MCP)
    (async () => {
      const mcp = await safeFetch('https://pulseagent.io/api/ax/mcp', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: { name: 'ax_get_audit_report', arguments: { domain } },
        }),
      });
      if (mcp.ok) {
        try {
          const rpc = JSON.parse(mcp.text);
          const innerText = rpc?.result?.content?.[0]?.text;
          const report = innerText ? JSON.parse(innerText) : null;
          if (report && Number.isFinite(report.overallScore)) {
            const stages = Number.isFinite(report.passedSteps) && Number.isFinite(report.totalSteps)
              ? `${report.passedSteps}/${report.totalSteps} stages`
              : '-';
            return {
              board: 'PulseAgent',
              score: `${report.overallScore}/100`,
              rank: stages,
              url: report.auditUrl || `https://pulseagent.io/audit/${domain}`,
            };
          }
        } catch {}
      }
      const url = `https://pulseagent.io/audit/${domain}`;
      const r = await safeFetch(url);
      const raw = r.text.match(/data-ax-overall-score="(\d+)"/)?.[1] || r.text.match(/scored\s+(\d+\/100)/i)?.[1];
      const score = raw ? (/^\d+$/.test(raw) ? `${raw}/100` : raw) : (r.error ? 'Error' : `HTTP ${r.status}`);
      return { board: 'PulseAgent', score, rank: '-', url };
    })(),

    // 7. HeyFeed (80 checks across Understood / Actionable / Payable)
    (async () => {
      const url = `https://app.heyfeed.ai/api/agent-score/v1/${domain}`;
      const r = await safeFetch(url);
      if (!r.ok) return { board: 'HeyFeed', score: r.error ? 'Error' : `HTTP ${r.status}`, rank: '-', url: 'https://heyfeed.ai/en/agent-score' };
      try {
        const j = JSON.parse(r.text);
        const rank = j.rank ? `#${j.rank}` : (j.result?.stages || []).map((s) => `${s.stage} ${s.score}`).join(' · ') || '-';
        return { board: 'HeyFeed', score: `${j.score}/100`, rank, url };
      } catch {
        return { board: 'HeyFeed', score: 'Error', rank: '-', url };
      }
    })(),

    // 8. StartupHub (24K+ startup directory, 31-check weighted rubric; free keyless OpenAPI)
    (async () => {
      const r = await safeFetch(`https://www.startuphub.ai/api/agent-readiness/scan?url=${encodeURIComponent(`https://${domain}`)}`);
      if (!r.ok) {
        return { board: 'StartupHub', score: '-', rank: r.status === 429 ? 'Rate limited' : `HTTP ${r.status}`, url: 'https://www.startuphub.ai' };
      }
      try {
        const j = JSON.parse(r.text);
        const total = j.total_score;
        const grade = j.grade ? ` (${j.grade})` : '';
        const score = Number.isFinite(total) ? `${total}/100${grade}` : '-';
        const reportUrl = j.report_id
          ? `https://www.startuphub.ai/reports/agent-readiness/${j.report_id}`
          : 'https://www.startuphub.ai';
        const cats = Array.isArray(j.categories)
          ? (() => {
              const passed = j.categories.reduce((acc, c) => acc + (Number(c.passed) || 0), 0);
              const totalChecks = j.categories.reduce((acc, c) => acc + (Number(c.total) || 0), 0);
              return totalChecks > 0 ? `${passed}/${totalChecks} checks` : '-';
            })()
          : '-';
        return { board: 'StartupHub', score, rank: cats || '-', url: reportUrl };
      } catch {
        return { board: 'StartupHub', score: 'Error', rank: '-', url: 'https://www.startuphub.ai' };
      }
    })(),

    // 9. Karumi (~200+ curated sites, Level 1-5 Agent-Native)
    (async () => {
      const apiUrl = `https://karumi.ai/agent-ready/api/domains/${domain}?format=markdown`;
      const r = await safeFetch(apiUrl);
      const plain = r.text.replace(/\*\*/g, '');
      const scoreMatch = plain.match(/Score\s+(\d+\/100)/i);
      const gradeMatch = plain.match(/grade\s+([A-F][+-]?)/i);
      const score = scoreMatch
        ? `${scoreMatch[1]}${gradeMatch ? ` (${gradeMatch[1].toUpperCase()})` : ''}`
        : (r.error ? 'Error' : `HTTP ${r.status}`);
      const overall = plain.match(/Leaderboard:\s*(#\d+\s+of\s+\d+)/i)?.[1]?.replace(/\s+of\s+/i, ' / ');
      const cat = plain.match(/(#\d+)\s+of\s+\d+\s+in\s+([A-Za-z][A-Za-z &/-]+)/i);
      const rankParts = [overall, cat ? `${cat[1]} ${cat[2].replace(/[.\s]+$/, '')}` : null].filter(Boolean);
      return { board: 'Karumi', score, rank: rankParts.join(' · ') || '-', url: `https://karumi.ai/score/${domain}` };
    })(),

    // 10. AgentReady.live (10 checks, no keyless public score API; populate via --override after browser run)
    Promise.resolve({ board: 'AgentReady.live', score: '-', rank: 'Manual check', url: 'https://agentready.live' }),
  ]);

  // Apply explicit verified overrides (e.g., browser-verified AgentReady.live or rate-limited retry)
  const merged = fetched.map((entry) => {
    const ov = overrides.get(entry.board.toLowerCase());
    if (!ov) return entry;
    return {
      board: entry.board,
      score: ov.score || entry.score,
      rank: ov.rank || entry.rank,
      url: ov.url || entry.url,
    };
  });

  // Preserve strict authority/scale ordering
  const orderIdx = (name) => {
    const idx = BOARD_ORDER.indexOf(name);
    return idx >= 0 ? idx : 999;
  };
  merged.sort((a, b) => orderIdx(a.board) - orderIdx(b.board));

  return {
    domain,
    live: merged.filter((b) => b.score !== '-'),
    manual: merged.filter((b) => b.score === '-'),
    all: merged,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const domain = (args[0] || '').replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const jsonMode = args.includes('--json');
  const aliases = [];
  const overrides = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--alias' && args[i + 1]) aliases.push(args[i + 1]);
    if (args[i] === '--override' && args[i + 1]) overrides.push(args[i + 1]);
  }
  if (!domain) {
    console.error('Usage: node scripts/check-leaderboards.mjs example.com [--alias old-domain.com] [--override "Board=Score|Rank|URL"] [--json]');
    process.exit(2);
  }
  const data = await checkLeaderboards(domain, { alternateDomains: aliases, overrides });
  if (jsonMode) {
    console.log(JSON.stringify(data, null, 2));
  } else {
    console.log(`\nLeaderboards for ${data.domain} (ranked by weight & index scale)\n${'='.repeat(76)}`);
    for (const c of data.all) {
      console.log(`${c.board.padEnd(20)} | ${c.score.padEnd(14)} | ${c.rank}`);
    }
    console.log(`${'='.repeat(76)}\n`);
  }
}
