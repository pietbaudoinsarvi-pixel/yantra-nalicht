// Vercel serverless function for Yantra Nalicht · secured deep prompt window via the Claude API
// Builds the system prompt and tool schema strictly on the server, from prompt-schema.js.

const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_VERSION = '2023-06-01';

// Must contain every id from CLAUDE_MODELS in prompt-schema.js. Older ids stay allowed so a model
// saved in a visitor's browser, or set via ANTHROPIC_MODEL, keeps working.
const ALLOWED_MODELS = new Set([
  'claude-sonnet-5-5',
  'claude-opus-5-5',
  'claude-fable-5-2',
  'claude-haiku-5-5',
  'claude-sonnet-4-6',
  'claude-opus-4-6',
  'claude-haiku-4-5-20251001',
  'claude-sonnet-4-5-20250929',
  'claude-sonnet-4-20250514',
]);
const FALLBACK_MODEL = 'claude-sonnet-5-5';
const DEFAULT_MODEL = process.env.ANTHROPIC_MODEL || FALLBACK_MODEL;

const MAX_BODY_BYTES = 24 * 1024;
const MAX_PROMPT_CHARS = 2000;
const MAX_STATE_CHARS = 12000;
const RATE_WINDOW_MS = 5 * 60 * 1000;
const RATE_MAX_REQ = 25;

const ipBuckets = new Map();
let schemaPromise = null;

function loadSchema() {
  if (!schemaPromise) {
    // Do not cache a failed load: the next request gets a fresh attempt instead of a stuck error.
    schemaPromise = import('../prompt-schema.js').catch(err => {
      schemaPromise = null;
      throw err;
    });
  }
  return schemaPromise;
}

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

function checkOrigin(req) {
  const origin = req.headers?.origin;
  if (!origin) return true;
  const host = (req.headers?.['x-forwarded-host'] || req.headers?.host || '').toLowerCase();
  if (!host) return true;
  try {
    const u = new URL(origin);
    return u.host.toLowerCase() === host;
  } catch {
    return false;
  }
}

// Fixed, generic messages for upstream failures: Anthropic's own error text can reveal details of the
// owner's account (billing, limits, model access) and is only written to the server log.
function upstreamFailure(status) {
  if (status === 401 || status === 403) {
    return { status: 502, code: 'NO_API_KEY', error: 'The server\'s Claude API key was refused. Enter your own key under the Claude API settings.' };
  }
  if (status === 429) {
    return { status: 429, code: 'RATE_LIMITED', error: 'The Claude API is busy right now. Please try again in a minute.' };
  }
  if (status >= 500) {
    return { status: 502, code: 'ANTHROPIC_UNAVAILABLE', error: 'The Claude API is temporarily unavailable. Please try again shortly.' };
  }
  return { status: 502, code: 'ANTHROPIC_ERROR', error: `The Claude API refused the request (HTTP ${status}).` };
}

