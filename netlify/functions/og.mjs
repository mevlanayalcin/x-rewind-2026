// GET /api/og/:handle(.png) -> 1200x630 share card PNG (cached per summary version).
import { normalizeHandle, handleKey } from '../lib/analyze.mjs';
import * as store from '../lib/store.mjs';
import { renderSummaryCard, renderGenericCard } from '../lib/card.mjs';

export const config = {
  path: '/api/og/:handle',
};

function pngResponse(buffer, maxAge = 3600) {
  return new Response(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': `public, max-age=${maxAge}, s-maxage=86400, stale-while-revalidate=604800`,
    },
  });
}

export default async (req, context) => {
  const raw = String(context.params.handle || '').replace(/\.png$/i, '');
  const handle = normalizeHandle(raw);
  if (!handle) {
    const generic = await renderGenericCard();
    return pngResponse(generic, 600);
  }
  const key = handleKey(handle);
  const summary = await store.getSummary(key);
  if (!summary) {
    const generic = await renderGenericCard(key);
    return pngResponse(generic, 300);
  }
  const stamp = String(summary.generatedAt || summary.cachedAt || 'v1').replace(/[^0-9A-Za-z]/g, '').slice(0, 24);
  let png = await store.getOgCache(key, stamp);
  if (!png) {
    try {
      png = await renderSummaryCard(summary);
      await store.setOgCache(key, stamp, png);
    } catch (err) {
      console.error('[og] render failed', key, err?.message || err);
      const generic = await renderGenericCard(key);
      return pngResponse(generic, 60);
    }
  }
  return pngResponse(png, 3600);
};
