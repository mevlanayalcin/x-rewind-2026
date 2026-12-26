// Minimal Mindcase API client (https://mindcase.co/skills.md).
// Runs server-side only; the API key never reaches the browser.

const API_BASE = 'https://api.mindcase.co/v1';
const TWEET_LIMIT = 80;
const YEAR_FROM = '2026-01-01';
const YEAR_TO = '2026-12-31';

export class MindcaseError extends Error {
  constructor(message, { code = 'mindcase_error', status = 502, retryable = false } = {}) {
    super(message);
    this.name = 'MindcaseError';
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

function apiKey() {
  const key = process.env.MINDCASE_API_KEY;
  if (!key) throw new MindcaseError('Server is missing its Mindcase API key.', { code: 'not_configured', status: 500 });
  return key;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function parseJson(res) {
  const text = await res.text().catch(() => '');
  try { return text ? JSON.parse(text) : {}; } catch { return { raw: text }; }
}

function errorFromResponse(status, body) {
  const err = body?.error || {};
  const code = err.code || (status === 402 ? 'rejected_balance' : status === 401 ? 'unauthorized' : 'mindcase_error');
  const message = err.message || body?.error || `Mindcase API error (${status})`;
  const retryable = Boolean(err.retryable) || status === 429 || status >= 500;
  return new MindcaseError(String(message), { code: String(code), status, retryable });
}

async function request(url, options = {}) {
  const res = await fetch(url, options);
  const body = await parseJson(res);
  if (!res.ok) throw errorFromResponse(res.status, body);
  return body;
}

async function runOnce(apiId, params, { waitTimeout = 45, timeoutMs = 200000 } = {}) {
  const key = apiKey();
  const headers = {
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    'Idempotency-Key': crypto.randomUUID(),
  };
  const url = `${API_BASE}/data/${apiId}/run?wait=true&wait_timeout=${waitTimeout}`;
  const body = await request(url, { method: 'POST', headers, body: JSON.stringify({ params }) });

  const finalStatuses = new Set(['failed', 'cancelled', 'rejected_balance']);
  if (body.status === 'completed') {
    if (!body.truncated) return body.data || [];
    const jobId = body.job_id;
    if (!jobId) return body.data || [];
    return fetchJobResults(jobId, key, timeoutMs);
  }
  if (finalStatuses.has(body.status)) {
    throw new MindcaseError(body.error || `Mindcase run ${body.status}`, {
      code: body.error_code || body.status,
      retryable: Boolean(body.retryable),
      status: body.status === 'rejected_balance' ? 402 : 502,
    });
  }
  if (!body.job_id) {
    throw new MindcaseError(body.error || 'Mindcase did not return a job id.', { code: 'invalid_response' });
  }
  return pollJob(body.job_id, key, timeoutMs);
}

async function fetchJobResults(jobId, key, timeoutMs = 200000) {
  const res = await fetch(`${API_BASE}/jobs/${jobId}/results`, { headers: { Authorization: `Bearer ${key}` } });
  const body = await parseJson(res);
  if (!res.ok) throw errorFromResponse(res.status, body);
  if (body.status === 'completed') return body.data || [];
  if (['failed', 'cancelled', 'rejected_balance'].includes(body.status)) {
    throw new MindcaseError(body.error || `Mindcase run ${body.status}`, { code: body.error_code || body.status, status: 502 });
  }
  return pollJob(jobId, key, timeoutMs);
}

async function pollJob(jobId, key, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  let delay = 1500;
  while (Date.now() < deadline) {
    await sleep(delay);
    const res = await fetch(`${API_BASE}/jobs/${jobId}/results`, { headers: { Authorization: `Bearer ${key}` } });
    const body = await parseJson(res);
    if (!res.ok) throw errorFromResponse(res.status, body);
    if (body.status === 'completed') return body.data || [];
    if (['failed', 'cancelled', 'rejected_balance'].includes(body.status)) {
      throw new MindcaseError(body.error || `Mindcase run ${body.status}`, { code: body.error_code || body.status, status: 502 });
    }
    delay = Math.min(Math.round(delay * 1.25), 4000);
  }
  throw new MindcaseError('Mindcase took too long to answer. Please try again.', { code: 'timeout', status: 504, retryable: true });
}

export async function run(apiId, params, opts = {}) {
  const attempts = opts.attempts ?? 3;
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      return await runOnce(apiId, params, opts);
    } catch (err) {
      lastErr = err;
      if (!(err instanceof MindcaseError) || !err.retryable || i === attempts - 1) break;
      const backoff = 1500 * Math.pow(2, i) + Math.floor(Math.random() * 500);
      await sleep(backoff);
    }
  }
  throw lastErr;
}

export async function getBalance() {
  const key = apiKey();
  const body = await request(`${API_BASE}/balance`, { headers: { Authorization: `Bearer ${key}` } });
  return Number(body.usd_remaining) || 0;
}

export async function fetchHandle(handle, { tweetLimit = TWEET_LIMIT } = {}) {
  const limit = Math.max(10, Math.min(80, Number(tweetLimit) || TWEET_LIMIT));
  const [profileRes, tweetsRes] = await Promise.allSettled([
    run('twitter/profiles', { inputs: [handle] }),
    run('twitter/tweets', { inputs: handle, maxResults: limit, dateFrom: YEAR_FROM, dateTo: YEAR_TO }),
  ]);

  if (profileRes.status === 'rejected') throw profileRes.reason;
  const profiles = Array.isArray(profileRes.value) ? profileRes.value : [];
  const profile = profiles.find((p) => String(p.username || '').toLowerCase() === handle.toLowerCase()) || profiles[0];
  if (!profile) {
    throw new MindcaseError(`No public X profile found for @${handle}.`, { code: 'not_found', status: 404 });
  }
  if (profile.protected) {
    throw new MindcaseError(`@${handle} is a protected account, so their posts aren't public.`, { code: 'protected', status: 403 });
  }

  if (tweetsRes.status === 'rejected') throw tweetsRes.reason;
  const tweets = Array.isArray(tweetsRes.value) ? tweetsRes.value : [];
  return { profile, tweets };
}

export const META = { TWEET_LIMIT, YEAR_FROM, YEAR_TO };
