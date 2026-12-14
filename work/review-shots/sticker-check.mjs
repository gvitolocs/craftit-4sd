/** Run from the repo root: node work/review-shots/sticker-check.mjs
 * Free stickers (CF-C002): while a question is on screen, a click anywhere on the stage that is not on a control
 * drops the shape the hand is holding, up to 20 of them, kept in the page alone. In Chrome:
 *  1. on the seat question a click on the picture drops one under the pointer, and the question, the answers and
 *     what is saved do not move; the sticker is the die-cut shape in the colour the hand holds;
 *  2. a click on the question text drops one too; a tile answers and drops nothing in the layer;
 *  3. a click on a control drops none: a tile answers, Back goes back, the layer keeps what it had;
 *  4. the 21st leaves 20 and starts the oldest fading; after 25 the first is gone (time is driven, not waited);
 *  5. a reload leaves no sticker on the stage and nothing under the old key, on the same question;
 *  6. a resize keeps each sticker at the same fraction of the stage;
 *  7. the results and the report hide the layer; "Start again" forgets the stickers;
 *  8. reduced motion: a drop still works and the 21st removal is at once;
 *  9. 360x740 with a touch tap on the card: exactly one sticker, no horizontal overflow;
 * 10. no page errors or console errors anywhere.
 * Every click point is found by hit test, so nothing here assumes where the card, the header or a control sits, and
 *  every one of them keeps the app's own keep-off from the controls (CF-C012) — which is what makes it a real place.
 * Also writes work/review-shots/stickers-many.png, about 15 stickers on the stage for a look.
 * Uses a locally installed Playwright/Chrome, never adds app dependencies.
 */
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const pw=await import(pathToFileURL('/usr/lib/node_modules/@playwright/cli/node_modules/playwright/index.mjs'));
const root=resolve('app');
const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.woff':'font/woff','.svg':'image/svg+xml','.webp':'image/webp','.avif':'image/avif','.png':'image/png','.mp4':'video/mp4','.webm':'video/webm'};
const server=createServer(async(q,s)=>{try{let p=new URL(q.url,'http://x').pathname;if(p==='/')p='/self-assessment-tool.html';const f=resolve(root,'.'+decodeURIComponent(p));if(!f.startsWith(root+'/'))throw Error();s.writeHead(200,{'Content-Type':types[extname(f)]||'application/octet-stream'});s.end(await readFile(f));}catch{s.writeHead(404);s.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}`;
const browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
/** CF-C012: the room a sticker's centre keeps from every control, taken from the app so the picker asks for the same. */
const {KEEP_OFF}=await import(pathToFileURL(resolve(root,'js/journey/stickers.js')));

let failed=0;
const errors=[];
const check=async(name,fn)=>{try{await fn();console.log('PASS',name);}catch(e){failed++;console.log('FAIL',name,'-',(e.message||String(e)).split('\n')[0]);}};
const watch=(page,tag)=>{
  page.on('pageerror',e=>errors.push(`${tag}: ${String(e)}`));
  page.on('crash',()=>errors.push(`${tag}: the page crashed`));
  page.on('console',m=>{if(m.type()==='error')errors.push(`${tag}: ${m.text()}`);});
};

/** ms the hand stays empty after a drop; the next drop waits until the hand holds the shape again. */
const HAND_BACK=520;
const kept=(page)=>page.locator('.jr-sticker-free:not(.is-fading)').count();
const total=(page)=>page.locator('.jr-sticker-free').count();
const fading=(page)=>page.locator('.jr-sticker-free.is-fading').count();
const centres=(page)=>page.evaluate(()=>[...document.querySelectorAll('.jr-sticker-free')].map(s=>{const r=s.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};}));
/** Every free sticker as the page draws it: the fraction of the stage its element is given, and its turn. */
const drawn=(page)=>page.evaluate(()=>[...document.querySelectorAll('.jr-sticker-free')].map(s=>({
  x:parseFloat(s.style.left)/100,y:parseFloat(s.style.top)/100,tilt:parseFloat(s.style.getPropertyValue('--tilt'))||0})));
const near=async(page,point)=>(await centres(page)).some((c)=>Math.abs(c.x-point.x)<4&&Math.abs(c.y-point.y)<4);
const mode=(page)=>page.getAttribute('#journey','data-mode');
const stageBox=(page)=>page.locator('.jr-stage').boundingBox();
/** What a free click must leave alone: the question on screen, the answers, the saved journey. */
const journey=(page)=>page.evaluate(()=>({mode:document.querySelector('#journey').dataset.mode,
  saved:localStorage.getItem('craftit.journey.v1'),prompt:document.querySelector('.jr-q-prompt')?.textContent||'',
  chosen:document.querySelectorAll('.jr-opt.is-chosen').length}));
/** What visits up to CF-C010 kept for the visit; the page is asked to forget it once, on start-up. */
const legacyKey=(page)=>page.evaluate(()=>sessionStorage.getItem('craftit.stickers.v1'));

/** Points the stage really leaves free, found by hit test: not on a control, KEEP_OFF px clear of every one, off the
 *  card unless asked for, at least 24 px apart and always the same ones for a given seed. `pad` asks for that much
 *  room all around, which is what a finger needs: Chrome moves a tap that lands near a button onto the button. */
const freePoints=(page,count,{onCard=false,pad=0,seed=20261118}={})=>page.evaluate(({count,onCard,pad,seed,KEEP_OFF})=>{
  const st=document.querySelector('.jr-stage').getBoundingClientRect();let s=seed;
  const rnd=()=>((s=(s*1103515245+12345)%2147483648)/2147483648);
  const CTL='button, a, input, select, textarea, summary, label, dialog, [role="button"]';
  const boxes=[...document.querySelectorAll(CTL.split(', ').map((c)=>`.jr-stage ${c}`).join(', '))].map((e)=>{
    const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden')return null;
    const r=e.getBoundingClientRect();return r.width&&r.height?{x:r.left,y:r.top,width:r.width,height:r.height}:null;}).filter(Boolean);
  /** CF-C012: a sticker's centre belongs KEEP_OFF px away from every control, which is what makes it movable. */
  const off=(x,y)=>boxes.every((b)=>Math.hypot(Math.max(b.x-x,0,x-(b.x+b.width)),Math.max(b.y-y,0,y-(b.y+b.height)))>=KEEP_OFF);
  const free=(el)=>!!el&&!!el.closest('.jr-stage')
    &&!el.closest(CTL)
    &&(onCard?el.closest('#panel'):!el.closest('.jr-panel')&&!el.closest('.stage-header')&&!el.closest('.stage-caption')&&!el.closest('.jr-rail'));
  const clear=(x,y)=>off(x,y)
    &&free(document.elementFromPoint(x,y))
    &&(pad<=0||[[pad,0],[-pad,0],[0,pad],[0,-pad]].every(([dx,dy])=>free(document.elementFromPoint(x+dx,y+dy))));
  const out=[];
  for(let i=0;i<6000&&out.length<count;i++){
    const x=Math.round(st.left+st.width*(0.02+0.96*rnd())),y=Math.round(st.top+st.height*(0.03+0.94*rnd()));
    if(!clear(x,y)||out.some((p)=>Math.hypot(p.x-x,p.y-y)<24))continue;
    out.push({x,y});
  }
  return out;
},{count,onCard,pad,seed,KEEP_OFF});

/** A fresh visit, stopped on the seat question with its reveal settled. */
async function openVisit({tag='check',...options}={}){
  const context=await browser.newContext({viewport:{width:1280,height:800},...options});
  const page=await context.newPage();
  watch(page,tag);
  await page.goto(base+'/self-assessment-tool.html');
  await page.locator('#begin').click();
  await page.waitForSelector('.jr-q-prompt',{state:'visible'});
  await page.waitForTimeout(900);
  return {context,page};
}

/** The next question after an answer: a different prompt, or the report. */
const settled=(page,before)=>page.waitForFunction((t)=>document.body.classList.contains('has-report')||!document.querySelector('.jr-q-prompt')||document.querySelector('.jr-q-prompt').textContent!==t,before,{timeout:10000});

/** Answer the seat question, so a travel question shows: there the photograph fills the left of the stage. */
async function toTravel(page){
  const before=await page.locator('.jr-q-prompt').textContent();
  await page.locator('.jr-opt').first().click();
  await settled(page,before);
  await page.waitForTimeout(900);
  assert.equal(await mode(page),'travel','on a travel question');
}

/** Fake timers, where Playwright can give them, so a long run of drops is driven instead of waited out.
 *  Nothing waits on the page after they are on: polling would only move when the clock is moved. */
const clockOn=async(page)=>{if(typeof page.clock?.install!=='function')return false;await page.clock.install();return true;};
const rest=(page,clock,ms)=>(clock?page.clock.runFor(ms):page.waitForTimeout(ms));
/** Wait until the shape is back in the hand, so the next click is not swallowed by an empty one.
 *  A coarse pointer has no hand cursor at all, so there is nothing to wait for there. */
const handFull=(page)=>page.waitForFunction(()=>{const c=getComputedStyle(document.querySelector('.jr-stage')).cursor;
  return !c.startsWith('url(')||c.includes('%3Csvg%20x%3D');},null,{timeout:5000});
/** One drop and the time the hand needs to hold its shape again. */
const drop=async(page,point,clock)=>{await page.mouse.click(point.x,point.y);await rest(page,clock,HAND_BACK);await handFull(page);};
/** A fade runs on the page's own clock, which driving the timers does not move: wait for it in real time. */
const fadedGone=async(page,ms=4000)=>{
  for(let i=0;i<ms/200;i++){
    if(await page.evaluate(()=>!document.querySelector('.jr-sticker-free.is-fading')))return true;
    await page.waitForTimeout(200);
  }
  return false;
};

/** Click through the journey until the report is on screen (as report-check does). */
async function finish(page){
  for(let i=0;i<25;i++){
    if(await page.evaluate(()=>document.body.classList.contains('has-report')))return;
    await page.waitForSelector('.jr-opt',{state:'visible'});
    const before=await page.locator('.jr-q-prompt').textContent();
    const regular=page.locator('.jr-opt[data-id="regular"]');
    await ((await regular.count())?regular.first():page.locator('.jr-opt').first()).click();
    await settled(page,before);
  }
  throw Error('the journey did not reach the report');
}

try{
  await check('1. on the seat question a click on the picture drops one and moves nothing else',async()=>{
    const {context,page}=await openVisit({tag:'picture'});
    try{
      assert.equal(await mode(page),'seat','the seat question is on screen');
      const [point]=await freePoints(page,1);
      assert.ok(point,'the seat screen leaves a stretch of picture to click on');
      assert.equal(await kept(page),0,'no free sticker yet');
      const before=await journey(page);
      await drop(page,point);
      await page.waitForTimeout(400); // the drop lands
      assert.equal(await kept(page),1,'one sticker in the layer');
      const [c]=await centres(page);
      assert.ok(Math.abs(c.x-point.x)<3&&Math.abs(c.y-point.y)<3,`its centre is where it was clicked: ${c.x.toFixed(1)},${c.y.toFixed(1)} vs ${point.x},${point.y}`);
      assert.deepEqual(await journey(page),before,'the question, the answers and what is saved did not change');
      const look=await page.evaluate(()=>{const s=document.querySelector('.jr-sticker-free'),l=s.parentElement;
        const sBox=document.querySelector('.jr-stage').getBoundingClientRect(),lBox=l.getBoundingClientRect();
        return {cls:s.className,color:s.style.color,drawn:s.querySelectorAll('svg *').length,tilt:parseFloat(s.style.getPropertyValue('--tilt')),
          layer:l.className,tag:l.tagName,aria:l.getAttribute('aria-hidden'),pe:getComputedStyle(l).pointerEvents,z:getComputedStyle(l).zIndex,pos:getComputedStyle(l).position,
          covers:['left','top','width','height'].every((k)=>Math.abs(lBox[k]-sBox[k])<=1)};});
      assert.equal(look.cls,'jr-sticker jr-sticker-free','the tile sticker class and its own');
      assert.equal(look.color,'rgb(217, 177, 59)','the gold the seat question holds');
      assert.ok(Number.isInteger(look.tilt)&&Math.abs(look.tilt)<=14,`tilted ${look.tilt} degrees, within +/-14`);
      assert.ok(look.drawn>0,'the die-cut shape is drawn in it');
      assert.deepEqual({layer:look.layer,tag:look.tag,aria:look.aria,pe:look.pe,z:look.z,pos:look.pos},
        {layer:'sticker-layer',tag:'DIV',aria:'true',pe:'none',z:'31',pos:'absolute'},'one aria-hidden layer over the stage nothing can be clicked on');
      assert.equal(look.covers,true,'it covers the stage');
    }finally{await context.close();}
  });

  await check('2. a click on the question text drops one; a tile answers and drops none in the layer',async()=>{
    const {context,page}=await openVisit({tag:'card'});
    try{
      const [point]=await freePoints(page,1,{seed:13});
      await drop(page,point);
      assert.equal(await kept(page),1,'one on the picture');
      const box=await page.locator('.jr-q-prompt').boundingBox();
      await drop(page,{x:Math.round(box.x+box.width*0.5),y:Math.round(box.y+box.height*0.5)});
      assert.equal(await kept(page),2,'a click on the question text drops one too');
      const before=await page.locator('.jr-q-prompt').textContent();
      await page.locator('.jr-opt').first().click();
      await page.waitForTimeout(120);
      assert.equal(await kept(page),2,'the chosen tile added nothing to the layer');
      assert.equal(await page.locator('.jr-sticker:not(.jr-sticker-free)').count(),1,'the chosen tile has its own sticker');
      await settled(page,before);
      await page.waitForTimeout(700);
      assert.equal(await kept(page),2,'and still only the two free drops when the next question shows');
      const now=await journey(page);
      assert.notEqual(now.prompt,before,'the tile did answer: the next question shows');
      assert.notEqual(now.saved,'[]','and its answer is saved');
    }finally{await context.close();}
  });

  await check('3. a click on a control drops none: a tile answers, Back goes back, the stickers stay',async()=>{
    const {context,page}=await openVisit({tag:'control'});
    try{
      const [point]=await freePoints(page,1,{seed:29});
      await drop(page,point);
      assert.equal(await kept(page),1,'one dropped by hand');
      const seat=await page.locator('.jr-q-prompt').textContent();
      await toTravel(page);
      assert.equal(await kept(page),1,'the tile that answered dropped nothing in the layer');
      const back=page.locator('#panel [data-back]');
      assert.ok(await back.isVisible(),'the travel question has a Back button');
      await back.click();
      await page.waitForTimeout(1200);
      assert.equal(await kept(page),1,'Back dropped nothing either');
      assert.equal(await page.locator('.jr-q-prompt').textContent(),seat,'Back went back to the seat question');
      assert.equal(await mode(page),'seat','and the stage knows it');
      assert.ok(await near(page,point),'the sticker stays while the questions change');
    }finally{await context.close();}
  });

  await check('4. the 21st leaves 20 and fades the oldest; after 25 the first one is gone',async()=>{
    const {context,page}=await openVisit({tag:'cap'});
    try{
      await toTravel(page);
      assert.ok(await clockOn(page),'this Playwright can drive the page clock');
      const points=await freePoints(page,25,{seed:11});
      assert.equal(points.length,25,'25 free points found on the photograph');
      for(const p of points.slice(0,20))await drop(page,p,true);
      assert.equal(await kept(page),20,'20 kept after 20 drops');
      assert.equal(await fading(page),0,'nothing fading yet');
      assert.equal(await legacyKey(page),null,'the drops wrote nothing to storage');
      await page.mouse.click(points[20].x,points[20].y);
      await page.clock.runFor(120);
      assert.equal(await kept(page),20,'the 21st keeps it at 20 that are not fading');
      assert.equal(await total(page),21,'the oldest is still on its way out');
      assert.equal(await fading(page),1,'and it is fading');
      assert.ok(await near(page,points[0]),'the oldest is the one going');
      await page.clock.runFor(HAND_BACK-120); // its shape back in the hand
      assert.ok(await fadedGone(page),'once its fade is over it has left the page');
      assert.equal(await total(page),20,'20 stickers after the 21st drop');
      for(const p of points.slice(21))await drop(page,p,true);
      assert.ok(await fadedGone(page),'every fade after that has finished too');
      assert.equal(await kept(page),20,'after 25 drops exactly 20 are left');
      assert.ok(!(await near(page,points[0])),'the very first one dropped is gone');
      assert.ok(await near(page,points[24]),'the newest one stayed');
      const list=await drawn(page);
      assert.equal(list.length,20,'the page draws the 20 it kept');
      assert.ok(list.every((s)=>s.x>=0&&s.x<=1&&s.y>=0&&s.y<=1&&Math.abs(s.tilt)<=14),'all of them fractions of the stage');
      assert.equal(await legacyKey(page),null,'and still nothing was ever stored');
    }finally{await context.close();}
  });

  await check('5. a reload leaves no sticker on the stage and nothing under the old key',async()=>{
    const {context,page}=await openVisit({tag:'reload'});
    try{
      await toTravel(page);
      const points=await freePoints(page,4,{seed:5});
      assert.equal(points.length,4,'four free points found');
      for(const p of points)await drop(page,p);
      assert.equal(await kept(page),4,'all four are in the layer');
      const now=await journey(page);
      await page.evaluate(()=>sessionStorage.setItem('craftit.stickers.v1','[{"x":0.5,"y":0.5,"shape":"burst","color":"#d9b13b","tilt":3}]'));
      await page.reload();
      await page.waitForSelector('.jr-q-prompt',{state:'visible'});
      await page.waitForTimeout(500);
      assert.deepEqual(await journey(page),now,'the visit resumed on the same question');
      assert.equal(await total(page),0,'a reload shows a stage with no stickers');
      assert.equal(await legacyKey(page),null,'the list an earlier version kept is forgotten on start-up');
      const [more]=await freePoints(page,1,{seed:9});
      assert.ok(more,'one more free point after the reload');
      await drop(page,more);
      assert.equal(await kept(page),1,'a drop after the reload works');
      assert.equal(await legacyKey(page),null,'and writes nothing to storage');
    }finally{await context.close();}
  });

  await check('6. after a resize a sticker keeps its fraction of the stage',async()=>{
    const {context,page}=await openVisit({tag:'resize'});
    try{
      await toTravel(page);
      const points=await freePoints(page,3,{seed:3});
      assert.equal(points.length,3,'three free points found');
      for(const p of points)await drop(page,p);
      assert.equal(await kept(page),3,'all three are in the layer');
      const box=await stageBox(page);
      const at=await centres(page);
      const frac=at.map((c)=>({x:(c.x-box.x)/box.width,y:(c.y-box.y)/box.height}));
      for(const size of [{width:1000,height:900},{width:1560,height:700},{width:1280,height:800}]){
        await page.setViewportSize(size);
        await page.waitForTimeout(400);
        const grown=await stageBox(page);
        const moved=await centres(page);
        assert.equal(moved.length,at.length,'the same stickers at '+size.width+'x'+size.height);
        for(const [i,c] of moved.entries()){
          const dx=c.x-(grown.x+frac[i].x*grown.width), dy=c.y-(grown.y+frac[i].y*grown.height);
          assert.ok(Math.abs(dx)<=2&&Math.abs(dy)<=2,`${size.width}x${size.height}: sticker ${i} is ${dx.toFixed(1)},${dy.toFixed(1)} px off its fraction`);
        }
      }
    }finally{await context.close();}
  });

  await check('7. results and report hide the layer; "Start again" forgets the stickers',async()=>{
    const {context,page}=await openVisit({tag:'report'});
    try{
      const points=await freePoints(page,2,{seed:17});
      assert.equal(points.length,2,'two free points found');
      for(const p of points)await drop(page,p);
      assert.equal(await kept(page),2,'two dropped on the way');
      await finish(page);
      assert.equal(await mode(page),'results','the journey is complete');
      assert.equal(await page.evaluate(()=>document.body.classList.contains('has-report')),true,'and the report is showing');
      assert.equal(await page.locator('.sticker-layer').isVisible(),false,'the layer is not visible there');
      assert.equal(await kept(page),2,'the stickers are kept, not thrown away');
      assert.equal(await legacyKey(page),null,'and nothing of them is stored');
      await page.click('#restart');
      await page.waitForTimeout(900);
      assert.equal(await mode(page),'intro','"Start again" is back at the intro');
      assert.equal(await total(page),0,'the stickers are gone');
      assert.equal(await legacyKey(page),null,'and there was never a stored list to forget');
      await page.locator('#begin').click();
      await page.waitForSelector('.jr-q-prompt',{state:'visible'});
      await page.waitForTimeout(700);
      assert.equal(await total(page),0,'a fresh visit starts without stickers');
    }finally{await context.close();}
  });

  await check('8. reduced motion: a drop works and the 21st removal is at once',async()=>{
    const {context,page}=await openVisit({tag:'reduced',reducedMotion:'reduce'});
    try{
      await toTravel(page);
      assert.ok(await clockOn(page),'this Playwright can drive the page clock');
      const points=await freePoints(page,21,{seed:11});
      assert.equal(points.length,21,'21 free points found');
      for(const p of points.slice(0,20))await drop(page,p,true);
      assert.equal(await total(page),20,'20 on the stage with motion off');
      assert.equal(await page.evaluate(()=>[...document.querySelectorAll('.jr-sticker-free')].filter((s)=>s.getAnimations().length).length),0,'none of them animating');
      assert.equal(await kept(page),20,'none of them fading either');
      assert.ok(await near(page,points[19]),'a drop still sits right where it was clicked');
      await page.mouse.click(points[20].x,points[20].y);
      await page.clock.runFor(200);
      assert.deepEqual(await page.evaluate(()=>({count:document.querySelectorAll('.jr-sticker-free').length,fading:document.querySelectorAll('.jr-sticker-free.is-fading').length})),
        {count:20,fading:0},'the 21st took the oldest away at once, nothing left fading');
      assert.ok(!(await near(page,points[0])),'and the oldest is what went');
      assert.equal(await legacyKey(page),null,'with motion off nothing is stored either');
    }finally{await context.close();}
  });

  await check('9. 360x740 with a tap: the card drops exactly one, nothing overflows sideways',async()=>{
    const {context,page}=await openVisit({tag:'phone',viewport:{width:360,height:740},hasTouch:true});
    try{
      assert.equal(await mode(page),'seat','the seat question on a phone');
      // A finger, not a cursor: Chrome moves a tap that lands near a button onto that button, so the tap has to
      // land well away from one. On this layout the card covers the whole stage, so there is no picture to hit.
      const [spot]=await freePoints(page,1,{onCard:true,pad:24,seed:41});
      assert.ok(spot,'a stretch of the card with room all around it to tap on');
      await page.touchscreen.tap(spot.x,spot.y);
      await page.waitForTimeout(HAND_BACK+400);
      assert.equal(await kept(page),1,'the tap dropped one sticker');
      assert.ok(await near(page,spot),'its centre is the tap');
      const wide=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,inner:innerWidth}));
      assert.ok(wide.scroll<=wide.inner,`no horizontal overflow: ${JSON.stringify(wide)}`);
    }finally{await context.close();}
  });

  await check('a screenshot of about 15 stickers on the stage',async()=>{
    const {context,page}=await openVisit({tag:'shot'});
    try{
      await toTravel(page);
      const clock=await clockOn(page);
      const points=await freePoints(page,15,{seed:101});
      assert.equal(points.length,15,'15 free points found');
      for(const p of points)await drop(page,p,clock);
      await page.waitForTimeout(700); // an animation runs on the page clock: let the last drop land in real time
      assert.equal(await kept(page),15,'15 stickers on the stage');
      await page.screenshot({path:resolve('work/review-shots','stickers-many.png')});
    }finally{await context.close();}
  });

  await check('10. no page errors or console errors in any of it',()=>assert.equal(errors.length,0,errors.join(' | ')));
}finally{
  await browser.close();
  server.close();
}
console.log(failed?`STICKER CHECK FAIL (${failed})`:'STICKER CHECK PASS');
process.exitCode=failed?1:0;
