/** Run from the repo root: node work/review-shots/hands-check.mjs
 * The one glove in five gestures, on every page (CF-C003). In Chrome, reading the computed `cursor` of each
 * element the gesture table names and the gesture the drawn image carries:
 *  1. the intro waves: the page, the intro and the stage, while Begin, the definition link, the brand and the
 *     resources link point;
 *  2. the definition dialog lies open over the waving page, its close button points;
 *  3. a question pinsches: the stage and the answer tiles hold the stop's shape, while Back points and a rail
 *     stop you cannot jump to yet falls back to the open hand;
 *  4. the report is open where there is nothing to use, points at every control (a card that is a link, the AU
 *     survey summary, Print, Start again, Download CSV, a size button) and thumbs up the share button, which
 *     falls back to the open hand while it is disabled;
 *  5. the library: open page, pointing chips, selects, labels, summary and linked cards, an unlinked card back
 *     to the open hand, and the text cursor in the search box;
 *  6. the privacy note and the responses page, which have nothing to use, are open all over;
 *  7. the wave greets in bursts while the intro is shown — six swaps, the upright hand, the next burst, read off the
 *     gaps between four of them — writes nothing while the page is out of sight and nothing once the intro is gone,
 *     and greets again when the visitor or the intro comes back; reduced motion never rocks it. The exact 350 ms, the
 *     six swaps, the 2400 ms and "one chain only" are pinned by app/tests/cursors.test.mjs, on a clock it shares with
 *     nobody; this file only asks what a real page does when the machine under it is busy;
 *  8. print asks for no gesture at all;
 *  9. a touch device reports no hand cursor anywhere;
 * 10. no page errors or console errors anywhere.
 * Also writes work/review-shots/hands-sheet.png: all five gestures at real size and ×4 on light and dark,
 * with the hotspot marked, so the glove and where each gesture points can be looked at together.
 * Uses a locally installed Playwright/Chrome, never adds app dependencies.
 */
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const pw=await import(pathToFileURL('/usr/lib/node_modules/@playwright/cli/node_modules/playwright/index.mjs'));
const root=resolve('app');
const shots=resolve('work/review-shots');
const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.webp':'image/webp','.avif':'image/avif','.png':'image/png'};
const server=createServer(async(q,s)=>{try{let p=new URL(q.url,'http://x').pathname;if(p==='/')p='/self-assessment-tool.html';const f=resolve(root,'.'+decodeURIComponent(p));if(!f.startsWith(root+'/'))throw Error();s.writeHead(200,{'Content-Type':types[extname(f)]||'application/octet-stream'});s.end(await readFile(f));}catch{s.writeHead(404);s.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}`;
const browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});

let failed=0;
const errors=[];
const check=async(name,fn)=>{try{await fn();console.log('PASS',name);}catch(e){failed++;console.log('FAIL',name,'-',(e.message||String(e)).split('\n')[0]);}};
const watch=(page,tag)=>{
  page.on('pageerror',e=>errors.push(`${tag}: ${String(e)}`));
  page.on('crash',()=>errors.push(`${tag}: the page crashed`));
  page.on('console',m=>{if(m.type()==='error')errors.push(`${tag}: ${m.text()}`);});
};

/** What a `cursor` value is really asking for: the gesture the drawn image names, or the plain cursor. */
const drawn=(value)=>{
  const m=/url\("data:image\/svg\+xml,([^"]+)"\) (\d+) (\d+)/.exec(value||'');
  if(!m)return {gesture:null,x:null,y:null,as:value};
  const g=/data-gesture="([a-z]+)"/.exec(decodeURIComponent(m[1]));
  return {gesture:g?g[1]:'(unnamed)',x:+m[2],y:+m[3],as:value};
};
const cursorOf=(page,sel)=>page.$eval(sel,(el)=>getComputedStyle(el).cursor).catch(()=>null);

/** Every element the table names, in the order a reader checks them. */
async function dress(page,where,list){
  for(const [sel,want] of list){
    await check(`${where}: ${sel} is a ${want} hand`,async()=>{
      const value=await cursorOf(page,sel);
      assert.ok(value!==null,`${sel} is not on the page`);
      assert.deepEqual(drawn(value).gesture,want,`draws ${drawn(value).gesture||drawn(value).as}`);
    });
  }
}
/** A place that must keep the browser's own cursor, not a glove. */
async function plain(page,where,list){
  for(const [sel,want] of list){
    await check(`${where}: ${sel} keeps the ${want} cursor`,async()=>{
      const value=await cursorOf(page,sel);
      assert.ok(value!==null,`${sel} is not on the page`);
      assert.equal(drawn(value).gesture,null,`a glove was drawn: ${value.slice(0,40)}…`);
      assert.match(value,new RegExp(`\\b${want}\\b`),value);
    });
  }
}

/** Answer where offered, else the first answer, until the report opens. */
async function finish(page){
  await page.click('#begin');
  for(let i=0;i<25;i++){
    if(await page.evaluate(()=>document.body.classList.contains('has-report')))return;
    await page.waitForSelector('.jr-opt',{state:'visible',timeout:5000});
    const before=await page.locator('.jr-q-prompt').textContent();
    const regular=page.locator('.jr-opt[data-id="regular"]');
    await (((await regular.count())?regular.first():page.locator('.jr-opt').first())).click();
    await page.waitForFunction((t)=>document.body.classList.contains('has-report')||(document.querySelector('.jr-q-prompt')&&document.querySelector('.jr-q-prompt').textContent!==t),before,{timeout:8000});
  }
  await page.waitForFunction(()=>document.body.classList.contains('has-report'));
}
const openVisit=async(tag)=>{
  const context=await browser.newContext({viewport:{width:1280,height:900}});
  const page=await context.newPage();
  watch(page,tag);
  await page.goto(`${base}/self-assessment-tool.html`,{waitUntil:'networkidle'});
  await page.waitForSelector('#begin');
  return {context,page};
};

/**
 * The wave is a chain of timers. Reading it at a wall-clock moment loses whichever frame happens not to be on screen
 * when the read lands, so on a loaded machine the check used to miss a frame (CFCHK-01, the same lesson as drop-shot.mjs).
 * Instead the check installs the page's clock before the page exists, notes every value the wave is written with and
 * where the page clock stood when each arrived, and turns the clock until the writes come — four whole bursts, then
 * whatever a given claim needs. What it asserts is the order of the frames, which no amount of load can change, and
 * the middle of twenty-odd gaps between writes, which is the rhythm. A single gap is never a claim here: a loaded
 * renderer runs a callback some steps after its due time and delivers the next few early (350 ms became 1012 and 298
 * at load 57), and the page spends longer and longer booting (3.3 s of its own clock at load 46, 0.5 s at load 40).
 * The exact 350, 6 and 2400 are pinned in app/tests/cursors.test.mjs, where the clock belongs to the test alone.
 */
const waveLog=()=>{
  window.__wave=[];
  // The page clock the value was written on, so the check can count the wave's own time and not the load's.
  window.__beats=[];
  const push=()=>{const v=document.documentElement&&document.documentElement.style.getPropertyValue('--hand-wave');if(v){window.__wave.push(v);window.__beats.push(performance.now());}};
  new MutationObserver((ms)=>{if(ms.some((m)=>m.target===document.documentElement))push();})
    .observe(document,{attributes:true,attributeFilter:['style'],subtree:true});
};
/** The page says when it is out of sight, because the wave is asked to stop for exactly that. */
const hideKit=()=>{
  let hidden=false;
  Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
  Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>hidden?'hidden':'visible'});
  window.__outOfSight=(v)=>{hidden=v;document.dispatchEvent(new Event('visibilitychange'));};
};
/**
 * Every write to the root's style, by property name: a swap is asked to set one custom property and to touch nothing
 * else, and the only way to see that on a real page is to stand under the setter.
 */
const writeLog=()=>{
  window.__root=[];
  const proto=window.CSSStyleDeclaration.prototype;
  const real=proto.setProperty;
  proto.setProperty=function(name){
    if(document.documentElement&&this===document.documentElement.style)window.__root.push(String(name));
    return real.apply(this,arguments);
  };
};
/** Which frame of the wave a written value is: 'upright', or the angle the hand is turned by. */
const waveFrame=(value)=>{
  const svg=decodeURIComponent(value);
  assert.ok(svg.includes('data-gesture="wave"'),`the intro wrote a hand that is not the wave: ${svg.slice(0,70)}…`);
  const turn=/rotate\((-?[\d.]+) /.exec(svg);
  return turn?turn[1]:'upright';
};
/** The frames the wave was written with, in order, with nothing written twice in a row counted twice. */
const waveFrames=async(page)=>{
  const written=await page.evaluate(()=>window.__wave.slice());
  assert.ok(written.length>0,'the intro never wrote a wave at all');
  return written.map(waveFrame).filter((f,i,a)=>i===0||f!==a[i-1]);
};
/** The wave's own account of a visit, read from its log: the frame each write left, and the page-clock ms between one
 *  write and the next. The gaps are the rhythm, and they do not care when the page got round to running a callback. */
const rhythm=(log)=>({
  frames: log.map(({ f }) => waveFrame(f)).filter((f, i, a) => i === 0 || f !== a[i - 1]),
  gaps: log.slice(1).map((e, i) => Math.round(e.t - log[i].t)),
});
/** The middle of a list of gaps. A loaded machine runs a timer callback some steps after its due time and then catches
 *  up, so one gap is worth nothing on a busy box while the middle of twenty-odd is the rhythm the chain books for
 *  itself. The exact 350, 6 and 2400 are pinned where the clock belongs to the test alone: app/tests/cursors.test.mjs. */
const middle=(gaps)=>[...gaps].sort((a,b)=>a-b)[Math.floor(gaps.length/2)];
/** The frames of one burst: two pre-rendered images, the hand turned 10° either way at the wrist, swapped one after
 *  the other. ROCK_EVERY, ROCK_SWAPS and ROCK_REST from js/cursors.js, and the burst they make. */
const EVERY = 350;
const SWAPS = 6;
const REST = 2400;
const BURST = ['10', '-10', '10', '-10', '10', '-10'];
const STEP = 50; // ms of page clock per turn: fine enough to catch a swap near its due time, coarse enough to be cheap
/** A visit on the check's clock, standing on the intro with the wave's log in hand. */
const openClocked=async(tag,{reducedMotion}={})=>{
  const context=await browser.newContext({viewport:{width:1280,height:900}});
  const page=await context.newPage();
  watch(page,tag);
  if(reducedMotion)await page.emulateMedia({reducedMotion});
  await page.clock.install();
  await page.addInitScript(waveLog);
  await page.addInitScript(hideKit);
  await page.addInitScript(writeLog);
  await page.goto(`${base}/self-assessment-tool.html`,{waitUntil:'commit'});
  await page.waitForSelector('#begin');
  /** Where the page clock stood for each value the wave was written with. */
  const log = () => page.evaluate(() => window.__beats.map((t, i) => ({ t, f: window.__wave[i] })));
  return {
    context,page,
    frames:()=>waveFrames(page),
    /** How many values the wave has been written with, none of them collapsed. */
    count:()=>page.evaluate(()=>window.__wave.length),
    log,
    /** The properties the page has written on the root, in order. */
    writes:()=>page.evaluate(()=>window.__root.slice()),
    /** Turn the page's clock `ms`, `step` at a time. Small steps because the chain books its next swap from inside a
     *  swap: a single great leap may only take the page as far as the swap that was already booked. */
    run:async(ms,step=STEP)=>{for(let left=ms;left>0;left-=step)await page.clock.runFor(Math.min(step,left));},
    /** Turn the clock until the frames written from write `from` on hold `pattern`, and hand them back. A greeting can
     *  already be a swap under way before the check has read where the page stood — on a loaded machine the page clock
     *  runs on between two reads — so the check searches the frames for the burst the chain makes instead of assuming
     *  its window begins on the first swap. */
    greet:async(from,pattern,cap=40000)=>{
      let frames='';
      let spent=0;
      for(;spent<cap;spent+=STEP){
        frames=rhythm((await log()).slice(from)).frames.join(',');
        if(pattern.test(frames)) return frames;
        await page.clock.runFor(STEP);
      }
      const got=frames?frames.split(',').length:0;
      throw Error(`the page clock ran ${spent} ms without greeting: ${got} frames written since write ${from}, none holding ${pattern} (${frames})`);
    },
    /** Turn the clock until the wave has been written `n` times and hand back its log: the check waits for the writes
     *  to arrive instead of assuming where they stand on the clock, and `cap` ms of page clock is as long as it is
     *  ever allowed to take. */
    until:async(n,cap=30000)=>{
      let spent=0;
      for(;spent<cap;spent+=STEP){
        if(await page.evaluate((want)=>window.__beats.length>=want,n)) break;
        await page.clock.runFor(STEP);
      }
      const seen=await log();
      if(seen.length<n) throw Error(`the page clock ran ${spent} ms and stood still: the wave was written ${seen.length} times, not the ${n} asked for`);
      return seen;
    },
    outOfSight:(v)=>page.evaluate((w)=>window.__outOfSight(w),v),
    /** What the app's own render writes when the intro is no longer the screen. */
    leaveIntro:()=>page.evaluate(()=>{document.getElementById('journey').dataset.mode='seat';}),
    /** …and when it is the screen again, which is what asks the wave to greet. */
    enterIntro:()=>page.evaluate(()=>{document.getElementById('journey').dataset.mode='intro';}),
  };
};

try{
  /* ---------- 1 and 2: the intro, and the dialog over it ---------- */
  {
    const {context,page}=await openVisit('intro');
    try{
      await dress(page,'intro',[['body','wave'],['#intro','wave'],['.jr-stage','wave'],['#begin','point'],['#definition-open','point'],['.brand','point'],['a[href="resources.html"]','point']]);
      await check('the hotspot of a wave is in the palm, of a point on the fingertip',async()=>{
        const w=drawn(await cursorOf(page,'body'));
        const p=drawn(await cursorOf(page,'#begin'));
        assert.deepEqual([w.x,w.y],[25,29],'the palm');
        assert.deepEqual([p.x,p.y],[32,2],'the tip of the index finger');
        assert.ok(w.x<48&&w.y<48&&p.x<48&&p.y<48,'inside the 48 px image');
      });
      await page.click('#definition-open');
      await page.waitForSelector('#definition[open]');
      await dress(page,'definition dialog',[['#definition','open'],['#definition p','open'],['#definition .dialog-close','point']]);
      await check('the page behind the dialog is still waving',async()=>{
        assert.equal(drawn(await cursorOf(page,'body')).gesture,'wave');
      });
    }finally{await context.close();}
  }

  /* ---------- 7: the wave greets in bursts — on the clock the check turns ---------- */
  {
    const rock = await openClocked('rocking');
    // Four whole bursts: the upright hand the intro starts with, then seven writes per burst. Reading that many is
    // what makes the rhythm measurable on a machine that runs a timer callback late — see middle() above.
    const WRITES = 1 + (SWAPS + 1) * 4;
    try {
      await check('the wave rocks between two pre-rendered frames while the intro is shown', async () => {
        const { frames } = rhythm(await rock.until(WRITES));
        assert.equal(frames[0], 'upright', `the wave did not start upright: ${frames.join(', ')}`);
        for (let burst = 0; burst < 4; burst += 1) {
          assert.deepEqual(
            frames.slice(1 + burst * (SWAPS + 1), (burst + 1) * (SWAPS + 1) + 1),
            [...BURST, 'upright'],
            `burst ${burst + 1} is six alternating swaps and the hand coming to rest: ${frames.join(', ')}`,
          );
        }
      });
      await check('…rests upright for 2400 ms, then greets again, on the page clock', async () => {
        const gaps = rhythm(await rock.until(WRITES)).gaps.slice(1); // the first write is booked mid-boot, so it is no measure
        assert.equal(gaps.length, (SWAPS + 1) * 4 - 1, `four bursts left ${gaps.length} gaps to measure`);
        assert.ok(
          Math.abs(middle(gaps) - EVERY) <= EVERY / 2,
          `the middle of ${gaps.length} gaps is ${middle(gaps)} ms, not a step of ${EVERY}`,
        );
        const longest = Math.max(...gaps);
        assert.ok(
          longest >= REST * 0.6 && longest <= REST * 2.5,
          `the longest gap between two writes is ${longest} ms, not a rest of ${REST}`,
        );
      });
      await check('a swap writes only the wave, so the greeting costs no layout', async () => {
        // The install hands style.css the four gestures; every write since has been one swap of the wave.
        const what = await rock.writes();
        assert.deepEqual(
          what.slice(0, 4).sort(),
          ['--hand-open', '--hand-point', '--hand-thumb', '--hand-wave'],
          `the page wrote ${what.slice(0, 4).join(', ')} on the root before the wave rocked`,
        );
        const since = what.slice(4);
        assert.ok(since.length >= SWAPS, `only ${since.length} root writes were logged: nothing was measured`);
        assert.deepEqual([...new Set(since)], ['--hand-wave'], `a burst wrote ${[...new Set(since)].join(', ')} on the root`);
      });
    } finally { await rock.context.close(); }
  }

  {
    const off = await openClocked('out of sight');
    try {
      await check('a page that is out of sight is written no wave at all', async () => {
        await off.until(3); // a burst well under way, every swap of it accounted for
        await off.outOfSight(true);
        // A loaded machine may still be on its way to a swap it had already been shown, so the count is taken only
        // after longer than a whole burst has gone by: nothing can arrive after that but a chain that outlived hush().
        await off.run(EVERY * SWAPS + REST);
        const seen = await off.count();
        await off.run(EVERY * SWAPS + REST + EVERY); // longer than a burst and the rest that follows it
        assert.equal(await off.count(), seen, 'hiding the page writes nothing, and no timer runs while it is hidden');
      });
      await check('…and the next burst greets the visitor who comes back', async () => {
        await off.outOfSight(false);
        // A whole burst, the upright hand that ends it, and the next burst begun: one chain's frames, in their order,
        // wherever the check happened to catch the chain.
        await off.greet(await off.count(), /10,-10,10,-10,10,-10,upright,10,-10/);
      });
    } finally { await off.context.close(); }
  }

  {
    const away = await openClocked('leaving the intro');
    try {
      await check('leaving the intro stops the wave at once and leaves it upright', async () => {
        await away.until(3); // a burst well under way, every swap of it accounted for
        await away.leaveIntro();
        await away.run(EVERY * SWAPS + REST); // whatever was already on its way gets its chance to write
        const seen = await away.count();
        assert.ok(seen >= 4, `the page wrote the wave only ${seen} times: nothing was measured`);
        assert.equal((await away.frames()).at(-1), 'upright', 'the last frame is the upright hand, left and stayed');
        await away.run(EVERY * SWAPS + REST * 2);
        assert.equal(await away.count(), seen, 'then it is silent for as long as another screen is up');
      });
      await check('…and coming back to the intro starts the greeting again, in one chain\'s frames', async () => {
        await away.enterIntro();
        // A burst from its first swap to the upright that ends it: the frames one chain makes, in their order.
        await away.greet(await away.count(), /10,-10,10,-10,10,-10,upright/);
      });
    } finally { await away.context.close(); }
  }

  {
    const still = await openClocked('reduced motion', { reducedMotion: 'reduce' });
    try {
      await check('reduced motion: the wave is drawn, and never rocks', async () => {
        await still.until(1); // the page has booted and written its upright hand, whatever the load made it wait for
        assert.equal(drawn(await cursorOf(still.page, 'body')).gesture, 'wave', 'the wave is still the intro hand');
        await still.run(6000, 500);
        const seen = await still.frames();
        assert.deepEqual(seen, ['upright'], `it moved anyway: ${seen.join(', ')}`);
      });
      await check('print: no gesture is asked for anywhere', async () => {
        await still.page.emulateMedia({ media: 'print' });
        const on = await still.page.evaluate(() => ['body', '#begin', '#intro'].map((s) => getComputedStyle(document.querySelector(s)).cursor));
        assert.deepEqual(on.filter((v) => v.includes('data:')), [], `a hand survived into print: ${on.join(' | ')}`);
        assert.deepEqual([...new Set(on)], ['auto'], on.join(' | '));
      });
    } finally { await still.context.close(); }
  }

  /* ---------- 3: a question ---------- */
  {
    const {context,page}=await openVisit('question');
    try{
      await page.click('#begin');
      await page.waitForSelector('.jr-opt');
      await dress(page,'question',[
        ['.jr-stage','pinch'],['.jr-panel','pinch'],['.jr-opt','pinch'],
        ['#panel button:not(.jr-opt)','point'],
        ['#rail button:disabled','open'],
      ]);
      await check('the stage holds the shape the stop is about',async()=>{
        const svg=decodeURIComponent(drawn(await cursorOf(page,'.jr-stage')).as.match(/xml,([^"]+)/)[1]);
        assert.match(svg,/<svg x=/,'a shape is drawn in the hand');
        assert.ok(/fill="#(?!ffffff)/.exec(svg),'the shape keeps its strand colour');
      });
      await page.locator('.jr-opt').first().click();
      await page.waitForFunction(()=>!document.querySelector('.jr-opt'),null,{timeout:8000}).catch(()=>{});
      await check('the hand lets go: the empty pinch is the same gesture',async()=>{
        const g=drawn(await cursorOf(page,'.jr-stage')).gesture;
        assert.equal(g,'pinch',g);
      });
    }finally{await context.close();}
  }

  /* ---------- 4: the report ---------- */
  {
    const {context,page}=await openVisit('report');
    try{
      await finish(page);
      await page.waitForTimeout(1200);
      await dress(page,'report',[
        ['body','open'],['#report','open'],['.report-hero h2','open'],
        ['#report .res-card','point'],['#au-survey > summary','point'],
        ['#print','point'],['#restart','point'],['#download','point'],
        ['.res-more > summary','point'],
      ]);
      await check('a size button points (the desk that asks for one)',async()=>{
        const n=await page.locator('.size-opt').count();
        assert.ok(n===0||n===4,`${n} size buttons`);
        if(n)assert.equal(drawn(await cursorOf(page,'.size-opt')).gesture,'point');
      });
      await check('the share button gets the thumb up, and the open hand while it cannot be used',async()=>{
        // Collection is off in this pilot build, so the card is mounted the way the app mounts it when it is on.
        await page.evaluate(async()=>{
          const {mountShareCard}=await import('/js/journey/share.js');
          const slot=document.querySelector('#share-slot')||document.querySelector('#report');
          mountShareCard(slot,{config:{enabled:true,endpoint:'https://example.invalid'},optionIds:['hands-check'],fetchFn:()=>Promise.resolve({ok:true})});
        });
        await page.waitForSelector('#share-send');
        assert.equal(drawn(await cursorOf(page,'#share-send')).gesture,'thumb');
        const tip=drawn(await cursorOf(page,'#share-send'));
        assert.deepEqual([tip.x,tip.y],[25,3],'the tip of the thumb');
        await page.$eval('#share-send',(b)=>{b.disabled=true;});
        assert.equal(drawn(await cursorOf(page,'#share-send')).gesture,'open','a disabled share button');
        await page.$eval('#share-send',(b)=>{b.disabled=false;});
      });
      await check('a link in the report points, a heading does not',async()=>{
        await page.evaluate(()=>document.querySelector('#share-send').closest('.share-card').scrollIntoView());
        assert.equal(drawn(await cursorOf(page,'.share-card a')).gesture,'point');
      });
      await check('every hand a page draws names the gesture it is',async()=>{
        const seen=await page.evaluate(()=>[...new Set([...document.querySelectorAll('body *')].map((el)=>getComputedStyle(el).cursor).filter((v)=>v.includes('data:')).map((v)=>(/data-gesture="([a-z]+)"/.exec(decodeURIComponent(/xml,([^"]+)/.exec(v)[1]))||[])[1]))]);
        assert.deepEqual(seen.filter((g)=>!['wave','pinch','open','point','thumb'].includes(g)),[],`an unnamed glove: ${seen.join(', ')}`);
        assert.ok(seen.includes('open')&&seen.includes('point')&&seen.includes('thumb'),`only ${seen.join(', ')}`);
      });
    }finally{await context.close();}
  }

  /* ---------- 5 and 6: the other three pages ---------- */
  {
    const {context,page}=await openVisit('resources');
    try{
      await page.goto(`${base}/resources.html`,{waitUntil:'networkidle'});
      await page.waitForSelector('.res-card');
      await dress(page,'library',[
        ['body','open'],['main','open'],['.chip','point'],['select','point'],['label','point'],
        ['a.res-card','point'],
      ]);
      await check('a card with no link is only a card: the open hand',async()=>{
        const n=await page.locator('.res-card.is-static').count();
        assert.ok(n>0,'the page has no unlinked card to look at');
        assert.equal(drawn(await cursorOf(page,'.res-card.is-static')).gesture,'open');
      });
      await plain(page,'library',[['#search','text']]);
    }finally{await context.close();}
  }
  for(const [file,tag] of [['privacy.html','privacy'],['responses.html','responses']]){
    const {context,page}=await openVisit(tag);
    try{
      await page.goto(`${base}/${file}`,{waitUntil:'networkidle'});
      await page.waitForSelector('main');
      await dress(page,tag,[['body','open'],['main','open'],['main p','open']]);
      if(await page.locator('main a[href], main button, main summary').count())await dress(page,tag,[['main a[href]','point'],['main button','point']]);
      if(await page.locator('#records-file').count())await dress(page,tag,[['label','point']]);
    }finally{await context.close();}
  }

  /* ---------- 9: a finger, not a pointer ---------- */
  {
    const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const page=await context.newPage();
    watch(page,'touch');
    try{
      await page.goto(`${base}/self-assessment-tool.html`,{waitUntil:'networkidle'});
      await page.waitForSelector('#begin');
      await check('touch: no page draws a hand cursor',async()=>{
        const on=await page.evaluate(()=>['html','body','#begin','#intro','.brand'].map((s)=>[s,getComputedStyle(document.querySelector(s)).cursor]).filter(([,v])=>v.includes('data:')));
        assert.deepEqual(on,[],`a hand was drawn for a finger: ${JSON.stringify(on)}`);
        const std=await page.evaluate(()=>getComputedStyle(document.querySelector('#begin')).cursor);
        assert.match(std,/pointer/,`Begin should stay a plain pointer, not ${std}`);
      });
      await page.goto(`${base}/resources.html`,{waitUntil:'networkidle'});
      await page.waitForSelector('.res-card');
      await check('touch: the library draws none either',async()=>{
        const n=await page.evaluate(()=>[...document.querySelectorAll('body,body *')].filter((el)=>getComputedStyle(el).cursor.includes('data:')).length);
        assert.equal(n,0);
      });
    }finally{await context.close();}
  }

  /* ---------- the sheet for the illustration review ---------- */
  await check('the five gestures, at real size and ×4, on light and dark, with the hotspot marked',async()=>{
    const {context,page}=await openVisit('sheet');
    try{
      await page.evaluate(async()=>{
        const {cursorProperties,waveCursor}=await import('/js/cursors.js');
        const {handCursor}=await import('/js/journey/hand.js');
        const url=(v)=>/url\("([^"]+)"\) (\d+) (\d+)/.exec(v);
        const cells=[];
        const rows=[
          ['wave · hello','Intro screen, palm under the pointer',cursorProperties()['--hand-wave']],
          ['wave · frame −10°','the same hand, rocked at the wrist',waveCursor(-1)],
          ['wave · frame +10°','the other frame it swaps to',waveCursor(1)],
          ['pinch · the stop’s shape','Answering, holding the shape it will drop',handCursor('coral','#3fb7a5')],
          ['open · nothing to use','Everywhere else on every page',cursorProperties()['--hand-open']],
          ['point · something to use','Links, buttons, filters, cards, summaries',cursorProperties()['--hand-point']],
          ['thumb · this one','The share button',cursorProperties()['--hand-thumb']],
        ];
        const mark=(x,y,k)=>`<span style="position:absolute;left:${x*k-3}px;top:${y*k-3}px;width:6px;height:6px;border-radius:50%;background:#e03131;box-shadow:0 0 0 1px #fff"></span>`;
        const box=(v,k,tint)=>{
          const m=url(v);
          const size=48*k;
          return `<span style="position:relative;display:inline-block;width:${size}px;height:${size}px;background:${tint};border:1px solid #8a97a1;vertical-align:top">`+
            `<img src="${m[1]}" width="${size}" height="${size}" style="display:block">`+
            mark(+m[2],+m[3],k)+`</span>`;
        };
        document.body.className='';
        document.body.style.cssText='margin:0;padding:26px 30px;background:#c8d3da;font:14px/1.45 system-ui,sans-serif;color:#0b1c2d;';
        document.body.innerHTML=`<h2 style="margin:0 0 4px;font:600 20px/1.3 system-ui,sans-serif">The pointer glove, five gestures</h2>
          <p style="margin:0 0 18px;color:#3c4d5c">Drawn by js/cursors.js and js/journey/hand.js. Left: real size (48 px). Right: ×4, with the hotspot marked.</p>
          <table style="border-collapse:collapse">
          <tr><td></td>${['48 px on light','48 px on dark','×4 on light','×4 on dark'].map((h)=>`<th style="text-align:left;font:600 12px/1.4 system-ui;padding:0 12px 6px 0;color:#3c4d5c">${h}</th>`).join('')}</tr>
          ${rows.map(([name,note,v])=>`<tr>
            <td style="padding:0 18px 14px 0;vertical-align:middle"><b style="font:600 14px/1.3 system-ui">${name}</b><br><span style="color:#3c4d5c">${note}</span></td>
            ${[box(v,1,'#e9eef2'),box(v,1,'#12232f'),box(v,4,'#e9eef2'),box(v,4,'#12232f')].map((c)=>`<td style="padding:0 12px 14px 0;vertical-align:middle">${c}</td>`).join('')}
          </tr>`).join('')}</table>`;
        await Promise.all([...document.images].map((i)=>(i.complete?1:new Promise((r)=>{i.addEventListener('load',r,{once:true});i.addEventListener('error',r,{once:true});}))));
      });
      await page.setViewportSize({width:1160,height:900});
      await page.waitForTimeout(300);
      await page.screenshot({path:resolve(shots,'hands-sheet.png'),fullPage:true});
      const sheet=await readFile(resolve(shots,'hands-sheet.png'));
      assert.ok(sheet.length>4000,`the sheet is only ${sheet.length} bytes`);
      const rows=await page.evaluate(()=>document.querySelectorAll('tbody tr, table tr').length);
      assert.ok(rows>=8,`${rows} rows on the sheet`);
    }finally{await context.close();}
  });

  /* ---------- 10: nothing cried on the way ---------- */
  await check('10. no page errors or console errors in any of it',()=>assert.equal(errors.length,0,errors.join(' | ')));
}finally{
  await browser.close();
  server.close();
}
console.log(failed?`HANDS CHECK FAIL (${failed})`:'HANDS CHECK PASS');
process.exitCode=failed?1:0;
