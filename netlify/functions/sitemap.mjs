// GET /sitemap.xml -> home, compare, privacy + recently rewound handles.
import * as store from '../lib/store.mjs';
import { SITE_URL } from '../lib/config.mjs';

export const config = {
  path: '/sitemap.xml',
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export default async () => {
  const entries = await store.getLeaderboard();
  const handles = entries
    .sort((a, b) => String(b.generatedAt).localeCompare(String(a.generatedAt)))
    .slice(0, 500);
  const urls = [
    { loc: `${SITE_URL}/`, priority: '1.0' },
    { loc: `${SITE_URL}/compare`, priority: '0.6' },
    { loc: `${SITE_URL}/privacy`, priority: '0.2' },
    ...handles.map((e) => ({ loc: `${SITE_URL}/u/${e.handle}`, lastmod: e.generatedAt, priority: '0.8' })),
  ];
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${esc(u.lastmod)}</lastmod>` : ''}<priority>${u.priority}</priority></url>`).join('\n')}
</urlset>`;
  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=600, s-maxage=600',
    },
  });
};
