/**
 * Social cards (1200×630) in the site's "Detection" style.
 *   node og.mjs            -> assets/og/*.png
 * Fonts are inlined from assets/fonts so rendering needs no network.
 * Numbers on the cards are the same published, measured ones as the pages.
 */
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const b64 = f => readFileSync(join(ROOT, f)).toString('base64');
const FONTS = `
@font-face { font-family: B; font-weight: 200 800; src: url(data:font/woff2;base64,${b64('assets/fonts/bricolage-grotesque-var-latin.woff2')}) format('woff2'); }
@font-face { font-family: B; font-weight: 200 800; src: url(data:font/woff2;base64,${b64('assets/fonts/bricolage-grotesque-var-latin-ext.woff2')}) format('woff2'); unicode-range: U+0100-02FF, U+1E00-1EFF; }
@font-face { font-family: M; font-weight: 400 500; src: url(data:font/woff2;base64,${b64('assets/fonts/jetbrains-mono-var-latin.woff2')}) format('woff2'); }`;
const PORTRAIT = `data:image/jpeg;base64,${b64('assets/portrait-648.jpg')}`;

const CSS = `${FONTS}
* { margin: 0; padding: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; overflow: hidden; background: #0E1626; color: #ECE8DF; font-family: B, sans-serif; position: relative; }
.brand { position: absolute; left: 64px; top: 52px; display: flex; align-items: center; gap: 14px; font-weight: 700; font-size: 26px; letter-spacing: -.01em; }
.brand i { width: 17px; height: 17px; border: 3px solid #F5B83D; display: inline-block; }
.site { position: absolute; left: 64px; bottom: 50px; font: 500 22px M, monospace; color: #7D879F; }
.kicker { font-size: 26px; color: #A3ACBF; margin-bottom: 50px; }
h1 { font-size: 76px; line-height: .98; letter-spacing: -.04em; font-weight: 760; text-wrap: balance; }
.sub { margin-top: 24px; font-size: 28px; line-height: 1.35; color: #A3ACBF; }
.box { position: absolute; border: 3px solid #F5B83D; }
.box > span { position: absolute; left: -3px; bottom: 100%; font: 500 20px/1 M, monospace; background: #F5B83D; color: #1A1205; padding: 6px 9px; white-space: nowrap; }
.stats { display: flex; gap: 0; margin-top: 34px; border: 2px solid rgba(236,232,223,.12); border-radius: 14px; overflow: hidden; width: fit-content; }
.stats div { padding: 18px 26px; border-right: 2px solid rgba(236,232,223,.12); }
.stats div:last-child { border-right: 0; }
.stats b { display: block; font-size: 44px; font-weight: 760; letter-spacing: -.04em; line-height: 1; }
.stats b sup { font-size: .5em; color: #F5B83D; vertical-align: top; position: relative; top: .2em; }
.stats span { display: block; margin-top: 8px; font-size: 20px; color: #A3ACBF; }
`;

const cards = {
  'og-default.png': `
    <div class="brand"><i></i>Abdelkerim Dassi</div>
    <div style="position:absolute;left:64px;top:150px;width:640px">
      <h1>Builds AI that actually goes live.</h1>
      <p class="sub">AI Team Lead. RAG, LLM agents, agent evaluation and edge vision. Open to roles in the Gulf, EU, UK and US.</p>
    </div>
    <div class="site">abdelkerimdassi.com</div>
    <div style="position:absolute;right:64px;top:40px;width:413px;height:550px;overflow:hidden;border-radius:6px">
      <img src="${PORTRAIT}" style="width:100%;height:100%;object-fit:cover">
      <div class="box" style="left:4%;top:7%;width:92%;height:92%"><span style="bottom:-3px">person 0.99</span></div>
      <div class="box" style="left:34%;top:12.5%;width:39.5%;height:37.5%"><span>face 0.98</span></div>
      <div class="box" style="left:35.5%;top:23%;width:35%;height:9.6%;border-color:#4FD1A5"><span style="background:#4FD1A5;left:auto;right:-3px">glasses 0.96</span></div>
    </div>`,
  'og-absar.png': caseCard('Case study · edge computer vision', 'Absar: cameras that check the SOPs, video that stays in the store', 'edge_vision 0.99',
    [['11', 'checks live in Riyadh'], ['17<sup>×</sup>', 'faster inference'], ['0.992', 'cup precision']]),
  'og-shegrows.png': caseCard('Case study · Arabic RAG', 'SheGrows: an Arabic RAG assistant on WhatsApp, for FAO Egypt', 'arabic_rag 0.98',
    [['15K<sup>+</sup>', 'farmer questions'], ['WhatsApp', 'voice and text'], ['Dialect', 'aware retrieval']]),
  'og-rag-in-production.png': postCard('RAG in production: what nobody tells you', 'Chunking, retrieval quality, re-ranking, and the quiet failures that kill accuracy.', '8 min read'),
  'og-arabic-rag.png': postCard("Arabic broke my RAG. Here's what saved it.", 'Six small fixes that turned a broken Arabic-dialect chatbot into something usable.', '5 min read'),
  'og-jetson-orin-nano.png': postCard('What a $250 box can actually do: Jetson Orin Nano', 'A full DeepStream and TensorRT pipeline on a palm-sized box, and the traps that cost a week.', '3 min read'),
  'og-pip-poetry-uv.png': postCard('I used pip for years. Poetry for teams. Then uv showed up.', 'An honest comparison of pip, Poetry and uv from a working AI engineer.', '5 min read'),
};

function caseCard(kicker, title, cls, stats) {
  return `
    <div class="brand"><i></i>Abdelkerim Dassi</div>
    <div style="position:absolute;left:64px;top:120px;width:1072px">
      <p class="kicker">${kicker}</p>
      <div style="position:relative;display:inline-block;padding:18px 22px;margin-left:-22px">
        <h1 style="max-width:980px">${title}</h1>
        <div class="box" style="inset:0"><span>${cls}</span></div>
      </div>
      <div class="stats">${stats.map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join('')}</div>
    </div>
    <div class="site" style="left:auto;right:64px">abdelkerimdassi.com</div>`;
}
function postCard(title, sub, read) {
  return `
    <div class="brand"><i></i>Abdelkerim Dassi</div>
    <div style="position:absolute;left:64px;top:130px;width:1000px">
      <p class="kicker">Writing · ${read}</p>
      <div style="position:relative;display:inline-block;padding:18px 22px;margin-left:-22px">
        <h1 style="font-size:80px">${title}</h1>
        <div class="box" style="inset:0"><span>article 0.97</span></div>
      </div>
      <p class="sub" style="max-width:900px">${sub}</p>
    </div>
    <div class="site" style="left:auto;right:64px">abdelkerimdassi.com</div>`;
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const [file, body] of Object.entries(cards)) {
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body>${body}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(ROOT, 'assets/og', file), type: 'png' });
  console.log('wrote assets/og/' + file);
}
await browser.close();
