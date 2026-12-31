#!/usr/bin/env node
// Programmatically generates all .well-known/* manifests, robots.txt, llms.txt,
// AGENTS.md, and Official MCP Registry server.json from a single site.config.json.
// Automatically computes exact SHA-256 digests for every SKILL.md file.
//
// Usage:
//   node scripts/scaffold-manifests.mjs --config ./site.config.json --out ./public [--mcp-out ./server.json]
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
};

const configPath = flag('--config');
const outDir = flag('--out');
const mcpOutPath = flag('--mcp-out');

if (!configPath || !outDir) {
  console.error('Usage: node scripts/scaffold-manifests.mjs --config ./site.config.json --out ./public [--mcp-out ./server.json]');
  process.exit(2);
}

const cfg = JSON.parse(readFileSync(resolve(configPath), 'utf8'));
const origin = cfg.origin.replace(/\/+$/, '');
const root = resolve(outDir);

function writeOut(relPath, content) {
  const full = join(root, relPath);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content, 'utf8');
  console.log(`Wrote ${full}`);
}

const mcpUrl = `${origin}${cfg.mcpEndpointPath || '/mcp'}`;
const askUrl = `${origin}${cfg.askEndpointPath || '/ask'}`;
const openapiUrl = `${origin}${cfg.openapiPath || '/openapi.json'}`;
const feedUrl = `${origin}${cfg.feedPath || '/feed.xml'}`;
const logoUrl = `${origin}${cfg.logoPath || '/assets/favicon.svg'}`;
const registryName = cfg.mcpRegistryName || `${cfg.domain.split('.').reverse().join('.')}/public-site`;

// 1. robots.txt
const aiAgents = [
  'Googlebot', 'Bingbot', 'OAI-SearchBot', 'ChatGPT-User', 'GPTBot',
  'Claude-SearchBot', 'Claude-User', 'ClaudeBot',
  'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'CCBot',
];
const disallows = (cfg.disallowPaths || []).map((p) => `Disallow: ${p}`).join('\n');
const robots = [
  `# Public crawler policy for ${origin}`,
  `# Agent directory: ${origin}/llms.txt`,
  `# Agent instructions: ${origin}/AGENTS.md`,
  '',
  'User-agent: *',
  'Allow: /',
  ...(disallows ? [disallows] : []),
  `Content-Signal: ${cfg.contentSignal || 'search=yes, ai-input=yes, ai-train=yes'}`,
  '',
  ...aiAgents.flatMap((ua) => [
    `User-agent: ${ua}`,
    'Allow: /',
    ...(disallows ? [disallows] : []),
    '',
  ]),
  `Sitemap: ${origin}/sitemap-index.xml`,
  ...(cfg.directSitemaps !== false ? [`Sitemap: ${origin}/sitemap-0.xml`] : []),
  '',
].join('\n');
writeOut('robots.txt', robots);

// 2. .well-known/security.txt (RFC 9116, 1-year expiry)
const expires = new Date(Date.now() + 365 * 86400_000).toISOString().replace(/\.\d{3}Z$/, 'Z');
writeOut(
  '.well-known/security.txt',
  [
    `Contact: mailto:${cfg.securityEmail || cfg.contactEmail}`,
    `Expires: ${expires}`,
    'Preferred-Languages: en',
    `Canonical: ${origin}/.well-known/security.txt`,
    '',
  ].join('\n'),
);

// 3. Ensure SKILL.md files exist and compute exact SHA-256 digests
const skillsList = (cfg.skills || []).map((skill) => {
  const fullSkillPath = join(root, skill.file);
  if (!existsSync(fullSkillPath)) {
    writeOut(
      skill.file,
      [
        '---',
        `name: ${skill.name}`,
        `description: ${skill.description}`,
        '---',
        '',
        `# ${skill.name}`,
        '',
        `Canonical site: ${origin}`,
        '',
        skill.description,
        '',
        `Use \`${origin}/llms.txt\`, \`${askUrl}?query=...\`, or \`POST ${mcpUrl}\` for live grounded answers.`,
        '',
      ].join('\n'),
    );
  }
  const digest = `sha256:${createHash('sha256').update(readFileSync(fullSkillPath)).digest('hex')}`;
  return {
    name: skill.name,
    type: 'skill-md',
    description: skill.description,
    url: `${origin}/${skill.file.replace(/^\/+/, '')}`,
    digest,
  };
});

