import { chromium } from 'playwright';

const BASE = process.env.QA_BASE || 'https://abdelkerimdassi.com';
const PAGES = ['/', '/about', '/work', '/stack', '/writing', '/contact', '/resume',
  '/blog/rag-in-production', '/blog/pip-poetry-uv', '/blog/arabic-rag',
  '/blog/jetson-orin-nano', '/case-studies/arabic-rag', '/case-studies/edge-cctv',
  '/fr', '/fr/a-propos', '/fr/projets', '/fr/stack', '/fr/articles', '/fr/contact',
  '/fr/cv',
  '/fr/blog/rag-en-production', '/fr/blog/pip-poetry-uv', '/fr/blog/rag-arabe',
  '/fr/blog/jetson-orin-nano', '/fr/etudes-de-cas/rag-arabe',
  '/fr/etudes-de-cas/videosurveillance-edge'];

const results = [];
const pass = (n) => results.push(['PASS', n]);
const fail = (n, d) => results.push(['FAIL', n + (d ? ` — ${d}` : '')]);

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  permissions: ['clipboard-read', 'clipboard-write'],
});

// ── per-page: console errors, failed requests, reveal animations, footer ──
for (const path of PAGES) {
  const page = await ctx.newPage();
  const errors = [], failedReqs = [], apiSkipped = [];
  page.on('pageerror', e => errors.push(e.message));
  // `npm run preview` serves dist/ only — /api/* lives on Vercel, so a local
  // run legitimately 404s there. Everything else is a real error.
  const isLocal = BASE.includes('localhost');
  // the URL is in the message location, not its text
  const ignorable = m => isLocal && /\/api\//.test(m.location()?.url || '');
  page.on('console', m => { if (m.type() === 'error' && !ignorable(m)) errors.push(m.text()); });
  page.on('response', r => { if (r.status() === 404 && isLocal && r.url().includes('/api/')) apiSkipped.push(r.url()); });
  page.on('requestfailed', r => { if (!r.url().includes('linkedin')) failedReqs.push(`${r.url()} ${r.failure()?.errorText}`); });
  await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 45000 });

  errors.length ? fail(`${path} JS/console errors`, errors.slice(0, 3).join(' | '))
                : pass(`${path} no JS errors${apiSkipped.length ? ` (${apiSkipped.length} /api call skipped locally)` : ''}`);
  failedReqs.length ? fail(`${path} failed requests`, failedReqs.slice(0, 3).join(' | ')) : pass(`${path} all requests ok`);

  // nothing on the page may start hidden: the redesign dropped scroll-in reveals
  const hidden = await page.evaluate(() => [...document.querySelectorAll('main *')]
    .filter(el => el.getBoundingClientRect().height > 0 && getComputedStyle(el).opacity === '0' && !el.closest('.det, .comments-honeypot, .code-copy'))
    .map(el => el.className || el.tagName).slice(0, 3));
  hidden.length ? fail(`${path} content hidden on load`, hidden.join(', ')) : pass(`${path} all content visible on load`);

  // scroll to the bottom so back-to-top can appear
  await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  await page.waitForTimeout(300);

  // back-to-top (only appears past scrollY 600 — short pages can't reach it)
  const btt = await page.evaluate(() => {
    const b = document.getElementById('btt');
    const maxScroll = document.body.scrollHeight - window.innerHeight;
    return b ? { vis: b.classList.contains('btt-visible'), reachable: maxScroll > 650 } : null;
  });
  if (!btt) fail(`${path} back-to-top exists`);
  else if (!btt.reachable) pass(`${path} back-to-top n/a (page too short)`);
  else if (!btt.vis) fail(`${path} back-to-top visible after scroll`);
  else {
    await page.click('#btt');
    // smooth scroll on a long page can take >900ms — poll until it settles
    const y = await page.evaluate(() => new Promise(resolve => {
      const t0 = performance.now();
      (function check() {
        if (window.scrollY < 100 || performance.now() - t0 > 5000) return resolve(window.scrollY);
        setTimeout(check, 200);
      })();
    }));
    y < 100 ? pass(`${path} back-to-top scrolls up`) : fail(`${path} back-to-top scrolls up`, `scrollY=${y}`);
  }

  // footer links present
  const ftCount = await page.locator('footer .ft-r a').count();
  ftCount >= 4 ? pass(`${path} footer links (${ftCount})`) : fail(`${path} footer links`, `only ${ftCount}`);

  await page.close();
}

