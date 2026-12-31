#!/usr/bin/env node
// Read-only live scoreboard fetcher across public AI-agent readiness leaderboards.
// Usage: node scripts/check-leaderboards.mjs example.com [--json]
import { pathToFileURL } from 'node:url';

async function safeFetch(url) {
  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': 'AgentWebRankerBoardCheck/1.1' },
      redirect: 'follow',
      signal: AbortSignal.timeout(12000),
    });
    return { ok: r.ok, status: r.status, text: await r.text() };
  } catch (e) {
    return { ok: false, status: 0, text: '', error: e.message };
  }
}

export async function checkLeaderboards(rawDomain) {
  const domain = String(rawDomain || '').replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase();
  if (!domain) throw new Error('Domain is required');

  const live = await Promise.all([
    (async () => {
      const url = `https://agentreadyreport.com/sites/${domain}`;
      const r = await safeFetch(url);
      const score = r.text.match(/(\d+\/100)/)?.[1] || (r.error ? 'Error' : `HTTP ${r.status}`);
      const rank = r.text.match(/#\d[\d,]*(?:\s+of\s+[\d,]+)?/i)?.[0]?.replace(/\s+of\s+/i, ' / ') || '-';
      return { board: 'Agent Ready Report', score, rank, url };
    })(),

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

    (async () => {
      const url = `https://infinitewatch.ai/agent-ready/${domain}`;
      const r = await safeFetch(url);
      const title = r.text.match(/<title>(.*?)<\/title>/i)?.[1] || '';
      const score = title.match(/(\d+\/100)/)?.[1] || (r.error ? 'Error' : `HTTP ${r.status}`);
      const pct = r.text.match(/(\d+(?:\.\d+)?)(?:st|nd|rd|th)\s+percentile/i);
      const rank = pct ? `${pct[1]}th percentile` : '-';
      return { board: 'InfiniteWatch', score, rank, url };
    })(),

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

    (async () => {
      const url = `https://pulseagent.io/audit/${domain}`;
      const r = await safeFetch(url);
      const raw = r.text.match(/data-ax-overall-score="(\d+)"/)?.[1] || r.text.match(/scored\s+(\d+\/100)/i)?.[1];
      const score = raw ? (/^\d+$/.test(raw) ? `${raw}/100` : raw) : (r.error ? 'Error' : `HTTP ${r.status}`);
      return { board: 'PulseAgent', score, rank: '-', url };
    })(),
  ]);

  const manual = [
    { board: 'HubSpot AgentFirst', score: '-', rank: 'Manual check', url: 'https://agentfirst.ai' },
    { board: 'AvocadoScore', score: '-', rank: 'Manual check', url: 'https://avocadoscore.io' },
    { board: 'AgentReady.live', score: '-', rank: 'Manual check', url: 'https://agentready.live' },
    { board: 'StartupHub', score: '-', rank: 'Manual check', url: 'https://www.startuphub.ai' },
  ];

  return { domain, live, manual };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const domain = (process.argv[2] || '').replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const jsonMode = process.argv.includes('--json');
  if (!domain) {
    console.error('Usage: node scripts/check-leaderboards.mjs example.com [--json]');
    process.exit(2);
  }
  const data = await checkLeaderboards(domain);
  if (jsonMode) {
    console.log(JSON.stringify(data, null, 2));
  } else {
    console.log(`\nLeaderboards for ${data.domain}\n${'='.repeat(72)}`);
    for (const c of [...data.live, ...data.manual]) {
      console.log(`${c.board.padEnd(20)} | ${c.score.padEnd(14)} | ${c.rank}`);
    }
    console.log(`${'='.repeat(72)}\n`);
  }
}
