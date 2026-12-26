// GET /api/og/vs/:a/:b(.png) -> 1200x630 head-to-head compare card PNG.
import { normalizeHandle, handleKey } from '../lib/analyze.mjs';
import * as store from '../lib/store.mjs';
import { renderCompareCard, renderGenericCard } from '../lib/card.mjs';

export const config = {
  path: '/api/og/vs/:a/:b',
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

function winnerOf(a, b) {
  const sA = Number(a.score?.total) || 0, sB = Number(b.score?.total) || 0;
  if (sA !== sB) return sA > sB ? 'a' : 'b';
  const lA = Number(a.totals?.likes) || 0, lB = Number(b.totals?.likes) || 0;
  if (lA !== lB) return lA > lB ? 'a' : 'b';
  const vA = Number(a.totals?.views) || 0, vB = Number(b.totals?.views) || 0;
  if (vA !== vB) return vA > vB ? 'a' : 'b';
  return null;
}

export default async (req, context) => {
  const a = normalizeHandle(String(context.params.a || '').replace(/\.png$/i, ''));
  const b = normalizeHandle(String(context.params.b || '').replace(/\.png$/i, ''));
  if (!a || !b || a.toLowerCase() === b.toLowerCase()) {
    return pngResponse(await renderGenericCard(), 300);
  }
  const [ka, kb] = [handleKey(a), handleKey(b)];
  const [sa, sb] = await Promise.all([store.getSummary(ka), store.getSummary(kb)]);
  if (!sa || !sb) {
    return pngResponse(await renderGenericCard(sa ? kb : ka), 120);
  }
  const winner = winnerOf(sa, sb);
  const stamp = [sa.generatedAt, sb.generatedAt, winner || 'tie'].join('_').replace(/[^0-9A-Za-z_]/g, '').slice(0, 40);
  const cacheKey = `vs_${ka}_${kb}`;
  let png = await store.getOgCache(cacheKey, stamp);
  if (!png) {
    try {
      png = await renderCompareCard(sa, sb, winner);
      await store.setOgCache(cacheKey, stamp, png);
    } catch (err) {
      console.error('[og-vs] render failed', ka, kb, err?.message || err);
      return pngResponse(await renderGenericCard(), 60);
    }
  }
  return pngResponse(png, 3600);
};
