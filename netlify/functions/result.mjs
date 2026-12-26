// GET /api/result/:handle -> cached summary, pending status, or error.
import { normalizeHandle, handleKey } from '../lib/analyze.mjs';
import * as store from '../lib/store.mjs';

export const config = {
  path: '/api/result/:handle',
};

const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  },
});

export default async (req, context) => {
  const handle = normalizeHandle(context.params.handle);
  if (!handle) return json({ status: 'error', code: 'invalid_handle', message: 'That doesn’t look like an X handle.' }, 400);
  const key = handleKey(handle);

  const [summary, status] = await Promise.all([store.getSummary(key), store.getStatus(key)]);

  if (summary) {
    const fresh = store.isFresh(summary);
    return json({
      status: 'done',
      data: summary,
      stale: !fresh,
      refreshing: Boolean(status && status.status === 'running'),
    });
  }
  if (status?.status === 'error') {
    return json({ status: 'error', code: status.code || 'error', message: status.message || 'Something went wrong.' });
  }
  if (status?.status === 'running') {
    return json({ status: 'pending', stage: status.stage || 'fetching' });
  }
  return json({ status: 'missing' });
};
