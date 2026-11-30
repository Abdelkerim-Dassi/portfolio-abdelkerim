/* abdelkerimdassi.com · site script (no framework, no build step) */
const FR = document.documentElement.lang === 'fr';
const EMAIL = 'abdelkerimdassi@gmail.com';

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 1800);
}

/* · ACTION COUNTS · anonymous daily tallies in /api/track, no cookies.
   Production only; /stats can opt a browser out (localStorage "no-track"). */
const NO_TRACK = (() => {
  if (location.hostname !== 'abdelkerimdassi.com' || document.documentElement.hasAttribute('data-no-track')) return true;
  try { return localStorage.getItem('no-track') === '1'; } catch (e) { return false; }
})();
function track(event) {
  if (NO_TRACK) return;
  const body = JSON.stringify({ e: event, p: location.pathname });
  // sendBeacon survives the page unloading, which is exactly when outbound clicks fire
  try { if (navigator.sendBeacon && navigator.sendBeacon('/api/track', body)) return; } catch (e) {}
  fetch('/api/track', { method: 'POST', body, keepalive: true }).catch(() => {});
}
(function () {
  const HOSTS = {
    'linkedin.com': 'linkedin_click', 'github.com': 'github_click', 'calendly.com': 'call_book',
    'qirat.tn': 'qirat_click', 'twitter.com': 'x_click', 'x.com': 'x_click',
  };
  const BY_SELECTOR = [['#print-cv', 'cv_print'], ['.share-copy', 'share_copy'], ['.n-lang', 'lang_switch']];
  document.addEventListener('click', e => {
    const el = e.target.closest && e.target.closest('a[href], button');
    if (!el) return;
    const hit = BY_SELECTOR.find(([sel]) => el.matches(sel));
    if (hit) return track(hit[1]);
    const href = el.getAttribute('href');
    if (!href) return;
    if (href.startsWith('mailto:')) return track('email_click');
    let host = '';
    try { host = new URL(href, location.href).hostname.replace(/^www\./, ''); } catch (err) { return; }
    if (HOSTS[host]) track(HOSTS[host]);
  }, true);
})();

/* · THEME TOGGLE · initial theme is set pre-paint by the inline head script */
function setTheme(next) {
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem('theme', next); } catch (e) {}
  document.querySelectorAll('.theme-toggle').forEach(labelThemeButton);
  window.dispatchEvent(new CustomEvent('themechange', { detail: { theme: next } }));
}
function currentTheme() { return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }
function labelThemeButton(b) {
  const light = currentTheme() === 'light';
  b.setAttribute('aria-label', FR ? (light ? 'Passer au thème sombre' : 'Passer au thème clair')
                                  : (light ? 'Switch to dark theme' : 'Switch to light theme'));
}
document.querySelectorAll('.theme-toggle').forEach(b => {
  labelThemeButton(b);
  b.addEventListener('click', () => setTheme(currentTheme() === 'light' ? 'dark' : 'light'));
});