// ── homepage deep interactions ──
{
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });

  // theme toggle
  const t0 = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  await page.click('.theme-toggle');
  const t1 = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  t1 !== t0 ? pass(`theme toggle switches (${t0 ?? 'dark'} → ${t1})`) : fail('theme toggle', 'data-theme unchanged');
  await page.click('.theme-toggle');
  const t2 = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  t2 === t0 || (t0 === null && t2 === 'dark') ? pass('theme toggle switches back') : fail('theme toggle back', `now ${t2}`);

  // nav links hrefs
  (await page.getAttribute('nav .n-brand', 'href')) === '/' ? pass('nav brand → /') : fail('nav brand href');
  for (const [text, href] of [['Work', '/work'], ['About', '/about'], ['Stack', '/stack'], ['Writing', '/writing'], ['Contact', '/contact'], ['FR', '/fr']]) {
    const h = await page.getAttribute(`nav .n-links a:text-is("${text}")`, 'href');
    h === href ? pass(`nav link ${text} → ${href}`) : fail(`nav link ${text}`, `href=${h}`);
  }

  // ask widget: position bottom-right, open, chips, close, escape
  const fab = page.locator('#ask-fab');
  await fab.waitFor({ state: 'visible', timeout: 5000 });
  const box = await fab.boundingBox();
  (box.x > 640 && box.y > 450) ? pass(`ask fab bottom-right (x=${Math.round(box.x)}, y=${Math.round(box.y)})`) : fail('ask fab position', JSON.stringify(box));
  await fab.click();
  await page.waitForSelector('#ask-panel:not([hidden])', { timeout: 3000 }).then(() => pass('ask panel opens')).catch(() => fail('ask panel opens'));
  const greeting = await page.locator('.ask-msg').first().textContent();
  greeting.includes("I'm the AI") ? pass('ask greeting shown') : fail('ask greeting', greeting?.slice(0, 50));
  const chips = await page.locator('.ask-chip').count();
  chips === 3 ? pass('ask suggestion chips (3)') : fail('ask chips', `${chips}`);
  // panel styled (not raw text): has border + bg
  const styled = await page.evaluate(() => {
    const p = document.getElementById('ask-panel');
    const cs = getComputedStyle(p);
    return cs.position === 'absolute' && cs.borderTopWidth === '1px';
  });
  styled ? pass('ask panel CSS applied') : fail('ask panel CSS applied', 'computed style wrong — stale stylesheet?');
  // submit a question (expect answer OR our rate-limit message — both prove wiring)
  await page.fill('.ask-input', 'What stack does he use?');
  await page.click('.ask-send');
  await page.waitForFunction(() => {
    const msgs = [...document.querySelectorAll('.ask-msg.ask-assistant')];
    const last = msgs[msgs.length - 1];
    return last && last.textContent !== '…';
  }, { timeout: 30000 });
  const reply = await page.evaluate(() => [...document.querySelectorAll('.ask-msg.ask-assistant')].pop().textContent);
  (reply.length > 10) ? pass(`ask round-trip ok ("${reply.slice(0, 60)}…")`) : fail('ask round-trip', reply);
  await page.keyboard.press('Escape');
  const hidden = await page.evaluate(() => document.getElementById('ask-panel').hidden);
  hidden ? pass('ask panel closes on Escape') : fail('ask panel Escape close');
  await page.close();
}

