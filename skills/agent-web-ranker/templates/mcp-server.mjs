// Reusable, zero-dependency Streamable-HTTP MCP server for public websites (POST /mcp).
// Features:
// - Protocol negotiation: 2025-06-18 (default, supports outputSchema) and 2025-03-26
// - Streaming 8 KB body cap (prevents unbounded buffering / DoS)
// - Per-IP sliding-window rate limiter
// - Strict URI allowlist for resources/read
// - JSON Schema inputSchema + outputSchema + tool annotations on every tool
// - Relative-origin proxy pattern (never hardcodes prod origin on preview hosts)

export const MCP_PROTOCOL_VERSION = '2025-06-18';
export const SUPPORTED_MCP_PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26'];
const MAX_BODY_BYTES = 8192;

async function readBoundedText(request, maxBytes) {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

export function createRateLimiter({ limit = 30, windowMs = 60_000 } = {}) {
  const buckets = new Map();
  return (key) => {
    const now = Date.now();
    const hits = (buckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (hits.length >= limit) {
      const retryAfter = Math.max(1, Math.ceil((hits[0] + windowMs - now) / 1000));
      buckets.set(key, hits);
      return { allowed: false, retryAfter };
    }
    hits.push(now);
    buckets.set(key, hits);
    return { allowed: true, retryAfter: 0 };
  };
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, MCP-Protocol-Version',
};

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  ...CORS_HEADERS,
};

const rpcResult = (id, result) =>
  new Response(JSON.stringify({ jsonrpc: '2.0', id, result }), { status: 200, headers: JSON_HEADERS });

const rpcError = (id, code, message, status = 200, extraHeaders = {}) =>
  new Response(
    JSON.stringify({ jsonrpc: '2.0', id: id ?? null, error: { code, message } }),
    { status, headers: { ...JSON_HEADERS, ...extraHeaders } },
  );

export function toolSuccess(payload) {
  return {
    content: [{ type: 'text', text: typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2) }],
    structuredContent: typeof payload === 'object' && payload !== null ? payload : undefined,
    isError: false,
  };
}

export function toolFailure(message, details = undefined) {
  return {
    content: [{ type: 'text', text: details ? `${message}\n${JSON.stringify(details)}` : message }],
    isError: true,
  };
}

/**
 * Create a Cloudflare Pages Function / Fetch handler for POST /mcp.
 *
 * @param {object} config
 * @param {string} config.serverName   Reverse-DNS MCP Registry name (e.g. "com.example/public-site")
 * @param {string} config.serverTitle  Human-readable title
 * @param {string} config.version      Semver string (e.g. "1.0.0")
 * @param {string} config.instructions Short system guidance for MCP clients
 * @param {Array}  config.tools        MCP tool definitions (with inputSchema, outputSchema, annotations)
 * @param {Array}  config.resources    Allowlisted resources: [{ uri, path, name, description, mimeType }]
 * @param {object} config.handlers     Map of toolName -> async (args, ctx) => toolSuccess(...) | toolFailure(...)
 */
export function createMcpHandler({
  serverName,
  serverTitle,
  version = '1.0.0',
  instructions = 'Use read-only tools for public product documentation. Require explicit user confirmation before calling any write tool.',
  tools = [],
  resources = [],
  handlers = {},
  rateLimiter = createRateLimiter(),
}) {
  const resourceMap = new Map(resources.map((r) => [r.uri, r]));

  return async function handleMcpRequest(request, ctx = {}) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { ...CORS_HEADERS, 'Access-Control-Max-Age': '3600' } });
    }
    if (request.method !== 'POST') {
      return rpcError(
        null,
        -32600,
        'Use HTTP POST with a JSON-RPC 2.0 MCP request body. Server metadata is at /.well-known/mcp/server-card.json.',
        405,
        { Allow: 'POST, OPTIONS' },
      );
    }

    const clientIp =
      request.headers.get('cf-connecting-ip')
      || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
      || 'local';
    const rate = rateLimiter(clientIp);
    if (!rate.allowed) {
      return rpcError(null, -32000, 'Rate limit exceeded. Wait and retry.', 429, {
        'Retry-After': String(rate.retryAfter),
      });
    }

    const contentType = (request.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('application/json')) {
      return rpcError(null, -32600, 'Content-Type must be application/json.', 415);
    }

    const declared = Number(request.headers.get('content-length'));
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
      return rpcError(null, -32600, 'Request body too large.', 413);
    }

    const raw = await readBoundedText(request, MAX_BODY_BYTES);
    if (raw === null) return rpcError(null, -32600, 'Request body too large.', 413);

    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return rpcError(null, -32700, 'Parse error: invalid JSON.', 400);
    }

    if (!msg || typeof msg !== 'object' || Array.isArray(msg) || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
      return rpcError(msg?.id ?? null, -32600, 'Invalid Request: expected JSON-RPC 2.0 object.', 400);
    }

    const { id, method, params = {} } = msg;

    if (method === 'notifications/initialized' || (id === undefined && method.startsWith('notifications/'))) {
      return new Response(null, { status: 202, headers: CORS_HEADERS });
    }
    if (method === 'ping') return rpcResult(id, {});

    if (method === 'initialize') {
      const requested = typeof params?.protocolVersion === 'string' ? params.protocolVersion : '';
      const protocolVersion = SUPPORTED_MCP_PROTOCOL_VERSIONS.includes(requested)
        ? requested
        : MCP_PROTOCOL_VERSION;
      return rpcResult(id, {
        protocolVersion,
        capabilities: {
          tools: { listChanged: false },
          resources: { listChanged: false },
        },
        serverInfo: { name: serverName, title: serverTitle, version },
        instructions,
      });
    }

    if (method === 'tools/list') return rpcResult(id, { tools });

    if (method === 'resources/list') {
      return rpcResult(id, {
        resources: resources.map(({ uri, name, description, mimeType }) => ({ uri, name, description, mimeType })),
      });
    }

    if (method === 'resources/read') {
      const uri = params?.uri;
      if (typeof uri !== 'string' || !resourceMap.has(uri)) {
        return rpcError(id, -32602, 'Unknown or disallowed resource URI.');
      }
      const resource = resourceMap.get(uri);
      if (typeof ctx.readAsset !== 'function') {
        return rpcError(id, -32603, 'Resource loader unavailable.');
      }
      const assetRes = await ctx.readAsset(resource.path);
      if (!assetRes || !assetRes.ok) {
        return rpcError(id, -32603, `Could not read resource ${uri}.`);
      }
      return rpcResult(id, {
        contents: [{ uri: resource.uri, mimeType: resource.mimeType, text: await assetRes.text() }],
      });
    }

    if (method === 'tools/call') {
      const name = params?.name;
      const args = params?.arguments ?? {};
      if (typeof name !== 'string' || typeof args !== 'object' || args === null || Array.isArray(args)) {
        return rpcError(id, -32602, 'Invalid params: expected tool name and object arguments.');
      }
      const handler = handlers[name];
      if (typeof handler !== 'function') {
        return rpcError(id, -32602, `Unknown tool: ${name}`);
      }
      const result = await handler(args, { request, ...ctx });
      return rpcResult(id, result);
    }

    return rpcError(id, -32601, `Method not found: ${method}`);
  };
}