writeOut(
  '.well-known/agent-skills/index.json',
  JSON.stringify(
    {
      $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
      version: '0.2.0',
      site: origin,
      skills: skillsList,
    },
    null,
    2,
  ) + '\n',
);

// 4. .well-known/mcp/server-card.json & .well-known/mcp.json
const serverCard = {
  $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
  schemaVersion: '1.0',
  name: registryName,
  title: `${cfg.name} Public Website MCP Server`,
  description: cfg.description,
  version: cfg.mcpVersion || '1.0.0',
  serverInfo: {
    name: registryName,
    title: `${cfg.name} Public Website MCP Server`,
    version: cfg.mcpVersion || '1.0.0',
    websiteUrl: origin,
  },
  protocolVersion: '2025-06-18',
  protocolVersions: ['2025-06-18', '2025-03-26'],
  site: `${origin}/`,
  url: mcpUrl,
  endpoint: mcpUrl,
  transport: 'streamable-http',
  remotes: [{ type: 'streamable-http', url: mcpUrl }],
  auth: { type: 'none', required: false },
  authentication: { required: false, type: 'none' },
  registry: {
    name: registryName,
    url: `https://registry.modelcontextprotocol.io/v0/servers?search=${encodeURIComponent(registryName.split('/')[0])}`,
  },
  docs: `${origin}${cfg.docsPath || '/docs/'}`,
  documentation: `${origin}/AGENTS.md`,
  documentationUrl: `${origin}/AGENTS.md`,
  iconUrl: logoUrl,
  capabilities: { tools: true, resources: true, prompts: false },
  tools: cfg.tools || [],
  resources: [`${origin}/llms.txt`, `${origin}/AGENTS.md`],
};
writeOut('.well-known/mcp/server-card.json', JSON.stringify(serverCard, null, 2) + '\n');

const mcpJson = {
  $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
  schemaVersion: '1.0',
  name: registryName,
  title: `${cfg.name} Public Website MCP Server`,
  version: cfg.mcpVersion || '1.0.0',
  serverInfo: serverCard.serverInfo,
  protocolVersion: '2025-06-18',
  protocolVersions: ['2025-06-18', '2025-03-26'],
  mcp_endpoint: mcpUrl,
  endpoint: mcpUrl,
  transport: 'streamable-http',
  remotes: [{ type: 'streamable-http', url: mcpUrl }],
  server_card: `${origin}/.well-known/mcp/server-card.json`,
  auth: { type: 'none', required: false },
  authRequired: false,
  documentation: `${origin}/AGENTS.md`,
  documentationUrl: `${origin}/AGENTS.md`,
};
writeOut('.well-known/mcp.json', JSON.stringify(mcpJson, null, 2) + '\n');

// 5. .well-known/agent-card.json & .well-known/agent.json
const agentCard = {
  name: `${cfg.name} Website Assistant`,
  description: cfg.description,
  url: mcpUrl,
  version: cfg.mcpVersion || '1.0.0',
  provider: { organization: cfg.legalName || cfg.name, url: origin },
  documentationUrl: `${origin}/AGENTS.md`,
  capabilities: { streaming: false, pushNotifications: false, stateTransitionHistory: false },
  defaultInputModes: ['text/plain', 'application/json'],
  defaultOutputModes: ['text/plain', 'application/json', 'text/markdown'],
  skills: skillsList.map((s) => ({
    id: s.name,
    name: s.name,
    description: s.description,
    tags: ['public', 'website'],
  })),
};
writeOut('.well-known/agent-card.json', JSON.stringify(agentCard, null, 2) + '\n');
writeOut('.well-known/agent.json', JSON.stringify(agentCard, null, 2) + '\n');

