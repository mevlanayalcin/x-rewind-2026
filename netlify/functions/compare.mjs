// GET /c/:a/:b -> SSR compare page with meta tags + cached summaries.
import { normalizeHandle, handleKey } from '../lib/analyze.mjs';
import * as store from '../lib/store.mjs';
import { renderComparePage, renderErrorPage } from '../lib/html.mjs';

export const config = {
  path: '/c/:a/:b',
};

const html = (body, status = 200) => new Response(body, {
  status,
  headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'public, max-age=0, must-revalidate',
  },
});

export default async (req, context) => {
  const a = normalizeHandle(context.params.a);
  const b = normalizeHandle(context.params.b);
  if (!a || !b) {
    return html(renderErrorPage({ title: 'Pick two valid handles', message: 'Handles are 1–15 letters, numbers or underscores.', status: 400 }), 400);
  }
  const [summaryA, summaryB] = await Promise.all([store.getSummary(handleKey(a)), store.getSummary(handleKey(b))]);
  return html(renderComparePage({ a: handleKey(a), b: handleKey(b), summaryA, summaryB }));
};
