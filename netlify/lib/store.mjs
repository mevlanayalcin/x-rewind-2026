// Netlify Blobs persistence: summaries, job status, rate limits, budget guard, leaderboard.
import { getStore } from '@netlify/blobs';
import { createHash } from 'node:crypto';
import { getBalance } from './mindcase.mjs';
import { normalizeSummary } from './analyze.mjs';

const STORE_NAME = 'xrewind';
const SUMMARY_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const LOCK_TTL_MS = 4 * 60 * 1000;
const NEW_HANDLE_CAP = Number(process.env.NEW_HANDLE_CAP || 850);
const MIN_BALANCE_USD = Number(process.env.MIN_BALANCE_USD || 1.25);
const IP_HOURLY_LIMIT = Number(process.env.IP_HOURLY_LIMIT || 12);
const IP_DAILY_LIMIT = Number(process.env.IP_DAILY_LIMIT || 40);
const LEADERBOARD_MAX = 400;

let _store = null;
function store() {
  if (!_store) _store = getStore({ name: STORE_NAME, consistency: 'strong' });
  return _store;
}

const K = {
  summary: (h) => `summary:v1:${h}`,
  status: (h) => `status:v1:${h}`,
  lock: (h) => `lock:v1:${h}`,
  og: (h, stamp) => `og:v2:${h}:${stamp}`,
  rlHour: (ip, hour) => `rl:v1:h:${ip}:${hour}`,
  rlDay: (ip, day) => `rl:v1:d:${ip}:${day}`,
  budgetCount: 'budget:v1:count',
  budgetStop: 'budget:v1:stop',
  budgetBalance: 'budget:v1:balance',
  leaderboard: 'leaderboard:v1',
  totalRewound: 'stats:v1:total',
};

export function hashIp(ip) {
  return createHash('sha256').update(String(ip || 'unknown') + '|xrewind').digest('hex').slice(0, 16);
}

export function clientIp(req) {
  const h = req.headers;
  return (
    h.get('x-nf-client-connection-ip') ||
    (h.get('x-forwarded-for') || '').split(',')[0].trim() ||
    h.get('x-real-ip') ||
    'unknown'
  );
}

export async function getSummary(handle) {
  try {
    const s = await store().get(K.summary(handle), { type: 'json' });
    return normalizeSummary(s);
  } catch { return null; }
}

export function isFresh(summary, now = Date.now()) {
  if (!summary?.generatedAt) return false;
  const t = new Date(summary.generatedAt).getTime();
  return Number.isFinite(t) && now - t < SUMMARY_TTL_MS;
}

export async function saveSummary(summary) {
  await store().setJSON(K.summary(summary.handle), summary);
}

export async function getStatus(handle) {
  try { return await store().get(K.status(handle), { type: 'json' }); } catch { return null; }
}

export async function setStatus(handle, status) {
  await store().setJSON(K.status(handle), status);
}

export async function clearStatus(handle) {
  try { await store().delete(K.status(handle)); } catch { /* ignore */ }
}

export async function acquireLock(handle) {
  const existing = await store().get(K.lock(handle));
  if (existing) {
    const t = new Date(existing).getTime();
    if (Number.isFinite(t) && Date.now() - t < LOCK_TTL_MS) return false;
  }
  await store().set(K.lock(handle), new Date().toISOString());
  return true;
}

export async function releaseLock(handle) {
  try { await store().delete(K.lock(handle)); } catch { /* ignore */ }
}

export async function checkRateLimit(ip) {
  const ipHash = hashIp(ip);
  const now = new Date();
  const hour = now.toISOString().slice(0, 13);
  const day = now.toISOString().slice(0, 10);
  const [hourCount, dayCount] = await Promise.all([
    store().get(K.rlHour(ipHash, hour)).then((v) => Number(v) || 0).catch(() => 0),
    store().get(K.rlDay(ipHash, day)).then((v) => Number(v) || 0).catch(() => 0),
  ]);
  if (hourCount >= IP_HOURLY_LIMIT) {
    return { ok: false, reason: 'rate_limit', message: 'You’re rewinding handles very fast. Take a short break and try again in a bit.' };
  }
  if (dayCount >= IP_DAILY_LIMIT) {
    return { ok: false, reason: 'rate_limit', message: 'Daily limit reached for new rewinds from this connection. Cached results still work.' };
  }
  await Promise.all([
    store().set(K.rlHour(ipHash, hour), String(hourCount + 1)),
    store().set(K.rlDay(ipHash, day), String(dayCount + 1)),
  ]);
  return { ok: true };
}