// 6. .well-known/ard.json & .well-known/ai-catalog.json (ARD 1.0 + Nagent compliant: id, name, mediaType, url, NO data)
const slug = cfg.domain.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
const entries = [
  {
    '@context': 'https://agenticresourcediscovery.org/context/v1',
    id: `${slug}-mcp-server`,
    identifier: `urn:air:${cfg.domain}:public-site:mcp-server`,
    name: `${cfg.name} Public Website MCP Server`,
    displayName: `${cfg.name} Public Website MCP Server`,
    mediaType: 'application/mcp-server-card+json',
    type: 'application/mcp-server-card+json',
    url: `${origin}/.well-known/mcp/server-card.json`,
    description: `Streamable HTTP MCP server (${registryName}) at ${mcpUrl}.`,
  },
  {
    '@context': 'https://agenticresourcediscovery.org/context/v1',
    id: `${slug}-openapi`,
    identifier: `urn:air:${cfg.domain}:public-site:openapi`,
    name: `${cfg.name} Public API (OpenAPI 3.1)`,
    displayName: `${cfg.name} Public API (OpenAPI 3.1)`,
    mediaType: 'application/openapi+json',
    type: 'application/openapi+json',
    url: openapiUrl,
    description: 'OpenAPI 3.1.0 specification for public endpoints.',
  },
  {
    '@context': 'https://agenticresourcediscovery.org/context/v1',
    id: `${slug}-api-catalog`,
    identifier: `urn:air:${cfg.domain}:public-site:api-catalog`,
    name: 'API Catalog (RFC 9727)',
    displayName: 'API Catalog (RFC 9727)',
    mediaType: 'application/linkset+json',
    type: 'application/linkset+json',
    url: `${origin}/.well-known/api-catalog`,
    description: 'RFC 9727 linkset catalog for public APIs.',
  },
  {
    '@context': 'https://agenticresourcediscovery.org/context/v1',
    id: `${slug}-ask`,
    identifier: `urn:air:${cfg.domain}:public-site:ask`,
    name: 'Grounded Public Q&A Endpoint',
    displayName: 'Grounded Public Q&A Endpoint',
    mediaType: 'application/json',
    type: 'application/json',
    url: askUrl,
    description: 'HTTP GET endpoint (?query=...) returning grounded public answers.',
  },
  {
    '@context': 'https://agenticresourcediscovery.org/context/v1',
    id: `${slug}-agent-card`,
    identifier: `urn:air:${cfg.domain}:public-site:agent-card`,
    name: 'A2A Agent Card',
    displayName: 'A2A Agent Card',
    mediaType: 'application/json',
    type: 'application/json',
    url: `${origin}/.well-known/agent-card.json`,
    description: 'Agent-to-Agent discovery card.',
  },
  {
    '@context': 'https://agenticresourcediscovery.org/context/v1',
    id: `${slug}-agent-skills`,
    identifier: `urn:air:${cfg.domain}:public-site:agent-skills`,
    name: 'Agent Skills Index',
    displayName: 'Agent Skills Index',
    mediaType: 'application/json',
    type: 'application/json',
    url: `${origin}/.well-known/agent-skills/index.json`,
    description: 'Agent Skills Discovery v0.2.0 index.',
  },
  {
    '@context': 'https://agenticresourcediscovery.org/context/v1',
    id: `${slug}-llms-txt`,
    identifier: `urn:air:${cfg.domain}:public-site:llms-txt`,
    name: 'Site Directory (llms.txt)',
    displayName: 'Site Directory (llms.txt)',
    mediaType: 'text/plain',
    type: 'text/plain',
    url: `${origin}/llms.txt`,
    description: 'Structured directory of public pages and Markdown mirrors.',
  },
  {
    '@context': 'https://agenticresourcediscovery.org/context/v1',
    id: `${slug}-agents-md`,
    identifier: `urn:air:${cfg.domain}:public-site:agents-md`,
    name: 'Public Agent Instructions (AGENTS.md)',
    displayName: 'Public Agent Instructions (AGENTS.md)',
    mediaType: 'text/markdown',
    type: 'text/markdown',
    url: `${origin}/AGENTS.md`,
    description: 'Operating rules for automated agents.',
  },
  {
    '@context': 'https://agenticresourcediscovery.org/context/v1',
    id: `${slug}-rss`,
    identifier: `urn:air:${cfg.domain}:public-site:rss`,
    name: 'Guides and Updates RSS Feed',
    displayName: 'Guides and Updates RSS Feed',
    mediaType: 'application/rss+xml',
    type: 'application/rss+xml',
    url: feedUrl,
    description: 'RSS 2.0 feed of public guides and updates.',
  },
];