// ── home: hero detection, live readout, command palette ──
{
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  const hero = await page.evaluate(() => ({
    dets: document.querySelectorAll('.hero-frame .det').length,
    img: document.querySelector('.hero-frame img')?.complete,
    lazy: document.querySelector('.hero-frame img')?.loading,
    clock: document.querySelector('.readout [data-clock]')?.textContent,
    h1: document.querySelector('h1')?.textContent,
  }));
  hero.dets === 3 ? pass('home: 3 detection boxes on the portrait') : fail('home: detection boxes', `${hero.dets}`);
  hero.img && hero.lazy !== 'lazy' ? pass('home: portrait loads eagerly') : fail('home: portrait', JSON.stringify(hero));
  /^\d{2}:\d{2}$/.test(hero.clock || '') ? pass(`home: Tunis clock live (${hero.clock})`) : fail('home: Tunis clock', hero.clock);
  /Abdelkerim Dassi/.test(hero.h1) ? pass('home: name is in the h1') : fail('home: h1 lacks the name', hero.h1);

  await page.keyboard.press('Control+k');
  const open = await page.locator('.pal:not([hidden])').count();
  open ? pass('palette: Ctrl+K opens') : fail('palette: Ctrl+K opens');
  const focused = await page.evaluate(() => document.activeElement?.classList.contains('pal-input'));
  focused ? pass('palette: input focused') : fail('palette: input focused');
  await page.keyboard.type('shegrows');
  const first = await page.locator('.pal-item[aria-selected="true"] .pi-t').textContent();
  /SheGrows/.test(first) ? pass(`palette: filters ("${first}")`) : fail('palette: filter', first);
  await page.keyboard.press('Enter');
  await page.waitForURL('**/case-studies/arabic-rag', { timeout: 10000 })
    .then(() => pass('palette: Enter navigates')).catch(() => fail('palette: Enter navigates', page.url()));
  await page.keyboard.press('/');
  const slash = await page.locator('.pal:not([hidden])').count();
  slash ? pass('palette: "/" opens') : fail('palette: "/" opens');
  await page.keyboard.press('Escape');
  (await page.locator('.pal[hidden]').count()) ? pass('palette: Escape closes') : fail('palette: Escape closes');
  await page.close();
}

// ── work page: leaflet map + project rows ──
{
  const page = await ctx.newPage();
  await page.goto(BASE + '/work', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.getElementById('map')?.scrollIntoView());
  await page.waitForTimeout(1500);
  const mapOk = await page.evaluate(() => document.querySelector('#map .leaflet-container, #map.leaflet-container') !== null);
  mapOk ? pass('work: leaflet map renders') : fail('work: leaflet map renders');
  const rows = await page.locator('a.proj-row').count();
  rows >= 4 ? pass(`work: project rows (${rows})`) : fail('work: project rows', `${rows}`);
  for (const slug of ['arabic-rag', 'edge-cctv']) {
    const cs = await page.getAttribute(`a.proj-row[href="/case-studies/${slug}"]`, 'href');
    cs ? pass(`work: case-study row links to /case-studies/${slug}`) : fail(`work: case-study row link ${slug}`);
  }
  await page.close();
}

// ── contact: calendly button ──
{
  const page = await ctx.newPage();
  await page.goto(BASE + '/contact', { waitUntil: 'networkidle' });
  const href = await page.getAttribute('.contact-cta a.btn', 'href');
  href === 'https://calendly.com/abdelkerimdassi/30min' ? pass('contact: calendly button href') : fail('contact: calendly href', href);
  const tgt = await page.getAttribute('.contact-cta a.btn', 'target');
  tgt === '_blank' ? pass('contact: calendly opens new tab') : fail('contact: calendly target', tgt);
  await page.close();
}