export async function reserveBudget() {
  const stop = await store().get(K.budgetStop).catch(() => null);
  if (stop) {
    return { ok: false, reason: 'budget_paused', message: 'New rewinds are paused for now while we top up the data budget. Cached rewinds still work — check back soon.' };
  }
  const count = Number(await store().get(K.budgetCount).catch(() => 0)) || 0;
  if (count >= NEW_HANDLE_CAP) {
    await store().set(K.budgetStop, new Date().toISOString());
    return { ok: false, reason: 'budget_paused', message: 'We’ve reached today’s free rewind capacity. Cached rewinds still work — new ones will be back soon.' };
  }
  // Check real wallet balance periodically.
  let last = null;
  try { last = await store().get(K.budgetBalance, { type: 'json' }); } catch { /* ignore */ }
  const needsCheck = !last || Date.now() - new Date(last.at).getTime() > 10 * 60 * 1000 || count % 15 === 0;
  if (needsCheck) {
    try {
      const remaining = await getBalance();
      last = { at: new Date().toISOString(), remaining };
      await store().setJSON(K.budgetBalance, last);
      if (remaining < MIN_BALANCE_USD) {
        await store().set(K.budgetStop, new Date().toISOString());
        return { ok: false, reason: 'budget_paused', message: 'New rewinds are paused for now while we top up the data budget. Cached rewinds still work — check back soon.' };
      }
    } catch { /* balance check is best-effort; don't block on it */ }
  }
  await store().set(K.budgetCount, String(count + 1));
  return { ok: true, count: count + 1, remaining: last?.remaining ?? null };
}

export async function updateLeaderboard(summary) {
  const entry = {
    handle: summary.handle,
    displayName: summary.profile?.displayName || summary.handle,
    avatar: summary.profile?.avatar || null,
    followers: summary.profile?.followers || 0,
    archetypeId: summary.archetype?.id || '',
    archetypeTitle: summary.archetype?.title || '',
    archetypeEmoji: summary.archetype?.emoji || '',
    score: summary.score?.total || 0,
    grade: summary.score?.grade || '',
    likes: summary.totals?.likes || 0,
    views: summary.totals?.views || 0,
    bangers: summary.stats?.bangerCount || 0,
    topTweetText: summary.topTweet?.text || '',
    oneLiner: summary.oneLiner || '',
    generatedAt: summary.generatedAt || new Date().toISOString(),
  };
  try {
    const board = (await store().get(K.leaderboard, { type: 'json' })) || { entries: [] };
    const entries = Array.isArray(board.entries) ? board.entries.filter((e) => e.handle !== entry.handle) : [];
    entries.push(entry);
    entries.sort((a, b) => String(b.generatedAt).localeCompare(String(a.generatedAt)));
    board.entries = entries.slice(0, LEADERBOARD_MAX);
    board.updatedAt = new Date().toISOString();
    await store().setJSON(K.leaderboard, board);
  } catch { /* leaderboard is non-critical */ }
}

export async function getLeaderboard() {
  try {
    const board = await store().get(K.leaderboard, { type: 'json' });
    return Array.isArray(board?.entries) ? board.entries : [];
  } catch { return []; }
}

export async function incrementTotalRewound() {
  try {
    const cur = Number(await store().get(K.totalRewound)) || 0;
    await store().set(K.totalRewound, String(cur + 1));
    return cur + 1;
  } catch { return 0; }
}

export async function getTotalRewound() {
  try { return Number(await store().get(K.totalRewound)) || 0; } catch { return 0; }
}

export async function getOgCache(handle, stamp) {
  try {
    const b64 = await store().get(K.og(handle, stamp));
    return b64 ? Buffer.from(b64, 'base64') : null;
  } catch { return null; }
}

export async function setOgCache(handle, stamp, pngBuffer) {
  try {
    await store().set(K.og(handle, stamp), pngBuffer.toString('base64'));
  } catch { /* non-critical */ }
}

export { SUMMARY_TTL_MS, NEW_HANDLE_CAP };
