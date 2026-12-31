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
      const score = r.text.match(/(\d+\/100)/)?.[1] || (r.error ? `Error: ${r.error}` : `HTTP ${r.status}`);
      return { board: 'Agent Ready Report', score, url };
    })(),

    (async () => {
      const url = `https://app.heyfeed.ai/api/agent-score/v1/${domain}`;
      const r = await safeFetch(url);
      if (!r.ok) return { board: 'HeyFeed', score: r.error ? `Error: ${r.error}` : `HTTP ${r.status}`, url: 'https://heyfeed.ai/en/agent-score' };
      try {
        const j = JSON.parse(r.text);
        const stages = (j.result?.stages || []).map((s) => `${s.stage}:${s.score}`).join(', ');
        return { board: 'HeyFeed', score: `${j.score}/100 (${j.band}; ${stages})`, url };
      } catch {
        return { board: 'HeyFeed', score: 'Unparseable response', url };
      }
    })(),

    (async () => {
      const url = `https://agentready.nagent.ai/agent-readiness/${domain}`;
      const r = await safeFetch(url);
      const title = r.text.match(/<title>(.*?)<\/title>/i)?.[1] || (r.error ? `Error: ${r.error}` : `HTTP ${r.status}`);
      const clean = title.replace(new RegExp(`^${domain}:\\s*`, 'i'), '').replace(/\s*\|\s*Nagent.*/i, '').trim();
      const rank = r.text.match(/Ranked\s+[\d,]+(?:st|nd|rd|th)\s+of\s+[\d,]+/i)?.[0] || '';
      return { board: 'Nagent', score: `${clean}${rank ? ` (${rank})` : ''}`, url };
    })(),

    (async () => {
      const url = `https://infinitewatch.ai/agent-ready/${domain}`;
      const r = await safeFetch(url);
      const title = r.text.match(/<title>(.*?)<\/title>/i)?.[1] || (r.error ? `Error: ${r.error}` : `HTTP ${r.status}`);
      const score = title.match(/(\d+\/100)/)?.[1] || title.replace(new RegExp(`^${domain}:\\s*`, 'i'), '').trim();
      return { board: 'InfiniteWatch', score, url };
    })(),

    (async () => {
      const apiUrl = `https://karumi.ai/agent-ready/api/domains/${domain}?format=markdown`;
      const r = await safeFetch(apiUrl);
      const lines = r.text
        .split('\n')
        .map((l) => l.replace(/\*\*/g, '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim())
        .filter(Boolean);
      const summary = lines.slice(1, 3).join(' · ').replace(/\.\s*·/g, ' ·').replace(/\.\s*$/, '') || (r.error ? `Error: ${r.error}` : `HTTP ${r.status}`);
      return { board: 'Karumi', score: summary, url: `https://karumi.ai/score/${domain}` };
    })(),

    (async () => {
      const url = `https://pulseagent.io/audit/${domain}`;
      const r = await safeFetch(url);
      const score = r.text.match(/data-ax-overall-score="(\d+)"/)?.[1] || r.text.match(/scored\s+(\d+\/100)/i)?.[1] || (r.error ? `Error: ${r.error}` : `HTTP ${r.status}`);
      return { board: 'PulseAgent', score: /^\d+$/.test(score) ? `${score}/100` : score, url };
    })(),
  ]);

  const manual = [
    { board: 'HubSpot AgentFirst', score: 'Run interactive browser grade', url: 'https://agentfirst.ai' },
    { board: 'AvocadoScore', score: 'Run interactive browser grade', url: 'https://avocadoscore.io' },
    { board: 'AgentReady.live', score: 'Run interactive browser grade', url: 'https://agentready.live' },
    { board: 'StartupHub', score: 'Run account-gated evaluation', url: 'https://www.startuphub.ai' },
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
    console.log(`\nLive Leaderboard Standing for ${data.domain}\n${'='.repeat(76)}`);
    for (const c of data.live) console.log(`${c.board.padEnd(20)} | ${c.score}`);
    console.log(`${'-'.repeat(76)}`);
    for (const m of data.manual) console.log(`${m.board.padEnd(20)} | ${m.score} (${m.url})`);
    console.log(`${'='.repeat(76)}\n`);
  }
}