// ── blog: listen button + code copy ──
{
  const page = await ctx.newPage();
  await page.goto(BASE + '/blog/rag-in-production', { waitUntil: 'networkidle' });
  const listen = await page.locator('#listen-btn').count();
  listen ? pass('blog: listen button present') : fail('blog: listen button present');
  // code blocks live in the pip/poetry/uv post — rag-in-production has none
  await page.goto(BASE + '/blog/pip-poetry-uv', { waitUntil: 'networkidle' });
  const copyBtns = await page.locator('.code-copy').count();
  if (!copyBtns) fail('blog: code copy buttons injected');
  else {
    pass(`blog: code copy buttons (${copyBtns})`);
    await page.evaluate(() => document.querySelector('.code-copy').scrollIntoView({ block: 'center' }));
    await page.locator('.code-copy').first().click();
    await page.waitForTimeout(300);
    const label = await page.locator('.code-copy').first().textContent();
    label === 'Copied' ? pass('blog: copy button copies') : fail('blog: copy button copies', `label="${label}"`);
  }
  await page.close();
}

// ── mobile viewport: burger menu + compact fab ──
{
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await mctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  const burgerVisible = await page.locator('.nav-burger').isVisible();
  burgerVisible ? pass('mobile: burger visible') : fail('mobile: burger visible');
  if (burgerVisible) {
    await page.tap('.nav-burger');
    await page.waitForTimeout(400);
    const open = await page.evaluate(() => document.body.classList.contains('nav-open'));
    open ? pass('mobile: burger opens nav') : fail('mobile: burger opens nav');
    if (open) {
      // the drawer must be visible, on top (not covered by the scrim), and navigable
      const link = page.locator('#primary-nav a[href="/work"]');
      (await link.isVisible()) ? pass('mobile: drawer link visible') : fail('mobile: drawer link visible');
      const hit = await page.evaluate(() => {
        const a = document.querySelector('#primary-nav a[href="/work"]');
        const r = a.getBoundingClientRect();
        const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return el === a || a.contains(el);
      });
      hit ? pass('mobile: drawer link hit-testable') : fail('mobile: drawer link hit-testable', 'covered by overlay');
      await link.tap();
      await page.waitForURL('**/work', { timeout: 10000 })
        .then(() => pass('mobile: drawer link navigates'))
        .catch(() => fail('mobile: drawer link navigates', page.url()));
      // re-open on home and confirm outside tap still closes
      await page.goto(BASE + '/', { waitUntil: 'networkidle' });
      await page.tap('.nav-burger');
      await page.waitForTimeout(400);
      await page.touchscreen.tap(40, 700); // outside drawer — doc-level handler closes
      await page.waitForTimeout(400);
      const closed = await page.evaluate(() => !document.body.classList.contains('nav-open'));
      closed ? pass('mobile: nav closes on outside tap') : fail('mobile: nav closes on outside tap');
    }
  }
  const search = await page.evaluate(() => {
    const b = document.querySelector('.n-search');
    const r = b?.getBoundingClientRect();
    return b && r.width > 20 && b.getAttribute('aria-label') && b.querySelector('svg') ? true : false;
  });
  search ? pass('mobile: search button visible with icon + name') : fail('mobile: search button');
  const fabBox = await page.locator('#ask-fab').boundingBox();
  (fabBox && fabBox.x > 195) ? pass('mobile: ask fab bottom-right compact') : fail('mobile: ask fab position', JSON.stringify(fabBox));
  const labelHidden = await page.evaluate(() => getComputedStyle(document.querySelector('.ask-fab-label')).display === 'none');
  labelHidden ? pass('mobile: fab collapses to icon') : fail('mobile: fab label should hide');
  await page.tap('#ask-fab');
  await page.waitForTimeout(300);
  const panelFits = await page.evaluate(() => {
    const r = document.getElementById('ask-panel').getBoundingClientRect();
    return r.left >= 0 && r.right <= window.innerWidth + 1
        && r.top >= 0 && r.bottom <= window.innerHeight + 1;
  });
  panelFits ? pass('mobile: ask panel fits viewport') : fail('mobile: ask panel overflows');
  await page.close();
  await mctx.close();
}