/* · ACTIVE NAV LINK · case studies live under Work, posts under Writing */
(function () {
  let path = location.pathname.replace(/\/$/, '') || '/';
  const parents = [[/^\/case-studies\//, '/work'], [/^\/blog\//, '/writing'],
                   [/^\/fr\/etudes-de-cas\//, '/fr/projets'], [/^\/fr\/blog\//, '/fr/articles']];
  for (const [re, to] of parents) if (re.test(path)) path = to;
  document.querySelectorAll('.n-links a:not(.n-lang)').forEach(a => {
    const href = (a.getAttribute('href') || '').replace(/\/$/, '') || '/';
    if (href === path) { a.classList.add('active'); a.setAttribute('aria-current', 'page'); }
  });
})();

/* · FOOTER YEAR · */
document.querySelectorAll('.ft-l').forEach(el => {
  el.textContent = el.textContent.replace(/\d{4}/, new Date().getFullYear());
});

/* · MOBILE NAV DRAWER · */
(function () {
  const burger = document.querySelector('.nav-burger');
  const drawer = document.getElementById('primary-nav');
  if (!burger || !drawer) return;
  let lastFocus = null;
  const isOpen = () => document.body.classList.contains('nav-open');
  function open() {
    lastFocus = document.activeElement;
    document.body.classList.add('nav-open');
    burger.setAttribute('aria-expanded', 'true');
    burger.setAttribute('aria-label', FR ? 'Fermer le menu' : 'Close menu');
    const first = drawer.querySelector('a, button');
    if (first) first.focus();
  }
  function close(restore = true) {
    document.body.classList.remove('nav-open');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', FR ? 'Ouvrir le menu' : 'Open menu');
    if (restore && lastFocus && lastFocus.focus) lastFocus.focus();
  }
  burger.addEventListener('click', () => (isOpen() ? close() : open()));
  document.addEventListener('click', e => {
    if (isOpen() && !e.target.closest('.n-links') && !e.target.closest('.nav-burger')) close(false);
  });
  document.addEventListener('keydown', e => {
    if (!isOpen()) return;
    if (e.key === 'Escape') { close(); return; }
    if (e.key === 'Tab') {
      const f = [burger, ...drawer.querySelectorAll('a, button')];
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  drawer.querySelectorAll('a').forEach(a => a.addEventListener('click', () => isOpen() && close(false)));
  matchMedia('(min-width: 901px)').addEventListener('change', e => { if (e.matches && isOpen()) close(false); });
})();

/* · BACK TO TOP · */
(function () {
  const btn = document.getElementById('btt');
  if (!btn) return;
  window.addEventListener('scroll', () => btn.classList.toggle('btt-visible', window.scrollY > 600), { passive: true });
  btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
})();

/* · READING PROGRESS BAR · */
(function () {
  const bar = document.getElementById('reading-bar');
  if (!bar) return;
  bar.setAttribute('aria-hidden', 'true');
  window.addEventListener('scroll', () => {
    const denom = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = (denom > 0 ? Math.min(window.scrollY / denom * 100, 100) : 0) + '%';
  }, { passive: true });
})();

/* · CODE COPY + SHARE COPY · */
(function () {
  if (!navigator.clipboard) return;
  const [label, done] = FR ? ['Copier', 'Copié'] : ['Copy', 'Copied'];
  document.querySelectorAll('.article pre').forEach(pre => {
    const btn = document.createElement('button');
    btn.className = 'code-copy'; btn.type = 'button'; btn.textContent = label;
    btn.setAttribute('aria-label', FR ? 'Copier le code' : 'Copy code to clipboard');
    btn.addEventListener('click', () => {
      const code = pre.querySelector('code');
      navigator.clipboard.writeText((code || pre).innerText).then(() => {
        btn.textContent = done; btn.classList.add('copied');
        setTimeout(() => { btn.textContent = label; btn.classList.remove('copied'); }, 1800);
      });
    });
    pre.appendChild(btn);
  });
  document.querySelectorAll('.share-copy').forEach(btn => {
    btn.addEventListener('click', () => {
      navigator.clipboard.writeText(location.href).then(() => {
        const orig = btn.textContent;
        btn.textContent = FR ? 'Lien copié' : 'Link copied'; btn.classList.add('copied');
        setTimeout(() => { btn.textContent = orig; btn.classList.remove('copied'); }, 1800);
      });
    });
  });
})();

/* · LISTEN TO ARTICLE (speech synthesis) · */
(function () {
  const btn = document.getElementById('listen-btn');
  const icon = document.getElementById('l-icon');
  const text = document.getElementById('l-text');
  if (!btn) return;
  if (!('speechSynthesis' in window)) { btn.hidden = true; return; }
  const synth = window.speechSynthesis;
  const L = FR ? { idle: 'Écouter cet article', pause: 'Pause', resume: 'Reprendre' }
               : { idle: 'Listen to this article', pause: 'Pause', resume: 'Resume' };
  let state = 'idle';
  function setState(next) {
    state = next;
    btn.classList.toggle('playing', state !== 'idle');
    icon.textContent = state === 'playing' ? '❚❚' : '▶';
    text.textContent = state === 'playing' ? L.pause : state === 'paused' ? L.resume : L.idle;
  }
  function buildText() {
    const parts = [];
    const title = document.querySelector('.blog-title');
    if (title) parts.push(title.innerText.replace(/\s+/g, ' ').trim());
    document.querySelectorAll('.article h2, .article h3, .article p, .article li').forEach(el => {
      const t = el.innerText.replace(/\s+/g, ' ').trim();
      if (t) parts.push(t);
    });
    return parts.join('. ');
  }
  function start() {
    synth.cancel();
    const u = new SpeechSynthesisUtterance(buildText());
    u.lang = FR ? 'fr-FR' : 'en-US';
    const voices = synth.getVoices();
    const want = FR ? /^fr/i : /^en(-|_)?(US|GB)/i;
    const v = voices.find(v => want.test(v.lang) && /Google|Natural|Enhanced/i.test(v.name)) || voices.find(v => want.test(v.lang));
    if (v) u.voice = v;
    u.onend = u.onerror = () => setState('idle');
    synth.speak(u);
    setState('playing');
    track('article_listen');
  }
  btn.addEventListener('click', () => {
    if (state === 'idle') start();
    else if (state === 'playing') { synth.pause(); setState('paused'); }
    else { synth.resume(); setState('playing'); }
  });
  window.addEventListener('pagehide', () => synth.cancel());
})();

/* · GITHUB DATA (shared by the hero readout and the /work graph) · */
const GH_USER = 'Abdelkerim-Dassi';
let ghPromise = null;
function ghData() {
  if (ghPromise) return ghPromise;
  try {
    const c = JSON.parse(sessionStorage.getItem('gh-data') || 'null');
    if (c && Date.now() - c.t < 6 * 3600e3) return (ghPromise = Promise.resolve(c.d));
  } catch (e) {}
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  ghPromise = fetch(`https://github-contributions-api.jogruber.de/v4/${GH_USER}?y=last`, { signal: ctl.signal })
    .then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
    .then(d => { try { sessionStorage.setItem('gh-data', JSON.stringify({ t: Date.now(), d })); } catch (e) {} return d; })
    .finally(() => clearTimeout(timer));
  return ghPromise;
}
const ghTotal = d => d && d.total ? (d.total.lastYear ?? Object.values(d.total)[0]) : null;

/* · HERO READOUT: live Tunis clock + contributions · */
(function () {
  const clocks = document.querySelectorAll('[data-clock]');
  if (clocks.length) {
    const fmt = new Intl.DateTimeFormat(FR ? 'fr-FR' : 'en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Tunis' });
    const tick = () => clocks.forEach(el => { el.textContent = fmt.format(new Date()); });
    tick(); setInterval(tick, 15000);
  }
  const totals = document.querySelectorAll('[data-gh-total]');
  if (totals.length) {
    ghData().then(d => {
      const t = ghTotal(d);
      if (t != null) totals.forEach(el => { el.textContent = t.toLocaleString(FR ? 'fr-FR' : 'en-US'); });
    }).catch(() => totals.forEach(el => { el.textContent = el.dataset.fallback || '—'; }));
  }
})();

/* · GITHUB CONTRIBUTION GRAPH (/work) · */
(function () {
  const root = document.getElementById('gh-chart');
  if (!root) return;
  const PALETTE = {
    dark:  ['#1A2742', '#4A3D1F', '#80621F', '#C08C27', '#F5B83D'],
    light: ['#E3E8F0', '#F4DDA6', '#EBC062', '#D69A1F', '#A36A04'],
  };
  const CELL = 11, GAP = 3, DAY_W = 28, MONTH_H = 18;
  const LOCALE = FR ? 'fr-FR' : 'en-US';
  const DAYS = FR ? { 1: 'lun', 3: 'mer', 5: 'ven' } : { 1: 'Mon', 3: 'Wed', 5: 'Fri' };
  let cached = null;

  function weeksOf(list) {
    if (!list.length) return [];
    const map = new Map(list.map(c => [c.date, c]));
    const first = new Date(list[0].date + 'T00:00:00');
    const end = new Date(list[list.length - 1].date + 'T00:00:00');
    const cur = new Date(first); cur.setDate(first.getDate() - first.getDay());
    const weeks = [];
    while (cur <= end) {
      const week = [];
      for (let d = 0; d < 7; d++) {
        const ds = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
        week.push(cur >= first && cur <= end ? (map.get(ds) || { date: ds, count: 0, level: 0 }) : null);
        cur.setDate(cur.getDate() + 1);
      }
      weeks.push(week);
    }
    return weeks;
  }
  function title(day) {
    const s = new Date(day.date + 'T00:00:00').toLocaleDateString(LOCALE, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    const c = day.count;
    if (FR) return c === 0 ? `Aucune contribution le ${s}` : `${c} contribution${c > 1 ? 's' : ''} le ${s}`;
    return c === 0 ? `No contributions on ${s}` : `${c} contribution${c === 1 ? '' : 's'} on ${s}`;
  }
  function render() {
    if (!cached) return;
    const pal = PALETTE[currentTheme()];
    const weeks = weeksOf(cached.contributions);
    const w = DAY_W + weeks.length * (CELL + GAP), h = MONTH_H + 7 * (CELL + GAP);
    let svg = `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMinYMin meet" xmlns="http://www.w3.org/2000/svg"><g>`;
    let lastMonth = -1;
    weeks.forEach((week, i) => {
      const f = week.find(Boolean); if (!f) return;
      const dt = new Date(f.date + 'T00:00:00');
      if (dt.getMonth() !== lastMonth && dt.getDate() <= 7) {
        svg += `<text x="${DAY_W + i * (CELL + GAP)}" y="${MONTH_H - 6}">${dt.toLocaleString(LOCALE, { month: 'short' })}</text>`;
        lastMonth = dt.getMonth();
      }
    });
    Object.entries(DAYS).forEach(([di, l]) => { svg += `<text x="0" y="${MONTH_H + di * (CELL + GAP) + CELL - 2}">${l}</text>`; });
    weeks.forEach((week, wi) => week.forEach((day, di) => {
      if (!day) return;
      svg += `<rect class="gh-cell" x="${DAY_W + wi * (CELL + GAP)}" y="${MONTH_H + di * (CELL + GAP)}" width="${CELL}" height="${CELL}" rx="2" fill="${pal[day.level] || pal[0]}"><title>${title(day)}</title></rect>`;
    }));
    root.innerHTML = svg + '</g></svg>';
    root.removeAttribute('role');
    const legend = document.getElementById('gh-legend');
    if (legend) {
      legend.hidden = false;
      legend.querySelectorAll('.gh-legend-cell').forEach(el => { el.style.background = pal[Number(el.dataset.lvl)]; });
    }
    const totalEl = document.getElementById('gh-total');
    const t = ghTotal(cached);
    if (totalEl && t != null) totalEl.textContent = FR
      ? `${t.toLocaleString(LOCALE)} contributions sur les 12 derniers mois, synchronisées en direct depuis GitHub.`
      : `${t.toLocaleString()} contributions in the last year, synced live from GitHub.`;
    const scroller = root.closest('.activity-graph');
    if (scroller) scroller.scrollLeft = scroller.scrollWidth;
  }
  ghData().then(d => { cached = d; render(); }).catch(() => {
    root.innerHTML = `<div class="gh-error">${FR ? "Impossible de charger l'activité." : "Couldn't load live activity."} <a href="https://github.com/${GH_USER}" target="_blank" rel="noopener">${FR ? 'Voir sur GitHub' : 'View on GitHub'}</a></div>`;
  });
  window.addEventListener('themechange', render);
})();

/* · ASK MY AI WIDGET · */
const askWidget = (function () {
  if (document.body.classList.contains('no-ask')) return null;
  const T = FR ? {
    suggestions: ["Qu'a-t-il mis en production ?", 'Est-il ouvert à la mobilité internationale ?', 'Maîtrise-t-il le TAL arabe ?'],
    fab: 'Demander à mon IA', eyebrow: 'Répond à partir de ce site', title: 'Demandez à mon IA', close: 'Fermer',
    placeholder: 'Une question sur mon travail, ma stack…', question: 'Votre question', send: 'Envoyer',
    note: 'Réponses générées à partir de ce site ; vérifiez tout point important.',
    hello: "Bonjour, je suis l'IA de ce site. Je connais le parcours, la stack et les articles d'Abdelkerim. Que voulez-vous savoir ?",
    error: `Une erreur est survenue. Écrivez plutôt à ${EMAIL}.`,
    offline: `Impossible de joindre l'assistant. Vérifiez votre connexion ou écrivez à ${EMAIL}.`,
  } : {
    suggestions: ['What has he shipped in production?', 'Is he open to relocation?', 'Does he know Arabic NLP?'],
    fab: 'Ask my AI', eyebrow: 'Answers from this site', title: 'Ask my AI', close: 'Close',
    placeholder: 'Ask about my work, stack, writing…', question: 'Your question', send: 'Send',
    note: 'AI answers grounded in this site; double-check anything important.',
    hello: "Hi, I'm the AI on this site. I know Abdelkerim's work, stack and writing. What do you want to know?",
    error: `Something went wrong. Email ${EMAIL} instead.`,
    offline: `Couldn't reach the assistant. Check your connection or email ${EMAIL}.`,
  };
  const root = document.createElement('div');
  root.id = 'ask-root';
  root.innerHTML = `
    <button id="ask-fab" type="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="ask-panel" aria-label="${T.fab}">
      <span class="ask-fab-dot" aria-hidden="true"></span><span class="ask-fab-label">${T.fab}</span>
    </button>
    <section id="ask-panel" role="dialog" aria-modal="false" aria-labelledby="ask-title" hidden>
      <header class="ask-head">
        <div><div class="ask-eyebrow">${T.eyebrow}</div><div class="ask-title" id="ask-title">${T.title}</div></div>
        <button class="ask-close" type="button" aria-label="${T.close}">×</button>
      </header>
      <div class="ask-msgs" aria-live="polite"></div>
      <div class="ask-chips"></div>
      <form class="ask-form">
        <input class="ask-input" type="text" maxlength="500" placeholder="${T.placeholder}" aria-label="${T.question}" enterkeyhint="send">
        <button class="ask-send" type="submit" aria-label="${T.send}">→</button>
      </form>
      <div class="ask-note">${T.note}</div>
    </section>`;
  document.body.appendChild(root);
  const fab = root.querySelector('#ask-fab'), panel = root.querySelector('#ask-panel');
  const msgs = root.querySelector('.ask-msgs'), chips = root.querySelector('.ask-chips');
  const form = root.querySelector('.ask-form'), input = root.querySelector('.ask-input'), send = root.querySelector('.ask-send');
  let history = [];
  try { history = JSON.parse(sessionStorage.getItem('ask-history') || '[]'); } catch (e) {}
  const persist = () => { try { sessionStorage.setItem('ask-history', JSON.stringify(history.slice(-12))); } catch (e) {} };
  function addMsg(role, text) {
    const el = document.createElement('div');
    el.className = 'ask-msg ask-' + role; el.textContent = text;
    msgs.appendChild(el); msgs.scrollTop = msgs.scrollHeight;
    return el;
  }
  function renderChips() {
    chips.innerHTML = '';
    if (history.length) return;
    T.suggestions.forEach(q => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ask-chip'; b.textContent = q;
      b.addEventListener('click', () => { input.value = q; form.requestSubmit(); });
      chips.appendChild(b);
    });
  }
  let lastFocus = null;
  function open(prefill) {
    lastFocus = document.activeElement;
    panel.hidden = false; fab.setAttribute('aria-expanded', 'true');
    track('ask_open');
    if (!msgs.children.length) {
      if (history.length) history.forEach(m => addMsg(m.role, m.content));
      else addMsg('assistant', T.hello);
    }
    renderChips();
    if (prefill) input.value = prefill;
    input.focus();
  }
  function close() {
    panel.hidden = true; fab.setAttribute('aria-expanded', 'false');
    const back = lastFocus && document.contains(lastFocus) && lastFocus !== document.body ? lastFocus : fab;
    back.focus && back.focus();
  }
  fab.addEventListener('click', () => (panel.hidden ? open() : close()));
  root.querySelector('.ask-close').addEventListener('click', close);
  document.querySelectorAll('[data-ask-open]').forEach(el => el.addEventListener('click', () => open()));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) close(); });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q || send.disabled) return;
    input.value = ''; chips.innerHTML = '';
    addMsg('user', q);
    history.push({ role: 'user', content: q });
    send.disabled = true;
    const pending = addMsg('assistant', '…');
    pending.classList.add('ask-pending');
    try {
      const r = await fetch('/api/ask', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q, history: history.slice(-7, -1) }),
      });
      const data = await r.json().catch(() => ({}));
      pending.classList.remove('ask-pending');
      if (r.ok && data.answer) { pending.textContent = data.answer; history.push({ role: 'assistant', content: data.answer }); persist(); }
      else pending.textContent = data.error || T.error;
    } catch (err) {
      pending.classList.remove('ask-pending');
      pending.textContent = T.offline;
    } finally { send.disabled = false; input.focus(); }
  });
  return { open };
})();

