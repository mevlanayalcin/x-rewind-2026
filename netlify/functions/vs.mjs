// GET /vs/:handle -> Challenge landing page: "Can you beat @handle?"
import { normalizeHandle, handleKey } from '../lib/analyze.mjs';
import * as store from '../lib/store.mjs';
import { renderChallengePage, renderErrorPage } from '../lib/html.mjs';

export const config = {
  path: '/vs/:handle',
};

const html = (body, status = 200) => new Response(body, {
  status,
  headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'public, max-age=0, must-revalidate',
  },
});

export default async (req, context) => {
  const handle = normalizeHandle(context.params.handle || '');
  if (!handle) {
    return html(renderErrorPage({ title: 'Not a valid handle', message: 'Handles are 1–15 letters, numbers or underscores.', status: 400 }), 400);
  }
  const key = handleKey(handle);
  const summary = await store.getSummary(key);
  return html(renderChallengePage({ handle: key, summary }));
};
