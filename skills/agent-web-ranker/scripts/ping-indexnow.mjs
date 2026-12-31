#!/usr/bin/env node
// Push all canonical URLs from a live sitemap (or explicit --urls) to IndexNow (Bing, Yandex, Seznam).
// Usage:
//   node scripts/ping-indexnow.mjs --host example.com --key YOUR_32_CHAR_KEY [--sitemap https://example.com/sitemap-index.xml] [--urls https://example.com/,https://example.com/pricing/]
const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
};

const host = flag('--host');
const key = flag('--key');
const sitemapArg = flag('--sitemap');
const urlsArg = flag('--urls');

if (!host || !key) {
  console.error('Usage: node scripts/ping-indexnow.mjs --host example.com --key YOUR_KEY [--sitemap URL] [--urls u1,u2]');
  process.exit(2);
}

async function extractUrlsFromSitemap(url, seen = new Set()) {
  if (seen.has(url)) return [];
  seen.add(url);
  const res = await fetch(url, { headers: { 'User-Agent': 'AgentWebRankerIndexNow/1.0' } });
  if (!res.ok) throw new Error(`Failed to fetch sitemap ${url}: HTTP ${res.status}`);
  const xml = await res.text();
  const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/gi)].map((m) => m[1].trim());
  if (/<sitemapindex\b/i.test(xml)) {
    const nested = await Promise.all(locs.map((child) => extractUrlsFromSitemap(child, seen)));
    return nested.flat();
  }
  return locs;
}

const urlList = urlsArg
  ? urlsArg.split(',').map((u) => u.trim()).filter(Boolean)
  : [...new Set([
      ...(await extractUrlsFromSitemap(sitemapArg || `https://${host}/sitemap-index.xml`)),
      `https://${host}/llms.txt`,
      `https://${host}/feed.xml`,
    ])];

const payload = {
  host,
  key,
  keyLocation: `https://${host}/${key}.txt`,
  urlList,
};

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(payload),
});

console.log(`IndexNow submitted ${urlList.length} URLs for ${host}: HTTP ${res.status}`);
if (![200, 202].includes(res.status)) {
  console.error(await res.text());
  process.exit(1);
}
