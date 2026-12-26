/* /stats · reads /api/stats with the admin token typed on this page.
   The token stays in this browser (localStorage) and only travels in the
   Authorization header, never in a URL. */
(function () {
  const $ = id => document.getElementById(id);
  const form = $('st-form'), tokenIn = $('st-token'), range = $('st-range');
  const status = $('st-status'), out = $('st-out'), noTrack = $('st-notrack');
  if (!form) return;

  const LABELS = {
    email_click: 'Email link clicks', email_copy: 'Email copied (Ctrl+K)', call_book: 'Call booking clicks',
    linkedin_click: 'LinkedIn clicks', github_click: 'GitHub clicks', x_click: 'X / Twitter clicks',
    qirat_click: 'Qirat app clicks', ask_open: 'Chatbot opened', ask_question: 'Chatbot questions',
    ask_answered: 'Chatbot answers', palette_open: 'Ctrl+K palette opened', cv_pdf: 'CV PDF opened', cv_print: 'Resume printed (old button)',
    lang_switch: 'Switched EN / FR', share_copy: 'Article link copied', article_listen: 'Article listened to',
    comment_post: 'Blog comments posted',
  };
  const CONTACT = ['email_click', 'email_copy', 'call_book', 'linkedin_click', 'github_click', 'x_click'];
  const ENGAGE = ['ask_open', 'ask_question', 'ask_answered', 'palette_open', 'cv_pdf', 'cv_print', 'qirat_click',
    'lang_switch', 'share_copy', 'article_listen', 'comment_post'];
  const nf = new Intl.NumberFormat('en');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const store = {
    get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} },
  };

  noTrack.checked = store.get('no-track') === '1';
  noTrack.addEventListener('change', () => {
    store.set('no-track', noTrack.checked ? '1' : null);
    say(noTrack.checked ? 'This browser is no longer counted, on any page.' : 'This browser is counted again.');
  });

  const saved = store.get('stats-token');
  if (saved) tokenIn.value = saved;

  function say(text, isErr) {
    status.textContent = text;
    status.classList.toggle('err', !!isErr);
  }

  function tiles(el, keys, totals, hot) {
    el.innerHTML = keys.map(k => {
      const t = totals[k] || { count: 0, visitors: 0 };
      const people = t.visitors === 1 ? '1 person' : `${nf.format(t.visitors)} people`;
      return `<div class="st-tile${hot && t.count ? ' hot' : ''}"><div class="n">${nf.format(t.count)}</div>` +
        `<div class="l">${esc(LABELS[k] || k)}</div><div class="u">${people}</div></div>`;
    }).join('');
  }

  function pagesTable(pages) {
    const rows = [];
    for (const [ev, paths] of Object.entries(pages)) {
      for (const [path, n] of Object.entries(paths)) rows.push([LABELS[ev] || ev, path, n]);
    }
    rows.sort((a, b) => b[2] - a[2]);
    $('st-pages').innerHTML = rows.length
      ? '<thead><tr><th>Action</th><th>Page</th><th class="num">Count</th></tr></thead><tbody>' +
        rows.slice(0, 60).map(([l, p, n]) => `<tr><td>${esc(l)}</td><td>${esc(p)}</td><td class="num">${nf.format(n)}</td></tr>`).join('') +
        '</tbody>'
      : '<tbody><tr><td class="st-empty">Nothing yet.</td></tr></tbody>';
  }

  function dailyTable(daily) {
    const active = daily.filter(d => Object.keys(d.counts).length).reverse();
    $('st-daily').innerHTML = active.length
      ? '<thead><tr><th>Day</th><th class="num">Actions</th><th>What</th></tr></thead><tbody>' +
        active.map(d => {
          const entries = Object.entries(d.counts).sort((a, b) => b[1] - a[1]);
          const sum = entries.reduce((s, [, n]) => s + n, 0);
          const what = entries.map(([k, n]) => `${esc(LABELS[k] || k)} ${n}`).join(' · ');
          return `<tr><td>${d.date}</td><td class="num">${nf.format(sum)}</td><td>${what}</td></tr>`;
        }).join('') + '</tbody>'
      : '<tbody><tr><td class="st-empty">No actions in this period.</td></tr></tbody>';
  }

  async function load() {
    const token = tokenIn.value.trim();
    if (!token) return;
    const days = Number(range.value) || 90;
    const to = new Date();
    const from = new Date(to); from.setUTCDate(from.getUTCDate() - (days - 1));
    const iso = d => d.toISOString().slice(0, 10);
    say('Loading…');
    try {
      const r = await fetch(`/api/stats?from=${iso(from)}&to=${iso(to)}`, {
        headers: { Authorization: 'Bearer ' + token }, cache: 'no-store',
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (r.status === 401) store.set('stats-token', null);
        out.hidden = true;
        return say(data.error || `Request failed (${r.status})`, true);
      }
      store.set('stats-token', token);
      tiles($('st-contact'), CONTACT, data.totals, true);
      tiles($('st-engage'), ENGAGE, data.totals, false);
      pagesTable(data.pages || {});
      dailyTable(data.daily || []);
      out.hidden = false;
      say(`${data.from} to ${data.to} (UTC days).`);
    } catch (e) {
      say('Could not reach /api/stats.', true);
    }
  }

  form.addEventListener('submit', e => { e.preventDefault(); load(); });
  range.addEventListener('change', () => { if (tokenIn.value.trim()) load(); });
  if (saved) load();
})();
