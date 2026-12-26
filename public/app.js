// X Rewind 2026 — client app (home, result, compare)
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeHandle(input) {
    if (!input || typeof input !== 'string') return null;
    let s = input.trim();
    try {
      if (/^https?:\/\//i.test(s) || /^(www\.)?(x|twitter)\.com\//i.test(s)) {
        const u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s);
        s = u.pathname.split('/').filter(Boolean)[0] || '';
      }
    } catch { /* ignore */ }
    s = s.replace(/^@+/, '').trim();
    if (!/^[A-Za-z0-9_]{1,15}$/.test(s)) return null;
    return s;
  }

  function fmtCount(n) {
    n = Number(n) || 0;
    if (n >= 1e9) return (n / 1e9).toFixed(n >= 1e10 ? 0 : 1).replace(/\.0$/, '') + 'B';
    if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
    if (n >= 1e4) return (n / 1e3).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, '') + 'K';
    if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
    return String(Math.round(n));
  }

  function fmtPct(v) {
    const n = Number(v) || 0;
    if (n >= 0.1) return (n * 100).toFixed(1) + '%';
    return (n * 100).toFixed(2) + '%';
  }

  function dateShort(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  }

  function timeAgo(iso) {
    if (!iso) return '';
    const t = new Date(iso).getTime();
    if (!Number.isFinite(t)) return '';
    const s = Math.max(1, Math.round((Date.now() - t) / 1000));
    if (s < 60) return s + 's ago';
    if (s < 3600) return Math.round(s / 60) + 'm ago';
    if (s < 86400) return Math.round(s / 3600) + 'h ago';
    return Math.round(s / 86400) + 'd ago';
  }

  // Mindcase badge: start() when the main action begins, finish() when the result is shown.
  let badgeFinished = false;
  function mcStart() {
    try { window.mindcase?.start?.(); } catch { /* ignore */ }
  }
  function mcFinish() {
    if (badgeFinished) return;
    badgeFinished = true;
    try { window.mindcase?.finish?.(); } catch { /* ignore */ }
  }

  async function postGenerate(handle) {
    try {
      await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ handle }),
        keepalive: true,
      });
    } catch { /* polling will surface failures */ }
  }

  async function getResult(handle) {
    const res = await fetch('/api/result/' + encodeURIComponent(handle), { cache: 'no-store' });
    const body = await res.json().catch(() => ({}));
    if (!res.ok && body.status !== 'error') {
      return { status: 'error', message: body.message || 'Something went wrong. Please try again.' };
    }
    return body;
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function handleFromInput(input) {
    const h = normalizeHandle(input?.value || '');
    if (!h) {
      const form = input?.closest('form');
      if (form) {
        form.classList.add('error');
        setTimeout(() => form.classList.remove('error'), 450);
      }
      input?.focus();
    }
    return h;
  }

  function goRewind(handle) {
    mcStart();
    location.href = '/u/' + encodeURIComponent(handle) + '?go=1';
  }

  function goCompare(a, b) {
    mcStart();
    location.href = '/c/' + encodeURIComponent(a) + '/' + encodeURIComponent(b) + '?go=1';
  }

  function bindRewindForm(form) {
    if (!form) return;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $('input[name="handle"]', form);
      const h = handleFromInput(input);
      if (h) goRewind(h);
    });
  }

  function avatarFallback(scope = document) {
    $$('img.js-avatar', scope).forEach((img) => {
      img.addEventListener('error', () => {
        const name = img.dataset.name || '?';
        const span = document.createElement('span');
        span.className = img.className + ' avatar-fallback';
        span.textContent = name.trim().charAt(0).toUpperCase() || '?';
        span.style.cssText = 'display:grid;place-items:center;font-weight:800;background:rgba(255,255,255,.12);color:#fff;';
        img.replaceWith(span);
      }, { once: true });
    });
  }

  function copyLink(btn) {
    const url = location.origin + location.pathname;
    const done = () => {
      const old = btn.textContent;
      btn.textContent = 'Copied ✓';
      setTimeout(() => { btn.textContent = old; }, 1600);
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(done, () => fallbackCopy(url, done));
    else fallbackCopy(url, done);
  }
  function fallbackCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch { /* ignore */ }
    ta.remove();
  }

  function tweetIntent(text, url) {
    return 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(url);
  }

  // ============================================================
  // HOME PAGE
  // ============================================================
  function initHome() {
    $$('form.rewind-form').forEach(bindRewindForm);
    $$('[data-try-handle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const h = btn.dataset.tryHandle;
        const input = $('#rewind-input');
        if (input) input.value = '@' + h;
        goRewind(h);
      });
    });

    const cmpForm = $('#home-compare-form');
    if (cmpForm) {
      cmpForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const a = handleFromInput($('input[name="a"]', cmpForm));
        const b = handleFromInput($('input[name="b"]', cmpForm));
        if (a && b) {
          if (a.toLowerCase() === b.toLowerCase()) { alert('Pick two different handles.'); return; }
          goCompare(a, b);
        }
      });
    }

    loadStats();
  }

  async function loadStats() {
    try {
      const res = await fetch('/api/stats?t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const total = Number(data.total) || 0;
      const top = (data.byScore || [])[0];
      const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
      set('ticker-total', total > 0 ? total.toLocaleString('en-US') : 'Be the first');
      set('ticker-bangers', fmtCount(data.bangers || 0));
      set('ticker-likes', fmtCount(data.likes || 0));
      set('ticker-top', top ? `${top.score} · @${top.handle}` : '—');

      const boardEl = $('#board-scores');
      const recentEl = $('#board-recent');
      if (boardEl) {
        const rows = data.byScore || [];
        boardEl.innerHTML = rows.length ? rows.map((e, i) => boardRow(e, i + 1, true)).join('')
          : `<div class="board-empty">No rewinds yet. Enter a handle above and be the first on the board.</div>`;
      }
      if (recentEl) {
        const rows = data.recent || [];
        recentEl.innerHTML = rows.length ? rows.map((e) => boardRow(e, null, false)).join('')
          : `<div class="board-empty">Recently rewound handles will show up here.</div>`;
      }
      avatarFallback(document);
    } catch { /* non-critical */ }
  }

  function boardRow(e, rank, showScore) {
    const avatar = e.avatar
      ? `<img class="board-avatar js-avatar" src="${esc(e.avatar)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-name="${esc(e.displayName || e.handle)}">`
      : `<span class="board-avatar" style="display:grid;place-items:center;font-weight:800">${esc((e.displayName || e.handle || '?').charAt(0).toUpperCase())}</span>`;
    const meta = showScore
      ? `<div class="board-meta"><div class="board-score">${esc(e.score)}</div><div class="board-tag">${esc(e.archetypeTitle || '')}</div></div>`
      : `<div class="board-meta"><div class="board-score">${esc(e.score)}</div><div class="board-tag">${esc(timeAgo(e.generatedAt))}</div></div>`;
    return `<a class="board-row" href="/u/${esc(e.handle)}">
      ${rank ? `<span class="board-rank">${rank}</span>` : ''}
      ${avatar}
      <div class="board-main">
        <div class="board-name">${esc(e.displayName || e.handle)}</div>
        <div class="board-handle">@${esc(e.handle)}${showScore ? ' · ' + fmtCount(e.likes || 0) + ' likes' : ''}</div>
      </div>
      ${meta}
    </a>`;
  }

  // ============================================================
  // RESULT PAGE
  // ============================================================
  const STAGES = [
    ['fetching', 'Reading @{h}’s profile and latest 2026 posts…'],
    ['analyzing', 'Counting bangers, words and posting hours…'],
    ['scoring', 'Computing the Feedbreak Score…'],
  ];

  function initResult() {
    const handle = normalizeHandle(document.body.dataset.handle || '');
    if (!handle) return;
    const url = new URL(location.href);
    const go = url.searchParams.get('go') === '1';
    if (go) history.replaceState(null, '', '/u/' + handle);

    let initial = null;
    try {
      const el = document.getElementById('initial-data');
      if (el) initial = JSON.parse(el.textContent);
    } catch { /* ignore */ }

    if (go) mcStart();

    if (initial && initial.data) {
      renderResult(initial.data, { handle, fromGo: go });
      if (go) mcFinish();
      if (initial.stale) refreshInBackground(handle);
      return;
    }

    showLoader(handle, 'fetching');
    startGeneration(handle, { count: go });
  }

  async function startGeneration(handle, { count }) {
    await postGenerate(handle);
    pollForResult(handle, { count, onDone: (data) => renderResult(data, { handle, fromGo: count }) });
  }

  async function refreshInBackground(handle) {
    try {
      await postGenerate(handle);
      const deadline = Date.now() + 90000;
      while (Date.now() < deadline) {
        await sleep(2500);
        const r = await getResult(handle);
        if (r.status === 'done' && r.data && !r.stale) {
          renderResult(r.data, { handle, fromGo: false, silent: true });
          return;
        }
        if (r.status === 'error') return;
      }
    } catch { /* keep the stale result */ }
  }

  async function pollForResult(handle, { count, onDone }) {
    const started = Date.now();
    let stageIdx = 0;
    const stageTimer = setInterval(() => {
      stageIdx = Math.min(stageIdx + 1, STAGES.length - 1);
      setLoaderStage(handle, STAGES[stageIdx][0]);
    }, 4500);

    try {
      while (Date.now() - started < 120000) {
        const r = await getResult(handle);
        if (r.status === 'done' && r.data) {
          clearInterval(stageTimer);
          onDone(r.data);
          if (count) mcFinish();
          return;
        }
        if (r.status === 'error') {
          clearInterval(stageTimer);
          showError(handle, r.message || 'Something went wrong while rewinding this handle.', { count });
          return;
        }
        if (r.status === 'pending' && r.stage) setLoaderStage(handle, r.stage);
        await sleep(1500);
      }
      clearInterval(stageTimer);
      showError(handle, 'This is taking longer than usual. Please try again.', { count });
    } catch {
      clearInterval(stageTimer);
      showError(handle, 'Network hiccup while rewinding this handle. Please try again.', { count });
    }
  }

  function loaderHtml(handle) {
    return `<div class="loader-wrap">
      <div class="loader-ring" aria-hidden="true"></div>
      <h1 class="loader-title">Rewinding <span class="serif-accent">@${esc(handle)}</span>…</h1>
      <p class="loader-stage" id="loader-stage">Reading @${esc(handle)}’s profile and latest 2026 posts…</p>
      <div class="loader-stages">
        ${STAGES.map(([id, label]) => `<span class="loader-stage-pill" data-stage="${id}">${esc(label.replace('{h}', handle))}</span>`).join('')}
      </div>
      <div class="loader-bar"><span></span></div>
      <p class="loader-note">Live public data via Mindcase. We read the profile and up to 80 of their latest 2026 posts — usually 15–35 seconds. No login needed.</p>
    </div>`;
  }

  function showLoader(handle, stage) {
    const app = $('#app');
    if (!app) return;
    app.innerHTML = loaderHtml(handle);
    setLoaderStage(handle, stage);
  }

  function setLoaderStage(handle, stage) {
    const pills = $$('.loader-stage-pill');
    if (!pills.length) return;
    let idx = pills.findIndex((p) => p.dataset.stage === stage);
    if (idx < 0) idx = 0;
    pills.forEach((p, i) => p.classList.toggle('active', i <= idx));
    const text = $('#loader-stage');
    if (text) {
      const label = STAGES[idx]?.[1] || 'Working on it…';
      text.textContent = label.replace('{h}', handle);
    }
  }

  function showError(handle, message, { count } = {}) {
    const app = $('#app');
    if (!app) return;
    app.innerHTML = `<div class="error-card">
      <div class="loader-ring" style="animation:none;border-top-color:#ff5c7a;border-right-color:#ff5c7a;width:56px;height:56px;margin-bottom:18px"></div>
      <h2>Couldn’t finish @${esc(handle)}’s rewind</h2>
      <p>${esc(message)}</p>
      <div class="error-actions">
        <button class="btn-primary" id="retry-btn" type="button">Try again</button>
        <a class="btn-ghost" href="/">Rewind another handle</a>
      </div>
    </div>`;
    $('#retry-btn')?.addEventListener('click', () => {
      showLoader(handle, 'fetching');
      startGeneration(handle, { count });
    });
  }

  function scoreRingSvg(total) {
    const r = 54, c = 2 * Math.PI * r;
    const pct = Math.max(0, Math.min(100, Number(total) || 0)) / 100;
    return `<svg viewBox="0 0 148 148" aria-hidden="true">
      <defs>
        <linearGradient id="ringGradInline" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#8b7bff"/>
          <stop offset="55%" stop-color="#c26bff"/>
          <stop offset="100%" stop-color="#ff5cc8"/>
        </linearGradient>
      </defs>
      <circle class="ring-bg" cx="74" cy="74" r="${r}"/>
      <circle class="ring-fg" cx="74" cy="74" r="${r}" stroke-dasharray="${(c * pct).toFixed(2)} ${c.toFixed(2)}"/>
    </svg>
    <div class="score-ring-center">
      <div class="score-number">${esc(total)}</div>
      <div class="score-of">/ 100</div>
    </div>`;
  }

  function clockHtml(stats) {
    const hist = Array.isArray(stats.hourHistogram) ? stats.hourHistogram : new Array(24).fill(0);
    const max = Math.max(1, ...hist);
    const peak = Number(stats.peakHour) || 0;
    const bars = hist.map((v, h) => {
      const height = v > 0 ? Math.max(8, Math.round((v / max) * 100)) : 3;
      return `<div class="clock-bar${h === peak && v > 0 ? ' peak' : ''}" style="height:${height}%" title="${String(h).padStart(2, '0')}:00 UTC — ${v} post${v === 1 ? '' : 's'}"></div>`;
    }).join('');
    return `<div class="clock" role="img" aria-label="Posting activity by hour, UTC">${bars}</div>
      <div class="clock-axis"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
      <div class="clock-peak-label">Peak hour: <b>${String(peak).padStart(2, '0')}:00 UTC</b> · Most active day: <b>${esc(stats.peakWeekdayLabel || '—')}</b></div>`;
  }

  function renderResult(summary, { handle, fromGo, silent } = {}) {
    const app = $('#app');
    if (!app) return;
    const p = summary.profile || {};
    const t = summary.totals || {};
    const s = summary.stats || {};
    const score = summary.score || { total: 0, breakdown: {}, max: {} };
    const arch = summary.archetype || {};
    const w = summary.window || {};
    const words = s.topWords || [];
    const emojis = s.topEmojis || [];
    const topTweets = summary.topTweets || [];
    const name = p.displayName || handle;
    const pageUrl = `${location.origin}/u/${handle}`;
    const bangerPart = (s.bangerCount || 0) > 0 ? ` · ${s.bangerCount} banger${s.bangerCount === 1 ? '' : 's'}` : '';
    const shareText = `@${handle}'s 2026 on X: ${arch.emoji || ''} ${arch.title || 'X Rewind'} · ${score.total}/100 Feedbreak Score · ${fmtCount(t.likes)} likes · ${fmtCount(t.views)} views${bangerPart}.`.trim();
    const shareUrl = tweetIntent(shareText + '\n\nGet your own X Rewind 2026 👇', pageUrl);
    const wordOfYear = words[0]?.word ? `“${words[0].word}”` : '—';
    const emojiOfYear = emojis[0]?.emoji || '—';
    const windowFrom = dateShort(w.from), windowTo = dateShort(w.to);
    const bd = score.breakdown || {};
    const bdRows = [
      ['Reach', bd.reach, score.max?.reach ?? 30, 'Average views per post'],
      ['Engagement quality', bd.quality, score.max?.quality ?? 30, 'Likes, RTs, replies & quotes per view'],
      ['Consistency', bd.consistency, score.max?.consistency ?? 20, 'Posts per week'],
      ['Originality', bd.originality, score.max?.originality ?? 20, 'Your own posts vs retweets + bangers'],
    ];
    const firstWord = words.slice(0, 3).map((x) => `“${esc(x.word)}” ×${x.count}`).join(' · ');

    app.innerHTML = `<div class="result-shell">
      <section class="result-hero">
        <div class="result-hero-top">
          <div class="profile-block">
            ${p.avatar ? `<img class="profile-avatar js-avatar" src="${esc(p.avatar)}" alt="${esc(name)} avatar" referrerpolicy="no-referrer" data-name="${esc(name)}">` : `<span class="profile-avatar" style="display:grid;place-items:center;font-size:32px;font-weight:800">${esc(name.charAt(0).toUpperCase())}</span>`}
            <div style="min-width:0">
              <div class="profile-name-row">
                <h1 class="profile-name">${esc(name)}</h1>
                ${p.blueVerified ? `<span class="verified" title="Verified on X"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>` : ''}
              </div>
              <p class="profile-handle">@${esc(handle)} · ${fmtCount(p.followers)} follower${Number(p.followers) === 1 ? '' : 's'}</p>
              ${p.bio ? `<p class="profile-bio">${esc(p.bio)}</p>` : ''}
            </div>
          </div>
          <div class="score-ring-wrap">
            <div class="score-ring">${scoreRingSvg(score.total)}</div>
            <div class="grade-pill">${esc(score.grade || '')}</div>
          </div>
        </div>

        <div class="archetype-block">
          <p class="archetype-kicker">2026 archetype</p>
          <h2 class="archetype-title">${esc(arch.emoji || '')} ${esc(arch.title || '')}</h2>
          <p class="archetype-tagline">${esc(arch.tagline || '')} ${esc(arch.description || '')}</p>
          <p class="one-liner">${esc(summary.oneLiner || '')}</p>
          <div class="share-bar">
            <a class="btn-primary" href="${esc(shareUrl)}" target="_blank" rel="noopener">Share on X <span aria-hidden="true">↗</span></a>
            <a class="btn-ghost" href="/api/og/${esc(handle)}.png" download="x-rewind-2026-${esc(handle)}.png">Download card</a>
            <button class="btn-ghost js-copy-link" type="button">Copy link</button>
            <span class="share-note">${esc(w.analyzed || 0)} posts analyzed${windowFrom ? ` · ${esc(windowFrom)} – ${esc(windowTo)}` : ''}</span>
          </div>
        </div>
      </section>

      <section class="stat-grid" aria-label="Key stats">
        <div class="stat-card"><div class="stat-label">Likes</div><div class="stat-value">${fmtCount(t.likes)}</div><div class="stat-sub">${esc(w.authored || 0)} posts & replies</div></div>
        <div class="stat-card"><div class="stat-label">Views</div><div class="stat-value">${fmtCount(t.views)}</div><div class="stat-sub">${fmtCount(s.avgViews || 0)} avg / post</div></div>
        <div class="stat-card"><div class="stat-label">Bangers</div><div class="stat-value">${s.bangerCount || 0}</div><div class="stat-sub">25+ likes + RTs + replies + quotes</div></div>
        <div class="stat-card"><div class="stat-label">Engagement rate</div><div class="stat-value">${fmtPct(s.engRate)}</div><div class="stat-sub">${fmtCount(t.retweets)} RTs · ${fmtCount(t.replies)} replies</div></div>
      </section>

      <div class="two-col">
        <section class="panel">
          <div class="panel-head">
            <h3 class="panel-title">Top posts of 2026</h3>
            <span class="panel-kicker">banger podium</span>
          </div>
          <div class="top-tweets">
            ${topTweets.length ? topTweets.map((tw, i) => `
              <article class="tweet-card">
                <div class="tweet-rank"><b>#${i + 1}</b> ${tw.kind === 'quote' ? 'Quote tweet' : tw.kind === 'reply' ? 'Reply' : 'Post'} · ${esc(dateShort(tw.date))}</div>
                <p class="tweet-text">${esc(tw.text)}</p>
                <div class="tweet-meta">
                  <span>♥ ${fmtCount(tw.likes)}</span>
                  <span>↻ ${fmtCount(tw.retweets)}</span>
                  <span>💬 ${fmtCount(tw.replies)}</span>
                  <span>👁 ${fmtCount(tw.views)}</span>
                  ${tw.url ? `<a href="${esc(tw.url)}" target="_blank" rel="noopener nofollow">View on X ↗</a>` : ''}
                </div>
              </article>`).join('') : `<div class="board-empty">No original posts found in this window — just replies and retweets.</div>`}
          </div>
        </section>

        <div style="display:grid;gap:20px">
          <section class="panel">
            <div class="panel-head">
              <h3 class="panel-title">Feedbreak Score</h3>
              <span class="panel-kicker">${esc(score.total)} / 100</span>
            </div>
            <div class="breakdown">
              ${bdRows.map(([label, val, max, sub]) => `
                <div class="bd-row" title="${esc(sub)}">
                  <div class="bd-top"><span class="bd-name">${esc(label)}</span><span class="bd-val">${esc(val ?? 0)} / ${esc(max)}</span></div>
                  <div class="bd-track"><div class="bd-fill" style="width:${Math.max(2, Math.min(100, ((Number(val) || 0) / max) * 100)).toFixed(1)}%"></div></div>
                </div>`).join('')}
            </div>
            <p class="footnote" style="margin-top:16px">A fun composite of reach, engagement quality, consistency and originality. Not a ranking of human worth.</p>
          </section>

          <section class="panel">
            <div class="panel-head">
              <h3 class="panel-title">Posting clock</h3>
              <span class="panel-kicker">UTC</span>
            </div>
            ${clockHtml(s)}
          </section>
        </div>
      </div>

      <section class="panel">
        <div class="panel-head">
          <h3 class="panel-title">2026 in details</h3>
          <span class="panel-kicker">from ${esc(w.analyzed || 0)} public posts</span>
        </div>
        <div class="facts-grid">
          <div class="fact"><div class="fact-label">Word of the year</div><div class="fact-value">${esc(wordOfYear)}</div><div class="fact-sub">${firstWord || 'Not enough repeated words'}</div></div>
          <div class="fact"><div class="fact-label">Emoji of the year</div><div class="fact-value">${esc(emojiOfYear)}</div><div class="fact-sub">${emojis.map((e) => `${esc(e.emoji)} ×${e.count}`).join(' · ') || 'No emoji in this window'}</div></div>
          <div class="fact"><div class="fact-label">Most mentioned</div><div class="fact-value">${s.topMention ? '@' + esc(s.topMention.handle) : '—'}</div><div class="fact-sub">${s.topMention ? s.topMention.count + ' mention' + (s.topMention.count === 1 ? '' : 's') : 'No mentions'}</div></div>
          <div class="fact"><div class="fact-label">Most replied to</div><div class="fact-value">${s.topReplyTo ? '@' + esc(s.topReplyTo.handle) : '—'}</div><div class="fact-sub">${s.topReplyTo ? s.topReplyTo.count + ' repl' + (s.topReplyTo.count === 1 ? 'y' : 'ies') : 'No replies'}</div></div>
          <div class="fact"><div class="fact-label">Most linked site</div><div class="fact-value">${s.topDomain ? esc(s.topDomain.domain) : '—'}</div><div class="fact-sub">${s.topDomain ? s.topDomain.count + ' post' + (s.topDomain.count === 1 ? '' : 's') : 'No outbound links'}</div></div>
          <div class="fact"><div class="fact-label">Posting rhythm</div><div class="fact-value">${esc(s.postsPerWeek ?? 0)} / week</div><div class="fact-sub">${esc(w.originals || 0)} original · ${esc(w.replies || 0)} replies · ${esc(w.quotes || 0)} quotes · ${esc(w.retweets || 0)} RTs</div></div>
          <div class="fact"><div class="fact-label">Avg post length</div><div class="fact-value">${esc(s.avgLen ?? 0)} chars</div><div class="fact-sub">${s.avgEngPerOriginal ?? 0} avg engagement / original</div></div>
          <div class="fact"><div class="fact-label">Joined X</div><div class="fact-value">${esc(dateShort(p.accountCreated) || '—')}</div><div class="fact-sub">${fmtCount(p.tweetsTotal)} total posts on record</div></div>
        </div>
      </section>

      <section class="cta-panel">
        <div>
          <h3>Who had the bigger 2026?</h3>
          <p>Put @${esc(handle)} head-to-head with a friend, rival or favourite creator.</p>
          <form class="compare-inline" id="result-compare-form">
            <input type="text" name="other" placeholder="@otherhandle" autocomplete="off" spellcheck="false" maxlength="40" required>
            <button class="btn-small" type="submit">Compare →</button>
          </form>
        </div>
        <div>
          <h3 style="margin-bottom:10px">Rewind another handle</h3>
          <form class="rewind-form small" id="result-rewind-form">
            <span class="at">@</span>
            <input type="text" name="handle" placeholder="any public handle" autocomplete="off" spellcheck="false" maxlength="40" required>
            <button class="btn-primary" type="submit">Rewind it →</button>
          </form>
        </div>
      </section>

      <p class="footnote">
        Based on @${esc(handle)}’s ${esc(w.analyzed || 0)} most recent public posts from 2026${windowFrom ? ` (${esc(windowFrom)} – ${esc(windowTo)})` : ''}.
        Live data via Mindcase APIs. Not affiliated with X Corp. ${silent ? 'Updated with fresh data.' : ''}
      </p>
    </div>`;

    avatarFallback(app);

    $('.js-copy-link', app)?.addEventListener('click', (e) => copyLink(e.currentTarget));

    $('#result-compare-form', app)?.addEventListener('submit', (e) => {
      e.preventDefault();
      const other = handleFromInput($('input[name="other"]', e.currentTarget));
      if (!other) return;
      if (other.toLowerCase() === handle.toLowerCase()) { alert('Pick a different handle to compare.'); return; }
      goCompare(handle, other);
    });

    $('#result-rewind-form', app)?.addEventListener('submit', (e) => {
      e.preventDefault();
      const h = handleFromInput($('input[name="handle"]', e.currentTarget));
      if (h) goRewind(h);
    });
  }

  // ============================================================
  // COMPARE PAGE
  // ============================================================
  function initCompare() {
    const url = new URL(location.href);
    const a = normalizeHandle(document.body.dataset.a || url.searchParams.get('a') || '');
    const b = normalizeHandle(document.body.dataset.b || url.searchParams.get('b') || '');
    const go = url.searchParams.get('go') === '1';

    const form = $('#compare-page-form');
    if (form) {
      if (a) $('input[name="a"]', form).value = a;
      if (b) $('input[name="b"]', form).value = b;
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const ha = handleFromInput($('input[name="a"]', form));
        const hb = handleFromInput($('input[name="b"]', form));
        if (!ha || !hb) return;
        if (ha.toLowerCase() === hb.toLowerCase()) { alert('Pick two different handles.'); return; }
        goCompare(ha, hb);
      });
    }

    if (!a || !b) {
      renderCompareFormOnly();
      return;
    }
    if (a.toLowerCase() === b.toLowerCase()) {
      showCompareError('Pick two different handles to compare.');
      return;
    }
    if (go) {
      mcStart();
      history.replaceState(null, '', '/c/' + a + '/' + b);
    }

    let initial = null;
    try {
      const el = document.getElementById('initial-data');
      if (el) initial = JSON.parse(el.textContent);
    } catch { /* ignore */ }

    const haveA = initial?.a;
    const haveB = initial?.b;
    if (haveA && haveB) {
      renderDuel(haveA, haveB, { a, b, fromGo: go });
      if (go) mcFinish();
      return;
    }
    showCompareLoading(a, b);
    runCompare(a, b, { count: go, preA: haveA, preB: haveB });
  }

  function renderCompareFormOnly() {
    const app = $('#app');
    if (!app) return;
    app.innerHTML = `<div class="compare-hero">
      <p class="eyebrow"><span class="dot"></span> Head-to-head</p>
      <h1 class="display-lg" style="margin-top:16px">Who had the <span class="serif-accent">bigger 2026?</span></h1>
      <p class="lead">Type two public X handles. We compare archetypes, Feedbreak Scores, likes, bangers and top posts — then crown a winner.</p>
      <div class="compare-form-wrap">
        <form id="compare-page-form">
          <div class="rewind-form"><span class="at">@</span><input type="text" name="a" placeholder="first handle" autocomplete="off" spellcheck="false" maxlength="40" required></div>
          <span class="vs-pill">vs</span>
          <div class="rewind-form"><span class="at">@</span><input type="text" name="b" placeholder="second handle" autocomplete="off" spellcheck="false" maxlength="40" required></div>
          <button class="btn-primary" type="submit">Compare →</button>
        </form>
      </div>
    </div>`;
    const form = $('#compare-page-form');
    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const ha = handleFromInput($('input[name="a"]', form));
      const hb = handleFromInput($('input[name="b"]', form));
      if (!ha || !hb) return;
      if (ha.toLowerCase() === hb.toLowerCase()) { alert('Pick two different handles.'); return; }
      goCompare(ha, hb);
    });
  }

  function compareShellHtml(a, b, inner) {
    return `<div class="compare-hero">
      <p class="eyebrow"><span class="dot"></span> Head-to-head · 2026</p>
      <h1 class="display-lg" style="margin-top:16px">@${esc(a)} <span class="serif-accent">vs</span> @${esc(b)}</h1>
      <p class="lead">Settling who had the bigger 2026 on X — archetype, Feedbreak Score, likes, bangers and top posts.</p>
      <div class="compare-form-wrap">
        <form id="compare-page-form">
          <div class="rewind-form"><span class="at">@</span><input type="text" name="a" value="${esc(a)}" autocomplete="off" spellcheck="false" maxlength="40" required></div>
          <span class="vs-pill">vs</span>
          <div class="rewind-form"><span class="at">@</span><input type="text" name="b" value="${esc(b)}" autocomplete="off" spellcheck="false" maxlength="40" required></div>
          <button class="btn-primary" type="submit">Compare →</button>
        </form>
      </div>
    </div>${inner}`;
  }

  function bindCompareForm() {
    const form = $('#compare-page-form');
    if (!form) return;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const ha = handleFromInput($('input[name="a"]', form));
      const hb = handleFromInput($('input[name="b"]', form));
      if (!ha || !hb) return;
      if (ha.toLowerCase() === hb.toLowerCase()) { alert('Pick two different handles.'); return; }
      goCompare(ha, hb);
    });
  }

  function showCompareLoading(a, b) {
    const app = $('#app');
    if (!app) return;
    app.innerHTML = compareShellHtml(a, b, `<div class="loader-wrap">
      <div class="loader-ring" aria-hidden="true"></div>
      <h1 class="loader-title">Rewinding both handles…</h1>
      <p class="loader-stage">Reading @${esc(a)} and @${esc(b)}’s 2026 posts via Mindcase. Usually 20–45 seconds.</p>
      <div class="loader-bar"><span></span></div>
    </div>`);
    bindCompareForm();
  }

  function showCompareError(message) {
    const app = $('#app');
    if (!app) return;
    app.innerHTML = `<div class="error-card">
      <h2>Couldn’t finish the head-to-head</h2>
      <p>${esc(message)}</p>
      <div class="error-actions"><a class="btn-primary" href="/compare">Pick two handles</a><a class="btn-ghost" href="/">Rewind one handle</a></div>
    </div>`;
  }

  async function ensureOne(handle) {
    let r = await getResult(handle);
    if (r.status === 'done' && r.data && !r.stale) return r.data;
    if (r.status === 'done' && r.data && r.stale) {
      await postGenerate(handle);
      return r.data; // return stale immediately, caller can show it
    }
    if (r.status === 'missing') {
      await postGenerate(handle);
      return null;
    }
    return null;
  }

  async function runCompare(a, b, { count, preA, preB }) {
    const start = Date.now();
    let dataA = preA || null;
    let dataB = preB || null;

    await Promise.all([
      dataA ? Promise.resolve() : ensureOne(a),
      dataB ? Promise.resolve() : ensureOne(b),
    ]);

    let posted = { a: false, b: false };
    while (Date.now() - start < 150000) {
      const [ra, rb] = await Promise.all([getResult(a), getResult(b)]);
      if (ra.status === 'done' && ra.data) dataA = ra.data;
      if (rb.status === 'done' && rb.data) dataB = rb.data;

      if (ra.status === 'error' && !dataA) { showCompareError(ra.message || `Couldn’t rewind @${a}.`); return; }
      if (rb.status === 'error' && !dataB) { showCompareError(rb.message || `Couldn’t rewind @${b}.`); return; }

      if (!posted.a && ra.status === 'missing') { posted.a = true; await postGenerate(a); }
      if (!posted.b && rb.status === 'missing') { posted.b = true; await postGenerate(b); }
      if (ra.status === 'missing') posted.a = true;
      if (rb.status === 'missing') posted.b = true;

      if (dataA && dataB && ra.status !== 'pending' && rb.status !== 'pending') {
        // Both available; prefer fresh data if generation finished.
        if ((ra.status === 'done' && !ra.stale) || (rb.status === 'done' && !rb.stale) || (Date.now() - start > 45000)) {
          renderDuel(dataA, dataB, { a, b, fromGo: count });
          if (count) mcFinish();
          return;
        }
      }
      await sleep(1800);
    }
    if (dataA && dataB) {
      renderDuel(dataA, dataB, { a, b, fromGo: count });
      if (count) mcFinish();
    } else {
      showCompareError('This is taking longer than usual. Please try again.');
    }
  }

  function duelCard(summary, isWinner, side) {
    const p = summary.profile || {};
    const t = summary.totals || {};
    const s = summary.stats || {};
    const score = summary.score || {};
    const arch = summary.archetype || {};
    const name = p.displayName || summary.handle;
    return `<article class="duel-card${isWinner ? ' winner' : ''}">
      <div class="duel-profile">
        ${p.avatar ? `<img class="duel-avatar js-avatar" src="${esc(p.avatar)}" alt="" referrerpolicy="no-referrer" data-name="${esc(name)}">` : `<span class="duel-avatar" style="display:grid;place-items:center;font-weight:800">${esc(name.charAt(0).toUpperCase())}</span>`}
        <div style="min-width:0">
          <h2 class="duel-name">${esc(name)}</h2>
          <p class="duel-handle">@${esc(summary.handle)} · ${fmtCount(p.followers)} followers</p>
        </div>
      </div>
      <div class="duel-score"><b>${esc(score.total)}</b><span>/ 100 · ${esc(score.grade || '')}</span></div>
      <h3 class="duel-arch">${esc(arch.emoji || '')} ${esc(arch.title || '')}</h3>
      <p class="duel-tagline">${esc(arch.tagline || '')}</p>
      <div class="duel-stats">
        <div class="duel-stat"><div class="l">Likes</div><div class="v">${fmtCount(t.likes)}</div></div>
        <div class="duel-stat"><div class="l">Views</div><div class="v">${fmtCount(t.views)}</div></div>
        <div class="duel-stat"><div class="l">Bangers</div><div class="v">${s.bangerCount || 0}</div></div>
        <div class="duel-stat"><div class="l">Engagement rate</div><div class="v">${fmtPct(s.engRate)}</div></div>
      </div>
      <div class="duel-tweet">
        <div class="l">Top post of 2026</div>
        <p>${esc(summary.topTweet?.text || 'No original post in this window.')}</p>
      </div>
      <a class="btn-small" href="/u/${esc(summary.handle)}">Open full rewind →</a>
    </article>`;
  }

  function renderDuel(dataA, dataB, { a, b, fromGo }) {
    const app = $('#app');
    if (!app) return;
    const sA = Number(dataA.score?.total) || 0;
    const sB = Number(dataB.score?.total) || 0;
    const lA = Number(dataA.totals?.likes) || 0;
    const lB = Number(dataB.totals?.likes) || 0;
    const vA = Number(dataA.totals?.views) || 0;
    const vB = Number(dataB.totals?.views) || 0;
    let winner = null;
    if (sA !== sB) winner = sA > sB ? 'a' : 'b';
    else if (lA !== lB) winner = lA > lB ? 'a' : 'b';
    else if (vA !== vB) winner = vA > vB ? 'a' : 'b';

    const verdict = winner === 'a'
      ? `<span class="trophy">🏆</span> @${esc(a)} takes 2026, ${sA}–${sB}`
      : winner === 'b'
        ? `<span class="trophy">🏆</span> @${esc(b)} takes 2026, ${sB}–${sA}`
        : `Dead heat — @${esc(a)} and @${esc(b)} both score ${sA}`;
    const shareText = `@${a} vs @${b} — who had the bigger 2026 on X?\n\n@${a}: ${dataA.archetype?.title || ''} · ${sA}/100\n@${b}: ${dataB.archetype?.title || ''} · ${sB}/100\n\n${winner ? `Winner: @${winner === 'a' ? a : b} 🏆` : 'Dead heat 🤝'}`;
    const shareUrl = tweetIntent(shareText + '\n\nSettle your own matchup on X Rewind 2026 👇', `${location.origin}/c/${a}/${b}`);

    const inner = `<div class="compare-grid">
        ${duelCard(dataA, winner === 'a', 'a')}
        <div class="vs-divider">vs</div>
        ${duelCard(dataB, winner === 'b', 'b')}
      </div>
      <div class="verdict">
        <div class="verdict-banner">${verdict}</div>
        <div class="verdict-actions">
          <a class="btn-primary" href="${esc(shareUrl)}" target="_blank" rel="noopener">Share the verdict on X <span aria-hidden="true">↗</span></a>
          <button class="btn-ghost js-copy-link" type="button">Copy link</button>
          <a class="btn-ghost" href="/compare">New matchup</a>
        </div>
      </div>
      <p class="footnote" style="text-align:center;margin-top:18px">Feedbreak Score is a fun composite of reach, engagement quality, consistency and originality — not a ranking of human worth. Live data via Mindcase. Not affiliated with X Corp.</p>`;

    app.innerHTML = compareShellHtml(a, b, inner);
    bindCompareForm();
    avatarFallback(app);
    $('.js-copy-link', app)?.addEventListener('click', (e) => copyLink(e.currentTarget));
  }

  // ============================================================
  // BOOT
  // ============================================================
  document.addEventListener('DOMContentLoaded', () => {
    const page = document.body.dataset.page;
    if (page === 'home') initHome();
    else if (page === 'result') initResult();
    else if (page === 'compare') initCompare();
  });
})();
