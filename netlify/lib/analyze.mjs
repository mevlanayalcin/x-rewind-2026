// Analysis + scoring for X Rewind 2026.
// Everything here is derived from the real public profile and tweets returned by Mindcase.

export const APP_NAME = 'X Rewind 2026';
export const YEAR = 2026;

const STOPWORDS = new Set(`
a about above after again against all am an and any are aren't as at be because been before being below between both but by can can't cannot could couldn't did didn't do does doesn't doing don't down during each few for from further had hadn't has hasn't have haven't having he he'd he'll he's her here here's hers herself him himself his how how's i i'd i'll i'm i've if in into is isn't it it's its itself let's me more most mustn't my myself no nor not of off on once only or other ought our ours ourselves out over own same shan't she she'd she'll she's should shouldn't so some such than that that's the their theirs them themselves then there there's these they they'd they'll they're they've this those through to too under until up very was wasn't we we'd we'll we're we've were weren't what what's when when's where where's which while who who's whom why why's with won't would wouldn't you you'd you'll you're you've your yours yourself yourselves
just like really very much many more most some thing things going gonna wanna gotta know think want need make made get got one two also will would could should still even ever never always every day today tomorrow yesterday time year years people see look looking new now right well good great best better best thanks thank please hey hi hello lol haha lmao yeah yes okay ok cool nice wow love loved amazing awesome bro dude guys guy man
the and for with this that from your have will are was were been being about into over under than then them they there their what when where which while who why how all any can did does doing done get got just like more most not now off on only other our out own same see should some such take than too use very want way well what when will with would you your
ve bir bu da de için ile ama çok daha gibi kadar sonra önce şey var yok ne nasıl neden ben sen o biz siz onlar değil mi ki ya veya her hem en az çok iyi güzel büyük küçük yeni eski
que los las una uno por para con como más pero sus del está este esta son fue ser muy sin sobre entre cuando donde porque también hasta desde todo todos toda todas otro otra
der die das und ist nicht ein eine einen einem einer mit von zu den dem des im auf für sich auch es wir ihr sie ich du man noch nur wie bei aus nach über unter vor durch gegen ohne um
`.split(/\s+/).filter(Boolean));

const ARCHETYPES = {
  'night-oracle': {
    title: 'The Midnight Oracle', emoji: '🌙', accent: '#B7A5FF', symbol: 'moon',
    tagline: 'Your best hours started after dark.',
    description: 'Most of your posts land when the feed is winding down. You own the late scroll.',
  },
  'sunrise-poster': {
    title: 'The Sunrise Poster', emoji: '🌅', accent: '#FFB36B', symbol: 'sun',
    tagline: 'First in the feed before the coffee.',
    description: 'You post while everyone else is still asleep. The early timeline belongs to you.',
  },
  'reply-royalty': {
    title: 'Reply Royalty', emoji: '👑', accent: '#FFCE70', symbol: 'crown',
    tagline: 'You made the replies your main stage.',
    description: 'You show up in other people’s mentions more than your own timeline. The conversation follows you.',
  },
  'signal-curator': {
    title: 'The Signal Curator', emoji: '🔁', accent: '#72DCE9', symbol: 'loop',
    tagline: 'You knew what the timeline should see.',
    description: 'Your timeline is a greatest-hits feed. You amplify what deserves it.',
  },
  'quote-machine': {
    title: 'The Quote Machine', emoji: '💬', accent: '#FF9862', symbol: 'quote',
    tagline: 'You always had the better caption.',
    description: 'You add the caption that makes the post. Quote tweets are your native format.',
  },
  'longform-philosopher': {
    title: 'The Longform Philosopher', emoji: '📜', accent: '#A8C7FF', symbol: 'book',
    tagline: 'One post was rarely enough.',
    description: 'You write like the character limit is a suggestion. Bookmark bait.',
  },
  'one-liner-sniper': {
    title: 'The One-Liner Sniper', emoji: '🎯', accent: '#FF858F', symbol: 'bolt',
    tagline: 'Few words. Maximum impact.',
    description: 'Short, sharp, no wasted syllables. You let the post do the talking.',
  },
  'main-character': {
    title: 'The Main Character', emoji: '🌟', accent: '#FFD166', symbol: 'star',
    tagline: 'The timeline stops for your posts.',
    description: 'Your posts consistently break out of your follower count. Main character energy confirmed.',
  },
  'hype-merchant': {
    title: 'The Hype Merchant', emoji: '🚀', accent: '#FF7A9C', symbol: 'rocket',
    tagline: 'Links, launches and relentless momentum.',
    description: 'You ship, share and point people to the good stuff. Built for the launch timeline.',
  },
  'engagement-menace': {
    title: 'The Engagement Menace', emoji: '🔥', accent: '#FF6B6B', symbol: 'flame',
    tagline: 'Every post finds its people.',
    description: 'Your engagement rate is doing numbers. The algorithm is taking notes.',
  },
  'quiet-observer': {
    title: 'The Quiet Observer', emoji: '👀', accent: '#A8C7FF', symbol: 'eye',
    tagline: 'You picked your moments.',
    description: 'You don’t post much, but when you do, it counts.',
  },
  'timeline-regular': {
    title: 'The Timeline Regular', emoji: '⚡', accent: '#80E8B4', symbol: 'steps',
    tagline: 'Consistent, original, always in the mix.',
    description: 'You keep the feed moving with a steady stream of original posts. The backbone of the timeline.',
  },
};