function checkRateLimit(req) {
  const realIp = req.headers?.['x-real-ip'];
  const fwd = req.headers?.['x-forwarded-for'];
  const ip = typeof realIp === 'string' && realIp.trim()
    ? realIp.trim()
    : typeof fwd === 'string' && fwd.trim()
      ? fwd.split(',')[0].trim()
      : (req.socket?.remoteAddress || 'unknown');
  const now = Date.now();
  const prev = ipBuckets.get(ip) || [];
  const fresh = prev.filter(ts => now - ts < RATE_WINDOW_MS);
  if (fresh.length >= RATE_MAX_REQ) {
    ipBuckets.set(ip, fresh);
    return false;
  }
  fresh.push(now);
  ipBuckets.set(ip, fresh);
  if (ipBuckets.size > 500) {
    for (const [k, v] of ipBuckets) {
      if (!v.length || now - v[v.length - 1] >= RATE_WINDOW_MS) ipBuckets.delete(k);
    }
  }
  return true;
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') {
    const raw = JSON.stringify(req.body);
    if (raw.length > MAX_BODY_BYTES) throw new Error('TOO_LARGE');
    return req.body;
  }
  if (typeof req.body === 'string') {
    if (req.body.length > MAX_BODY_BYTES) throw new Error('TOO_LARGE');
    return JSON.parse(req.body);
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new Error('TOO_LARGE');
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

module.exports = async function handler(req, res) {
  if (req.method === 'GET') {
    return sendJson(res, 200, {
      ok: true,
      serverKeyConfigured: Boolean((process.env.ANTHROPIC_API_KEY || '').trim()),
      defaultModel: DEFAULT_MODEL,
    });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return sendJson(res, 405, { ok: false, error: 'Only GET and POST are supported.' });
  }

  if (!checkOrigin(req)) {
    return sendJson(res, 403, { ok: false, code: 'FORBIDDEN_ORIGIN', error: 'Request from a foreign domain was refused.' });
  }

  if (!checkRateLimit(req)) {
    return sendJson(res, 429, { ok: false, code: 'RATE_LIMITED', error: 'Too many prompts in a short time. Please try again in a few minutes.' });
  }

  const apiKey = (process.env.ANTHROPIC_API_KEY || '').trim();
  if (!apiKey) {
    return sendJson(res, 401, {
      ok: false,
      code: 'NO_API_KEY',
      error: 'No server key (ANTHROPIC_API_KEY) is configured on Vercel. Enter your own key under the Claude API settings.',
    });
  }

  let body;
  try {
    body = await readBody(req);
  } catch (err) {
    const isLarge = err && err.message === 'TOO_LARGE';
    return sendJson(res, isLarge ? 413 : 400, {
      ok: false,
      error: isLarge ? 'The request is too large.' : 'The request contains invalid JSON.',
    });
  }

  const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt || prompt.length > MAX_PROMPT_CHARS) {
    return sendJson(res, 400, {
      ok: false,
      error: !prompt ? 'The prompt is empty.' : `The prompt may contain at most ${MAX_PROMPT_CHARS} characters.`,
    });
  }

  const stateJson = body?.currentState && typeof body.currentState === 'object'
    ? JSON.stringify(body.currentState)
    : '{}';
  if (stateJson.length > MAX_STATE_CHARS) {
    return sendJson(res, 400, { ok: false, error: 'The current settings payload is too large.' });
  }

  const behoudVorm = Boolean(body?.behoudVorm);
  const rawHistory = Array.isArray(body?.history) ? body.history.slice(-3) : [];
  const messages = [];
  for (const item of rawHistory) {
    if (!item || typeof item !== 'object') continue;
    const p = typeof item.prompt === 'string' ? item.prompt.trim().slice(0, 300) : '';
    const s = typeof item.samenvatting === 'string' ? item.samenvatting.trim().slice(0, 300) : '';
    if (p && s) {
      messages.push({ role: 'user', content: `Previous prompt: ${p}` });
      messages.push({ role: 'assistant', content: `Applied: ${s}` });
    }
  }
  messages.push({
    role: 'user',
    content: [
      'CURRENT SETTINGS (JSON):',
      stateJson,
      behoudVorm ? "CONSTRAINT: behoudVorm=true (do NOT change 'versie')." : '',
      '',
      'USER PROMPT:',
      prompt,
    ].filter(Boolean).join('\n'),
  });

  const chosenModel = (typeof body?.model === 'string' && ALLOWED_MODELS.has(body.model))
    ? body.model
    : (ALLOWED_MODELS.has(DEFAULT_MODEL) ? DEFAULT_MODEL : FALLBACK_MODEL);

  let system, tool;
  try {
    const schema = await loadSchema();
    system = schema.buildSystemPrompt();
    tool = schema.APPLY_SETTINGS_TOOL;
  } catch (err) {
    console.error('[api/prompt] schema load failed:', err);
    return sendJson(res, 500, { ok: false, code: 'SCHEMA_ERROR', error: 'The server could not load its prompt schema.' });
  }

  const payload = {
    model: chosenModel,
    max_tokens: 2200,
    system,
    messages,
    tools: [tool],
    tool_choice: { type: 'tool', name: 'apply_yantra_settings' },
  };

  try {
    const upstream = await fetch(ANTHROPIC_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': ANTHROPIC_VERSION,
      },
      body: JSON.stringify(payload),
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(25000) : undefined,
    });

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      console.error('[api/prompt] Claude API error', upstream.status, data?.error?.type || '', data?.error?.message || '');
      const fail = upstreamFailure(upstream.status);
      return sendJson(res, fail.status, { ok: false, code: fail.code, error: fail.error });
    }

    if (data.stop_reason === 'max_tokens') {
      return sendJson(res, 502, {
        ok: false,
        code: 'TRUNCATED',
        error: 'Claude\'s answer was cut off by the token limit. Try a slightly shorter prompt.',
      });
    }

    const toolBlock = Array.isArray(data.content)
      ? data.content.find(b => b && b.type === 'tool_use' && b.name === 'apply_yantra_settings')
      : null;

    if (!toolBlock || !toolBlock.input || typeof toolBlock.input !== 'object') {
      return sendJson(res, 502, {
        ok: false,
        error: 'Claude did not return a valid settings patch.',
      });
    }

    return sendJson(res, 200, {
      ok: true,
      patch: toolBlock.input,
      model: data.model || chosenModel,
      usage: data.usage || null,
    });
  } catch (err) {
    const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    if (!isTimeout) console.error('[api/prompt] upstream connection failed:', err);
    return sendJson(res, isTimeout ? 504 : 502, {
      ok: false,
      error: isTimeout
        ? 'The Claude API took too long to respond (timeout). Please try again.'
        : 'Could not connect to the Claude API. Please try again.',
    });
  }
};
