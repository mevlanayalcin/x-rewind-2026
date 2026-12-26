// GET /api/stats -> public leaderboard + recent rewinds + counters.
import * as store from '../lib/store.mjs';

export const config = {
  path: '/api/stats',
};

export default async () => {
  const [entries, total] = await Promise.all([store.getLeaderboard(), store.getTotalRewound()]);
  const byScore = [...entries]
    .sort((a, b) => (b.score || 0) - (a.score || 0) || (b.likes || 0) - (a.likes || 0))
    .slice(0, 10);
  const recent = [...entries]
    .sort((a, b) => String(b.generatedAt).localeCompare(String(a.generatedAt)))
    .slice(0, 12);
  const bangers = entries.reduce((acc, e) => acc + (Number(e.bangers) || 0), 0);
  const likes = entries.reduce((acc, e) => acc + (Number(e.likes) || 0), 0);
  return new Response(JSON.stringify({
    total: Math.max(total || 0, entries.length),
    tracked: entries.length,
    bangers,
    likes,
    byScore,
    recent,
  }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=5, stale-while-revalidate=10',
    },
  });
};