const EMOJI_RE = /\p{Extended_Pictographic}/gu;
const WORD_RE = /[\p{L}][\p{L}'’]+/gu;

export function normalizeHandle(input) {
  if (!input || typeof input !== 'string') return null;
  let s = input.trim();
  try {
    if (/^https?:\/\//i.test(s) || /^(www\.)?(x|twitter)\.com\//i.test(s)) {
      const u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s);
      s = u.pathname.split('/').filter(Boolean)[0] || '';
    }
  } catch { /* fall through */ }
  s = s.replace(/^@+/, '').trim();
  if (!/^[A-Za-z0-9_]{1,15}$/.test(s)) return null;
  return s;
}

export function handleKey(handle) {
  return String(handle || '').trim().replace(/^@+/, '').toLowerCase();
}

export function fmtCount(n) {
  n = Number(n) || 0;
  if (n >= 1_000_000_000) return (n / 1_000_000_000).toFixed(n >= 10_000_000_000 ? 0 : 1).replace(/\.0$/, '') + 'B';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1).replace(/\.0$/, '') + 'M';
  if (n >= 10_000) return (n / 1_000).toFixed(n >= 100_000 ? 0 : 1).replace(/\.0$/, '') + 'K';
  if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(n);
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function cleanTextForWords(text) {
  return (text || '')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/^RT @\w+:/, ' ')
    .replace(/@\w+/g, ' ')
    .replace(/#[\p{L}\p{N}_]+/gu, ' ')
    .replace(/\$[A-Za-z]+/g, ' ');
}