const ardDoc = {
  specVersion: '1.0',
  version: '1.0',
  site: origin,
  name: cfg.name,
  description: cfg.description,
  contact: `mailto:${cfg.contactEmail}`,
  security: `${origin}/.well-known/security.txt`,
  host: {
    displayName: cfg.name,
    documentationUrl: `${origin}/llms.txt`,
    logoUrl,
  },
  entries,
};
writeOut('.well-known/ard.json', JSON.stringify(ardDoc, null, 2) + '\n');
writeOut(
  '.well-known/ai-catalog.json',
  JSON.stringify(
    {
      ...ardDoc,
      registryName,
      entries: entries.map(({ id, name, mediaType, url, description }) => ({ id, name, mediaType, url, description })),
    },
    null,
    2,
  ) + '\n',
);

// 7. Starter llms.txt if not already present
if (!existsSync(join(root, 'llms.txt'))) {
  const aliases = (cfg.alternateDomains || []).length ? ` (also reached via ${cfg.alternateDomains.join(', ')})` : '';
  writeOut(
    'llms.txt',
    [
      `# ${cfg.name}`,
      '',
      `> ${cfg.tagline}`,
      '',
      `${cfg.name}'s public website (${origin}${aliases}): ${cfg.description}`,
      '',
      '## Key pages',
      `- [Documentation](${origin}${cfg.docsPath || '/docs/'})`,
      `- [Pricing](${origin}${cfg.pricingPath || '/pricing/'})`,
      `- [Contact](${origin}${cfg.contactPath || '/contact/'})`,
      '',
      '## Agent interfaces',
      `- [Agent instructions](${origin}/AGENTS.md)`,
      `- [MCP server card](${origin}/.well-known/mcp/server-card.json): Streamable HTTP endpoint at \`POST ${mcpUrl}\` (Official MCP Registry: \`${registryName}\`)`,
      `- [Agent discovery catalog](${origin}/.well-known/ard.json)`,
      `- [Agent skills](${origin}/.well-known/agent-skills/index.json)`,
      `- [OpenAPI](${openapiUrl})`,
      `- [Security contact](${origin}/.well-known/security.txt)`,
      '',
    ].join('\n'),
  );
}

// 8. Official MCP Registry server.json (optional output path outside git)
if (mcpOutPath) {
  const desc = cfg.description.length <= 100 ? cfg.description : `${cfg.description.slice(0, 97)}...`;
  const serverJson = {
    $schema: 'https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json',
    name: registryName,
    title: `${cfg.name} Public Website`,
    description: desc,
    websiteUrl: `${origin}/`,
    version: cfg.mcpVersion || '1.0.0',
    remotes: [{ type: 'streamable-http', url: mcpUrl }],
  };
  const resolvedMcp = resolve(mcpOutPath);
  mkdirSync(dirname(resolvedMcp), { recursive: true });
  writeFileSync(resolvedMcp, JSON.stringify(serverJson, null, 2) + '\n', 'utf8');
  console.log(`Wrote ${resolvedMcp}`);
}
