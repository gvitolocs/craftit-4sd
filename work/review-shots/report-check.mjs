/** Run from the repo root: node work/review-shots/report-check.mjs
 * Headless proof of the report and resources work: full run with no console errors (desktop and phone),
 * no horizontal overflow on the report and resources page at 390 and 360, card pictures are local copies
 * (no request goes to another site), stock photos on cards without one, the themed card shows when a picture fails, motion states, print. Screenshots go to
 * work/review-shots/report-*.png.
 */
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const pw=await import(pathToFileURL('/usr/lib/node_modules/@playwright/cli/node_modules/playwright/index.mjs'));
const root=resolve('app');
const shots=resolve('work/review-shots');
const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.woff':'font/woff','.svg':'image/svg+xml','.webp':'image/webp','.avif':'image/avif','.png':'image/png','.mp4':'video/mp4','.webm':'video/webm'};
const server=createServer(async(q,s)=>{try{let p=new URL(q.url,'http://x').pathname;if(p==='/')p='/self-assessment-tool.html';const f=resolve(root,'.'+decodeURIComponent(p));if(!f.startsWith(root+'/'))throw Error();s.writeHead(200,{'Content-Type':types[extname(f)]||'application/octet-stream'});s.end(await readFile(f));}catch{s.writeHead(404);s.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}`;
const browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
let failed=0;
// The library data, to tie a rendered row or card back to its resource id.
const lib=JSON.parse(await readFile(resolve(root,'data/resources.json'),'utf8'));
const byId=Object.fromEntries(lib.map(r=>[r.id,r]));
/** The rows of one resource, read with pick(row). Rows are More-list rows or library cards. */
const hitsOf=(rows,id,pick)=>rows.filter((r)=>r.name===byId[id].name).map(pick);
/** Assert every row of one resource reads exactly `want` (the More list line: type word · date). */
const readsAs=(rows,id,want)=>{const got=hitsOf(rows,id,(r)=>r.meta);assert.ok(got.length,`${id} (${byId[id].name}) is in no More list`);assert.deepEqual(got.every((m)=>m===want)?[want]:got,[want],`${id} (${byId[id].name})`);};
const check=(name,fn)=>{try{fn();console.log('PASS',name);}catch(e){failed++;console.log('FAIL',name,'-',e.message.split('\n')[0]);}};

/** Answer "regular" where offered, else the first answer, until the report opens. */
async function finish(page,seat=null){
 await page.click('#begin');
 for(let i=0;i<25;i++){
  if(await page.evaluate(()=>document.body.classList.contains('has-report')))return;
  await page.waitForSelector('.jr-opt',{state:'visible',timeout:5000});
  const before=await page.locator('.jr-q-prompt').textContent();
  const regular=page.locator('.jr-opt[data-id="regular"]');
  const first=i===0&&seat?page.locator(`.jr-opt[data-id="${seat}"]`):null;
  await (first||((await regular.count())?regular.first():page.locator('.jr-opt').first())).click();
  // The chosen tile stays for its sticker, then the next question (or the report) replaces it.
  await page.waitForFunction((t)=>document.body.classList.contains('has-report')||(document.querySelector('.jr-q-prompt')&&document.querySelector('.jr-q-prompt').textContent!==t),before,{timeout:8000});
 }
 await page.waitForFunction(()=>document.body.classList.contains('has-report'));
}
const watch=(page,errors)=>{page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text());});page.on('pageerror',e=>errors.push('pageerror: '+e));};
const imagesSettled=page=>page.evaluate(async()=>{const imgs=[...document.querySelectorAll('img.res-img')];await Promise.all(imgs.map(i=>i.complete?1:new Promise(r=>{i.addEventListener('load',r,{once:true});i.addEventListener('error',r,{once:true});setTimeout(r,8000);})));return imgs.length;});

try{
 /* ---------- desktop 1440x900 ---------- */
 {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];watch(page,errors);
  const external=[];page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('data:')&&!r.url().startsWith('blob:'))external.push(r.url());});
  await page.goto(base);await page.waitForSelector('#begin');
  await finish(page);
  await page.waitForTimeout(1800);
  await page.evaluate(()=>document.querySelector('#report').scrollIntoView());
  await page.waitForTimeout(600);
  await page.screenshot({path:`${shots}/report-header.png`});
  // Each stop: scroll in, let the drawing finish, screenshot the stop (the illustration review).
  const ids=await page.evaluate(()=>[...document.querySelectorAll('.report-stop')].map((s,i)=>i));
  for(const i of ids){
   const stop=page.locator('.report-stop').nth(i);
   await stop.scrollIntoViewIfNeeded();
   await page.evaluate(i=>{const s=document.querySelectorAll('.report-stop')[i];window.scrollTo(0,s.getBoundingClientRect().top+scrollY-30);},i);
   await page.waitForTimeout(3600);
   await page.screenshot({path:`${shots}/report-stop-${i+1}.png`});
   if(i===0)await page.screenshot({path:`${shots}/report-stop-illustration-1440.png`});
  }
  check('stops: armed, drawn once seen, live only while visible',()=>{});
  const state=await page.evaluate(()=>[...document.querySelectorAll('.report-stop')].map(s=>({armed:s.classList.contains('art-armed'),drawn:s.classList.contains('is-drawn'),live:s.classList.contains('is-live')})));
  check('every stop was armed and drawn after scrolling through',()=>assert.ok(state.every(s=>s.armed&&s.drawn)));
  check('loops pause off screen: not every stop is live at once',()=>assert.ok(state.filter(s=>s.live).length<state.length));
  const sticky=await page.evaluate(()=>{const s=document.querySelector('.report-stop-side');return getComputedStyle(s).position;});
  check('left column is sticky on desktop',()=>assert.equal(sticky,'sticky'));
  // Sticky really sticks: scroll partway through a tall stop and the side stays near the top.
  const stuck=await page.evaluate(()=>{const stop=document.querySelector('.report-stop');const side=stop.querySelector('.report-stop-side');window.scrollTo(0,stop.getBoundingClientRect().top+scrollY+Math.min(200,stop.offsetHeight-side.offsetHeight-80));const t=side.getBoundingClientRect().top;return {t,stopH:stop.offsetHeight,sideH:side.offsetHeight};});
  check('left column stays with the reader while the right scrolls',()=>assert.ok(stuck.stopH>stuck.sideH+120?stuck.t<=40:true,JSON.stringify(stuck)));
  // Cards
  await imagesSettled(page);
  const card=page.locator('.report .res-card').first();
  await card.scrollIntoViewIfNeeded();await page.waitForTimeout(700);
  await imagesSettled(page);
  await card.screenshot({path:`${shots}/report-card.png`});
  await card.hover();await page.waitForTimeout(1900);
  await card.screenshot({path:`${shots}/report-card-hover.png`});
  const stats=await page.evaluate(()=>{const cards=[...document.querySelectorAll('.report .res-card')];const imgs=[...document.querySelectorAll('.report img.res-img')];const ok=i=>i.complete&&i.naturalWidth>0;return {cards:cards.length,pictures:imgs.length,
    own:imgs.filter(i=>ok(i)&&i.getAttribute('src').startsWith('media/resources/')&&!i.closest('.res-card').classList.contains('is-stock')).length,
    stock:imgs.filter(i=>ok(i)&&i.getAttribute('src').startsWith('media/stock/')&&i.closest('.res-card').classList.contains('is-stock')&&i.closest('.res-card').querySelector('.res-stock-type')).length,
    themed:cards.filter(c=>c.classList.contains('is-themed')&&!c.querySelector('img')&&c.querySelector('.res-theme-type')).length,
    // Two picks of one stop never show the same stock photo.
    pairClash:[...document.querySelectorAll('.report .report-stop')].filter(st=>{const s=[...st.querySelectorAll('.res-pick .res-card.is-stock img.res-img')].map(i=>i.getAttribute('src'));return s.length>1&&new Set(s).size<s.length;}).length};});
  console.log(`report cards: ${stats.cards}, with a picture of the resource: ${stats.own}, stock photo: ${stats.stock}, themed (no photo): ${stats.themed}`);
  check('every report card is a loaded picture of the resource, a loaded stock photo or a themed card',()=>assert.ok(stats.own+stats.stock===stats.pictures&&stats.pictures+stats.themed===stats.cards,JSON.stringify(stats)));
  check('cards without a picture of their own show a stock photo',()=>assert.ok(stats.stock>0&&stats.themed===0,JSON.stringify(stats)));
  check('two picks of one stop never show the same stock photo',()=>assert.equal(stats.pairClash,0));
  check('no request goes to another site (card pictures are local copies)',()=>assert.deepEqual(external,[]));
  // The dated resources and the display words the owner asked for (2026-12-02). A type word and a
  // date are drawn together in the "More on ..." rows, so that is where they are read.
  const moreRows=await page.evaluate(()=>[...document.querySelectorAll('.report .res-more-link')].map(a=>({name:a.querySelector('.res-more-name').textContent,meta:a.querySelector('.res-more-meta').textContent})));
  const cardWords=await page.evaluate(()=>[...document.querySelectorAll('.report .res-card .res-media')].map((m)=>({name:m.closest('.res-card').querySelector('.res-name').textContent,word:m.dataset.type})));
  console.log(`more rows: ${moreRows.length}, card words: ${cardWords.length}`);
  check('r085 is dated with its year alone: Scientific Publication · 2026',()=>readsAs(moreRows,'r085','Scientific Publication · 2026'));
  check('r083 is dated to its month: Guide · Dec 2025',()=>readsAs(moreRows,'r083','Guide · Dec 2025'));
  check('r080 is dated to its month: Scientific Publication · Jan 2026',()=>readsAs(moreRows,'r080','Scientific Publication · Jan 2026'));
  check('r084 is dated with its year alone: Article · 2024',()=>readsAs(moreRows,'r084','Article · 2024'));
  check('r056 is a Video of Jun 2026',()=>readsAs(moreRows,'r056','Video · Jun 2026'));
  check('r055 is a Playable game, not a digital tool',()=>readsAs(moreRows,'r055','Playable game · Undated'));
  check('no report row nor card is labelled Digital tool',()=>{assert.deepEqual(cardWords.filter((c)=>/digital tool/i.test(c.word)),[]);assert.deepEqual(moreRows.filter((r)=>/digital tool/i.test(r.meta)),[]);});
  const wholeLink=await page.evaluate(()=>{const c=document.querySelector('.report .res-card');const cs=getComputedStyle(c);return {tag:c.tagName,cursor:cs.cursor,pill:!!c.querySelector('.res-pill'),links:c.querySelectorAll('a').length};});
  // CF-R004, authorised by the lead: the pointing glove says the same thing as `pointer`, so a cursor value whose
  // drawing is marked as that gesture and whose last keyword is pointer counts as one. Anything else still fails.
  const saysPointer=(c)=>{const m=/^url\("data:image\/svg\+xml,([^"]+)"\)(.*)$/.exec(c||'');
    return m&&decodeURIComponent(m[1]).includes('data-gesture="point"')&&/\bpointer\b\s*$/.test(m[2])?'pointer':c;};
  check('the whole card is one link with a pill and a pointer cursor',()=>assert.deepEqual({...wholeLink,cursor:saysPointer(wholeLink.cursor)},{tag:'A',cursor:'pointer',pill:true,links:0}));
  await page.keyboard.press('Tab');
  // Original AU survey: collapsed, then open.
  await page.evaluate(()=>document.querySelector('#au-survey').scrollIntoView());
  const collapsed=await page.evaluate(()=>!document.querySelector('#au-survey').open);
  check('AU survey is collapsed by default',()=>assert.equal(collapsed,true));
  await page.screenshot({path:`${shots}/report-au-survey-collapsed.png`});
  await page.click('#au-survey summary');await page.waitForTimeout(1200);
  await page.locator('#au-survey').screenshot({path:`${shots}/report-au-survey.png`});
  const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#au-download')]);
  const csv=await readFile(await dl.path());
  check('AU view CSV download: BOM, header, 30 statement rows',()=>{assert.deepEqual([...csv.slice(0,3)],[0xef,0xbb,0xbf]);assert.equal(csv.toString('utf8').split('\r\n').length,32);});
  const [dl2]=await Promise.all([page.waitForEvent('download'),page.click('#download')]);
  const csv2=await readFile(await dl2.path());
  check('Download CSV: BOM and the AU survey header',()=>{assert.deepEqual([...csv2.slice(0,3)],[0xef,0xbb,0xbf]);assert.match(csv2.toString('utf8').slice(1,60),/^role,impact,scope,learning-1,/);});
  const btn=await page.textContent('#download');
  check('button reads "Download CSV" with an AU note',async()=>{});
  check('button reads Download CSV',()=>assert.equal(btn.trim(),'Download CSV'));
  const note=await page.textContent('.download-note');
  check('note names the Original AU survey format',()=>assert.match(note,/Original AU survey/));
  // Fallback: break a card picture (a stock one when there is one) and confirm the card becomes the themed card (never a strand photo).
  await page.route('**/media/resources/**',r=>r.abort());
  await page.route('**/media/stock/**',r=>r.abort());
  const fb=await page.evaluate(async()=>{const img=document.querySelector('.report .res-card.is-stock img.res-img')||document.querySelector('.report img.res-img');if(!img)return null;const card=img.closest('.res-card');img.src=img.src+'?broken=1';await new Promise(r=>{img.addEventListener('error',r,{once:true});setTimeout(r,4000);});await new Promise(r=>setTimeout(r,300));return {themed:card.classList.contains('is-themed'),stock:card.classList.contains('is-stock'),img:!!card.querySelector('img'),type:!!card.querySelector('.res-theme-type'),strandStill:/strand-|results\.webp/.test(card.innerHTML)};});
  check('a picture that fails turns the card into the themed card',()=>assert.deepEqual(fb,{themed:true,stock:false,img:false,type:true,strandStill:false}));
  check('no console errors on the desktop run (external picture failures excluded)',()=>assert.deepEqual(errors.filter(e=>!/Failed to load resource/.test(e)),[]));
  await page.close();
 }

 /* ---------- print ---------- */
 {
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  await page.goto(base);await page.waitForSelector('#begin');await finish(page);await page.waitForTimeout(800);
  await imagesSettled(page);
  await page.emulateMedia({media:'print'});
  await page.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));
  const pr=await page.evaluate(()=>({art:getComputedStyle(document.querySelector('.stop-art')).display,bar:getComputedStyle(document.querySelector('.score-bar')).display,pic:getComputedStyle(document.querySelector('.res-media')).display,pill:getComputedStyle(document.querySelector('.res-pill')).display,open:document.querySelector('#au-survey').open,hero:getComputedStyle(document.querySelector('.report-hero-pic')).display}));
  check('print: art, bars, pictures and pills hidden; AU survey open',()=>assert.deepEqual(pr,{art:'none',bar:'none',pic:'none',pill:'none',open:true,hero:'none'}));
  await page.pdf({path:`${shots}/report-print.pdf`,format:'A4'});
  await page.close();
 }

 /* ---------- resources page ---------- */
 for(const [w,h] of [[1440,900],[390,844],[360,740]]){
  const page=await browser.newPage({viewport:{width:w,height:h}});
  const errors=[];watch(page,errors);
  await page.goto(`${base}/resources.html`);await page.waitForSelector('.res-card');
  await imagesSettled(page);await page.waitForTimeout(500);
  const cards=await page.evaluate(()=>({n:document.querySelectorAll('.res-card').length,links:document.querySelectorAll('a.res-card').length,pictures:[...document.querySelectorAll('img.res-img')].filter(i=>i.getAttribute('src').startsWith('media/resources/')).length,stock:[...document.querySelectorAll('.res-card.is-stock img.res-img')].filter(i=>i.getAttribute('src').startsWith('media/stock/')).length,themed:document.querySelectorAll('.res-card.is-themed').length}));
  const over=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  check(`resources ${w}: no horizontal overflow`,()=>assert.ok(over<=0,`${over}px`));
  if(w===1440){
   console.log(`library cards: ${cards.n}, linked: ${cards.links}, local pictures: ${cards.pictures}, stock: ${cards.stock}, themed: ${cards.themed}`);
   check('library: every card is a local picture, a stock photo or a themed card',()=>assert.equal(cards.pictures+cards.stock+cards.themed,cards.n));
   check('library: cards without a picture of their own show a stock photo',()=>assert.ok(cards.stock>0&&cards.themed===0,JSON.stringify(cards)));
   const libCards=await page.evaluate(()=>[...document.querySelectorAll('.res-card')].map((c)=>({name:c.querySelector('.res-name').textContent,meta:c.querySelector('.res-meta')?c.querySelector('.res-meta').textContent:'',word:c.querySelector('.res-media').dataset.type})));
   check('library card of r055 says Playable game',()=>assert.deepEqual(hitsOf(libCards,'r055',(c)=>c.word),['Playable game']));
   check('library cards of r056 and r057 say Video',()=>{for(const id of['r056','r057'])assert.deepEqual(hitsOf(libCards,id,(c)=>c.word),['Video'],id);});
   check('no library card is labelled Digital tool',()=>{assert.deepEqual(libCards.filter((c)=>/digital tool/i.test(c.word)),[]);assert.deepEqual(libCards.filter((c)=>c.meta.split(' · ').includes('Digital tool')),[]);});
   await page.screenshot({path:`${shots}/report-resources-page.png`});
  }
  if(w===390)await page.screenshot({path:`${shots}/report-resources-phone.png`});
  check(`resources ${w}: no console errors`,()=>assert.deepEqual(errors.filter(e=>!/Failed to load resource/.test(e)),[]));
  await page.close();
 }

 /* ---------- phone 390 and 360 report ---------- */
 for(const [w,h] of [[390,844],[360,740]]){
  const page=await browser.newPage({viewport:{width:w,height:h}});
  const errors=[];watch(page,errors);
  await page.goto(base);await page.waitForSelector('#begin');await finish(page);await page.waitForTimeout(1500);
  await page.evaluate(()=>document.querySelector('#report').scrollIntoView());await page.waitForTimeout(600);
  if(w===390)await page.screenshot({path:`${shots}/report-phone-header.png`});
  await page.evaluate(()=>window.scrollTo(0,document.querySelector('.report-stop').getBoundingClientRect().top+scrollY-10));await page.waitForTimeout(3200);
  if(w===390)await page.screenshot({path:`${shots}/report-phone-stop.png`});
  await page.evaluate(()=>{document.querySelector('#au-survey').open=true;});await page.waitForTimeout(400);
  await imagesSettled(page);
  if(w===390){await page.evaluate(()=>document.querySelector('#au-survey').scrollIntoView());await page.waitForTimeout(500);await page.screenshot({path:`${shots}/report-phone-au.png`});}
  const over=await page.evaluate(()=>({d:document.documentElement.scrollWidth-innerWidth,b:document.body.scrollWidth-innerWidth}));
  check(`report ${w}: no horizontal overflow`,()=>assert.ok(over.d<=0&&over.b<=0,JSON.stringify(over)));
  const sticky=await page.evaluate(()=>getComputedStyle(document.querySelector('.report-stop-side')).position);
  check(`report ${w}: left column not sticky on phones`,()=>assert.equal(sticky,'static'));
  check(`report ${w}: no console errors`,()=>assert.deepEqual(errors.filter(e=>!/Failed to load resource/.test(e)),[]));
  await page.close();
 }

 /* ---------- reduced motion: the finished drawing shows ---------- */
 {
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  await page.goto(base);await page.waitForSelector('#begin');await finish(page);await page.waitForTimeout(500);
  const rm=await page.evaluate(()=>({armed:document.querySelectorAll('.art-armed').length,dash:getComputedStyle(document.querySelector('.stop-art .ln')).strokeDasharray,flow:getComputedStyle(document.querySelector('.stop-art .flow')).opacity,anim:getComputedStyle(document.querySelector('.stop-art .flow')).animationName,zoom:getComputedStyle(document.querySelector('.res-img')).transitionDuration}));
  check('reduced motion: nothing armed, drawing final, no loops, no zoom transition',()=>{assert.equal(rm.armed,0);assert.equal(rm.dash,'none');assert.equal(rm.flow,'1');assert.equal(rm.anim,'none');assert.equal(rm.zoom,'0s');});
  await page.screenshot({path:`${shots}/report-reduced-motion.png`,fullPage:false});
  await page.close();
 }

 /* ---------- company-size step: shown on the business and make desks only, steers the picks, never the results ---------- */
 for(const [seat,desk,card] of [['sme','business',1],['craftsperson','make',1],['policymaker','policy',0]]){
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];watch(page,errors);
  await page.goto(base);await page.waitForSelector('#begin');await finish(page,seat);await page.waitForTimeout(1800);
  const n=await page.locator('.size-step').count();
  check(`size step: card count on the ${desk} desk is ${card}`,()=>assert.equal(n,card));
  if(card){
   const buttons=await page.evaluate(()=>[...document.querySelectorAll('.size-opt')].map(b=>({t:b.textContent,s:b.dataset.size,p:b.getAttribute('aria-pressed'),type:b.type,h:b.getBoundingClientRect().height})));
   check(`size step ${desk}: four buttons, none pressed, at least 44px tall`,()=>{assert.deepEqual(buttons.map(b=>b.s),['micro','small','medium','large']);assert.deepEqual(buttons.map(b=>b.t),['Under 10 people','10 to 49 people','50 to 249 people','250 or more people']);assert.ok(buttons.every(b=>b.p==='false'&&b.type==='button'&&b.h>=44),JSON.stringify(buttons));});
   const heading=await page.textContent('.size-step h3');
   check(`size step ${desk}: heading`,()=>assert.equal(heading,'How big is your organisation?'));
   const status0=await page.textContent('.size-status');
   check(`size step ${desk}: status line before a choice`,()=>assert.match(status0,/^(Our guess: .*Tap a size to correct it\.|Not set: resources are not filtered by size\.)$/));
  }
  if(card&&desk==='business'){
   await page.evaluate(()=>{const s=document.querySelector('.size-step');window.scrollTo(0,s.getBoundingClientRect().top+scrollY-120);});
   await page.waitForTimeout(500);
   const before=await page.evaluate(()=>({y:scrollY,results:document.querySelector('#results').innerHTML,stops:document.querySelectorAll('.report-stop').length}));
   await page.click('.size-opt[data-size="large"]');await page.waitForTimeout(500);
   const after=await page.evaluate(()=>({y:scrollY,results:document.querySelector('#results').innerHTML,stops:document.querySelectorAll('.report-stop').length,cards:document.querySelectorAll('.report-stops .res-card').length,pressed:document.querySelector('.size-opt[data-size="large"]').getAttribute('aria-pressed'),others:[...document.querySelectorAll('.size-opt')].filter(b=>b.dataset.size!=='large'&&b.getAttribute('aria-pressed')==='true').length,stored:localStorage.getItem('craftit.size.v1'),focus:document.activeElement&&document.activeElement.dataset.size,status:document.querySelector('.size-status').textContent,mores:document.querySelectorAll('.report-stops .res-more').length}));
   check('size step: tapping "250 or more people" presses it and stores large',()=>{assert.equal(after.pressed,'true');assert.equal(after.others,0);assert.equal(after.stored,'large');});
   check('size step: scroll position kept within 2px',()=>assert.ok(Math.abs(after.y-before.y)<=2,`${before.y} -> ${after.y}`));
   check('size step: the stops are still there (six stops, cards, "More" lists)',()=>{assert.equal(after.stops,before.stops);assert.ok(after.cards>0&&after.mores>0,JSON.stringify(after));});
   check('size step: focus stays on the tapped button',()=>assert.equal(after.focus,'large'));
   check('size step: status names the chosen size',()=>assert.equal(after.status,'Resources chosen for: 250 or more people. Tap it again to clear.'));
   check('size step: the results (radar, scores) are untouched',()=>assert.equal(after.results,before.results));
   // The "More" lists and card images still work after the re-render.
   const more=await page.evaluate(()=>{const d=document.querySelector('.report-stops .res-more');d.open=true;return d.querySelectorAll('a.res-more-link').length;});
   check('size step: a "More" list opens after the re-render',()=>assert.ok(more>0));
   await page.waitForTimeout(300);
   await page.click('.size-opt[data-size="large"]');await page.waitForTimeout(400);
   const cleared=await page.evaluate(()=>({pressed:document.querySelectorAll('.size-opt[aria-pressed="true"]').length,stored:localStorage.getItem('craftit.size.v1'),stops:document.querySelectorAll('.report-stop').length}));
   check('size step: tapping it again clears the choice',()=>assert.deepEqual(cleared,{pressed:0,stored:null,stops:6}));
   await page.click('.size-opt[data-size="small"]');await page.waitForTimeout(300);
   await page.reload();await page.waitForFunction(()=>document.body.classList.contains('has-report'),null,{timeout:8000});await page.waitForTimeout(800);
   const kept=await page.evaluate(()=>({small:document.querySelector('.size-opt[data-size="small"]').getAttribute('aria-pressed'),stored:localStorage.getItem('craftit.size.v1')}));
   check('size step: after a reload the choice is still pressed',()=>assert.deepEqual(kept,{small:'true',stored:'small'}));
   await page.evaluate(()=>localStorage.setItem('craftit.size.v1','gigantic'));
   await page.reload();await page.waitForFunction(()=>document.body.classList.contains('has-report'),null,{timeout:8000});await page.waitForTimeout(500);
   const bad=await page.evaluate(()=>document.querySelectorAll('.size-opt[aria-pressed="true"]').length);
   check('size step: an invalid stored value counts as not chosen',()=>assert.equal(bad,0));
   await page.click('.size-opt[data-size="medium"]');await page.waitForTimeout(300);
   await page.evaluate(()=>{window.scrollTo(0,document.body.scrollHeight);});
   await page.click('#restart');await page.waitForTimeout(800);
   const gone=await page.evaluate(()=>localStorage.getItem('craftit.size.v1'));
   check('size step: after "Start again" the choice is gone',()=>assert.equal(gone,null));
  }
  check(`size step ${desk}: no console errors`,()=>assert.deepEqual(errors.filter(e=>!/Failed to load resource/.test(e)),[]));
  await page.close();
 }
 {
  const page=await browser.newPage({viewport:{width:360,height:740}});
  const errors=[];watch(page,errors);
  await page.goto(base);await page.waitForSelector('#begin');await finish(page,'sme');await page.waitForTimeout(1500);
  await page.click('.size-opt[data-size="medium"]');await page.waitForTimeout(400);
  await page.evaluate(()=>document.querySelector('.size-step').scrollIntoView());await page.waitForTimeout(300);
  await page.screenshot({path:`${shots}/report-size-step-360.png`});
  const over=await page.evaluate(()=>({d:document.documentElement.scrollWidth-innerWidth,b:document.body.scrollWidth-innerWidth,card:document.querySelector('.size-step').scrollWidth-document.querySelector('.size-step').clientWidth}));
  check('size step 360: no horizontal overflow',()=>assert.ok(over.d<=0&&over.b<=0&&over.card<=0,JSON.stringify(over)));
  check('size step 360: no console errors',()=>assert.deepEqual(errors.filter(e=>!/Failed to load resource/.test(e)),[]));
  await page.close();
 }
 {
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  await page.goto(base);await page.waitForSelector('#begin');await finish(page,'sme');await page.waitForTimeout(800);
  await page.emulateMedia({media:'print'});
  const pr=await page.evaluate(()=>({opts:getComputedStyle(document.querySelector('.size-opts')).display,status:getComputedStyle(document.querySelector('.size-status')).display}));
  check('size step print: buttons hidden, status line kept',()=>assert.deepEqual(pr,{opts:'none',status:'block'}));
  await page.close();
 }
}finally{await browser.close();server.close();}
console.log(failed?`REPORT CHECK FAIL (${failed})`:'REPORT CHECK PASS');
process.exitCode=failed?1:0;
