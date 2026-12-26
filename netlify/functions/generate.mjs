// Background generation job: POST /api/generate { handle }
// Pulls profile + 2026 tweets from Mindcase, analyzes them, stores the summary.
import { normalizeHandle, handleKey, analyze } from '../lib/analyze.mjs';
import { fetchHandle } from '../lib/mindcase.mjs';
import * as store from '../lib/store.mjs';

export const config = {
  path: '/api/generate',
  background: true,
};

function friendlyError(err, handle) {
  const code = err?.code || 'error';
  switch (code) {
    case 'not_found':
      return `We couldn’t find a public X profile for @${handle}. Double-check the spelling and try again.`;
    case 'protected':
      return `@${handle} is a protected account, so their posts aren’t public. Try a public handle.`;
    case 'timeout':
      return `X took too long to answer for @${handle}. Give it another try in a moment.`;
    case 'rejected_balance':
    case 'unauthorized':
    case 'not_configured':
      return 'Our data budget is taking a breather right now. Cached rewinds still work — try again a little later.';
    case 'rate_limit':
      return err?.message || 'Too many new rewinds from this connection. Take a short break and try again.';
    case 'no_posts':
      return `@${handle} has no public posts from 2026 in this window, so there isn’t enough to rewind yet. Try another handle.`;
    case 'budget_paused':
      return err?.message || 'New rewinds are paused for now. Cached rewinds still work — check back soon.';
    default:
      if (err?.message && /protected|private/i.test(err.message)) return `@${handle} isn’t public, so there’s nothing to rewind.`;
      if (err?.message && /not found|no.*profile|doesn't exist|does not exist/i.test(err.message)) return `We couldn’t find a public X profile for @${handle}. Double-check the spelling and try again.`;
      return `Something went wrong while rewinding @${handle}. Please try again in a moment.`;
  }
}


export function assertHasPosts(tweets, handle) {
  if (!Array.isArray(tweets) || tweets.length === 0) {
    const err = new Error('no_posts');
    err.code = 'no_posts';
    err.handle = handle;
    throw err;
  }
  return tweets;
}

export default async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  let body;
  try { body = await req.json(); } catch { return new Response(null, { status: 202 }); }

  const handle = normalizeHandle(body?.handle);
  if (!handle) return new Response(null, { status: 202 });
  const key = handleKey(handle);

  let locked = false;
  try {
    const existing = await store.getSummary(key);
    if (store.isFresh(existing)) return new Response(null, { status: 202 });

    locked = await store.acquireLock(key);
    if (!locked) return new Response(null, { status: 202 });

    const ip = store.clientIp(req);
    const rl = await store.checkRateLimit(ip);
    if (!rl.ok) {
      await store.setStatus(key, { status: 'error', code: rl.reason, message: rl.message, at: new Date().toISOString() });
      return new Response(null, { status: 202 });
    }

    const budget = await store.reserveBudget();
    if (!budget.ok) {
      await store.setStatus(key, { status: 'error', code: budget.reason, message: budget.message, at: new Date().toISOString() });
      return new Response(null, { status: 202 });
    }

    await store.setStatus(key, { status: 'running', stage: 'fetching', startedAt: new Date().toISOString() });
    const tweetLimit = (budget.remaining != null && budget.remaining < 5) ? 40 : 80;
    const { profile, tweets } = await fetchHandle(handle, { tweetLimit });
    assertHasPosts(tweets, key);

    await store.setStatus(key, { status: 'running', stage: 'analyzing', startedAt: new Date().toISOString() });
    const summary = analyze(profile, tweets);
    summary.cachedAt = new Date().toISOString();

    await store.saveSummary(summary);
    await store.updateLeaderboard(summary);
    if (!existing) await store.incrementTotalRewound();
    await store.setStatus(key, { status: 'done', at: new Date().toISOString() });
  } catch (err) {
    console.error('[generate] failed for', key, err?.code || '', err?.message || err);
    await store.setStatus(key, {
      status: 'error',
      code: err?.code || 'error',
      message: friendlyError(err, key),
      at: new Date().toISOString(),
    });
  } finally {
    if (locked) await store.releaseLock(key).catch(() => {});
  }
  return new Response(null, { status: 202 });
};