/* · COMMAND PALETTE (Ctrl/⌘ K, or "/") · */
(function () {
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  document.querySelectorAll('.n-search kbd').forEach(k => { k.textContent = isMac ? '⌘ K' : 'Ctrl K'; });

  const alt = document.querySelector('.n-lang');
  const P = FR ? '/fr' : '';
  const G = FR ? { pages: 'Pages', work: 'Projets', writing: 'Articles', actions: 'Actions' }
               : { pages: 'Pages', work: 'Work', writing: 'Writing', actions: 'Actions' };
  const items = FR ? [
    [G.pages, 'Accueil', '/fr', 'home'],
    [G.pages, 'Projets et expérience', '/fr/projets', 'work experience carte'],
    [G.pages, 'À propos', '/fr/a-propos', 'about bio'],
    [G.pages, 'Stack et certifications', '/fr/stack', 'outils nvidia'],
    [G.pages, 'Articles', '/fr/articles', 'blog writing'],
    [G.pages, 'Contact et recrutement', '/fr/contact', 'hire recruter visa préavis faq'],
    [G.pages, 'CV', '/fr/cv', 'resume pdf imprimer'],
    [G.work, 'Absar : vision edge à Riyad', '/fr/etudes-de-cas/videosurveillance-edge', 'jetson cctv vidéosurveillance étude de cas'],
    [G.work, 'SheGrows : RAG arabe pour la FAO', '/fr/etudes-de-cas/rag-arabe', 'whatsapp égypte dialecte étude de cas'],
    [G.work, 'Évaluation d’agents chez Originator', '/fr/projets#agent-eval', 'anthropic claude rl rlvr'],
    [G.work, 'LegalTech : archives juridiques arabes', '/fr/projets#legaltech', 'ocr ministère'],
    [G.work, 'Qirat : construit seul', '/fr/projets#solo', 'crypto signal desk'],
    [G.work, 'Expérience', '/fr/projets#experience', 'postes carrière'],
    [G.writing, 'Le RAG en production', '/fr/blog/rag-en-production', 'chunking reranking'],
    [G.writing, "L'arabe a cassé mon RAG", '/fr/blog/rag-arabe', 'dialecte'],
    [G.writing, 'Jetson Orin Nano', '/fr/blog/jetson-orin-nano', 'edge tensorrt deepstream'],
    [G.writing, 'pip, Poetry, puis uv', '/fr/blog/pip-poetry-uv', 'python packaging'],
  ] : [
    [G.pages, 'Home', '/', 'start'],
    [G.pages, 'Work and experience', '/work', 'projects map'],
    [G.pages, 'About', '/about', 'bio services'],
    [G.pages, 'Stack and certifications', '/stack', 'tools nvidia skills'],
    [G.pages, 'Writing', '/writing', 'blog articles'],
    [G.pages, 'Contact and hiring', '/contact', 'hire recruit visa notice faq'],
    [G.pages, 'Resume', '/resume', 'cv pdf print'],
    [G.work, 'Absar: edge vision in Riyadh', '/case-studies/edge-cctv', 'jetson cctv case study'],
    [G.work, 'SheGrows: Arabic RAG for FAO', '/case-studies/arabic-rag', 'whatsapp egypt dialect case study'],
    [G.work, 'Agent evaluation at Originator', '/work#agent-eval', 'anthropic claude rl rlvr'],
    [G.work, 'LegalTech: Arabic legal archives', '/work#legaltech', 'ocr ministry'],
    [G.work, 'Qirat: built alone', '/work#solo', 'crypto signal desk'],
    [G.work, 'Experience', '/work#experience', 'roles career jobs'],
    [G.writing, 'RAG in production', '/blog/rag-in-production', 'chunking reranking'],
    [G.writing, 'Arabic broke my RAG', '/blog/arabic-rag', 'dialect'],
    [G.writing, 'Jetson Orin Nano', '/blog/jetson-orin-nano', 'edge tensorrt deepstream'],
    [G.writing, 'Pip, Poetry, then uv', '/blog/pip-poetry-uv', 'python packaging'],
  ];
  const entries = items.map(([group, label, href, kw]) => ({ group, label, kw, run: () => { location.href = href; }, icon: group === G.writing ? '¶' : group === G.work ? '▢' : '→' }));
  const A = (label, kw, icon, run, hint) => entries.push({ group: G.actions, label, kw, icon, run, hint });
  A(FR ? "Copier l'adresse e-mail" : 'Copy email address', 'mail contact', '@', () => {
    track('email_copy');
    (navigator.clipboard ? navigator.clipboard.writeText(EMAIL) : Promise.reject()).then(
      () => toast(FR ? 'Adresse copiée' : 'Email copied'), () => { location.href = 'mailto:' + EMAIL; });
  }, EMAIL);
  A(FR ? 'Réserver un appel de 20 minutes' : 'Book a 20-minute call', 'calendly meeting', '◷', () => { track('call_book'); window.open('https://calendly.com/abdelkerimdassi/30min', '_blank', 'noopener'); });
  if (askWidget) A(FR ? 'Demander à mon IA' : 'Ask my AI', 'chat question assistant', '✦', () => askWidget.open());
  if (alt) A(FR ? 'View this page in English' : 'Voir cette page en français', 'language langue english french', FR ? 'EN' : 'FR', () => { track('lang_switch'); location.href = alt.getAttribute('href'); });
  A(FR ? 'Changer de thème' : 'Switch light / dark theme', 'theme dark light mode sombre clair', '◐', () => setTheme(currentTheme() === 'light' ? 'dark' : 'light'));
  A('GitHub', 'code repos', '↗', () => { track('github_click'); window.open('https://github.com/' + GH_USER, '_blank', 'noopener'); });
  A('LinkedIn', 'profile', '↗', () => window.open('https://linkedin.com/in/abdelkerim-dassi/', '_blank', 'noopener'));

  const L = FR ? { ph: 'Rechercher une page, un projet, une action…', label: 'Recherche sur le site', none: 'Aucun résultat. Essayez « RAG », « Jetson » ou « contact ».', nav: 'naviguer', open: 'ouvrir', esc: 'fermer' }
               : { ph: 'Search pages, projects, actions…', label: 'Search the site', none: 'Nothing matches. Try “RAG”, “Jetson” or “contact”.', nav: 'navigate', open: 'open', esc: 'close' };
  const pal = document.createElement('div');
  pal.className = 'pal'; pal.hidden = true;
  pal.innerHTML = `
    <div class="pal-scrim" data-close></div>
    <div class="pal-box" role="dialog" aria-modal="true" aria-label="${L.label}">
      <div class="pal-field">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input class="pal-input" type="text" role="combobox" aria-expanded="true" aria-controls="pal-list" aria-autocomplete="list" placeholder="${L.ph}" aria-label="${L.label}" autocomplete="off" spellcheck="false">
        <kbd class="pal-esc">Esc</kbd>
      </div>
      <ul class="pal-list" id="pal-list" role="listbox" aria-label="${L.label}"></ul>
      <div class="pal-foot"><span><kbd>↑</kbd><kbd>↓</kbd>${L.nav}</span><span><kbd>↵</kbd>${L.open}</span><span><kbd>Esc</kbd>${L.esc}</span></div>
    </div>`;
  document.body.appendChild(pal);
  const input = pal.querySelector('.pal-input'), list = pal.querySelector('.pal-list');
  let shown = [], sel = 0, lastFocus = null;

  const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  function score(e, q) {
    if (!q) return 1;
    const l = norm(e.label), k = norm(e.kw + ' ' + e.group);
    if (l.startsWith(q)) return 4;
    if (l.split(/[\s:,]+/).some(w => w.startsWith(q))) return 3;
    if (l.includes(q)) return 2;
    return q.split(/\s+/).every(t => l.includes(t) || k.includes(t)) ? 1 : 0;
  }
  function render() {
    const q = norm(input.value.trim());
    shown = entries.map(e => [e, score(e, q)]).filter(([, s]) => s > 0)
      .sort((a, b) => (q ? b[1] - a[1] : 0)).map(([e]) => e);
    if (!q) shown = entries.slice();
    sel = Math.min(sel, Math.max(0, shown.length - 1));
    list.innerHTML = '';
    if (!shown.length) { list.innerHTML = `<li class="pal-empty" role="presentation">${L.none}</li>`; input.removeAttribute('aria-activedescendant'); return; }
    let lastGroup = null;
    shown.forEach((e, i) => {
      if (!q && e.group !== lastGroup) {
        const h = document.createElement('li'); h.className = 'pal-group'; h.setAttribute('role', 'presentation'); h.textContent = e.group;
        list.appendChild(h); lastGroup = e.group;
      }
      const li = document.createElement('li');
      li.className = 'pal-item'; li.id = 'pal-opt-' + i; li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(i === sel));
      li.innerHTML = `<span class="pi-i" aria-hidden="true"></span><span class="pi-t"></span><span class="pi-k"></span>`;
      li.querySelector('.pi-i').textContent = e.icon;
      li.querySelector('.pi-t').textContent = e.label;
      li.querySelector('.pi-k').textContent = e.hint || (q ? e.group : '');
      li.addEventListener('mousemove', () => { if (sel !== i) { sel = i; mark(); } });
      li.addEventListener('click', () => choose(i));
      list.appendChild(li);
    });
    mark();
  }
  function mark() {
    list.querySelectorAll('.pal-item').forEach(li => li.setAttribute('aria-selected', String(li.id === 'pal-opt-' + sel)));
    const cur = document.getElementById('pal-opt-' + sel);
    if (cur) { input.setAttribute('aria-activedescendant', cur.id); cur.scrollIntoView({ block: 'nearest' }); }
  }
  function choose(i) { const e = shown[i]; if (!e) return; close(false); e.run(); }
  function open() {
    if (!pal.hidden) return;
    lastFocus = document.activeElement;
    document.body.classList.remove('nav-open');
    pal.hidden = false; input.value = ''; sel = 0; render(); input.focus();
    track('palette_open');
  }
  function close(restore = true) {
    pal.hidden = true;
    if (restore && lastFocus && lastFocus.focus) lastFocus.focus();
  }
  input.addEventListener('input', () => { sel = 0; render(); });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % Math.max(shown.length, 1); mark(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + shown.length) % Math.max(shown.length, 1); mark(); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(sel); }
    else if (e.key === 'Tab') { e.preventDefault(); }
  });
  pal.addEventListener('click', e => { if (e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', e => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); pal.hidden ? open() : close(); }
    else if (e.key === '/' && !typing && pal.hidden) { e.preventDefault(); open(); }
    else if (e.key === 'Escape' && !pal.hidden) { e.preventDefault(); close(); }
  });
  document.querySelectorAll('[data-palette-open]').forEach(b => b.addEventListener('click', open));
})();

/* · PRINT RESUME · */
(function () {
  const btn = document.getElementById('print-cv');
  if (btn) btn.addEventListener('click', () => window.print());
})();