// ── 375px: no horizontal overflow anywhere; /contact content reveals ──
{
  const m375 = await browser.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });
  for (const path of PAGES) {
    const page = await m375.newPage();
    await page.goto(BASE + path, { waitUntil: 'networkidle', timeout: 45000 });
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ov <= 1 ? pass(`${path} @375 no h-overflow`) : fail(`${path} @375 h-overflow`, `${ov}px`);
    await page.close();
  }
  const page = await m375.newPage();
  await page.goto(BASE + '/contact', { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    for (let y = 0; y <= document.body.scrollHeight; y += 400) { window.scrollTo({ top: y, behavior: 'instant' }); await new Promise(r => setTimeout(r, 60)); }
  });
  await page.waitForTimeout(600);
  const visible = await page.evaluate(() => {
    const c = document.querySelector('.contact-cols');
    return c && getComputedStyle(c).opacity === '1';
  });
  visible ? pass('mobile: /contact content visible') : fail('mobile: /contact content visible', '.contact-cols stuck at opacity 0');
  await page.close();
  await m375.close();
}

// ── structure: the defects an eyeball pass never catches ──
{
  const seenLinks = new Set();

  for (const path of PAGES) {
    const page = await ctx.newPage();
    await page.goto(BASE + path, { waitUntil: 'domcontentloaded', timeout: 45000 });

    const s = await page.evaluate(() => ({
      h1: document.querySelectorAll('h1').length,
      h1Text: document.querySelector('h1')?.innerText.trim().slice(0, 40) || '',
      main: document.querySelectorAll('main#main').length,
      skip: !!document.querySelector('.skip-link'),
      title: document.title,
      desc: document.querySelector('meta[name=description]')?.content || '',
      canonical: document.querySelector('link[rel=canonical]')?.href || '',
      og: document.querySelectorAll('meta[property^="og:"]').length,
      // every internal href on the page, for the orphan check below
      links: [...document.querySelectorAll('a[href^="/"]')]
        .map(a => a.getAttribute('href').split('#')[0].replace(/\/$/, '') || '/'),
      // headings must not skip a level
      order: [...document.querySelectorAll('h1,h2,h3,h4')].map(h => +h.tagName[1]),
    }));

    s.links.forEach(l => seenLinks.add(l));

    s.h1 === 1 ? pass(`${path} exactly one <h1> ("${s.h1Text}")`) : fail(`${path} <h1> count`, `found ${s.h1}`);
    s.main === 1 ? pass(`${path} <main id="main"> landmark`) : fail(`${path} <main> landmark`, `found ${s.main}`);
    s.skip ? pass(`${path} skip link`) : fail(`${path} skip link missing`);
    s.title && s.desc ? pass(`${path} title + description`) : fail(`${path} metadata`, `title="${s.title}" desc=${s.desc.length}`);
    s.canonical ? pass(`${path} canonical`) : fail(`${path} canonical missing`);
    s.og >= 6 ? pass(`${path} open graph (${s.og} tags)`) : fail(`${path} open graph`, `only ${s.og}`);

    let skipped = null;
    for (let i = 1; i < s.order.length; i++) {
      if (s.order[i] - s.order[i - 1] > 1) { skipped = `h${s.order[i - 1]} -> h${s.order[i]}`; break; }
    }
    skipped ? fail(`${path} heading order`, skipped) : pass(`${path} heading order`);

    await page.close();
  }

  // an unlinked page is invisible no matter what the sitemap says
  for (const path of PAGES) {
    if (path === '/') continue;
    seenLinks.has(path)
      ? pass(`${path} reachable from in-site links`)
      : fail(`${path} ORPHANED`, 'no page links to it');
  }
}

