// GET /u/:handle -> SSR HTML with per-handle OG meta tags + cached summary.
import { normalizeHandle, handleKey } from '../lib/analyze.mjs';
import * as store from '../lib/store.mjs';
import { renderResultPage, renderErrorPage } from '../lib/html.mjs';

export const config = {
  path: '/u/:handle',
};

const html = (body, status = 200) => new Response(body, {
  status,
  headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'public, max-age=0, must-revalidate',
  },
});

export default async (req, context) => {
  const raw = context.params.handle || '';
  const handle = normalizeHandle(raw.replace(/\.png$/i, ''));
  if (!handle) {
    return html(renderErrorPage({ title: 'Not a valid handle', message: 'Handles are 1–15 letters, numbers or underscores.', status: 400 }), 400);
  }
  const key = handleKey(handle);
  const summary = await store.getSummary(key);
  return html(renderResultPage({ handle: key, summary, fresh: store.isFresh(summary) }));
};
