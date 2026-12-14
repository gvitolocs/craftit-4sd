/** Run from the repo root: node work/review-shots/fit-check.mjs
 * Uses a locally installed Playwright/Chrome, never adds app dependencies.
 * PLAYWRIGHT_MODULE may name the absolute Playwright module on another machine.
 */
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
let pw;
for(const p of [process.env.PLAYWRIGHT_MODULE,'playwright','/usr/lib/node_modules/@playwright/cli/node_modules/playwright/index.mjs'].filter(Boolean)){
 try{pw=await import(p.startsWith('/')?pathToFileURL(p):p);break;}catch{}
}
if(!pw)throw Error('Set PLAYWRIGHT_MODULE to an installed Playwright module.');
const root=resolve('app');
const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.webp':'image/webp','.avif':'image/avif','.png':'image/png'};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');const p=resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/self-assessment-tool.html':url.pathname));if(!p.startsWith(root+'/'))throw Error();const bytes=await readFile(p);res.writeHead(200,{'Content-Type':types[extname(p)]||'application/octet-stream'});res.end(bytes);}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
let failures=0,checks=0;const errors=[];
try{
 for(const [width,height] of [[1000,570],[1280,720],[1440,900],[1920,1080],[2560,1440],[390,844],[360,740]]){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});page.on('pageerror',e=>errors.push(String(e)));await page.goto(`http://127.0.0.1:${server.address().port}/?review=1`);await page.waitForFunction(()=>!!window.craftitReview);await page.evaluate(()=>document.fonts.ready);
  const ids=await page.evaluate(()=>window.craftitReview.bank.scenarios.map(s=>s.id));let failed=0,phoneScroll=0;const window_seat=await page.evaluate(()=>window.craftitReview.bank.seat);
  for(const id of ids){
   await page.evaluate(id=>window.craftitReview.show(id),id);
   const m=await page.evaluate(()=>{const p=document.querySelector('.jr-q'),panel=document.querySelector('#panel'),r=p.getBoundingClientRect(),pr=panel.getBoundingClientRect();return {doc:document.documentElement.scrollHeight,viewport:innerHeight,width:document.documentElement.scrollWidth,panel:p.scrollHeight,client:p.clientHeight,outer:panel.scrollHeight,outerClient:panel.clientHeight,bottom:r.bottom,limit:pr.bottom};});
   const horizontal=m.width>width;const overflow=m.doc>height||horizontal||(width>760&&(m.panel>m.client+1||m.outer>m.outerClient+1||m.bottom>m.limit+1));
   if(width<761&&m.panel>m.client+1){phoneScroll++;console.log(`Internal phone scroll ${width}x${height}: ${id} (${m.panel-m.client}px)`);}
   checks++;
   if(id===window_seat&&width>760){const s=await page.evaluate(()=>{const q=document.querySelector('.jr-q').getBoundingClientRect(),b=document.querySelector('[data-back]').getBoundingClientRect(),vh=innerHeight,vw=innerWidth;const tiles=[...document.querySelectorAll('.seat-col .jr-opt')].map(t=>t.getBoundingClientRect());const cols=[...document.querySelectorAll('.seat-col-tiles')].map(c=>Math.round(c.getBoundingClientRect().height));const inside=r=>r.left>=q.left-1&&r.right<=q.right+1&&r.top>=q.top-1&&r.bottom<=q.bottom+1;const hd=document.querySelector('.brand').getBoundingClientRect();return {backInside:inside(b),tilesInside:tiles.every(inside),panelInView:q.left>=0&&q.right<=vw&&q.bottom<=vh&&q.top>=hd.bottom-1,columns:new Set(cols).size===1,count:tiles.length,minTile:Math.round(Math.min(...tiles.map(t=>t.height)))};});
    if(!(s.backInside&&s.tilesInside&&s.panelInView&&s.columns&&s.count===12&&s.minTile>=44)){console.log(`FAIL seat ${width}x${height} ${JSON.stringify(s)}`);failed++;failures++;}}
   if(overflow){console.log(`FAIL ${width}x${height} ${id} ${JSON.stringify(m)}`);failed++;failures++;}
  }
  console.log(`${width}x${height}: ${ids.length} scenarios, ${failed} overflow${width<761?`, ${phoneScroll} with internal panel scroll`:''}`);await page.close();
 }
 if(errors.length){console.log('PAGE ERRORS',errors);failures+=errors.length;}
 console.log(`FIT ${failures?'FAIL':'PASS'}: ${checks} scenario/viewport checks; seat chooser: Back and all 12 tiles inside the panel, panel below the header, equal columns, tiles at least 44px (desktop sizes); ${errors.length} page errors`);

 /* ---- The cards fit their window: one assertion per numbered rule of the brief, for every screen and size it
   names. Everything above is the check that was already here, unchanged; these assertions are added and they read
    the intro, the saved-visit link, the results and the header against a card, which the checks above never did.
    A card is what the stylesheet places: #intro, #panel, #results, #stage-caption. A header control is .brand,
    the Resources link and the motion toggle, plus the sticker bin when a sticker has sent it into the header row
    (the bin only appears with a sticker on the page, so the last case is measured if it is ever out). Rules 1 to 3
    run on every row; 4 and 6 are the intro's own, 5 only when the link is shown, and 6's tap targets on the card
    of a phone-width row. The longest question is the scenario whose prompt has the most characters. Every FAIL
    carries the boxes it measured, in viewport px. ---- */
  const FIT_SIZES = [[1920,1080],[1536,864],[1440,900],[1440,790],[1366,768],[1280,720],[1024,768],[768,1024],[412,915],[390,844],[360,740],[320,568],[844,390]];
  const GAP = 8, MIN_BODY = 13, MIN_H1 = 26;   // rules 1, 2 and 6; the 44px tap floor is read in the page
  const fbase = `http://127.0.0.1:${server.address().port}`;
  const round = (n) => Math.round(n);
  const fmt = (b) => `${round(b.l)},${round(b.t)} to ${round(b.r)},${round(b.b)}`;
  const fitBank = JSON.parse(await readFile(resolve('app/data/journey.json'), 'utf8'));
  const longId = fitBank.scenarios.reduce((a, s) => (s.prompt.length > a.len ? { id: s.id, len: s.prompt.length } : a), { id: fitBank.scenarios[0].id, len: 0 }).id;
  const { createJourney, answer, getSituation, isComplete, optionIds } = await import(pathToFileURL(resolve('app/js/pathfinder.js')));
  let walk = answer(fitBank, answer(fitBank, createJourney(fitBank), 'researcher'), 'regional');
  for (let i = 0; !isComplete(walk); i++) {
    const stop = getSituation(fitBank, walk);
    const want = ['regular', 'embedded', 'ad-hoc'][i % 3];
    walk = answer(fitBank, walk, stop.options.some((o) => o.id === want) ? want : stop.options[0].id);
  }
  const savedIds = JSON.stringify(optionIds(walk));
  const bad = [];
  let fChecks = 0, fFails = 0;
  const say = (row, rule, msg) => { fFails++; bad.push(`FAIL ${rule} ${row}: ${msg}`); };
  const share = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1;

  // Rule 7 and the FIT_DUMP line, both about the two intro rows only: the first visit's own scroll at each size, which
  // the saved visit is measured against, and the resting account of each intro row that FIT_DUMP=1 prints.
  const introScroll = new Map();
  const dump = [];

  const READ = (sel) => {
    const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
    const shown = (e) => { if (!e) return false; const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden' && parseFloat(s.opacity) > 0.01 && !e.closest('[hidden]'); };
    const gb = (q) => { const e = document.querySelector(q); return e && shown(e) ? { ...box(e), fs: parseFloat(getComputedStyle(e).fontSize) } : null; };
    const mode = document.querySelector('#journey').dataset.mode;
    const cards = ['#intro', '#panel', '#results', '#stage-caption'].map((s) => document.querySelector(s)).filter(shown).map((e) => ({ sel: e.id ? `#${e.id}` : `.${e.className.split(' ')[0]}`, ...box(e) }));
    const ctls = [...document.querySelectorAll('.stage-header > *')].filter(shown).map((e) => ({ n: e.classList.contains('brand') ? 'logo' : e.id === 'motion-toggle' ? 'motion toggle' : e.textContent.trim().slice(0, 9) || 'header control', ...box(e) }));
    const bin = document.querySelector('.sticker-bin.is-out');
    if (bin && shown(bin)) ctls.push({ n: 'sticker bin', ...box(bin) });
    const card = document.querySelector(sel);
    const sheet = sel === '#panel' ? card.querySelector('.jr-q') || card : card;
    const flow = [...sheet.querySelectorAll('*')].filter((e) => shown(e) && getComputedStyle(e).position !== 'absolute');
    const taps = innerWidth <= 760 ? [...sheet.querySelectorAll('button,a[href],summary,input,select,[role=button]')]
      .filter((e) => shown(e) && !e.disabled && e.getBoundingClientRect().top < innerHeight)
      .map((e) => { const b = box(e); const a = getComputedStyle(e, '::after'); const reach = a.position === 'absolute' && a.content !== 'none' ? parseFloat(a.height) || 0 : 0; return { n: (e.textContent || e.getAttribute('aria-label') || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 16) || e.tagName.toLowerCase(), h: Math.max(b.h, reach) }; })
      .filter((t) => t.h < 43.5) : [];
    return {
      mode, vw: innerWidth, vh: innerHeight, stage: box(document.querySelector('.jr-stage')), cards, ctls, taps,
      card: { sel, ...box(card) },
      sheet: { ...box(sheet), oy: getComputedStyle(sheet).overflowY, scrollH: sheet.scrollHeight, clientH: sheet.clientHeight, flowB: flow.length ? Math.max(...flow.map((e) => e.getBoundingClientRect().bottom)) : sheet.getBoundingClientRect().bottom },
      begin: gb('#begin'), h1: gb('#intro h1'), resume: gb('.resume-link'),
      body: { 'paragraph (.intro-foot)': gb('.intro-foot'), 'button (#begin)': gb('#begin'), 'definition link': gb('.definition-link'), 'saved-visit link': gb('.resume-link') },
      siblings: [...document.querySelectorAll('#intro > *')].filter((e) => shown(e) && !e.classList.contains('resume-link')).map(box),
    };
  };

  /* The resting account of one intro row, for FIT_DUMP=1: the size is added by the caller, then the heading's font
     size, the card's box, the box and the font size of every part of the card in the sheet's own order, and how far
     the sheet scrolls inside itself. The contexts ask for reduced motion and wait, so the rise animation has ended
     and these are resting boxes. READ is not used for this: it stops at the parts the rules name, and the dump has to
     show the kicker and the EU badge too. */
  const DUMP = (sel) => {
    const box = (e) => { const r = e.getBoundingClientRect(); return `${Math.round(r.left)},${Math.round(r.top)} to ${Math.round(r.right)},${Math.round(r.bottom)}`; };
    const fs = (e) => Math.round(parseFloat(getComputedStyle(e).fontSize) * 100) / 100;
    const name = (e) => (e.id ? `#${e.id}` : `${e.tagName.toLowerCase()}${e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(-1)[0] : ''}`);
    const card = document.querySelector(sel);
    const parts = [...card.children].filter((e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden' && parseFloat(s.opacity) > 0.01 && !e.closest('[hidden]'); })
      .map((e) => ({ n: name(e), box: box(e), fs: fs(e) }));
    return {
      card: box(card), heading: fs(card.querySelector('h1')), parts,
      over: Math.round((card.scrollHeight - card.clientHeight) * 100) / 100, scrollH: card.scrollHeight, clientH: card.clientHeight,
    };
  };

  const rules = (row, m) => {
    fChecks += 7;
    const { card, sheet, cards, ctls, stage, mode } = m;
    // 1 — no card under a header control, and no card over another.
    for (const c of cards) for (const k of ctls) {
      const needs = k.b + GAP;
      if (Math.min(c.r, k.r) - Math.max(c.l, k.l) > 1 && c.t < needs - 0.5) say(row, 'R1', `${c.sel} ${fmt(c)} starts at ${round(c.t)}: ${k.n} ${fmt(k)} ends at ${round(k.b)} and the card owes it ${GAP}px, so its top must be at least ${round(needs)} (${c.t < k.b ? `it lies ${round(k.b - c.t)}px inside the control` : `it keeps ${round(c.t - k.b)} of the ${GAP}px`})`);
    }
    for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) {
      const a = cards[i], b = cards[j];
      const ov = Math.min(a.r, b.r) - Math.max(a.l, b.l), oh = Math.min(a.b, b.b) - Math.max(a.t, b.t);
      if (ov > 1 && oh > 1) say(row, 'R1', `${a.sel} ${fmt(a)} lies on ${b.sel} ${fmt(b)} by ${round(ov)}x${round(oh)}`);
    }
    // 2 — a card ends above the foot of the stage; results scrolls the page instead.
    if (mode !== 'results') for (const c of cards) {
      if (c.b - (stage.b - GAP) > 0.5) say(row, 'R2', `${c.sel} ${fmt(c)} ends ${round(c.b - (stage.b - GAP))}px past the line the stage leaves it (${fmt(stage)} allows a card down to ${round(stage.b - GAP)})`);
    }
    // 3 — everything in the card can be reached: the card inside the stage, its content inside the card or scrolling.
    if (card.l < stage.l - 0.5 || card.r > stage.r + 0.5) say(row, 'R3', `${card.sel} ${fmt(card)} is sideways outside the stage ${fmt(stage)}`);
    if (mode !== 'results' && (card.t < stage.t - 0.5 || card.b > stage.b + 0.5)) say(row, 'R3', `${card.sel} ${fmt(card)} is cut by the stage ${fmt(stage)}, which does not scroll here`);
    const scrolls = /auto|scroll/.test(sheet.oy);
    if (mode !== 'results' && !scrolls && sheet.flowB > sheet.b + 1) say(row, 'R3', `${card.sel} content reaches ${round(sheet.flowB)} but the card ends at ${round(sheet.b)} with overflow-y ${sheet.oy}: the tail is past the card and cannot be reached`);
    if (sheet.oy === 'hidden' && sheet.scrollH > sheet.clientH + 1) say(row, 'R3', `${card.sel} clips ${sheet.scrollH - sheet.clientH}px behind overflow-y:hidden`);
    // 4 — the intro's first action in view, its heading whole above it.
    if (mode === 'intro') {
      const bg = m.begin;
      if (!bg) say(row, 'R4', 'no #begin on screen');
      else {
        if (bg.t < -0.5 || bg.b > m.vh + 0.5 || bg.l < -0.5 || bg.r > m.vw + 0.5) say(row, 'R4', `#begin ${fmt(bg)} is not wholly inside the ${m.vw}x${m.vh} window [card ${fmt(card)}]`);
        const h = m.h1;
        if (h && (h.t < card.t - 0.5 || h.b > Math.min(card.b, m.vh) + 0.5 || h.b > bg.t + 0.5)) say(row, 'R4', `the heading ${fmt(h)} is not whole above #begin ${fmt(bg)} [card ${fmt(card)}, window ${m.vw}x${m.vh}]`);
      }
    }
    // 5 — the saved-visit link whole, inside the stage, over nothing.
    const link = m.resume;
    if (link) {
      if (link.t < stage.t - 0.5 || link.b > Math.min(stage.b, m.vh) + 0.5 || link.l < -0.5 || link.r > m.vw + 0.5) say(row, 'R5', `saved-visit link ${fmt(link)} is not whole inside the stage ${fmt(stage)} / window ${m.vw}x${m.vh}`);
      const cap = cards.find((c) => c.sel === '#stage-caption');
      if (cap && share(link, cap)) say(row, 'R5', `saved-visit link ${fmt(link)} lies on the caption ${fmt(cap)}`);
      for (const k of m.siblings) if (share(link, k)) say(row, 'R5', `saved-visit link ${fmt(link)} lies on the card content ${fmt(k)}`);
    }
    // 6 — the floors the shrinking may not cross.
    if (mode === 'intro') {
      if (m.h1 && m.h1.fs < MIN_H1 - 0.01) say(row, 'R6', `intro heading ${round(m.h1.fs * 10) / 10}px, the floor is ${MIN_H1}px`);
      for (const [name, e] of Object.entries(m.body)) if (e && e.fs < MIN_BODY - 0.01) say(row, 'R6', `intro ${name} ${round(e.fs * 10) / 10}px, the floor for body text is ${MIN_BODY}px`);
      if (m.vw >= 1440 && m.vh >= 900 && m.h1) {
        const today = Math.min(74, Math.max(40, m.vw * 0.046));
        if (Math.abs(m.h1.fs - today) > 0.5) say(row, 'R6', `intro heading ${round(m.h1.fs * 10) / 10}px at ${m.vw}x${m.vh}, which must keep today's ${round(today * 10) / 10}px`);
      }
    }
    if (m.taps.length) say(row, 'R6', `tap targets under 44px at phone width: ${m.taps.map((t) => `${t.n} ${round(t.h)}px`).join('; ')}`);
    // 7 — the saved-visit sheet never scrolls more inside itself than the first visit's sheet does at the same size.
    // The two intro rows are the only ones that can say this: the first visit's number is measured first and kept, and
    // the saved visit's is compared with it at the same size, to half a pixel.
    if (mode === 'intro') {
      const at = row.lastIndexOf(' ');
      const size = row.slice(0, at);
      const name = row.slice(at + 1);
      const over = Math.round((sheet.scrollH - sheet.clientH) * 100) / 100;
      if (name === 'intro') introScroll.set(size, over);
      else if (name === 'intro+saved') {
        const base = introScroll.get(size);
        const parts = [`the card ${m.card.sel} ${fmt(m.card)}`, `its sheet ${fmt(m.sheet)}`]
          .concat(Object.entries({ heading: m.h1, ...m.body }).map(([n, e]) => (e ? `${n} ${fmt(e)} at ${round(e.fs * 10) / 10}px` : null)))
          .concat(m.siblings.map((b) => `another part ${fmt(b)}`))
          .filter(Boolean).join('; ');
        if (base === undefined) say(row, 'R7', `no first-visit intro measured at ${size} to compare with`);
        else if (over > base + 0.5) say(row, 'R7', `${size}: the saved-visit sheet scrolls ${over}px inside itself (${sheet.scrollH} of ${sheet.clientH}) where the first visit's scrolls ${base}px; ${parts}`);
      }
    }
  };

  const SCREENS = [
    ['intro', '#intro', async (pg) => { await pg.goto(`${fbase}/?review=1`); await pg.waitForSelector('#begin'); }],
    ['intro+saved', '#intro', async (pg) => { await pg.goto(`${fbase}/?review=1`); await pg.evaluate((v) => localStorage.setItem('craftit.journey.v1', v), savedIds); await pg.goto(`${fbase}/?review=1`); await pg.waitForSelector('.resume-link'); }],
    ['seat', '#panel', async (pg) => { await pg.evaluate(() => window.craftitReview.show('seat')); await pg.waitForSelector('.jr-q .seat-col'); }],
    ['q:first', '#panel', async (pg) => { await pg.evaluate(() => window.craftitReview.show('scope')); await pg.waitForSelector('.jr-q .jr-opt'); }],
    [`q:longest ${longId}`, '#panel', async (pg) => { await pg.evaluate((id) => window.craftitReview.show(id), longId); await pg.waitForSelector('.jr-q .jr-opt'); }],
    ['results', '#results', async (pg) => { await pg.goto(`${fbase}/`); await pg.evaluate((v) => localStorage.setItem('craftit.journey.v1', v), savedIds); await pg.reload(); await pg.click('.resume-link'); await pg.waitForSelector('#au-survey'); }],
  ];

  for (const [fw, fh] of FIT_SIZES) {
    const size = `${fw}x${fh}`;
    const ctx = await browser.newContext({ viewport: { width: fw, height: fh }, isMobile: fw <= 760, hasTouch: fw <= 760, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const pg = await ctx.newPage();
    const perr = [];
    pg.on('pageerror', (e) => perr.push(String(e)));
    for (const [name, sel, go] of SCREENS) {
      await go(pg);
      await pg.evaluate(() => document.fonts.ready);
      await pg.waitForTimeout(700);
      await pg.evaluate(() => window.scrollTo(0, 0));
      const m = await pg.evaluate(READ, sel);
      const row = `${size} ${name}`;
      rules(row, m);
      if (process.env.FIT_DUMP && (name === 'intro' || name === 'intro+saved')) {
        const d = await pg.evaluate(DUMP, sel);
        dump.push(`${size} ${name}: heading ${d.heading}px, the card ${d.card}, scrolls inside itself by ${d.over}px (${d.scrollH} of ${d.clientH}); ${d.parts.map((p) => `${p.n} ${p.box} ${p.fs}px`).join('; ')}`);
      }
      if (name === 'intro' && ['1440x790', '320x568', '844x390'].includes(size)) await pg.screenshot({ path: resolve('work/review-shots', `fit-intro-${size}.png`) });
    }
    if (perr.length) say(size, 'ERR', `page errors: ${perr.join(' | ')}`);
    await ctx.close();
  }
  for (const line of bad) console.log(line);
  for (const line of dump) console.log(line);
  console.log(`FIT RULES ${fFails ? 'FAIL' : 'PASS'}: ${fChecks} rule checks over ${FIT_SIZES.length} sizes x ${SCREENS.length} screens (rules 1 to 7: card under a header control, card past the stage foot, unreachable content, Begin and the heading, the saved-visit link, the 26px heading / 13px body / 44px tap floors and today's intro at 1440x900 and up, the saved-visit sheet no further scrolled inside itself than the first visit's at the same size); ${fFails} finding${fFails === 1 ? '' : 's'}`);
  failures += fFails;
}finally{await browser.close();server.close();}
process.exitCode=failures?1:0;