function topWords(texts) {
  const counts = new Map();
  for (const t of texts) {
    const cleaned = cleanTextForWords(t);
    const words = cleaned.match(WORD_RE) || [];
    for (const raw of words) {
      const w = raw.toLowerCase().replace(/['’]s$/, '');
      if (w.length < 3 || w.length > 24) continue;
      if (/^\d+$/.test(w)) continue;
      if (STOPWORDS.has(w)) continue;
      counts.set(w, (counts.get(w) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .filter(([, c]) => c >= 2)
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, 5)
    .map(([word, count]) => ({ word, count }));
}

function topEmojis(texts) {
  const counts = new Map();
  for (const t of texts) {
    const found = (t || '').match(EMOJI_RE) || [];
    for (const e of found) {
      if (e === '\uFE0F' || e === '\u200D') continue;
      counts.set(e, (counts.get(e) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([emoji, count]) => ({ emoji, count }));
}

function domainOf(url) {
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, '').toLowerCase();
  } catch { return null; }
}

function pickArchetype({ authored, originals, replies, quotes, rts, total, replyShare, quoteShare, rtShare, avgLen, linkShare, bangerRate, avgEngPerOriginal, engRate, peakHour }) {
  if (authored < 3) return { id: 'quiet-observer', ...ARCHETYPES['quiet-observer'] };
  if (rtShare >= 0.45) return { id: 'signal-curator', ...ARCHETYPES['signal-curator'] };
  if (replyShare >= 0.5) return { id: 'reply-royalty', ...ARCHETYPES['reply-royalty'] };
  if (quoteShare >= 0.3) return { id: 'quote-machine', ...ARCHETYPES['quote-machine'] };
  if (linkShare >= 0.3) return { id: 'hype-merchant', ...ARCHETYPES['hype-merchant'] };
  if (avgLen >= 160) return { id: 'longform-philosopher', ...ARCHETYPES['longform-philosopher'] };
  if (bangerRate >= 0.15 || avgEngPerOriginal >= 100) return { id: 'main-character', ...ARCHETYPES['main-character'] };
  if (engRate >= 0.05 && authored >= 5) return { id: 'engagement-menace', ...ARCHETYPES['engagement-menace'] };
  if (peakHour >= 22 || peakHour <= 4) return { id: 'night-oracle', ...ARCHETYPES['night-oracle'] };
  if (peakHour >= 5 && peakHour <= 8) return { id: 'sunrise-poster', ...ARCHETYPES['sunrise-poster'] };
  if (avgLen > 0 && avgLen <= 55 && originals.length >= 8) return { id: 'one-liner-sniper', ...ARCHETYPES['one-liner-sniper'] };
  return { id: 'timeline-regular', ...ARCHETYPES['timeline-regular'] };
}

function gradeFor(score) {
  if (score >= 85) return { label: 'Feedbreaker Legend', short: 'LEGEND' };
  if (score >= 70) return { label: 'Certified Feedbreaker', short: 'CERTIFIED' };
  if (score >= 55) return { label: 'Rising Feedbreaker', short: 'RISING' };
  if (score >= 40) return { label: 'Solid Timeline Citizen', short: 'SOLID' };
  return { label: 'Quiet Feed Energy', short: 'QUIET' };
}

function trimText(text, max = 280) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  return s.slice(0, max - 1).trimEnd() + '…';
}

export function analyze(profile, tweets, now = new Date()) {
  const p = profile || {};
  const all = (Array.isArray(tweets) ? tweets : [])
    .filter((t) => t && t.tweetId)
    .filter((t) => !t.postedDate || String(t.postedDate).startsWith(String(YEAR)))
    .sort((a, b) => String(b.postedDate || '').localeCompare(String(a.postedDate || '')));

  const seen = new Set();
  const rows = all.filter((t) => (seen.has(t.tweetId) ? false : (seen.add(t.tweetId), true)));

  const classified = rows.map((t) => {
    const text = String(t.tweetText || '').trim();
    const isRT = Boolean(t.retweetedTweetUrl) || /^RT @\w+:/.test(text);
    const isReply = !isRT && Boolean(t.isReply);
    const isQuote = !isRT && !isReply && Boolean(t.isQuote);
    const isOriginal = !isRT && !isReply && !isQuote;
    const likes = Number(t.likes) || 0;
    const retweets = Number(t.retweets) || 0;
    const replies = Number(t.replies) || 0;
    const quotes = Number(t.quotes) || 0;
    const views = Number(t.views) || 0;
    const bookmarks = Number(t.bookmarks) || 0;
    const engagement = likes + retweets + replies + quotes;
    return { t, text, isRT, isReply, isQuote, isOriginal, likes, retweets, replies, quotes, views, bookmarks, engagement };
  });

  const rts = classified.filter((c) => c.isRT);
  const authored = classified.filter((c) => !c.isRT);
  const originals = authored.filter((c) => c.isOriginal);
  const replies = authored.filter((c) => c.isReply);
  const quotes = authored.filter((c) => c.isQuote);

  const sum = (arr, k) => arr.reduce((acc, x) => acc + (x[k] || 0), 0);
  const totals = {
    likes: sum(authored, 'likes'),
    retweets: sum(authored, 'retweets'),
    replies: sum(authored, 'replies'),
    quotes: sum(authored, 'quotes'),
    views: sum(authored, 'views'),
    bookmarks: sum(authored, 'bookmarks'),
    engagement: sum(authored, 'engagement'),
  };

  const authoredCount = authored.length;
  const avgViews = authoredCount ? totals.views / authoredCount : 0;
  const avgEngagement = authoredCount ? totals.engagement / authoredCount : 0;
  const engRate = totals.views > 0 ? totals.engagement / totals.views : 0;
  const avgEngPerOriginal = originals.length ? sum(originals, 'engagement') / originals.length : 0;

  const bangerThreshold = 25;
  const bangers = authored.filter((c) => c.engagement >= bangerThreshold);
  const bangerRate = authoredCount ? bangers.length / authoredCount : 0;

  const dates = authored.map((c) => c.t.postedDate).filter(Boolean).map((d) => new Date(d)).filter((d) => !Number.isNaN(d.getTime()));
  let windowFrom = null, windowTo = null, activeDays = 1;
  if (dates.length) {
    const ms = dates.map((d) => d.getTime());
    const min = Math.min(...ms), max = Math.max(...ms);
    windowFrom = new Date(min).toISOString();
    windowTo = new Date(max).toISOString();
    activeDays = Math.max(1, (max - min) / 86400000);
  }
  const postsPerWeek = authoredCount / (Math.max(activeDays, 1) / 7);

  const hourHistogram = new Array(24).fill(0);
  const weekdayHistogram = new Array(7).fill(0);
  for (const c of authored) {
    const d = new Date(c.t.postedDate || 0);
    if (Number.isNaN(d.getTime())) continue;
    hourHistogram[d.getUTCHours()] += 1;
    weekdayHistogram[d.getUTCDay()] += 1;
  }
  let peakHour = 12;
  for (let h = 0; h < 24; h++) if (hourHistogram[h] > hourHistogram[peakHour]) peakHour = h;
  let peakWeekday = 0;
  for (let w = 0; w < 7; w++) if (weekdayHistogram[w] > weekdayHistogram[peakWeekday]) peakWeekday = w;
  const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  const textPool = (originals.length + quotes.length >= 5 ? [...originals, ...quotes] : authored).map((c) => c.text);
  const words = topWords(textPool);
  const emojis = topEmojis(authored.map((c) => c.text));

  const handleLower = handleKey(p.username || '');
  const mentionCounts = new Map();
  for (const c of authored) {
    const fromField = Array.isArray(c.t.mentions) ? c.t.mentions.map((m) => (typeof m === 'string' ? m : m?.handle || '')).filter(Boolean) : [];
    const fromText = (c.text.match(/@([A-Za-z0-9_]{1,15})/g) || []).map((m) => m.slice(1));
    for (const raw of [...fromField, ...fromText]) {
      const h = handleKey(raw);
      if (!h || h === handleLower) continue;
      mentionCounts.set(h, (mentionCounts.get(h) || 0) + 1);
    }
  }
  const topMention = [...mentionCounts.entries()].sort((a, b) => b[1] - a[1])[0] || null;

  const replyCounts = new Map();
  for (const c of authored) {
    const h = handleKey(c.t.replyToHandle || '');
    if (!h || h === handleLower) continue;
    replyCounts.set(h, (replyCounts.get(h) || 0) + 1);
  }
  const topReplyTo = [...replyCounts.entries()].sort((a, b) => b[1] - a[1])[0] || null;

  const domainCounts = new Map();
  for (const c of authored) {
    const urls = [];
    if (Array.isArray(c.t.outboundLinks)) urls.push(...c.t.outboundLinks);
    if (c.t.linkCardDomain) urls.push('https://' + c.t.linkCardDomain);
    for (const m of c.text.match(/https?:\/\/[^\s]+/g) || []) {
      if (!/t\.co\//.test(m)) urls.push(m);
    }
    const seenDomains = new Set();
    for (const u of urls) {
      const d = domainOf(u);
      if (!d || d === 't.co' || d === 'x.com' || d === 'twitter.com') continue;
      seenDomains.add(d);
    }
    for (const d of seenDomains) domainCounts.set(d, (domainCounts.get(d) || 0) + 1);
  }
  const topDomain = [...domainCounts.entries()].sort((a, b) => b[1] - a[1])[0] || null;

  const plainAuthored = authored.map((c) => c.text.replace(/https?:\/\/\S+/g, '').trim()).filter(Boolean);
  const avgLen = plainAuthored.length ? plainAuthored.reduce((a, s) => a + s.length, 0) / plainAuthored.length : 0;
  const linkShare = authoredCount ? authored.filter((c) => /https?:\/\/|t\.co\//.test(c.text) || (c.t.outboundLinks && c.t.outboundLinks.length)).length / authoredCount : 0;

  const replyShare = authoredCount ? replies.length / authoredCount : 0;
  const quoteShare = authoredCount ? quotes.length / authoredCount : 0;
  const originalShare = authoredCount ? originals.length / authoredCount : 0;
  const rtShare = classified.length ? rts.length / classified.length : 0;

  const candidateTop = (originals.length + quotes.length > 0 ? [...originals, ...quotes] : authored)
    .slice()
    .sort((a, b) => b.engagement - a.engagement || b.views - a.views || b.likes - a.likes);
  const topList = candidateTop.slice(0, 3).map((c) => ({
    text: trimText(c.text || '[media post]', 280),
    fullText: c.text,
    url: c.t.tweetUrl || null,
    date: c.t.postedDate || null,
    likes: c.likes,
    retweets: c.retweets,
    replies: c.replies,
    quotes: c.quotes,
    views: c.views,
    engagement: c.engagement,
    kind: c.isQuote ? 'quote' : c.isReply ? 'reply' : 'post',
  }));
  const topTweet = topList[0] || null;

  const archetype = pickArchetype({
    authored: authoredCount, originals, replies, quotes, rts, total: classified.length,
    replyShare, quoteShare, rtShare, avgLen, linkShare, bangerRate, avgEngPerOriginal, engRate, peakHour,
  });

  const reachScore = clamp((Math.log10(avgViews + 10) - 1.5) / 4.5 * 30, 0, 30);
  const qualityScore = clamp((Math.log10(engRate * 1000 + 1) - 0.2) / 2.0 * 30, 0, 30);
  const consistencyScore = clamp(postsPerWeek / 10 * 20, 0, 20);
  const originalityScore = clamp((1 - rtShare) * 12 + Math.min(bangers.length, 5) / 5 * 8, 0, 20);
  const total = clamp(Math.round(reachScore + qualityScore + consistencyScore + originalityScore), 1, 100);
  const grade = gradeFor(total);

  const followers = Number(p.followers) || 0;
  const topWord = words[0]?.word || null;
  const topEmoji = emojis[0]?.emoji || null;
  const hourLabel = String(peakHour).padStart(2, '0') + ':00 UTC';
  const oneLiner = authoredCount
    ? `In 2026, @${handleKey(p.username || '')} posted ${authoredCount} time${authoredCount === 1 ? '' : 's'}, pulled ${fmtCount(totals.likes)} likes and ${fmtCount(totals.views)} views, and peaked at ${hourLabel}.`
    : `@${handleKey(p.username || '')} kept a low profile in 2026 — not enough public posts in this window to rewind.`;

  const dataLine = (() => {
    switch (archetype.id) {
      case 'reply-royalty': return `${Math.round(replyShare * 100)}% of posts were replies.`;
      case 'night-oracle': return `Busiest hour: ${hourLabel}.`;
      case 'sunrise-poster': return `Busiest hour: ${hourLabel}.`;
      case 'main-character': return topTweet ? `Top post: ${fmtCount(topTweet.likes)} likes.` : `${authoredCount} posts this window.`;
      case 'signal-curator': return `${Math.round(rtShare * 100)}% of the timeline was retweets.`;
      case 'quote-machine': return `${Math.round(quoteShare * 100)}% of posts were quote tweets.`;
      case 'longform-philosopher': return `${Math.round(avgLen)} characters per post on average.`;
      case 'one-liner-sniper': return `${Math.round(avgLen)} characters per post on average.`;
      case 'hype-merchant': return topDomain ? `Most linked: ${topDomain[0]}.` : `${authoredCount} posts this window.`;
      case 'engagement-menace': return `${(engRate * 100).toFixed(1)}% engagement per view.`;
      case 'quiet-observer': return `${authoredCount} post${authoredCount === 1 ? '' : 's'} in this window.`;
      default: return `${authoredCount} posts · ${fmtCount(totals.likes)} likes · peak ${hourLabel}.`;
    }
  })();

  return {
    version: 1,
    handle: handleKey(p.username || ''),
    profile: {
      username: handleKey(p.username || ''),
      displayName: p.displayName || p.username || '',
      bio: p.bio || '',
      avatar: p.profilePicture || null,
      followers,
      following: Number(p.following) || 0,
      tweetsTotal: Number(p.tweets) || 0,
      mediaPosts: Number(p.mediaPosts) || 0,
      accountCreated: p.accountCreated || null,
      blueVerified: Boolean(p.blueVerified),
      profileUrl: p.profileUrl || `https://x.com/${handleKey(p.username || '')}`,
      location: p.location || null,
      website: p.website || null,
    },
    window: {
      from: windowFrom,
      to: windowTo,
      days: Math.round(activeDays),
      analyzed: rows.length,
      authored: authoredCount,
      originals: originals.length,
      replies: replies.length,
      quotes: quotes.length,
      retweets: rts.length,
    },
    totals,
    stats: {
      avgViews: Math.round(avgViews),
      avgEngagement: Math.round(avgEngagement),
      avgEngPerOriginal: Math.round(avgEngPerOriginal),
      engRate,
      postsPerWeek: Math.round(postsPerWeek * 10) / 10,
      bangerCount: bangers.length,
      bangerRate,
      bangerThreshold,
      activeDays: Math.round(activeDays),
      avgLen: Math.round(avgLen),
      replyShare,
      quoteShare,
      originalShare,
      rtShare,
      linkShare,
      peakHour,
      peakWeekday,
      peakWeekdayLabel: WEEKDAYS[peakWeekday],
      hourHistogram,
      weekdayHistogram,
      topWords: words,
      topEmojis: emojis,
      topMention: topMention ? { handle: topMention[0], count: topMention[1] } : null,
      topReplyTo: topReplyTo ? { handle: topReplyTo[0], count: topReplyTo[1] } : null,
      topDomain: topDomain ? { domain: topDomain[0], count: topDomain[1] } : null,
    },
    topTweet,
    topTweets: topList,
    archetype,
    score: {
      total,
      grade: grade.label,
      gradeShort: grade.short,
      breakdown: {
        reach: Math.round(reachScore * 10) / 10,
        quality: Math.round(qualityScore * 10) / 10,
        consistency: Math.round(consistencyScore * 10) / 10,
        originality: Math.round(originalityScore * 10) / 10,
      },
      max: { reach: 30, quality: 30, consistency: 20, originality: 20 },
    },
    oneLiner,
    dataLine,
    generatedAt: now.toISOString(),
  };
}

export function emptySummary(handle) {
  const h = handleKey(handle);
  return {
    version: 1,
    handle: h,
    profile: { username: h, displayName: h, bio: '', avatar: null, followers: 0, following: 0, tweetsTotal: 0, mediaPosts: 0, accountCreated: null, blueVerified: false, profileUrl: `https://x.com/${h}`, location: null, website: null },
    window: { from: null, to: null, days: 0, analyzed: 0, authored: 0, originals: 0, replies: 0, quotes: 0, retweets: 0 },
    totals: { likes: 0, retweets: 0, replies: 0, quotes: 0, views: 0, bookmarks: 0, engagement: 0 },
    stats: { avgViews: 0, avgEngagement: 0, avgEngPerOriginal: 0, engRate: 0, postsPerWeek: 0, bangerCount: 0, bangerRate: 0, bangerThreshold: 25, avgLen: 0, replyShare: 0, quoteShare: 0, originalShare: 0, rtShare: 0, linkShare: 0, peakHour: 12, peakWeekday: 0, peakWeekdayLabel: 'Sunday', hourHistogram: new Array(24).fill(0), weekdayHistogram: new Array(7).fill(0), topWords: [], topEmojis: [], topMention: null, topReplyTo: null, topDomain: null },
    topTweet: null,
    topTweets: [],
    archetype: { id: 'quiet-observer', ...ARCHETYPES['quiet-observer'] },
    score: { total: 1, grade: gradeFor(1).label, gradeShort: gradeFor(1).short, breakdown: { reach: 0, quality: 0, consistency: 0, originality: 0 }, max: { reach: 30, quality: 30, consistency: 20, originality: 20 } },
    oneLiner: `@${h} kept a low profile in 2026 — not enough public posts in this window to rewind.`,
    generatedAt: new Date().toISOString(),
  };
}


export function normalizeSummary(summary) {
  if (!summary || typeof summary !== 'object') return summary;
  const id = summary.archetype?.id;
  if (id && ARCHETYPES[id]) {
    summary.archetype = { id, ...ARCHETYPES[id] };
  }
  if (!summary.dataLine) {
    const authored = summary.window?.authored || 0;
    const likes = fmtCount(summary.totals?.likes || 0);
    const peak = String(Number(summary.stats?.peakHour ?? 12)).padStart(2, '0');
    summary.dataLine = `${authored} posts · ${likes} likes · peak ${peak}:00 UTC.`;
  }
  return summary;
}