// ── structured data on posts ──
for (const path of PAGES.filter(p => /^\/(?:fr\/)?blog\//.test(p))) {
  const page = await ctx.newPage();
  await page.goto(BASE + path, { waitUntil: 'domcontentloaded', timeout: 45000 });
  const d = await page.evaluate(() => {
    const ld = [...document.querySelectorAll('script[type="application/ld+json"]')]
      .map(n => { try { return JSON.parse(n.textContent); } catch { return null; } }).filter(Boolean);
    return {
      post: ld.find(x => x['@type'] === 'BlogPosting') || null,
      time: document.querySelector('time[datetime]')?.getAttribute('datetime') || '',
      shareHtml: [...document.querySelectorAll('.blog-share-btn[href]')].some(a => (a.getAttribute('href') || '').includes('.html')),
    };
  });
  d.post?.headline && d.post?.datePublished
    ? pass(`${path} BlogPosting schema`)
    : fail(`${path} BlogPosting schema missing/incomplete`);
  /^\d{4}-\d{2}-\d{2}$/.test(d.time) ? pass(`${path} machine-readable date (${d.time})`) : fail(`${path} <time datetime>`, d.time || 'absent');
  d.shareHtml ? fail(`${path} share URL points at .html`, 'splits link equity from canonical') : pass(`${path} share URL is canonical`);
  await page.close();
}

// ── breadcrumbs + case-study Article schema ──
for (const path of PAGES) {
  const page = await ctx.newPage();
  await page.goto(BASE + path, { waitUntil: 'domcontentloaded', timeout: 45000 });
  const types = await page.evaluate(() => [...document.querySelectorAll('script[type="application/ld+json"]')]
    .map(n => { try { return JSON.parse(n.textContent)['@type']; } catch { return 'INVALID'; } }));
  if (types.includes('INVALID')) fail(`${path} JSON-LD parses`); else pass(`${path} JSON-LD parses (${types.join(', ')})`);
  const home = path === '/' || path === '/fr';
  (home || types.includes('BreadcrumbList')) ? pass(`${path} breadcrumbs`) : fail(`${path} BreadcrumbList missing`);
  if (/case-studies|etudes-de-cas/.test(path)) types.includes('Article') ? pass(`${path} Article schema`) : fail(`${path} Article schema missing`);
  await page.close();
}

// ── asset weight budget ──
{
  const page = await ctx.newPage();
  const bytes = new Map();
  page.on('response', async r => {
    const len = Number(r.headers()['content-length'] || 0);
    if (len) bytes.set(r.url(), len);
  });
  await page.goto(BASE + '/blog/arabic-rag', { waitUntil: 'networkidle', timeout: 45000 });

  const BUDGET = 1_200_000;
  const total = [...bytes.values()].reduce((a, b) => a + b, 0);
  total <= BUDGET
    ? pass(`/blog/arabic-rag transfer budget (${Math.round(total / 1024)} KB)`)
    : fail('/blog/arabic-rag transfer budget', `${Math.round(total / 1024)} KB > ${BUDGET / 1024} KB`);

  const heaviest = [...bytes].sort((a, b) => b[1] - a[1])[0];
  heaviest && heaviest[1] <= 300_000
    ? pass(`heaviest asset ${Math.round(heaviest[1] / 1024)} KB`)
    : fail('single asset too heavy', `${heaviest?.[0].split('/').pop()} ${Math.round((heaviest?.[1] || 0) / 1024)} KB`);
  await page.close();
}

// ── keyboard: tabbing must always show where you are ──
{
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 45000 });

  // :focus-visible responds to keyboard focus, so drive it with real Tab presses
  const noRing = [];
  for (let i = 0; i < 24; i++) {
    await page.keyboard.press('Tab');
    const r = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const cs = getComputedStyle(el);
      // project rows use the amber detection box (::before) as their focus ring
      const box = el.matches('a.proj-row:focus-visible') && getComputedStyle(el, '::before').borderTopStyle === 'solid';
      const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none' || box;
      return { ring, id: el.className || el.tagName };
    });
    if (r && !r.ring) noRing.push(r.id);
  }
  noRing.length === 0
    ? pass('keyboard focus ring visible on every tab stop (24 stops)')
    : fail('tab stops with no focus indicator', [...new Set(noRing)].slice(0, 4).join(', '));
  await page.close();
}

await browser.close();

let failed = 0;
for (const [s, n] of results) { if (s === 'FAIL') failed++; console.log(`${s === 'PASS' ? '✓' : '✗ FAIL'} ${n}`); }
console.log(`\n${results.length - failed}/${results.length} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
