/** Run from the repo root: node work/review-shots/sticker-move-check.mjs
 * Moving a placed free sticker (CF-C006). In Chrome at 1440x900 unless said otherwise:
 *  1. a hover over a sticker lying on the photograph asks for the pinching hand with its fingers open and nothing in
 *     it — the hand of the frame right after a drop, same hotspot and all — and a hand's width away the same hand
 *     holds its shape again; the gesture is worn by the element under the pointer, never by the sticker or its layer;
 *  2. a drag of about 200 px carries one sticker: at every step its centre is within 2 px of where the pointer
 *     carries it, it is the only one lifted, nothing is added to the layer, the hand pinches thin air, and it ends at
 *     the release with its new place kept in the page in the same order and drawn as it is kept;
 *  3. a reload leaves the stage with no sticker at all;
 *  4. a click on a sticker that does not travel lifts it and drops none, and leaves it where it was and in its place
 *     in the list;
 *  5. a drag across the answer tiles released on the photograph answers nothing and saves nothing new, and the tile
 *     clicked straight after the release still answers: the release swallowed its own click only;
 *  6. a sticker let go with its centre on Back glides back to where it was picked up, Back did nothing, nothing kept;
 *  7. Escape in the middle of a carry does the same, quietly, and the next click drops as it always did;
 *  8. of two overlapping stickers the newer is the one that moves and the older stays;
 *  9. with 20 on the stage the one that was moved is still as old as it was, so it is the one the next drop fades;
 * 10. a sticker lying on a control leaves that control one click away, and cannot be picked up from there;
 * 11. a keyboard answer, and a journey that ends, while a sticker is carried leave nothing lifted, nothing wearing a
 *     cursor and nothing new kept, and the controls after them still work;
 * 12. reduced motion: the carry moves the sticker with nothing animating, it settles at once and goes back at once;
 * 13. 360x740 with a finger: the drag carries the sticker, the page neither scrolls nor zooms (its touchmove is
 *     cancelled, where an ordinary swipe is not), there is no hover state, and a tap still drops exactly one;
 * 14. a press begun on a control lifts nothing, leaves that control its own click and ends as a drop.
 * The bin a carry brings out (CF-C010), on the same page and the same rules:
 * 15. nothing of it is on screen before a carry; a carry brings it out 12 px from the stage's right edge and 12 px
 *     above its bottom edge — 64 px here, 56 px on a phone, where it stands in the header row instead — line-drawn,
 *     aria-hidden, unfocusable, taking no click, and the caption tile beside it neither dims nor animates for the carry;
 * 16. carried onto the bin (its circle grown by the app's own reach) it arms: 1.12 with the project's red ring, the
 *     shape shrunk to 0.7; a step past the reach and both go back, and the arming follows the shape wherever it goes;
 * 17. let go on the armed bin the sticker is gone: one fewer in the page, the rest the same entries at the same
 *     places in the same order, nothing new dropped, the question and its answers unmoved, nothing left lifted,
 *     worn or fading, the bin gone at rest, and the next free click drops one — the hand took the shape back up;
 * 18. released anywhere else, ended by Escape over the armed bin, or ended by the journey itself: the bin simply
 *     goes and nothing at all is thrown away;
 * 19. a click with no carry at the place the bin sits drops a sticker there, as it did before the bin existed, brings
 *     no bin out and dims no caption — and the place CF-C012 moved it to is inside the bin's own circle still;
 * 20. 360x740 with a finger: the same bin inside the screen at the phone's own place in the header row, the same
 *     arming, the same throw-away, and the page neither scrolls nor zooms across any of it;
 * 21. with motion reduced the bin comes out, arms, throws the shape away and goes, each of them at once and with
 *     nothing animating, an Escape still throwing nothing away;
 * 22. the bin is painted on no screen that is not a question: not on paper, not on the results and the report, not
 *     on the intro after "Start again";
 * The room a sticker's centre keeps from a control (CF-C012), on the same page and the same rules:
 * 23. a click in the middle of the gap between two answer tiles drops nothing, answers nothing, moves nothing, saves
 *     nothing and leaves the shape in the hand — while both the tiles that gap lies between answer on their own click;
 * 24. beside an answer tile: 23 px outside its edge, on card glass, drops nothing and answers nothing, and the same
 *     edge at the app's own keep-off or beyond drops exactly one, there;
 * 25. a sticker carried into that same gap and let go there glides back to where it was picked up, answering nothing
 *     and leaving the kept list exactly as it was;
 * 26. the seat chooser: the gap its tiles leave is no place for a sticker either, and the tile beside it still chooses;
 * 27. 360x740 with a finger: a tap on clear glass that keeps its distance drops exactly one where the finger was; a
 *     tap in the gap between the answer groups drops nothing, chooses no seat, moves no question and saves nothing;
 *     and a tap in the 6 px between two neighbouring tiles — whichever element the page takes it, since a browser
 *     hands so narrow a place to the tile itself — leaves nothing between them and keeps the one shape there was;
 * 28. on every screen these cases drop a sticker, none of the ones on the stage has its centre nearer to a control
 *     than the keep-off, not even the one dropped 1 px past it;
 * The hold a click begins (CF-C018): a press and release on a sticker takes it up with no button held, and the next
 * press and release, anywhere, puts it down. On the same page and the same rules:
 * 29. a click on a sticker lifts it: it is the only one drawn lifted, its centre sits under the pointer, the bin is
 *     out, a shaped hand wears the stage and a sticker's width away the stage asks for the drop hand;
 * 30. it follows every move of the pointer within 1 px, with nothing answered and nothing dropped on the way; the
 *     next click puts it down at the point that was let go at, the bin goes back and the hand is given to the stage;
 * 31. where that second click lands decides the sticker as the release of a drag does, read at that moment: on card
 *     glass it settles, on a control it glides back, on the armed bin it is thrown away — and the click itself is the
 *     end of the sticker and of nothing else: the tile under it answers on its own click after;
 * 32. a press that travels during a hold ends it at its own release; a press begun on a control ends the hold there
 *     and answers to nothing, that control taking its answer from the click after; and two press-and-release pairs
 *     3 px apart are a lift and a put-down, not a drag;
 * 33. the results, the report and "Start again" each end a hold: the sticker goes back to where it was picked up and
 *     nothing is kept, thrown or worn, and the page after them takes a fresh hold and puts it down as usual;
 * 34. 360x740 with a finger: a tap takes a sticker up where it lies and brings the bin out, the next tap puts its
 *     centre at the tapped point and gives the panning rules back, a tap on the bin throws it away, and the page
 *     neither scrolls nor zooms across any of it;
 * 35. a click that picks one up while 20 are on the stage removes none of them, and the 21st drop still fades the
 *     oldest out;
 * 36. with motion reduced the lift, the follow and the put-down paint at once with nothing animating at any of them,
 *     and an Escape leaves nothing lifted;
 * 37. the pointer leaving the window leaves the sticker held, a secondary press and release changes nothing about it,
 *     and the next primary click ends it as it always does;
 * 38. a click on another sticker while one is held puts the held one down on it and lifts nothing: the sticker clicked
 *     on does not move, no third one appears and the list keeps the order it had;
 * 39. the window losing focus during a click-hold sends the sticker back to where it was picked up, leaves nothing
 *     lifted, worn, binned or claiming the page, and a fresh click drops one as usual;
 * 40. an Escape during a click-hold with motion on is its own release: it glides back with an animation of its own,
 *     leaves nothing held and asks the list for nothing, and a fresh click drops one after it;
 * 41. a hold released in the gap between two answer tiles by that second click is refused by the keep-off alone: it
 *     glides back to where it was picked up, answering nothing and leaving the kept list exactly as it was;
 * 42. the place the bin was given holds at all eight sizes, on both screens — 12 px from the stage’s right edge and
 *     12 px above its bottom above 760 px, and at phone width at the right end of the header row, its edge on that of
 *     the row’s last control and its centre on that control’s, measured again when the window grows under the hold —
 *     its circle inside the stage at rest, clear of the caption tile, the caption at full opacity and animating
 *     nothing, and over no control's border box except, at phone width, the row's own controls other than the logo:
 *     those the bin dims to 0.35 while it is out, the logo at 1, and the whole row back at 1 with nothing running once
 *     the hold and its fade are over. On a travel question at every size, on the seat chooser at rest at every size
 *     and armed where the place leaves room for it; the 1024x768 seat and the 320x568 armed circle are measured and
 *     named in its PASS line instead of asserted; the resize listener the carry borrows is required back at every one
 *     of the sixteen readings, and at 390x844 the bin's own box is read through the fade that hides it, through a
 *     throw-away's fall, and across a width change in both directions — a place is never taken away from a bin that
 *     can still be seen;
 * 43. no page or console errors anywhere.
 * Places come from hit tests, so nothing assumes where the photograph, a tile or Back sits — nor where the bin sits,
 * which is read off the page every time — and since CF-C012 every place a sticker is meant to settle is measured
 * against the controls as painted, which moved two of the fixed points below to the nearest place the rule accepts.
 * The clock is driven — the page's own animations are finished and its frames stepped — instead of waited out, and
 * state is always read before a screenshot. The stickers each case works with are dropped by clicking, the way a
 * visitor puts them there; the drops a click makes are checked on their own, so a case is never built on a state the
 * page cannot reach.
 * Writes work/review-shots/sticker-move-hover.png, sticker-move-drag.png, and for the bin sticker-bin.png (a shape
 * carried towards it) and sticker-bin-armed.png (carried over it), the pointer drawn as drop-shot does it.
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

const KEY='craftit.stickers.v1';
const CONTROL='button, a, input, select, textarea, summary, label, dialog, [role="button"]';
/** The reach the app allows around the bin, the room its stickers keep from every control (CF-C012), and the red its
 *  own strands data calls business: what an armed bin shows. */
const {ARM_GROW,KEEP_OFF}=await import(pathToFileURL(resolve(root,'js/journey/stickers.js')));
const rgbOf=(hex)=>{const h=String(hex).replace('#','');
  return`rgb(${parseInt(h.slice(0,2),16)}, ${parseInt(h.slice(2,4),16)}, ${parseInt(h.slice(4,6),16)})`;};
const RED=rgbOf((JSON.parse(await readFile(resolve(root,'data/strands.json'),'utf8')).find((s)=>s.id==='business')||{}).color);
const T={hand:5000,question:10000};
let failed=0;
const errors=[];
/* CF-C018: a case may carry a note — a number worth seeing on every run rather than only when an assertion trips. */
const check=async(name,fn,note)=>{try{await fn();console.log(`PASS ${name}${note?` — ${note()}`:''}`);}catch(e){failed++;console.log('FAIL',name,'-',(e.message||String(e)).split('\n')[0]);}};
const watch=(page,tag)=>{
  page.on('pageerror',e=>errors.push(`${tag}: ${String(e)}`));
  page.on('crash',()=>errors.push(`${tag}: the page crashed`));
  page.on('console',m=>{if(m.type()==='error')errors.push(`${tag}: ${m.text()}`);});
};
const round4=(v)=>Math.round(v*10000)/10000;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const near=(a,b,px)=>Math.abs(a.x-b.x)<=px&&Math.abs(a.y-b.y)<=px;
const point=(p)=>({x:Math.round(p.x),y:Math.round(p.y)});
const path=(from,to,n)=>Array.from({length:n},(_,i)=>point({x:from.x+(to.x-from.x)*(i+1)/n,y:from.y+(to.y-from.y)*(i+1)/n}));
/** Wait for a state of the page, and say what was waited for rather than leak a Playwright timeout. */
const until=async(page,label,fn,arg,ms=T.hand)=>{
  try{await page.waitForFunction(fn,arg,{timeout:ms});}
  catch{throw Error(`no ${label} within ${ms} ms`);}
};
/** Bring the page to rest: finish what it is animating, then let two frames pass. */
const rest=(page)=>page.evaluate(async()=>{
  const fin=()=>{for(const a of document.getAnimations()){try{a.finish();}catch{/* an endless ambient effect has no end to jump to */}}};
  fin();await new Promise((r)=>requestAnimationFrame(r));fin();await new Promise((r)=>requestAnimationFrame(r));
});
const kept=(page)=>page.locator('.jr-sticker-free:not(.is-fading)').count();
const total=(page)=>page.locator('.jr-sticker-free').count();
const fading=(page)=>page.locator('.jr-sticker-free.is-fading').count();
const lifted=(page)=>page.locator('.jr-sticker.is-moving').count();
const mode=(page)=>page.getAttribute('#journey','data-mode');
const stageBox=(page)=>page.locator('.jr-stage').boundingBox();
/** The page’s own list, oldest first, read off what it draws: place as a fraction of the stage, and the tilt. */
const layer=(page)=>page.evaluate(()=>[...document.querySelectorAll('.jr-sticker-free')].map((s)=>({
  x:parseFloat(s.style.left)/100,y:parseFloat(s.style.top)/100,tilt:parseFloat(s.style.getPropertyValue('--tilt'))||0})));
const journey=(page)=>page.evaluate(()=>({mode:document.querySelector('#journey').dataset.mode,
  saved:localStorage.getItem('craftit.journey.v1'),prompt:document.querySelector('.jr-q-prompt')?.textContent||'',
  chosen:document.querySelectorAll('.jr-opt.is-chosen').length}));
/** One sticker as the page shows it: where, lifted, fading or animating, and how it is drawn. */
const sticker=(page,i)=>page.evaluate((i)=>{const s=document.querySelectorAll('.jr-sticker-free')[i];if(!s)return null;
  const r=s.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2,moving:s.classList.contains('is-moving'),
    fading:s.classList.contains('is-fading'),animating:s.getAnimations().length,left:parseFloat(s.style.left),top:parseFloat(s.style.top),
    wearing:s.style.cursor||null,pe:getComputedStyle(s).pointerEvents};},i);
/** Watch the layer while the stage is one sticker too full (item 9) and hold the eviction open for the look.
 *  A 400 ms fade read through three round trips contradicts itself on a busy box — the removal lands between two of
 *  the counts — so the page keeps its own account of what came and went, and the first childList record after the
 *  twenty-and-first arrives pauses the fade that the same click handler started a moment earlier. The check then
 *  reads total, kept and fading in one look at a page that cannot move, and lets the fade finish on the page clock.
 *  (Watching for the class itself was tried: the record for it never reached a layer this deep, while the added one
 *  did, so a wait on it timed out with the faded sticker still on the page.)
 */
const watchFade=(page)=>page.evaluate(()=>{
  const rec={added:0,removed:0};
  window.__fade=rec;
  new MutationObserver((ms)=>{
    for(const m of ms){
      for(const n of m.addedNodes) if(n.nodeType===1&&n.classList.contains('jr-sticker-free')) rec.added+=1;
      for(const n of m.removedNodes) if(n.nodeType===1&&n.classList.contains('jr-sticker-free')) rec.removed+=1;
    }
    for(const s of document.querySelectorAll('.jr-sticker-free.is-fading')) for(const a of s.getAnimations()){try{a.pause();}catch{/* it is already over */}}
  }).observe(document.querySelector('.sticker-layer'),{childList:true});
});
/** The layer's three numbers, and where the fading one stands, in a single look at a held page. */
const fadeState=(page)=>page.evaluate(()=>{
  const all=[...document.querySelectorAll('.jr-sticker-free')];
  const fading=all.filter((s)=>s.classList.contains('is-fading'));
  const at=fading[0]&&fading[0].getBoundingClientRect();
  return {...window.__fade,total:all.length,kept:all.length-fading.length,fading:fading.length,
    place:fading.length?all.indexOf(fading[0]):-1,
    at:at?{x:at.x+at.width/2,y:at.y+at.height/2}:null};
});
/** Let the held fade run out, on the page clock like the rest of the file. */
const letFadeFinish=(page)=>page.evaluate(()=>{
  for(const s of document.querySelectorAll('.jr-sticker-free.is-fading')) for(const a of s.getAnimations()){try{a.finish();}catch{try{a.play();}catch{/* it is over already */}}}
});
/** What the page really has under a point: the element, whether it is a control, and the gesture it wears.
 *  `holding` is the way drop-shot names the hand that has let go (no shape drawn in it), `turned` the parts of the
 *  pinch that are rotated away from closed, and `hot` where the pointer sits on the 48 px image. */
const glove=(page,p)=>page.evaluate(({x,y,CONTROL})=>{const el=document.elementFromPoint(x,y);if(!el)return null;
  const c=getComputedStyle(el).cursor,m=/url\("([^"]+)"\)\s+(\d+)\s+(\d+)/.exec(c||''),svg=m?decodeURIComponent(m[1]):'';
  return{tag:el.tagName,cls:String(el.className).split(' ')[0],ctl:!!el.closest(CONTROL),sticker:!!el.closest('.jr-sticker'),
    gesture:m?((/data-gesture="([a-z-]+)"/.exec(svg)||[,'(unnamed)'])[1]):null,holding:!!m&&m[1].includes('%3Csvg%20x%3D'),
    turned:m?[...svg.matchAll(/transform="rotate\((-?[\d.]+) /g)].map((r)=>r[1]):[],hot:m?[+m[2],+m[3]]:null,
    wearing:el.style.cursor||null};},{...p,CONTROL});
/** Every element of the stage that is wearing a cursor of ours. */
const worn=(page)=>page.evaluate(()=>[...document.querySelectorAll('.jr-stage,.jr-stage *')].filter((el)=>el.style.cursor)
  .map((el)=>String(el.className).split(' ')[0]||el.tagName));
/** The centre of each control of a kind, as the page has it. */
const centres=(page,sel)=>page.evaluate((sel)=>[...document.querySelectorAll(sel)].map((e)=>{const r=e.getBoundingClientRect();
  return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),there:true};}),sel);
const stickerCentres=(page)=>page.evaluate(()=>[...document.querySelectorAll('.jr-sticker-free')].map((s)=>{const r=s.getBoundingClientRect();
  return{x:r.x+r.width/2,y:r.y+r.height/2};}));
/* --- the bin a carry brings out ---------------------------------------------------------------------------- */
/** Where the bin sits, what it is painted at and what it covers, all read in one look. `box` is the place it was given,
 *  taken from the layout (`offset*`) so it reads the same whether the bin is shown or waiting at rest; `drawn` is the
 *  box a visitor really sees, scale included, and their ratio is the size it is drawn at. `offStage` is how far that
 *  layout box stands from the stage's right and bottom edges — the corner above 760 px — and `last`, `lastGap` and
 *  `lastCy` are the same box against the header row's last control, the end of the row a phone is given (CF-C020: no
 *  button is named, since the row has as many as the page has). */
const bin=(page)=>page.evaluate(()=>{
  const b=document.querySelector('.sticker-bin');if(!b)return{there:false};
  const cs=getComputedStyle(b),vb=b.getBoundingClientRect();
  const ly=b.closest('.sticker-layer'),lr=ly.getBoundingClientRect();
  const box={x:lr.left+b.offsetLeft,y:lr.top+b.offsetTop,w:b.offsetWidth,h:b.offsetHeight};
  box.right=box.x+box.w;box.bottom=box.y+box.h;
  const stage=document.querySelector('.jr-stage').getBoundingClientRect();
  const last=document.querySelector('.stage-header > :last-child'),lb=last?last.getBoundingClientRect():null;
  const cap=document.getElementById('stage-caption'),cb=cap?cap.getBoundingClientRect():null;
  const z=(el)=>{const s=getComputedStyle(el);return s.position==='static'?-1:(s.zIndex==='auto'||!s.zIndex?0:+s.zIndex);};
  const over=(r2)=>!!cb&&!(r2.right<box.x||box.right<r2.x||r2.bottom<box.y||box.bottom<r2.y);
  return{there:true,inLayer:!!b.closest('.sticker-layer'),inLayerBox:box.x>=lr.left&&box.right<=lr.right&&box.y>=lr.top&&box.bottom<=lr.bottom,
    layer:getComputedStyle(ly).display,layerZ:z(ly),
    out:b.classList.contains('is-out'),
    armed:b.classList.contains('is-armed'),hasBin:document.querySelector('.jr-stage').classList.contains('has-bin'),
    aria:b.getAttribute('aria-hidden'),tag:b.tagName,
    focusable:['BUTTON','A','INPUT','SELECT','TEXTAREA'].includes(b.tagName)||b.tabIndex>=0,
    pe:cs.pointerEvents,painted:b.checkVisibility({opacityProperty:true,visibilityProperty:true}),
    opacity:+(+cs.opacity).toFixed(3),scale:+(vb.width/box.w).toFixed(3),
    w:Math.round(box.w),h:Math.round(box.h),x:box.x,y:box.y,right:box.right,bottom:box.bottom,
    drawn:{w:Math.round(vb.width*10)/10,x:vb.x,bottom:vb.bottom},
    fx:Math.round((vb.x+vb.width/2)*10)/10,fy:Math.round((vb.y+vb.height/2)*10)/10,
    offStage:{right:Math.round((stage.right-box.right)*10)/10,bottom:Math.round((stage.bottom-box.bottom)*10)/10},
    last:lb?`${Math.round(lb.left)},${Math.round(lb.top)} ${Math.round(lb.width)}x${Math.round(lb.height)}`:null,
    lastGap:lb?Math.round((lb.right-box.right)*100)/100:null,
    lastCy:lb?Math.round((lb.top+lb.height/2)*10)/10:null,
    stage:{w:Math.round(stage.width),h:Math.round(stage.height),bottom:stage.bottom},
    inView:box.x>=0&&box.y>=0&&box.right<=innerWidth&&box.bottom<=innerHeight,
    border:cs.borderTopColor,background:cs.backgroundColor,round:Math.round(parseFloat(cs.borderRadius))>=box.w/2-1,
    icon:b.querySelector('svg')?{paths:b.querySelectorAll('svg path').length,
      fill:getComputedStyle(b.querySelector('svg')).fill,stroke:getComputedStyle(b.querySelector('svg')).strokeWidth,
      emoji:/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(b.textContent)}:null,
    caption:cap?+getComputedStyle(cap).opacity:null,capRuns:cap?cap.getAnimations().length:null,
    capBox:cb?{x:cb.x,y:cb.y,top:cb.top,bottom:cb.bottom,left:cb.x+0,right:cb.right,z:z(cap)}:null,
    capOver:!!cb&&z(ly)>z(cap),capTouches:over(cb),
    runs:b.getAnimations().length};
});
/** CF-C018: the bin's circle as it is really painted — its centre and radius at the size it stands at, the arming's
 *  growth included, since the reading is taken while it is armed — how far that circle reaches inside the stage on
 *  every side, which controls' border boxes it stands on and by how many px, the gap to the nearest one it clears,
 *  and what the caption tile is doing while the bin is out, its circle's clearance to that tile in px included.
 *  Each control it stands on says what it is (CF-C020: at phone width the bin takes the right end of the header row,
 *  so the row's own controls other than the logo are what the circle is over — `hdr`), and one of them `logo`, `tile`,
 *  `back`, `unsure`, `capLink` is never meant to be. One look, no arithmetic on the CSS. */
const placed=(page)=>page.evaluate(({CONTROL})=>{
  const b=document.querySelector('.sticker-bin');if(!b)return{there:false};
  const v=b.getBoundingClientRect(),cx=v.x+v.width/2,cy=v.y+v.height/2,r=v.width/2;
  const st=document.querySelector('.jr-stage').getBoundingClientRect();
  const two=(n)=>Math.round(n*100)/100;
  const edge={left:two(v.left-st.left),right:two(st.right-v.right),top:two(v.top-st.top),bottom:two(st.bottom-v.bottom)};
  const stands=(R)=>[...document.querySelectorAll(CONTROL)].filter((e)=>e!==b&&!e.closest('.sticker-bin')).map((e)=>{
    const q=e.getBoundingClientRect();if(q.width<=0||q.height<=0)return null;
    const dx=Math.max(q.left-cx,0,cx-q.right),dy=Math.max(q.top-cy,0,cy-q.bottom),d=Math.hypot(dx,dy);
    const logo=e.classList.contains('brand'),tile=e.classList.contains('jr-opt')||!!e.closest('.jr-opt');
    const head=!logo&&!!e.closest('.stage-header');
    return{cls:(e.className||e.id||e.tagName).split(' ')[0],gap:two(d-R),into:two(R-d),
      logo,tile,back:e.hasAttribute('data-back'),unsure:e.dataset.id==='unsure',capLink:!!e.closest('.stage-caption'),
      hdr:head,
      name:logo?'the logo':tile?`the tile "${(e.textContent||'').trim().split(' ')[0]||e.dataset.id||''}"`:
        e.hasAttribute('data-back')?'Back':e.closest('.stage-caption')?"the caption's link":
        head?`the row's ${(e.textContent||'').trim().split(' ')[0].toLowerCase()||'control'}`:'a control',
      box:`${Math.round(q.left)},${Math.round(q.top)} ${Math.round(q.width)}x${Math.round(q.height)}`};}).filter(Boolean);
  const all=stands(r);
  const cap=document.getElementById('stage-caption'),cr=cap?cap.getBoundingClientRect():null,cs=cap?getComputedStyle(cap):null;
  return{there:true,armed:b.classList.contains('is-armed'),cx:two(cx),cy:two(cy),r:two(r),edge,
    on:all.filter((o)=>o.into>0).sort((a,b)=>b.into-a.into),nearest:(all.filter((o)=>o.gap>=0).sort((a,b)=>a.gap-b.gap)[0]||null),
    capOn:!!cr&&!(cr.right<cx-r||cx+r<cr.left||cr.bottom<cy-r||cy+r<cr.top),
    capGap:cr?two(Math.hypot(Math.max(cr.left-cx,0,cx-cr.right),Math.max(cr.top-cy,0,cy-cr.bottom))-r):null,
    cap:cr?{box:`${Math.round(cr.left)},${Math.round(cr.top)} ${Math.round(cr.width)}x${Math.round(cr.height)}`,
      opacity:+(+cs.opacity).toFixed(4),runs:cap.getAnimations().length,shown:cs.display!=='none'}:null};
},{CONTROL});
/** CF-C020's own reading: the ink of the header row, each of its controls as the page paints them — the logo, and at
 *  phone width the controls the bin stands over while it is out. No button is named: the row is read as it is. */
const rowInk=(page)=>page.evaluate(()=>[...document.querySelectorAll('.stage-header > *')].map((e)=>({
  cls:(e.className||e.tagName).split(' ')[0],brand:e.classList.contains('brand'),
  op:+(+getComputedStyle(e).opacity).toFixed(3),runs:e.getAnimations().length})));
/** CF-C018's fifth pass: read the bin's place through its own fade, `ms` driven to. Escape is dispatched inside the
 *  same script that reads (or the release has just happened, `escape:false`), and the clock is then driven — half the
 *  fade, and the end of it — so "the frame right after the hold" is that frame rather than a round trip later. The
 *  box is the one the layout gives, which is what a jump from the header row to the corner would change; the scale a
 *  fade runs through does not touch it. */
const fadeOut=(page,{escape=true,ms=160}={})=>page.evaluate(({escape,ms})=>{
  const b=document.querySelector('.sticker-bin'),ly=document.querySelector('.sticker-layer').getBoundingClientRect();
  const box=()=>({x:Math.round((ly.left+b.offsetLeft)*100)/100,y:Math.round((ly.top+b.offsetTop)*100)/100,
    w:b.offsetWidth,h:b.offsetHeight});
  const seek=(t)=>{for(const a of b.getAnimations()){try{a.currentTime=t;}catch(e){}}};
  if(escape)window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
  const runs=b.getAnimations(),at=box(),out=b.classList.contains('is-out');
  seek(Math.min(80,ms));const half=box(),halfOp=+getComputedStyle(b).opacity;
  seek(ms);const gone=box(),endOp=+getComputedStyle(b).opacity;
  for(const a of runs){try{a.finish();}catch(e){}}
  return{at,half,gone,halfOp,endOp,runs:runs.length,out,
    hasBin:document.querySelector('.jr-stage').classList.contains('has-bin')};
},{escape,ms});
/** How one sticker is painted: its centre, the scale its transform is at, and what it wears for the bin. */
const look=(page,i)=>page.evaluate((i)=>{const s=document.querySelectorAll('.jr-sticker-free')[i];if(!s)return null;
  const r=s.getBoundingClientRect(),m=new DOMMatrix(getComputedStyle(s).transform);
  return{x:Math.round((r.x+r.width/2)*10)/10,y:Math.round((r.y+r.height/2)*10)/10,
    scale:Math.round(Math.hypot(m.a,m.b)*1000)/1000,moving:s.classList.contains('is-moving'),
    over:s.classList.contains('is-over-bin'),eating:s.classList.contains('is-eating'),
    fading:s.classList.contains('is-fading'),runs:s.getAnimations().length};},i);
/** Hold the `i`th sticker and carry it to a place: the way a hand does it, and what the bin is there. */
async function grabTo(page,i,to,steps=6){
  const from=point(await look(page,i));
  await page.mouse.move(from.x,from.y);
  await page.mouse.down();
  await page.mouse.move(to.x,to.y,{steps});
  await rest(page);
  return{from,bin:await bin(page),sticker:await look(page,i)};
}
/** Move what is held onto the bin's own centre, which is the reach the app allows. */
async function overBin(page){
  const b=await bin(page);
  await page.mouse.move(b.fx,b.fy,{steps:6});
  await rest(page);
  return bin(page);
}
/** Move what is already held to a place and read the bin there: no new press, no release. */
async function moveHeld(page,to,steps=4){
  await page.mouse.move(to.x,to.y,{steps});
  await rest(page);
  return bin(page);
}
/** Free places the bin does not sit over, so no case arms it by accident. */
async function binSpots(page,count,opts={}){
  const b=await bin(page);
  return freePoints(page,count,{...opts,away:[...(opts.away||[]),{x:b.fx,y:b.fy}]});
}
/* --- CF-C018: the click that takes a sticker up, and the one that puts it down -------------------------------- */
/** Take the `i`th sticker up with a press and a release that do not travel, and say where it lay. */
async function takeUp(page,i){
  const at=point(await sticker(page,i));
  await page.mouse.click(at.x,at.y);
  await rest(page);
  assert.equal(await lifted(page),1,`the click on sticker ${i} lifted it where it lay`);
  return at;
}
/** What a hold leaves behind when it is over, however it ended: no lift, no worn cursor, no bin, no panning claim. */
async function nothingHeld(page,where){
  assert.equal(await lifted(page),0,`${where}: nothing left lifted`);
  assert.deepEqual(await worn(page),[],`${where}: nothing left wearing a cursor`);
  const b=await bin(page);
  assert.equal(b.out,false,`${where}: the bin that came out for it went back`);
  assert.equal(b.hasBin,false,`${where}: the stage keeps no claim on the caption`);
  assert.equal(await page.evaluate(()=>document.querySelector('.jr-stage').style.touchAction),'',
    `${where}: the page may be panned again`);
}
/** Answer every question left with the keyboard, so a hold can reach the end of a journey with no release. */
async function finishByKey(page){
  for(let i=0;i<25;i+=1){
    if(await page.evaluate(()=>document.body.classList.contains('has-report')))return;
    const before=await page.locator('.jr-q-prompt').textContent();
    await page.locator('.jr-opt').first().focus();
    await page.keyboard.press('Enter');
    await settled(page,before);
    await rest(page);
  }
  throw Error('the journey did not reach the report');
}
/** One of the frames the bin is worth a look at, the pointer drawn as drop-shot draws it. */
async function shot(page,at,name){
  await page.evaluate(()=>document.querySelectorAll('#fake-pointer').forEach((i)=>i.remove()));
  await fakePointer(page,point(at));
  await until(page,'the drawn pointer took the hand of a carry',()=>{const i=document.querySelector('#fake-pointer');
    return!!i&&i.dataset.kind==='empty';});
  await rest(page);
  await page.screenshot({path:resolve('work/review-shots',name)});
}
/** A free place about `dist` px from a point with no sticker within a grab of it, in the first direction that works. */
async function asideFrom(page,from,dist){
  for(const [dx,dy] of [[dist,0],[-dist,0],[0,dist],[0,-dist],[dist*0.7,dist*0.7],[-dist*0.7,dist*0.7],[dist*0.7,-dist*0.7],[-dist*0.7,-dist*0.7]]){
    const p=point({x:from.x+dx,y:from.y+dy});
    const free=await page.evaluate(({p,CONTROL})=>{const e=document.elementFromPoint(p.x,p.y);
      return!!e&&!e.closest(CONTROL)&&!e.querySelector(CONTROL)&&!e.closest('.jr-panel')&&!e.closest('.jr-sticker');},{p,CONTROL});
    if(!free)continue;
    if((await stickerCentres(page)).some((c)=>distance(c,p)<45))continue;
    return p;
  }
  throw Error(`no free place ${dist} px from ${from.x},${from.y} with nothing else near it`);
}
/** The Back button of the question on screen, or nothing when there is none. */
const backButton=(page)=>page.evaluate((CONTROL)=>{const e=document.querySelector('#panel [data-back]')||document.querySelector('#panel button');
  if(!e)return null;const r=e.getBoundingClientRect();
  return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),ctl:!!e.closest(CONTROL),w:Math.round(r.width)};},CONTROL);

/** Places the stage leaves free, with room all around, no control inside the element that is there and the app's own
 *  keep-off from every control (CF-C012): hit tested, at least `min` px from every other place here and from every
 *  place in `away`, in reading order so they are always the same ones. `onCard` asks for the card instead of away
 *  from it, which is all a phone has. */
const freePoints=(page,count,{min=64,pad=24,away=[],onCard=false,grid=26}={})=>page.evaluate(({count,min,pad,away,onCard,grid,CONTROL,KEEP_OFF})=>{
  const st=document.querySelector('.jr-stage').getBoundingClientRect();
  const apart=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const boxes=[...document.querySelectorAll(CONTROL.split(', ').map((c)=>`.jr-stage ${c}`).join(', '))].map((e)=>{
    const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden')return null;
    const r=e.getBoundingClientRect();return r.width&&r.height?{x:r.left,y:r.top,width:r.width,height:r.height}:null;}).filter(Boolean);
  /** The other half of the app's rule: a picked place is where a sticker can lie and be picked up again. */
  const off=(x,y)=>boxes.every((b)=>Math.hypot(Math.max(b.x-x,0,x-(b.x+b.width)),Math.max(b.y-y,0,y-(b.y+b.height)))>=KEEP_OFF);
  const free=(x,y)=>{const e=document.elementFromPoint(x,y);
    return!!e&&!!e.closest('.jr-stage')&&!e.closest(CONTROL)&&!e.querySelector(CONTROL)
      &&(onCard?!!e.closest('#panel'):!e.closest('.jr-panel')&&!e.closest('.stage-header')&&!e.closest('.stage-caption')&&!e.closest('.jr-rail'));};
  const clear=(x,y)=>off(x,y)&&free(x,y)&&[[pad,0],[-pad,0],[0,pad],[0,-pad]].every(([dx,dy])=>free(x+dx,y+dy));
  const out=[];
  for(let y=Math.round(st.top+34);y<st.bottom-34&&out.length<count;y+=grid){
    for(let x=Math.round(st.left+34);x<st.right-34&&out.length<count;x+=grid){
      if(!clear(x,y))continue;
      if(out.some((p)=>apart(p,{x,y})<min)||away.some((p)=>apart(p,{x,y})<min))continue;
      out.push({x:Math.round(x),y:Math.round(y)});
    }
  }
  return out;
},{count,min,pad,away,onCard,grid,CONTROL,KEEP_OFF});

/* --- the keep-off of CF-C012, for the places a case has to stand at ------------------------------------------------ */
/** Each of `cands` as the app sees it: `d`, the distance to the border box of the nearest control the stage paints
 *  (0 on one, null when it paints none), `ctl` for the element the page finds there, `free` for a place that is no
 *  control and holds none, `card` for the glass of the card, and `keep` for what CF-C012 asks of a sticker's centre. */
const probe=(page,cands)=>page.evaluate(({cands,CONTROL,KEEP_OFF})=>{
  const boxes=[...document.querySelectorAll(CONTROL.split(', ').map((c)=>`.jr-stage ${c}`).join(', '))].map((e)=>{
    const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden')return null;
    const r=e.getBoundingClientRect();return r.width&&r.height?{x:r.left,y:r.top,width:r.width,height:r.height}:null;}).filter(Boolean);
  return cands.map((p)=>{const x=Math.round(p.x),y=Math.round(p.y);
    const d=boxes.length?Math.min(...boxes.map((b)=>Math.hypot(Math.max(b.x-x,0,x-(b.x+b.width)),Math.max(b.y-y,0,y-(b.y+b.height))))):null;
    const e=document.elementFromPoint(x,y);const ctl=!!e&&!!e.closest(CONTROL);
    return{x,y,d:d===null?null:Math.round(d*10)/10,ctl,cls:e?String(e.className).split(' ')[0]||e.tagName:null,card:!!e&&!!e.closest('#panel'),
      free:!!e&&!!e.closest('.jr-stage')&&!ctl&&!e.querySelector(CONTROL),
      keep:d!==null&&d>=KEEP_OFF&&!ctl};});
},{cands,CONTROL,KEEP_OFF});
/** The distance from `p` to the nearest control and what the page finds there: so an item can name the gap it used. */
const room=async(page,p)=>(await probe(page,[p]))[0];
/** The first of `cands` the app would drop a sticker at, or null when none of them keeps the keep-off. */
const firstClear=async(page,cands)=>(await probe(page,cands)).find((p)=>p.keep&&p.free)||null;
/** The `dist` px away from `from`, in the first direction the rule accepts: two places that far apart overlap. */
const sidesOf=(from,dist)=>[[1,0],[-1,0],[0,1],[0,-1],[.71,.71],[-.71,.71],[.71,-.71],[-.71,-.71]]
  .map(([ux,uy])=>point({x:from.x+ux*dist,y:from.y+uy*dist}));
/** The points about `p`, nearest first: `p` itself, then each ring of 16 directions out to 48 px. */
const ringsOf=(p)=>[point(p)].concat(Array.from({length:48},(_,i)=>i+1)
  .flatMap((r)=>Array.from({length:16},(_,d)=>{const a=d*Math.PI/8;return point({x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r});})));
/** Each tile of `sel` as painted: its border box and its centre, for a point measured outside one of its edges. */
const boxesOf=(page,sel)=>page.evaluate((sel)=>[...document.querySelectorAll(sel)].map((e)=>{const r=e.getBoundingClientRect();
  return{x:r.x,y:r.y,w:r.width,h:r.height,cx:Math.round(r.x+r.width/2),cy:Math.round(r.y+r.height/2)};}),sel);
/** The middle of the space two boxes leave between them, with `across` the width of it, or null if they are not
 *  neighbours in a row or a column. */
const gapBetween=(a,b)=>{
  if(Math.abs(a.x-b.x)<=2&&b.y>=a.y+a.h&&b.y-a.y-a.h<48)
    return{x:Math.round(a.x+a.w/2),y:Math.round((a.y+a.h+b.y)/2),across:Math.round(b.y-a.y-a.h)};
  if(Math.abs(a.y-b.y)<=2&&b.x>=a.x+a.w&&b.x-a.x-a.w<48)
    return{x:Math.round((a.x+a.w+b.x)/2),y:Math.round(a.y+a.h/2),across:Math.round(b.x-a.x-a.w)};
  return null;
};
/** Every gap narrower than the keep-off between two of the boxes: the places CF-C012 keeps a sticker out of. */
const tightGaps=(boxes)=>{
  const out=[];
  for(let i=0;i<boxes.length;i+=1)for(let j=i+1;j<boxes.length;j+=1){
    const g=gapBetween(boxes[i],boxes[j]);
    if(g&&g.across>0)out.push(g);
  }
  return out;
};
/** A side of one of `sel`'s boxes with card glass at 23 px out — refused — and at the keep-off or beyond — accepted.
 *  Measured, not assumed, because which side has glass where depends on the layout. */
const sideWithRoom=(page,sel)=>page.evaluate(({sel,CONTROL,KEEP_OFF})=>{
  const boxes=[...document.querySelectorAll(CONTROL.split(', ').map((c)=>`.jr-stage ${c}`).join(', '))].map((e)=>{
    const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden')return null;
    const r=e.getBoundingClientRect();return r.width&&r.height?{x:r.left,y:r.top,width:r.width,height:r.height}:null;}).filter(Boolean);
  const dist=(p)=>boxes.length?Math.min(...boxes.map((b)=>Math.hypot(Math.max(b.x-p.x,0,p.x-(b.x+b.width)),Math.max(b.y-p.y,0,p.y-(b.y+b.height))))):Infinity;
  const glass=(p)=>{const e=document.elementFromPoint(Math.round(p.x),Math.round(p.y));
    return!!e&&!!e.closest('.jr-stage')&&!e.closest(CONTROL)&&!e.querySelector(CONTROL)&&!!e.closest('#panel');};
  const at=(p)=>({x:Math.round(p.x),y:Math.round(p.y)});
  const EDGES=[['left',(b,d)=>({x:b.x-d,y:b.y+b.height/2})],
    ['right',(b,d)=>({x:b.x+b.width+d,y:b.y+b.height/2})],
    ['above',(b,d)=>({x:b.x+b.width/2,y:b.y-d})],
    ['below',(b,d)=>({x:b.x+b.width/2,y:b.y+b.height+d})]];
  const tiles=[...document.querySelectorAll(sel)].map((e)=>e.getBoundingClientRect());
  for(const[where,atEdge]of EDGES)for(const t of tiles){
    const near=at(atEdge(t,23));
    if(!glass(near)||dist(near)>=KEEP_OFF)continue;
    for(let d=KEEP_OFF+1;d<=KEEP_OFF+16;d+=1){
      const far=at(atEdge(t,d));
      if(glass(far)&&dist(far)>=KEEP_OFF)return{where,near,nd:Math.round(dist(near)*10)/10,far,fd:Math.round(dist(far)*10)/10};
    }
  }
  return null;
},{sel,CONTROL,KEEP_OFF});

/* --- bringing a control under a sticker, the way a visitor does -------------------------------------------- */
/** A sticker keeps its place as a fraction of the stage, so a change of layout moves a control under one that was
 *  dropped on a free place. Since CF-C012 the place must be glass and keep its distance from every control painted
 *  there at the moment of the drop, so the route is: read the answer tiles' boxes as fractions while the window is
 *  REST, take the window to the desk size DROP and search there for the accepted place that lies inside one of those
 *  fractions, drop, then take the window back to REST — where the tile is under the sticker again. A 4 px grid: the
 *  deepest place it finds at 1440x900 lies 48.7 px inside the box of a 1440x560 tile and 80.4 px clear of every
 *  control painted there, and the sticker it drops then rests 29.6 px inside that tile's every edge. */
const DROP={width:1440,height:900},REST={width:1440,height:560},PLACE_STEP=4;
/** Each answer tile's border box as a fraction of the stage, as the window stands. */
const tileRects=(page)=>page.evaluate(()=>{const st=document.querySelector('.jr-stage').getBoundingClientRect();
  return [...document.querySelectorAll('.jr-opt')].map((e)=>{const r=e.getBoundingClientRect();
    return{x0:(r.x-st.left)/st.width,x1:(r.x+r.width-st.left)/st.width,
      y0:(r.y-st.top)/st.height,y1:(r.y+r.height-st.top)/st.height};});});
/** The places a drop is accepted at, in the window as it stands, that lie inside one of `rects` — the fractions of
 *  the tiles as the window REST. Deepest inside its rect first: each with the tile, the room it keeps from every
 *  control painted here and that depth, all in the px of this window. */
const shelteredPlaces=(page,rects)=>page.evaluate(({rects,CONTROL,KEEP_OFF,PLACE_STEP})=>{
  const st=document.querySelector('.jr-stage').getBoundingClientRect();
  const boxes=[...document.querySelectorAll(CONTROL.split(', ').map((c)=>`.jr-stage ${c}`).join(', '))].map((e)=>{
    const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden')return null;
    const r=e.getBoundingClientRect();return r.width&&r.height?{x:r.left,y:r.top,width:r.width,height:r.height}:null;}).filter(Boolean);
  const dist=(x,y)=>boxes.length?Math.min(...boxes.map((b)=>Math.hypot(Math.max(b.x-x,0,x-(b.x+b.width)),Math.max(b.y-y,0,y-(b.y+b.height))))):Infinity;
  const free=(x,y)=>{const e=document.elementFromPoint(Math.round(x),Math.round(y));
    return!!e&&!!e.closest('.jr-stage')&&!e.closest(CONTROL)&&!e.querySelector(CONTROL);};
  const out=[];
  for(let y=Math.ceil(st.top)+1;y<st.bottom-1;y+=PLACE_STEP){
    for(let x=Math.ceil(st.left)+1;x<st.right-1;x+=PLACE_STEP){
      if(!free(x,y))continue;
      const d=dist(x,y);if(d<KEEP_OFF)continue;
      const fx=(x-st.left)/st.width,fy=(y-st.top)/st.height;
      rects.forEach((b,i)=>{if(fx<b.x0||fx>b.x1||fy<b.y0||fy>b.y1)return;
        out.push({x:Math.round(x),y:Math.round(y),i,d:Math.round(d*10)/10,
          depth:Math.round(Math.min((fx-b.x0)*st.width,(b.x1-fx)*st.width,
            (fy-b.y0)*st.height,(b.y1-fy)*st.height)*10)/10});});
    }
  }
  return out.sort((a,b)=>b.depth-a.depth||b.d-a.d);
},{rects,CONTROL,KEEP_OFF,PLACE_STEP});
/** Park the pointer where nothing is hovered before reading a layout: a hovered answer tile is nudged 3 px to the
 *  left by the app's own CSS, which is more than the 2 px the assertions below allow. */
const offTiles=async(page)=>{const [p]=await freePoints(page,1,{min:0});
  assert.ok(p,'a place on the photograph that is no control’s');await page.mouse.move(p.x,p.y);await rest(page);};

/** A fresh visit stopped on the seat question, at rest. */
async function openVisit({tag='check',...options}={}){
  const context=await browser.newContext({viewport:{width:1440,height:900},...options});
  const page=await context.newPage();
  watch(page,tag);
  await page.goto(base+'/self-assessment-tool.html');
  await page.locator('#begin').click();
  await page.waitForSelector('.jr-q-prompt',{state:'visible'});
  await rest(page);
  return {context,page};
}
const settled=(page,before)=>page.waitForFunction((t)=>document.body.classList.contains('has-report')
  ||!document.querySelector('.jr-q-prompt')||document.querySelector('.jr-q-prompt').textContent!==t,before,{timeout:T.question});
/** Answer the seat question, so a travel question shows: there the photograph has room to carry a sticker across. */
async function toTravel(page){
  const before=await page.locator('.jr-q-prompt').textContent();
  await page.locator('.jr-opt').first().click();
  await settled(page,before);
  await rest(page);
  assert.equal(await mode(page),'travel','on a travel question');
}
const handFull=(page)=>until(page,'the hand holds its shape again',()=>{const c=getComputedStyle(document.querySelector('.jr-stage')).cursor;
  return !c.startsWith('url(')||c.includes('%3Csvg%20x%3D');});
/** Wait for the shape to be back in the hand, which is the state `stickers.js` itself checks before a click drops
 *  one: a throw-away empties the hand and takes the shape up again 450 ms later, so a click that follows one has
 *  to wait for that, not for a frame. `--hand` on the stage is the cursor with the shape drawn in its palm. */
const shapedHand=(page)=>until(page,'the shape back in the hand, as after any drop',
  ()=>document.querySelector('.jr-stage').style.getPropertyValue('--hand').includes('%3Csvg%20x%3D'));
/** Put these places on an empty stage, oldest first, by clicking each one: the only way a sticker gets there, and the
 *  hand needs its shape back before the next click counts. The reload that leaves the stage empty is also what takes
 *  each case back to the question it is working on, so no case inherits another’s stickers. Returns what is kept. */
async function seeded(page,points){
  await page.reload();
  await page.waitForSelector('.jr-q-prompt',{state:'visible'});
  await rest(page);
  assert.equal(await total(page),0,'a reload leaves the stage with nothing on it');
  for(const p of points){
    await page.mouse.click(p.x,p.y);
    await handFull(page);
  }
  await rest(page);
  assert.equal(await total(page),points.length,`${points.length} stickers dropped on the stage`);
  return layer(page);
}
/** Answer every question left through the page's own click, so a journey can end while a mouse button is held. */
async function finishByClick(page){
  for(let i=0;i<25;i++){
    if(await page.evaluate(()=>document.body.classList.contains('has-report')))return;
    const before=await page.locator('.jr-q-prompt').textContent();
    const done=await page.evaluate((CONTROL)=>{const e=document.querySelector('.jr-opt[data-id="regular"]')||document.querySelector('.jr-opt');
      if(!e||e.closest(CONTROL)!==e)throw Error('no answer to click');e.click();return true;},CONTROL);
    assert.ok(done,'an answer was clicked');
    await settled(page,before);
    await rest(page);
  }
  throw Error('the journey did not reach the report');
}
/** The pointer drawn as drop-shot draws it: the cursor the page really shows at that place. */
const fakePointer=(page,p)=>page.evaluate(({x,y})=>{
  const img=document.createElement('img');img.id='fake-pointer';
  img.style.cssText='position:fixed;z-index:99999;pointer-events:none;width:48px;height:48px';
  document.body.append(img);
  const tick=()=>{const el=document.elementFromPoint(x,y),c=el?getComputedStyle(el).cursor:'';
    const m=/url\("([^"]+)"\)\s+(\d+)\s+(\d+)/.exec(c||'');
    if(m){const svg=decodeURIComponent(m[1]);img.src=m[1];img.style.left=(x-+m[2])+'px';img.style.top=(y-+m[3])+'px';
      img.dataset.kind=m[1].includes('%3Csvg%20x%3D')?'holding':'empty';
      img.dataset.gesture=(/data-gesture="([a-z-]+)"/.exec(svg)||[,'(unnamed)'])[1];}
    requestAnimationFrame(tick);};
  tick();
},p);
const pointerLook=(page)=>page.evaluate(()=>{const i=document.querySelector('#fake-pointer');return i?{kind:i.dataset.kind,gesture:i.dataset.gesture}:null;});

try{
  /* --- 1 to 4: one visit, a hover, a carry of the same sticker, the reload that keeps it, then a click on top --- */
  const a=await openVisit({tag:'carry'});
  const s={};
  try{
    await check('1. a hover over a sticker on the photograph asks for the pinching hand with its fingers open; off it the hand holds its shape',async()=>{
      const {page}=a;
      await toTravel(page);
      s.spots=await freePoints(page,60,{min:80});
      assert.ok(s.spots.length>=20,`${s.spots.length} places on the photograph with room all around them`);
      s.start=s.spots[0];
      s.target=s.spots.find((p)=>p!==s.start&&distance(p,s.start)>=170&&distance(p,s.start)<=230);
      assert.ok(s.target,`a place 200 px from the start: ${JSON.stringify(s.spots.slice(0,8).map((p)=>Math.round(distance(p,s.start))))}`);
      s.beside=s.spots.find((p)=>p!==s.start&&p!==s.target&&distance(p,s.start)>=80&&distance(p,s.target)>=80);
      assert.ok(s.beside,'a place for a second sticker, clear of the two in play');
      s.other=s.spots.find((p)=>p!==s.start&&p!==s.target&&p!==s.beside&&distance(p,s.start)>=80&&distance(p,s.target)>=80);
      assert.ok(s.other,'and a third');
      await seeded(page,[s.beside,s.start,s.other]);
      const on=await sticker(page,1);
      assert.ok(on,'the middle sticker is on the page');
      assert.equal(on.pe,'none','a sticker is out of the pointer’s way');
      const under=await glove(page,on);
      assert.equal(under.sticker,false,'what the page finds under a sticker is the place behind it');
      assert.equal(under.ctl,false,'and that place is not a control');
      assert.equal(under.gesture,'pinch','before any pointer moves there, the hand holds its shape');
      await page.mouse.move(on.x,on.y);
      const over=await glove(page,on);
      assert.equal(over.gesture,'pinch',`the same pinching hand over a sticker, not ${over.gesture}`);
      assert.equal(over.holding,false,'with nothing in it: the hand that has just let a shape go');
      assert.deepEqual(over.turned,['24','-20','24','-20'],`and its fingers turned apart: ${over.turned.join(',')}`);
      assert.match(over.wearing,/^url\("data:image\/svg\+xml,/,'worn by the very element under the pointer');
      assert.equal(on.wearing,null,'the sticker itself wears nothing');
      assert.deepEqual(await worn(page),[over.cls],'and only that one element wears it');
      const aside=await asideFrom(page,on,70);
      await page.mouse.move(aside.x,aside.y);
      const off=await glove(page,aside);
      assert.equal(off.gesture,'pinch',`the pinching hand off the sticker, not ${off.gesture}`);
      assert.equal(off.holding,true,'and its shape still in it');
      assert.deepEqual(off.turned,[],'fingers closed on it');
      assert.deepEqual(over.hot,off.hot,'the two frames point at the same place, so the hand does not jump as it opens');
      assert.deepEqual(await worn(page),[],'the borrowed cursor is given back as the pointer leaves');
      await page.mouse.move(on.x,on.y);
      assert.equal((await glove(page,on)).holding,false,'and the empty hand again back on it');
      await page.mouse.move(aside.x,aside.y);
      await page.mouse.move(on.x,on.y);
      await fakePointer(page,on);
      await until(page,'the drawn pointer took the empty hand',()=>{const i=document.querySelector('#fake-pointer');return!!i&&i.dataset.kind==='empty'&&i.dataset.gesture==='pinch';});
      assert.deepEqual(await pointerLook(page),{kind:'empty',gesture:'pinch'},'the shot is of the hand that has let go');
      assert.equal(await lifted(page),0,'nothing is lifted by hovering alone');
      assert.equal(await total(page),3,'and hovering adds nothing to the layer');
      await page.screenshot({path:resolve('work/review-shots','sticker-move-hover.png')});
    });

    await check('2. a drag of 200 px carries the sticker under the pointer and keeps the new place in the same order',async()=>{
      const {page}=a;
      const centre=await sticker(page,1);
      const from=point(centre);
      assert.ok(near(centre,from,1),'the pointer takes hold of its centre');
      const before=await layer(page);
      await page.mouse.move(from.x,from.y);
      await page.mouse.down();
      const steps=8;
      let last=from;
      for(let i=1;i<=steps;i++){
        const at=point({x:from.x+(s.target.x-from.x)*i/steps,y:from.y+(s.target.y-from.y)*i/steps});
        await page.mouse.move(at.x,at.y);
        const it=await sticker(page,1);
        assert.ok(near(it,at,2),`step ${i}: its centre is ${distance(it,at).toFixed(1)} px off the pointer`);
        assert.equal(it.moving,true,`step ${i}: it is the one being carried`);
        assert.equal(await lifted(page),1,`step ${i}: and the only one lifted`);
        assert.equal(await total(page),3,`step ${i}: nothing added to the layer and nothing lost`);
        last=at;
        if(i===4){
          const held=await glove(page,at);
          assert.equal(held.gesture,'pinch',`the hand pinches all the way, not ${held.gesture}`);
          assert.equal(held.holding,false,'with nothing in it');
          await fakePointer(page,at);
          await until(page,'the drawn pointer took the empty hand',()=>{const i=document.querySelector('#fake-pointer');return!!i&&i.dataset.kind==='empty';});
          assert.equal((await sticker(page,1)).moving,true,'the shot is of a lifted sticker');
          await page.screenshot({path:resolve('work/review-shots','sticker-move-drag.png')});
        }
      }
      assert.ok(distance(from,last)>=150,`it travelled ${distance(from,last).toFixed(0)} px`);
      await page.mouse.up();
      await rest(page);
      const at=await sticker(page,1);
      assert.ok(near(at,s.target,2),`it ends where it was let go, ${distance(at,s.target).toFixed(1)} px off`);
      assert.equal(at.moving,false,'nothing left lifted');
      assert.equal(await total(page),3,'the same three stickers');
      assert.deepEqual(await worn(page),[],'and nothing wearing a cursor');
      const after=await layer(page);
      assert.equal(after.length,3,'the page still keeps three');
      assert.deepEqual(after.filter((_,i)=>i!==1),before.filter((_,i)=>i!==1),'the others are as they were, in the same order');
      const box=await stageBox(page);
      const want={x:round4((s.target.x-box.x)/box.width),y:round4((s.target.y-box.y)/box.height)};
      assert.ok(Math.abs(after[1].x-want.x)<0.005&&Math.abs(after[1].y-want.y)<0.005,
        `its place is the new one, kept as a fraction of the stage: ${JSON.stringify(after[1])} against ${JSON.stringify(want)}`);
      assert.ok(Math.abs((at.x-box.x)/box.width-after[1].x)<0.002&&Math.abs((at.y-box.y)/box.height-after[1].y)<0.002,
        'and the element is drawn at the place the page keeps it at');
      assert.ok(Math.abs(at.left-after[1].x*100)<0.1&&Math.abs(at.top-after[1].y*100)<0.1,'and what is drawn is what the page keeps');
      const beside=await asideFrom(page,at,90);
      await page.mouse.move(beside.x,beside.y);
      await page.mouse.move(at.x,at.y);
      const hovering=await glove(page,at);
      assert.equal(hovering.gesture,'pinch',`the hover asks for the open-fingered placing hand where it came to rest, not ${hovering.gesture}`);
      assert.equal(hovering.holding,false,'with nothing in it: the hand of the frame right after a drop');
      s.released=at;
    });

    await check('3. a reload leaves the stage with no sticker at all',async()=>{
      const {page}=a;
      assert.ok(s.released,'the drag came first');
      assert.equal(await total(page),3,'three were on the stage before it');
      await page.reload();
      await page.waitForSelector('.jr-q-prompt',{state:'visible'});
      await rest(page);
      assert.equal(await mode(page),'travel','the visit resumed on the same question');
      assert.equal(await total(page),0,'none of them came back');
      assert.equal(await page.evaluate((k)=>sessionStorage.getItem(k),KEY),null,'and nothing under the old key to come back from');
      const spots=await freePoints(page,1,{min:80});
      await page.mouse.click(spots[0].x,spots[0].y);
      await rest(page);
      assert.equal(await total(page),1,'the stage drops again as it always did');
      s.reloaded=await sticker(page,0);
    });

    await check('4. a click on a sticker that does not travel lifts it and drops none, and leaves it in its place in the list',async()=>{
      const {page}=a;
      assert.ok(s.reloaded,'the reload came first');
      // The case stands on its own now: two stickers of its own, and one of them carried to a place of its own first.
      // It is a sticker that has travelled that a click must leave where it is, in its place in the page’s list.
      const spots=await freePoints(page,3,{min:140,away:await stickerCentres(page)});
      assert.equal(spots.length,3,'three free places with room between them, clear of what is on the stage');
      await seeded(page,[spots[0],spots[1]]);
      const from=point(await sticker(page,1));
      await page.mouse.move(from.x,from.y);
      await page.mouse.down();
      await page.mouse.move(spots[2].x,spots[2].y,{steps:6});
      assert.equal(await lifted(page),1,'the drag came first: the newer sticker is being carried');
      await page.mouse.up();
      await rest(page);
      const carried=await sticker(page,1);
      assert.ok(near(carried,spots[2],2),`the drag came first: it ended ${distance(carried,spots[2]).toFixed(1)} px where the pointer was let go`);
      const on=point(carried);
      const before=await layer(page);
      await handFull(page);
      // CF-C018 authorisation 1: this click used to drop one more sticker on top of the one it pressed. It lifts it.
      await page.mouse.click(on.x,on.y);
      await rest(page);
      assert.equal(await kept(page),2,'the click on a sticker dropped no third one');
      assert.equal(await total(page),2,'and none of them leaving');
      const lifted1=await sticker(page,1);
      assert.ok(near(lifted1,on,3),`the lifted one lies under the click, ${distance(lifted1,on).toFixed(1)} px off`);
      assert.ok(near(await sticker(page,1),on,1),'the sticker that was clicked did not move');
      assert.equal(await lifted(page),1,'a click that barely travels lifts the sticker it pressed');
      await page.keyboard.press('Escape'); // let go of it, which sends it back to where it was taken from
      await rest(page);
      assert.equal(await lifted(page),0,'and the hold is over');
      const list=await layer(page);
      assert.equal(list.length,2,'the page keeps the same two');
      assert.deepEqual(list[1],before[1],'and the one that was moved kept both its place and its turn');
    });
  } finally{await a.context.close();}

  /* --- 5 to 8: one travel question, each case started from an empty stage --- */
  const b=await openVisit({tag:'nothing-else'});
  try{
    await toTravel(b.page);
    await check('5. a drag across the answer tiles answers nothing, and the tile clicked after the release still answers',async()=>{
      const {page}=b;
      const spots=await freePoints(page,2,{min:140});
      assert.equal(spots.length,2,'two free places with room between them');
      await seeded(page,[spots[0]]);
      const tiles=await centres(page,'.jr-opt');
      assert.ok(tiles.length>=2,'the question has answer tiles to cross');
      const from=point(await sticker(page,0));
      const before=await journey(page);
      const saved=await layer(page);
      await page.mouse.move(from.x,from.y);
      await page.mouse.down();
      for(const t of tiles.slice(0,2)){
        await page.mouse.move(t.x,t.y,{steps:6});
        assert.equal(await page.locator('.jr-opt.is-chosen').count(),0,'no tile took the pointer crossing it');
        assert.deepEqual(await journey(page),before,'nothing was answered on the way across');
        assert.ok(near(await sticker(page,0),{x:t.x,y:t.y},2),'the sticker followed the pointer over the tile');
      }
      assert.equal(await total(page),1,'and nothing was dropped on the way');
      await page.mouse.move(spots[1].x,spots[1].y,{steps:6});
      await page.mouse.up();
      await rest(page);
      assert.deepEqual(await journey(page),before,'the release answered nothing either');
      assert.ok(near(await sticker(page,0),spots[1],2),'the sticker came to rest where it was let go');
      assert.equal(await total(page),1,'its own click dropped nothing new');
      assert.notDeepEqual(await layer(page),saved,'and its new place is kept in the page');
      await page.mouse.click(tiles[0].x,tiles[0].y);
      const now=await journey(page);
      await settled(page,before.prompt);
      assert.notEqual((await journey(page)).prompt,before.prompt,'a tile clicked straight after a carry still answers');
      assert.equal(now.chosen,1,'and it is the one that was chosen');
      assert.equal(await total(page),1,'that click dropped nothing in the layer');
    });

    await check('6. a sticker let go with its centre on Back glides back where it was picked up, and Back did nothing',async()=>{
      const {page}=b;
      const spots=await freePoints(page,2,{min:140});
      await seeded(page,[spots[0]]);
      const back=await backButton(page);
      assert.ok(back&&back.ctl,'the question on screen has a Back button');
      const before=await journey(page);
      const saved=await layer(page);
      const from=point(await sticker(page,0));
      await page.mouse.move(from.x,from.y);
      await page.mouse.down();
      await page.mouse.move(back.x,back.y,{steps:10});
      assert.deepEqual(await journey(page),before,'nothing was answered on the way to Back');
      await page.mouse.up();
      const gliding=await sticker(page,0);
      assert.ok(gliding.animating>0,'it glides back');
      assert.equal(gliding.moving,false,'and is no longer lifted');
      assert.deepEqual(await journey(page),before,'Back was not triggered');
      assert.equal(await mode(page),'travel','still the same question');
      await rest(page);
      const home=await sticker(page,0);
      assert.ok(near(home,from,2),`back where it was picked up, ${distance(home,from).toFixed(1)} px off`);
      assert.deepEqual(await layer(page),saved,'and the page kept nothing of the carry');
      assert.equal(await lifted(page),0,'nothing left lifted');
      assert.deepEqual(await worn(page),[],'nothing left wearing a cursor');
    });

    await check('7. Escape in the middle of a carry puts it back quietly, and the next click drops as it always did',async()=>{
      const {page}=b;
      const spots=await freePoints(page,3,{min:140});
      await seeded(page,[spots[0]]);
      const before=await journey(page);
      const saved=await layer(page);
      const from=point(await sticker(page,0));
      await page.mouse.move(from.x,from.y);
      await page.mouse.down();
      const held=path(from,{x:from.x-70,y:from.y-70},4).pop();
      await page.mouse.move(held.x,held.y,{steps:4});
      assert.equal(await lifted(page),1,'it is being carried');
      await page.keyboard.press('Escape');
      assert.equal(await lifted(page),0,'Escape let go of it');
      const gliding=await sticker(page,0);
      assert.ok(gliding.animating>0,'it glides back');
      await rest(page);
      assert.ok(near(await sticker(page,0),from,2),`back where it was picked up, ${distance(await sticker(page,0),from).toFixed(1)} px off`);
      assert.deepEqual(await layer(page),saved,'the page kept nothing of the carry');
      assert.deepEqual(await worn(page),[],'nothing wearing a cursor');
      assert.deepEqual(await journey(page),before,'the question did not move');
      await page.mouse.up();
      await handFull(page);
      await page.mouse.click(spots[2].x,spots[2].y);
      await rest(page);
      assert.equal(await kept(page),2,'the next click drops a sticker as it always did');
      assert.ok(near(await sticker(page,1),spots[2],3),'right where it was clicked');
    });

    await check('8. of two overlapping stickers the newer is the one that moves and the older stays',async()=>{
      const {page}=b;
      const spots=await freePoints(page,3,{min:160});
      assert.ok(spots.length>=3,'three free places with room between them');
      // CF-C012 moved this pair's second place: straight to the right of the first lies inside the logo's keep-off,
      // so it takes the nearest 14 px direction the rule accepts. Still 14 px away, so the two still overlap.
      const side=await firstClear(page,sidesOf(spots[0],14));
      assert.ok(side,`a place 14 px from ${spots[0].x},${spots[0].y} that keeps the keep-off`);
      // CF-C018 authorisation 2: the second one is no longer clicked 14 px from the first, since a click that barely
      // travels on a sticker now lifts it. The two are dropped apart and the newer is carried onto that place, which
      // is how a visitor makes the same stack. What the case goes on to prove is word for word what it proved before.
      assert.ok(await page.evaluate(({p,CONTROL})=>{const e=document.elementFromPoint(p.x,p.y);
        return!!e&&!!e.closest('.jr-stage')&&!e.closest(CONTROL)&&!e.querySelector(CONTROL)&&!e.closest('.jr-panel');},
        {p:side,CONTROL}),'a place 14 px away is free too, so the two really lie on top of one another');
      const list=await seeded(page,[spots[0],spots[2]]);
      const start=point(await sticker(page,1));
      await page.mouse.move(start.x,start.y);
      await page.mouse.down();
      await page.mouse.move(side.x,side.y,{steps:8});
      assert.equal(await lifted(page),1,'the newer one is on its way onto the older');
      await page.mouse.up();
      await rest(page);
      await handFull(page);
      const older=await sticker(page,0);
      const newer=await sticker(page,1);
      assert.ok(distance(older,newer)<20,`the two are stacked: ${distance(older,newer).toFixed(1)} px apart`);
      await page.mouse.move(newer.x,newer.y);
      const meant=await glove(page,newer);
      assert.equal(meant.gesture,'pinch',`over the two of them the open-fingered placing hand means the newer, not ${meant.gesture}`);
      assert.equal(meant.holding,false,'empty of its shape, which is what says a sticker is meant here');
      const to=spots[1];
      await page.mouse.move(newer.x,newer.y);
      await page.mouse.down();
      await page.mouse.move(to.x,to.y,{steps:8});
      assert.ok(near(await sticker(page,1),to,2),'the newer came along');
      await page.mouse.up();
      await rest(page);
      assert.ok(near(await sticker(page,0),older,1),'the older is exactly where it was');
      assert.ok(near(await sticker(page,1),to,2),'the newer is where it was let go');
      const after=await layer(page);
      assert.equal(after.length,2,'the page still keeps two');
      assert.deepEqual(after[0],list[0],'and the older is still the older, in the same place');
    });
  } finally{await b.context.close();}

  /* --- 9: the cap, where the age of a moved sticker is what is being proven --- */
  await check('9. with 20 on the stage a moved sticker is still the oldest, so the next drop fades it out',async()=>{
    const {context,page}=await openVisit({tag:'cap'});
    try{
      await toTravel(page);
      const spots=await freePoints(page,21,{min:56});
      assert.equal(spots.length,21,'twenty-one places with room between them on the photograph');
      await seeded(page,spots.slice(0,19));
      assert.equal(await kept(page),19,'19 of them dropped by hand');
      await page.mouse.click(spots[19].x,spots[19].y);
      await handFull(page);
      await rest(page);
      assert.equal(await kept(page),20,'one dropped by hand makes twenty');
      assert.equal(await fading(page),0,'nothing fading yet');
      const oldest=point(await sticker(page,0));
      const saved=await layer(page);
      const [target]=await freePoints(page,1,{min:60,away:spots});
      assert.ok(target,'one more free place, clear of every sticker');
      await page.mouse.move(oldest.x,oldest.y);
      await page.mouse.down();
      await page.mouse.move(target.x,target.y,{steps:10});
      assert.ok(near(await sticker(page,0),target,2),'it is the oldest of them that is being carried');
      await page.mouse.up();
      await rest(page);
      const moved=await sticker(page,0);
      assert.ok(near(moved,target,2),'it came to rest on the new place');
      const list=await layer(page);
      assert.equal(list.length,20,'the page keeps twenty');
      assert.deepEqual(list.slice(1),saved.slice(1),'every other one is where it was, in the same order');
      assert.notDeepEqual(list[0],saved[0],'and only the oldest moved');
      const [last]=await freePoints(page,1,{min:60,away:[...spots,moved]});
      assert.ok(last,'and one more for the twenty-and-first');
      const runner=await sticker(page,1); // the second oldest, which takes first place when the fade has taken
      await watchFade(page);
      await page.mouse.click(last.x,last.y);
      // One look at a page that is holding its breath: the click handler adds the twenty-and-first and starts the
      // fade in the same task, and the watcher pauses it, so total, kept and fading cannot disagree with each other
      // or have drifted past the removal — which is what three round trips across 400 ms did on a busy box.
      await until(page,'the twenty-and-first to be added',()=>window.__fade.added>0,null,T.question);
      const at=await fadeState(page);
      assert.equal(at.added,1,'the twenty-and-first is the one thing that arrived');
      assert.equal(at.removed,0,'and nothing has left yet, because the watcher holds its fade open');
      assert.equal(at.total,21,'twenty-one are on the layer for the moment');
      assert.equal(at.kept,20,'twenty of them stay');
      assert.equal(at.fading,1,'and exactly one of the twenty is on its way out');
      assert.equal(at.place,0,'and it is the first in the layer: the moved one is as old as it was');
      assert.ok(near(at.at,moved,2),`the sticker that left stood where the moved one came to rest, ${distance(at.at,moved).toFixed(1)} px off`);
      await letFadeFinish(page);
      await rest(page);
      assert.equal(await total(page),20,'the fade took it off the page');
      assert.equal(await fading(page),0,'nothing left fading');
      assert.ok(near(await sticker(page,0),runner,2),'and the next oldest leads the layer now');
      const after=await layer(page);
      assert.equal(after.length,20,'twenty are kept again');
      assert.deepEqual(after[0],list[1],'and the next oldest leads them now');
    } finally{await context.close();}
  });

  /* --- 10: a sticker that lies on something the visitor uses --- */
  await check('10. a sticker lying on a control leaves that control one click away and cannot be picked up from there',async()=>{
    const {context,page}=await openVisit({tag:'over-control',viewport:REST});
    try{
      await toTravel(page);
      // The control comes under the sticker by the only route a visitor has: it is dropped on a free place, and the
      // layout under it then changes. Nothing here writes the sticker down anywhere.
      await offTiles(page);
      const rects=await tileRects(page);
      assert.ok(rects.length>=1,'the question has a tile to lie on');
      await page.setViewportSize(DROP);
      await offTiles(page);
      const places=await shelteredPlaces(page,rects);
      assert.ok(places.length>=1,`no accepted place at ${DROP.width}x${DROP.height} lies inside a tile of ${REST.width}x${REST.height}: ${JSON.stringify(rects)}`);
      const at=places[0];
      await page.mouse.click(at.x,at.y);
      await handFull(page);
      await page.setViewportSize(REST);
      await offTiles(page);
      const tile=(await boxesOf(page,'.jr-opt'))[at.i];
      const on=point(await sticker(page,0));
      const inside=Math.round(Math.min(on.x-tile.x,tile.x+tile.w-on.x,on.y-tile.y,tile.y+tile.h-on.y)*10)/10;
      assert.ok(inside>=4,`a sticker lies on the answer tile it was aimed at — ${inside} px inside every edge of the tile at ${tile.x},${tile.y} ${tile.w}x${tile.h}, from the place ${at.x},${at.y} of ${DROP.width}x${DROP.height} that was ${at.depth} px inside that tile's box and ${at.d} px clear of every control there`);
      const here=await glove(page,on);
      assert.equal(here.ctl,true,'what the page finds there is the tile, not the sticker');
      assert.equal(here.sticker,false,'the sticker is not what the pointer meets');
      await page.mouse.move(on.x,on.y);
      const hov=await glove(page,on);
      assert.equal(hov.gesture,'pinch','the hover does not ask for the open hand over a control');
      assert.equal(hov.holding,true,'the hand still holds its shape there');
      assert.deepEqual(await worn(page),[],'and nothing borrowed a cursor');
      const before=await journey(page);
      await page.mouse.click(on.x,on.y);
      await settled(page,before.prompt);
      const now=await journey(page);
      assert.notEqual(now.prompt,before.prompt,'one click there answers, as it always did');
      assert.notEqual(now.saved,before.saved,'and the answer is saved');
      assert.equal(await total(page),1,'and it dropped nothing new');
      // The second change of layout is the question that is up now: its tiles are the same width and shallower, and
      // begin lower, and the sticker kept its fraction of the stage — so it lies inside one of them here as well.
      await offTiles(page);
      const from=point(await sticker(page,0));
      const onControl=await glove(page,from);
      assert.equal(onControl.ctl,true,`it lies on a control still — ${onControl.cls||'nothing'} at ${from.x},${from.y}, where this question’s tiles rest at ${JSON.stringify(await centres(page,'.jr-opt'))}`);
      const saved=await layer(page);
      const [to]=(await freePoints(page,1,{min:140}));
      assert.ok(to,'a free place to try and carry it to');
      await page.mouse.move(from.x,from.y);
      await page.mouse.down();
      for(const p of path(from,to,5)){
        await page.mouse.move(p.x,p.y);
        assert.equal(await lifted(page),0,'it cannot be picked up off a control');
        assert.ok(near(await sticker(page,0),from,1),'it stays on the control');
      }
      await page.mouse.up();
      await rest(page);
      assert.ok(near(await sticker(page,0),from,1),'and after the release it is still on the control');
      const after=await layer(page);
      assert.deepEqual(after[0],saved[0],'its place is exactly what it was in the layer’s list');
      assert.equal(after.length,saved.length+1,'the press that could not pick it up ended as the click it always was: one dropped on the free place');
      assert.ok(near(await sticker(page,1),to,3),'there, where the pointer was let go');
    } finally{await context.close();}
  });

  /* --- 11: the question moving under a carried sticker --- */
  await check('11. an answer and a journey that end while a sticker is carried leave nothing lifted, worn or moved',async()=>{
    const {context,page}=await openVisit({tag:'ending'});
    try{
      await toTravel(page);
      const spots=await freePoints(page,4,{min:140});
      assert.equal(spots.length,4,'four free places to work with');
      await seeded(page,[spots[0]]);
      const from=point(await sticker(page,0));
      const held=path(from,{x:from.x+90,y:from.y},6).pop();
      await page.mouse.move(from.x,from.y);
      await page.mouse.down();
      await page.mouse.move(held.x,held.y,{steps:6});
      assert.equal(await lifted(page),1,'it is being carried');
      await page.locator('.jr-opt').first().focus();
      const prompt=await page.locator('.jr-q-prompt').textContent();
      await page.keyboard.press('Enter');
      await settled(page,prompt);
      assert.equal(await lifted(page),1,'the carry goes on: it is a question still');
      assert.ok(near(await sticker(page,0),held,2),'and the sticker is still under the pointer');
      assert.equal(await total(page),1,'the answer added nothing to the free layer');
      const free=(await freePoints(page,1,{min:140,away:[held]}))[0];
      await page.mouse.move(free.x,free.y,{steps:6});
      await page.mouse.up();
      await rest(page);
      assert.equal(await lifted(page),0,'nothing left lifted');
      assert.deepEqual(await worn(page),[],'nothing left wearing a cursor');
      assert.ok(near(await sticker(page,0),free,2),'it settled where the pointer let go');
      assert.equal(await total(page),1,'one free sticker, no more');
      // now let the journey end while a sticker is carried
      const home=await sticker(page,0);
      const carrying=point(home);
      const keptBefore=await layer(page);
      await page.mouse.move(carrying.x,carrying.y);
      await page.mouse.down();
      await page.mouse.move(carrying.x-70,carrying.y,{steps:6});
      assert.equal(await lifted(page),1,'carried again');
      await finishByClick(page);
      const ended=await journey(page);
      assert.equal(await lifted(page),0,'the carry ended with the question');
      assert.equal(await mode(page),'results','the report is up');
      await rest(page);
      // The layer is hidden on the report, so where it went back to is read from what is drawn, not from a box.
      const gone=await sticker(page,0);
      assert.ok(Math.abs(gone.left-home.left)<0.01&&Math.abs(gone.top-home.top)<0.01,'the sticker went back to where it was picked up');
      assert.deepEqual(await layer(page),keptBefore,'the page kept nothing of the carry');
      assert.deepEqual(await worn(page),[],'nothing left wearing a cursor');
      await page.mouse.up();
      // The release of a carry that was cancelled eats its own one click; after that the page is ordinary again.
      await page.mouse.click(spots[3].x,spots[3].y);
      assert.equal(await kept(page),1,'and nothing was dropped on the report');
      assert.deepEqual(await journey(page),ended,'the clicks after it left the journey where the report left it');
      await page.click('#restart');
      await rest(page);
      assert.equal(await mode(page),'intro','"Start again" works afterwards');
      assert.equal(await total(page),0,'its stickers gone with it');
    } finally{await context.close();}
  });

  /* --- 12: reduced motion --- */
  await check('12. with motion reduced the carry moves the sticker with nothing animating, and it settles and returns at once',async()=>{
    const {context,page}=await openVisit({tag:'reduced',reducedMotion:'reduce'});
    try{
      await toTravel(page);
      const spots=await freePoints(page,2,{min:160});
      assert.equal(spots.length,2,'two free places with room between them');
      await seeded(page,[spots[0]]);
      assert.equal(await page.evaluate(()=>[...document.querySelectorAll('.jr-sticker-free')].filter((s)=>s.getAnimations().length).length),0,
        'the sticker a drop leaves behind is at rest with nothing animating');
      const from=point(await sticker(page,0));
      const saved=await layer(page);
      await page.mouse.move(from.x,from.y);
      await page.mouse.down();
      for(const p of path(from,spots[1],5)){
        await page.mouse.move(p.x,p.y);
        const it=await sticker(page,0);
        assert.equal(it.moving,true,'it is lifted');
        assert.equal(it.animating,0,'with nothing animating about it');
        assert.ok(near(it,p,2),`and it is under the finger of the mouse, ${distance(it,p).toFixed(1)} px off`);
      }
      await page.mouse.up();
      const at=await sticker(page,0);
      assert.equal(at.moving,false,'let go');
      assert.equal(at.animating,0,'nothing animates the settle either');
      assert.ok(near(at,spots[1],2),'it is at the release point at once');
      assert.notDeepEqual(await layer(page),saved,'and the page kept its new place');
      const back=await backButton(page);
      assert.ok(back,'the question has a Back button');
      const held=point(await sticker(page,0));
      const saved2=await layer(page);
      await page.mouse.move(held.x,held.y);
      await page.mouse.down();
      await page.mouse.move(back.x,back.y,{steps:6});
      await page.mouse.up();
      const home=await sticker(page,0);
      assert.ok(near(home,held,1),`back at once, ${distance(home,held).toFixed(1)} px off where it was picked up`);
      assert.equal(home.animating,0,'with nothing gliding');
      assert.deepEqual(await layer(page),saved2,'and the page was left as it was');
      assert.equal(await mode(page),'travel','Back did not take the question away');
    } finally{await context.close();}
  });

  /* --- 13: a finger, on a phone --- */
  await check('13. 360x740 with a finger: the drag carries the sticker, the page neither scrolls nor zooms, a tap drops one',async()=>{
    const {context,page}=await openVisit({tag:'phone',viewport:{width:360,height:740},hasTouch:true});
    try{
      assert.equal(await page.evaluate(()=>matchMedia('(hover: hover) and (pointer: fine)').matches),false,'a finger, not a cursor');
      const spots=await freePoints(page,3,{min:110,pad:30,onCard:true});
      assert.ok(spots.length>=2,'a stretch of the card with room all around it and no control in the element there');
      await seeded(page,[spots[0]]);
      const cdp=await context.newCDPSession(page);
      const tp=(x,y)=>({x,y,radiusX:10,radiusY:10,force:1,id:1});
      const touch=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[p]:[]});
      await page.evaluate(()=>{
        window.__scroll=[];window.__cancel=0;
        addEventListener('scroll',(e)=>window.__scroll.push(String(e.target===document?'document':e.target.className||e.target.tagName).slice(0,18)),true);
        addEventListener('pointercancel',()=>{window.__cancel+=1;},true);
        window.__offsets=()=>({y:scrollY,x:scrollX,
          inner:[...document.querySelectorAll('.jr-q,.jr-panel')].map((e)=>[String(e.className).split(' ')[0],e.scrollTop,e.scrollLeft])});
      });
      const offsets=async()=>{
        const o=await page.evaluate(()=>window.__offsets());
        const s=await page.evaluate(()=>window.visualViewport?{scale:window.visualViewport.scale}:null);
        return{...o,...s};
      };
      const from=point(await sticker(page,0));
      const before=await offsets();
      const saved=await layer(page);
      await touch('touchStart',tp(from.x,from.y));
      assert.equal(await page.evaluate(()=>document.querySelector('.jr-stage').style.touchAction),'none',
        'the stage leaves the panning rules while the press holds');
      // registered after the app's own touchmove listener, so it sees what the app decided about each move
      await page.evaluate(()=>{window.__p1=[];addEventListener('touchmove',(e)=>window.__p1.push(e.defaultPrevented),false);});
      for(const p of path(from,spots[1],6)){
        await touch('touchMove',tp(p.x,p.y));
        const it=await sticker(page,0);
        assert.ok(it.moving,`the finger carries it at ${p.x},${p.y}`);
        assert.ok(near(it,p,2),`its centre is ${distance(it,p).toFixed(1)} px off the finger`);
        assert.notEqual((await glove(page,p)).gesture,'open','a finger gets no hover gesture on the way');
      }
      assert.deepEqual(await page.evaluate(()=>window.__p1),[true,true,true,true,true,true],
        'every touchmove of the carry is cancelled: that is what keeps the page from scrolling or zooming');
      assert.deepEqual(await offsets(),before,'and nothing scrolled or zoomed');
      assert.equal(await page.evaluate(()=>window.__scroll.length),0,'not one scroll event');
      assert.equal(await page.evaluate(()=>window.__cancel),0,'and no pointercancel took the finger away');
      await touch('touchEnd',null);
      await rest(page);
      assert.equal(await lifted(page),0,'it let go of the sticker');
      assert.equal(await page.evaluate(()=>document.querySelector('.jr-stage').style.touchAction),'','and the page may be panned again');
      assert.ok(near(await sticker(page,0),spots[1],2),'the sticker is where the finger left it');
      assert.notDeepEqual(await layer(page),saved,'and the page kept its new place');
      assert.deepEqual(await worn(page),[],'and nothing is left wearing a cursor');
      // the same swipe where no sticker lies: the page keeps it, and nothing is carried
      const [plain]=await freePoints(page,1,{min:45,pad:30,onCard:true,away:await stickerCentres(page)});
      assert.ok(plain,'a free place with no sticker on it');
      await page.evaluate(()=>{window.__scroll=[];window.__cancel=0;});
      await touch('touchStart',tp(plain.x,plain.y));
      await page.evaluate(()=>{window.__p2=[];addEventListener('touchmove',(e)=>window.__p2.push(e.defaultPrevented),false);});
      for(const p of path(plain,{x:plain.x,y:Math.max(30,plain.y-200)},6))await touch('touchMove',tp(p.x,p.y));
      await touch('touchEnd',null);
      await rest(page);
      assert.equal(await lifted(page),0,'off a sticker the same swipe carries nothing');
      assert.ok((await page.evaluate(()=>window.__p2)).every((v)=>v===false),'a swipe that is not a carry is left to the page');
      assert.ok(await page.evaluate(()=>window.__cancel>0),'and there the page does take the finger: this is what a carry avoids');
      assert.equal(await total(page),1,'and it dropped nothing');
      // a tap still drops exactly one
      const count=await total(page);
      await page.touchscreen.tap(spots[0].x,spots[0].y);
      await rest(page);
      assert.equal(await total(page),count+1,'a tap drops exactly one sticker');
      assert.ok(near(await sticker(page,1),spots[0],4),'right where the finger came down');
      const wide=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,inner:innerWidth}));
      assert.ok(wide.scroll<=wide.inner,`no horizontal overflow: ${JSON.stringify(wide)}`);
      assert.equal(await lifted(page),0,'nothing left lifted at the end');
    } finally{await context.close();}
  });

  /* --- 14: a press that begins on something the visitor uses is never a carry --- */
  await check('14. a press begun on a control lifts nothing, leaves that control its own click and ends as a drop',async()=>{
    const {context,page}=await openVisit({tag:'over-control'});
    try{
      await toTravel(page);
      const spots=await freePoints(page,2,{min:140});
      assert.equal(spots.length,2,'two free places with room between them');
      await seeded(page,[spots[0]]);
      const on=await sticker(page,0);
      const here=await glove(page,on);
      assert.equal(here.ctl,false,'a sticker the page can hold lies on a free place — a click never puts one on a control');
      assert.equal(here.sticker,false,'and what the pointer meets there is the place, not the sticker');
      const back=await backButton(page);
      assert.ok(back&&back.ctl,'the question on screen has a Back button to begin a press on');
      const before=await journey(page);
      const saved=await layer(page);
      await page.mouse.move(back.x,back.y);
      await page.mouse.down();
      for(const p of path(back,spots[1],5)){
        await page.mouse.move(p.x,p.y);
        assert.equal(await lifted(page),0,'a press begun on a control lifts nothing, not even the sticker it crosses');
        assert.ok(near(await sticker(page,0),on,1),'it stays on its place');
        assert.deepEqual(await journey(page),before,'and nothing was answered on the way');
      }
      await page.mouse.up();
      await rest(page);
      assert.equal(await mode(page),'travel','Back was not triggered: the click went to the place they both stand on');
      assert.ok(near(await sticker(page,0),on,1),'and after the release the sticker is still on its place');
      const after=await layer(page);
      assert.deepEqual(after[0],saved[0],'its place is exactly what the page kept before the press');
      assert.equal(after.length,saved.length+1,'the press that could not pick a sticker up ended as the click it always was: one dropped on the free place');
      assert.ok(near(await sticker(page,1),spots[1],3),'there, where the pointer was let go');
      assert.deepEqual(await worn(page),[],'and nothing is left wearing a cursor');
    } finally{await context.close();}
  });

  /* --- 15: the bin a carry brings out, where it sits, and what the caption does under it --- */
  await check('15. no bin before a carry; a carry brings it out 12 px from the stage’s right edge and 12 px above its bottom, and the caption beside it stays as it is',async()=>{
    const {context,page}=await openVisit({tag:'bin-show'});
    try{
      await toTravel(page);
      const parked=await bin(page);
      assert.equal(parked.there,true,'the layer carries a bin the whole time');
      assert.equal(parked.painted,false,'and nothing of it is on screen before a carry');
      assert.equal(parked.out,false,'nothing carries the class that shows it');
      assert.equal(parked.hasBin,false,'the stage does not know of it either');
      assert.equal(parked.aria,'true','it is hidden from anyone reading the page');
      assert.equal(parked.focusable,false,'it cannot be focused');
      assert.equal(parked.pe,'none','and it takes no click of its own');
      assert.equal(parked.icon.emoji,false,'no emoji in it: the bin is one inline SVG');
      assert.equal(parked.icon.fill,'none','line-drawn like the seat chooser’s icons');
      assert.equal(parked.icon.stroke,'1.5px',`its strokes are 1.5 px, not ${parked.icon.stroke}`);
      assert.ok(parked.icon.paths>=3,`the bin is drawn in ${parked.icon.paths} strokes`);
      assert.equal(parked.round,true,'and a circle, not a rounded square');
      assert.equal(parked.inLayerBox,true,'its box is inside the layer it rides in');
      assert.equal(parked.w,64,'a 64 px button at this width');
      assert.equal(parked.h,parked.w,'and no ellipse');
      assert.ok(Math.abs(parked.offStage.right-12)<1,`${parked.offStage.right} px from the stage’s right edge`);
      assert.ok(Math.abs(parked.offStage.bottom-12)<1,`${parked.offStage.bottom} px above the stage’s bottom edge`);
      assert.equal(parked.scale,0.86,'waiting at 0.86 of its box, so it has somewhere to grow from');
      const spots=await binSpots(page,2,{min:200});
      assert.equal(spots.length,2,'two free places with room to carry between them, clear of where the bin sits');
      await seeded(page,[spots[0]]);
      const from=point(await look(page,0));
      await page.mouse.move(from.x,from.y);
      await page.mouse.down();
      await rest(page);
      assert.equal((await bin(page)).painted,false,'a press on a sticker alone brings nothing out');
      const held=await grabTo(page,0,spots[1]);
      assert.equal(held.bin.painted,true,'a carry brings the bin out');
      assert.equal(held.bin.out,true,'the carry’s own class shows it');
      assert.equal(held.bin.hasBin,true,'and the stage says a carry is on');
      // The four that make it decoration, read again while it is out: a rule on `.sticker-bin.is-out` could undo
      // any of them and only this look would show it.
      assert.equal(held.bin.aria,'true','and out, still hidden from anyone reading the page');
      assert.equal(held.bin.focusable,false,'out, still not something a finger can land on');
      assert.equal(held.bin.pe,'none','out, still taking no click of its own');
      assert.equal(held.bin.w,64,'and out, its box is the same 64 px it waits at');
      assert.deepEqual({x:held.bin.x,y:held.bin.y,w:held.bin.w,h:held.bin.h},{x:parked.x,y:parked.y,w:parked.w,h:parked.h},
        'showing it does not move it: the same box, read while carried as while it waited');
      assert.equal(held.bin.scale,1,'grown to its full box to be seen');
      assert.equal(held.bin.armed,false,'not armed, with the shape nowhere near it');
      assert.notEqual(held.bin.border,RED,'its ring is not the red while it waits');
      // CF-C018 authorisation 4: the bin stands clear of the caption tile now, so a carry dims nothing at all.
      assert.equal(held.bin.caption,1,'the caption tile under it keeps its full opacity');
      assert.equal(held.bin.capTouches,false,'and the bin does not touch that tile: its corner is its own');
      assert.equal(held.bin.capRuns,0,'nothing is animating on the caption, dimmed or otherwise');
      assert.equal(held.sticker.over,false,'and the carried shape is not shrunk');
      assert.ok(Math.abs(held.sticker.scale-1.08)<0.01,`carried at its lifted size, ${held.sticker.scale}`);
      await page.mouse.up();
      await rest(page);
      const gone=await bin(page);
      assert.equal(gone.painted,false,'the bin goes when the carry ends');
      assert.equal(gone.hasBin,false,'the stage forgets it');
      assert.equal(gone.scale,0.86,'back to the size it waits at');
      assert.equal(gone.caption,1,'and the caption comes back to full');
      assert.equal(await kept(page),1,'the carried sticker is where it was let go, and nothing was thrown away');
    } finally{await context.close();}
  });

  /* --- 16: arming the bin, and the two frames it is worth a look at --- */
  await check('16. carried onto the bin it arms: the bin grows to 1.12 with the project’s red ring and the shape shrinks to 0.7; a step off it, both go back',async()=>{
    const {context,page}=await openVisit({tag:'bin-arm'});
    try{
      await toTravel(page);
      const spots=await binSpots(page,2,{min:200});
      assert.equal(spots.length,2,'two free places clear of where the bin sits');
      await seeded(page,[spots[0]]);
      const held=await grabTo(page,0,spots[1]);
      assert.equal(held.bin.armed,false,'a carry on its way to the bin has not armed it');
      assert.equal(held.bin.w,64,'its box at rest is the 64 px it is painted at');
      // the frame worth showing is the shape on its way into the corner, so bring it to just above the bin
      const onTheWay=await moveHeld(page,{x:held.bin.fx,y:held.bin.fy-150});
      assert.equal(onTheWay.armed,false,'150 px above its centre and still not armed');
      assert.equal(onTheWay.painted,true,'the bin is out all the same, waiting');
      await shot(page,await look(page,0),'sticker-bin.png');
      const armed=await overBin(page);
      assert.equal(armed.armed,true,'carried over the bin, it is armed');
      assert.equal(armed.scale,1.12,`the bin grown to ${armed.scale}`);
      assert.equal(armed.border,RED,`its ring is the project’s red ${RED}, not ${armed.border}`);
      const lit=await look(page,0);
      assert.equal(lit.over,true,'and the shape is drawn over it');
      assert.ok(Math.abs(lit.scale-0.7)<0.01,`shrunk to 0.7, measured ${lit.scale}`);
      await shot(page,lit,'sticker-bin-armed.png');
      // CF-C018's new authorisation: the bin is 12 px from the stage's right edge now, so the same step to its right
      // would land outside the stage. Mirrored to its left, the same distance, the same assertion.
      const past=await moveHeld(page,{x:armed.fx-held.bin.w/2-ARM_GROW-8,y:armed.fy});
      assert.equal(past.armed,false,`${held.bin.w/2+ARM_GROW+8} px from the centre and it is unarmed again`);
      assert.equal(past.scale,1,'back at its own size');
      assert.notEqual(past.border,RED,'the red ring gone with the arming');
      const off=await look(page,0);
      assert.equal(off.over,false,'and the shape is not shrunk any more');
      assert.ok(Math.abs(off.scale-1.08)<0.01,`back to its lifted size, ${off.scale}`);
      // The reach is the bin’s circle, the 64 px box grown by the app’s own ARM_GROW, measured from its centre in
      // every direction a shape can be carried at. Each outside point is read on the way in, from a shape that was
      // not armed: once it is, the bin is painted at 1.12 and the app measures against that grown circle, so a shape
      // that came through the middle of it is still inside it. One step per move, for the same reason.
      const reach=held.bin.w/2+ARM_GROW;
      const box=await stageBox(page);
      const fits=(p)=>p.x>=box.x&&p.x<=box.x+box.width&&p.y>=box.y&&p.y<=box.y+box.height;
      const places=(ux,uy,d)=>point({x:held.bin.fx+ux*d,y:held.bin.fy+uy*d});
      // CF-C018's new authorisation: "to its right" is the one step of these four the moved bin has no room for, the
      // stage ending 12 px past its box. Mirrored to the inside, at the same distance and with the same assertions:
      // the corner below-left of it is the one a travel answer never reaches.
      const edges=[['to its left',-1,0],['above it',0,-1],['up and to its left',-Math.SQRT1_2,-Math.SQRT1_2],['down and to its left',-Math.SQRT1_2,Math.SQRT1_2]];
      const gone=edges.filter(([,ux,uy])=>!fits(places(ux,uy,reach+3))).map((e)=>e[0]);
      const note=gone.length?`; ${gone.join(' and ')} left out, since that point would leave the stage`:'';
      for(const [where,ux,uy] of edges){
        const outside=places(ux,uy,reach+3);
        if(!fits(outside))continue;
        await moveHeld(page,point({x:held.bin.fx,y:held.bin.fy-reach-76}),1);
        const out=await moveHeld(page,outside,1);
        assert.equal(out.armed,false,`${reach+3} px from the bin’s centre ${where}, at ${outside.x},${outside.y}: not armed${note}`);
        const inside=places(ux,uy,reach-3);
        const on=await moveHeld(page,inside,1);
        assert.equal(on.armed,true,`${reach-3} px from its centre ${where}, at ${inside.x},${inside.y}: armed${note}`);
      }
      const again=await overBin(page);
      assert.equal(again.armed,true,'over it again, armed again: the arming is where the shape is, not a one-way switch');
      await page.keyboard.press('Escape');
      await rest(page);
      const after=await bin(page);
      assert.equal(after.painted,false,'and Escape ends the carry, so the bin goes');
      assert.equal(after.armed,false,'nothing left armed');
      assert.equal(after.caption,1,'the caption back to full');
      assert.equal(await kept(page),1,'nothing was thrown away by a release that never happened');
      assert.ok(near(await look(page,0),held.from,2),'and the sticker is back where it was picked up');
    } finally{await context.close();}
  });

  /* --- 17: let go on the armed bin, and the shape is gone --- */
  await check('17. released on the armed bin the sticker is thrown away: one fewer, the rest untouched in the same order, nothing new dropped, the question and its answers unmoved, the bin gone at rest',async()=>{
    const {context,page}=await openVisit({tag:'bin-eat'});
    try{
      await toTravel(page);
      const spots=await binSpots(page,3,{min:170});
      assert.equal(spots.length,3,'three free places to stock the stage');
      const stocked=await seeded(page,spots);
      const answers=await journey(page);
      const count=await total(page);
      const held=await grabTo(page,1,spots[2]);
      assert.equal(held.bin.painted,true,'the carry brought the bin out');
      assert.equal(held.bin.armed,false,'unarmed at the far end of it');
      const armed=await overBin(page);
      assert.equal(armed.armed,true,'armed over the bin');
      await page.mouse.up();
      await rest(page);
      const after=await layer(page);
      assert.equal(after.length,count-1,'one fewer sticker on the stage');
      assert.equal(await kept(page),count-1,'and none of them fading: this is a throw-away, not an eviction');
      assert.deepEqual(after,[stocked[0],stocked[2]],'the other two are the same entries at the same places, in the same order');
      const atRest=await bin(page);
      assert.equal(atRest.painted,false,'the bin is gone at rest');
      assert.equal(atRest.out,false,'nothing carries the class any more');
      assert.equal(atRest.armed,false,'and nothing is left armed');
      assert.equal(atRest.caption,1,'the caption is the page’s again');
      assert.equal(await lifted(page),0,'nothing left lifted');
      assert.deepEqual(await worn(page),[],'nothing left wearing a cursor');
      assert.equal(await mode(page),'travel','the same question is on screen');
      assert.deepEqual(await journey(page),answers,'the question, the chosen answer and the saved journey did not move');
      const free=(await binSpots(page,1,{min:150,away:await stickerCentres(page)}))[0];
      assert.ok(free,'a free place with nothing on it');
      await shapedHand(page);
      await page.mouse.click(free.x,free.y);
      await handFull(page);
      await rest(page);
      const dropped=await total(page);
      assert.equal(dropped,after.length+1,`${after.length} on the stage after the throw-away and ${dropped} after a free click, the hand having taken the shape back up`);
      assert.ok(near(await look(page,dropped-1),free,3),'the new one lies where it was clicked, not in the bin');
      assert.equal((await bin(page)).painted,false,'and a click with nothing carried brings no bin out');
    } finally{await context.close();}
  });

  /* --- 18: every other way a carry ends takes the bin away and throws nothing away --- */
  await check('18. released anywhere else, or ended by Escape over the armed bin, or by the journey itself: the bin simply goes and nothing is thrown away',async()=>{
    const {context,page}=await openVisit({tag:'bin-off'});
    try{
      await toTravel(page);
      const spots=await binSpots(page,2,{min:200});
      await seeded(page,spots);
      const stocked=await layer(page);
      // (a) let go a good way off the bin
      const far=(await binSpots(page,1,{min:150,away:await stickerCentres(page)}))[0];
      assert.ok(far,'a free place clear of the stickers and of the bin');
      const a=await grabTo(page,0,far);
      assert.equal(a.bin.painted,true,'the carry brought the bin out');
      assert.equal(a.bin.armed,false,'without arming it');
      await page.mouse.up();
      await rest(page);
      assert.equal((await bin(page)).painted,false,'released away from it, the bin simply goes');
      assert.equal(await kept(page),2,'and nothing left the stage');
      const moved=await layer(page);
      assert.deepEqual(moved[1],stocked[1],'the sticker that was not touched is at the same place in the list');
      assert.ok(near(await look(page,0),far,2),'and the one that was is where the pointer let go');
      // (b) Escape with the shape over the armed bin
      const b=await grabTo(page,0,spots[1]);
      assert.equal((await overBin(page)).armed,true,'armed under the escape');
      await page.keyboard.press('Escape');
      await rest(page);
      const afterB=await bin(page);
      assert.equal(afterB.painted,false,'the bin is gone with the carry');
      assert.equal(afterB.armed,false,'nothing left armed');
      assert.equal(await kept(page),2,'an Escape throws nothing away');
      assert.ok(near(await look(page,0),b.from,2),'the shape went back where the pointer took it from');
      // (c) the journey ending while the shape hangs over the bin
      const c=await grabTo(page,1,spots[0]);
      assert.equal((await overBin(page)).armed,true,'armed under the answers');
      await finishByClick(page);
      assert.equal(await mode(page),'results','the journey is complete and the report is up');
      const afterC=await bin(page);
      assert.equal(afterC.painted,false,'the ending took the bin away with it');
      assert.equal(afterC.armed,false,'nothing left armed');
      assert.equal(await page.evaluate(()=>document.querySelectorAll('.jr-sticker.is-over-bin').length),0,'and no sticker is left drawn over the bin');
      assert.equal(await kept(page),2,'and both stickers are still on the stage');
      assert.equal(await total(page),2,'nothing was dropped by the clicks on the way out either');
      assert.deepEqual((await layer(page))[1],stocked[1],'the carried one went back to the place it was taken from');
      await page.mouse.up();
      await rest(page);
      assert.equal(await lifted(page),0,'nothing left lifted after the release that followed');
      assert.deepEqual(await worn(page),[],'nothing left wearing a cursor');
    } finally{await context.close();}
  });

  /* --- 19: a click where the bin would be is the click it always was --- */
  await check('19. a click with no carry at the place the bin sits drops a sticker there, brings no bin out and does nothing else',async()=>{
    const {context,page}=await openVisit({tag:'bin-click'});
    try{
      await toTravel(page);
      const parked=await bin(page);
      const spots=await binSpots(page,1,{min:200});
      await seeded(page,spots);
      // CF-C012 moved this click a few px: the caption's link lies nearer to the bin's centre than the keep-off, so it
      // stands at the nearest point to it the rule accepts — the same corner, out as far as the link's own room.
      const at=await firstClear(page,ringsOf({x:parked.fx,y:parked.fy}));
      assert.ok(at,`no place within 48 px of the bin at ${parked.fx},${parked.fy} keeps the keep-off`);
      const fromCentre=distance(at,{x:parked.fx,y:parked.fy});
      assert.ok(fromCentre<=parked.drawn.w/2,`and the moved click is still at the place the bin sits: ${fromCentre.toFixed(1)} px from its centre ${parked.fx},${parked.fy}, inside the ${parked.drawn.w} px circle it holds at rest (its ${parked.w} px box scaled to ${parked.scale})`);
      const here=await glove(page,at);
      assert.equal(here.ctl,false,'what the pointer finds there is not a control');
      assert.equal(here.sticker,false,'and not a sticker either');
      const before=await total(page);
      await page.mouse.move(at.x,at.y);
      await page.mouse.down();
      await page.mouse.up();
      await handFull(page);
      assert.equal(await total(page),before+1,'the click dropped one sticker, as it did before the bin existed');
      const now=await bin(page);
      assert.equal(now.painted,false,'and no bin came out for a click that carried nothing');
      assert.equal(now.out,false,'nothing shows it');
      assert.equal(now.hasBin,false,'and the stage never carried the bin class');
      assert.equal(now.caption,1,'the caption at full');
      const newest=await look(page,before);
      assert.ok(near(newest,at,3),`the sticker lies right where the bin would be, ${distance(newest,at).toFixed(1)} px off`);
      const after=await journey(page);
      assert.equal(after.mode,'travel','the question is the same one');
      assert.equal(after.chosen,0,'and nothing was answered');
    } finally{await context.close();}
  });

  /* --- 20: the same thing by finger, on a phone --- */
  await check('20. 360x740 with a finger: the bin sits inside the screen at the header row’s right end, its edge on that row’s last control and centred on it, a finger carry onto it throws the shape away and the page does not scroll',async()=>{
    const {context,page}=await openVisit({tag:'bin-finger',viewport:{width:360,height:740},hasTouch:true});
    try{
      assert.equal(await page.evaluate(()=>matchMedia('(hover: hover) and (pointer: fine)').matches),false,'a finger, not a cursor');
      await toTravel(page);
      const parked=await bin(page);
      assert.equal(parked.painted,false,'nothing of it on screen before the finger carries anything');
      const spots=await binSpots(page,2,{min:130,pad:26,onCard:true});
      assert.equal(spots.length,2,'two free places on the card, clear of where the bin sits');
      await seeded(page,[spots[0]]);
      await page.evaluate(()=>{
        window.__scroll=0;addEventListener('scroll',()=>{window.__scroll+=1;},true);
        window.__off=()=>({x:scrollX,y:scrollY,scale:window.visualViewport?window.visualViewport.scale:1,
          top:window.visualViewport?Math.round(window.visualViewport.offsetTop):0});
      });
      const before=await page.evaluate(()=>window.__off());
      const cdp=await context.newCDPSession(page);
      const tp=(x,y)=>({x,y,radiusX:10,radiusY:10,force:1,id:1});
      const touch=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[p]:[]});
      const from=point(await look(page,0));
      await touch('touchStart',tp(from.x,from.y));
      for(const p of path(from,spots[1],5))await touch('touchMove',tp(p.x,p.y));
      await rest(page);
      const out=await bin(page);
      assert.equal(out.painted,true,'a finger carry brings the bin out too');
      assert.equal(out.inView,true,'inside the screen at every edge');
      assert.equal(out.w,56,'the 56 px phone size of it');
      // CF-C020 authorisation 1, phone form: at this width the bin stands at the right end of the header row — its
      // right edge on that of the row's last control, its centre on that control's vertical centre, both read off
      // the page. No button is named, so the row is measured as the page has it.
      assert.ok(out.last,`no last control in the header row to read the phone's place from`);
      assert.ok(Math.abs(out.lastGap)<1,`${out.lastGap} px between its right edge and the row's end, whose box is ${out.last}`);
      assert.ok(Math.abs(out.lastCy-out.fy)<1,`its centre on the row's last control's vertical centre, ${out.fy} against ${out.lastCy}`);
      assert.equal(out.armed,false,'and nothing armed yet');
      assert.equal(out.caption,1,'the caption keeps its full opacity for a finger carry too');
      assert.equal(out.capTouches,false,`and the tile, whose bottom is at ${out.capBox&&Math.round(out.capBox.bottom)} px, is clear of the row the bin stands in`);
      const b=await stickerCentres(page);
      assert.equal(b.length,1,'the carry added nothing to the stage');
      await touch('touchMove',tp(out.fx,out.fy));
      await rest(page);
      const armed=await bin(page);
      assert.equal(armed.armed,true,'the finger carries the shape over it and arms it');
      // the same look item 16 measures with a cursor, taken here under a finger
      assert.equal(armed.scale,1.12,`the bin grown to ${armed.scale} for the finger, as for a cursor`);
      assert.equal(armed.border,RED,`its ring the project’s red ${RED}, not ${armed.border}`);
      const lit=await look(page,0);
      assert.equal(lit.over,true,'and it is drawn small');
      assert.ok(Math.abs(lit.scale-0.7)<0.01,`the shape shrunk to 0.7, measured ${lit.scale}`);
      await touch('touchEnd',null);
      await rest(page);
      assert.equal(await total(page),0,'let go there, the shape is thrown away');
      assert.equal((await bin(page)).painted,false,'and the bin went with the carry');
      assert.deepEqual(await page.evaluate(()=>window.__off()),before,'the page neither scrolled nor zoomed on the way');
      assert.equal(await page.evaluate(()=>window.__scroll),0,'not one scroll event');
      assert.deepEqual(await layer(page),[],'and the stage is empty, in the page as on the screen');
      await shapedHand(page);
      await page.touchscreen.tap(spots[0].x,spots[0].y);
      await rest(page);
      assert.equal(await total(page),1,'a tap after it drops one as ever');
      assert.equal((await bin(page)).painted,false,'and a tap brings no bin out');
    } finally{await context.close();}
  });

  /* --- 21: motion reduced --- */
  await check('21. with motion reduced the bin comes out, arms, throws the shape away and goes, with nothing animating at any of it',async()=>{
    const {context,page}=await openVisit({tag:'bin-reduced',reducedMotion:'reduce'});
    try{
      await toTravel(page);
      const spots=await binSpots(page,2,{min:200});
      await seeded(page,[spots[0]]);
      assert.equal((await look(page,0)).runs,0,'the drop that stocked the stage left nothing animating');
      const held=await grabTo(page,0,spots[1]);
      assert.equal(held.bin.painted,true,'the bin is out at once');
      assert.equal(held.bin.runs,0,'with nothing animating its arrival');
      // CF-C018 authorisation 4: with reduced motion there is no dim left to arrive at once — nothing moves on it.
      assert.equal(held.bin.caption,1,'and the caption never dimmed, at once or otherwise');
      assert.equal(held.bin.capRuns,0,'with nothing animating on it either');
      assert.equal(held.sticker.scale,1.08,`carried at once at its lifted size, ${held.sticker.scale}`);
      const armed=await overBin(page);
      assert.equal(armed.armed,true,'armed');
      assert.equal(armed.runs,0,'the growth is not animated');
      assert.equal(armed.scale,1.12,'it is simply 1.12');
      assert.equal(armed.border,RED,'in the project’s red');
      const lit=await look(page,0);
      assert.equal(lit.over,true,'the shape drawn over the bin');
      assert.equal(lit.runs,0,'and shrunk with nothing animating');
      assert.equal(lit.scale,0.7,`simply 0.7, measured ${lit.scale}`);
      await page.mouse.up();
      const gone=await bin(page);
      assert.equal(gone.painted,false,'let go, the bin is gone at once');
      assert.equal(gone.runs,0,'nothing animating its going');
      assert.equal(gone.out,false,'nothing carries the class');
      assert.equal(gone.armed,false,'nothing left armed');
      assert.equal(gone.caption,1,'the caption back at full');
      assert.equal(await total(page),0,'the thrown sticker is off the stage at once, nothing left fading');
      assert.equal(await lifted(page),0,'and nothing left lifted');
      assert.deepEqual(await worn(page),[],'nothing left wearing a cursor');
      // an Escape over the armed bin puts it back at once, and throws nothing away
      await shapedHand(page);
      await page.mouse.click(spots[0].x,spots[0].y);
      await handFull(page);
      await rest(page);
      const dropped=await total(page);
      assert.equal(dropped,1,`one more dropped, with motion off: ${dropped}`);
      const back=await grabTo(page,0,spots[1]);
      assert.equal((await overBin(page)).armed,true,'armed again');
      await page.keyboard.press('Escape');
      assert.equal(await total(page),1,'an Escape with motion off throws nothing away');
      const ended=await bin(page);
      assert.equal(ended.painted,false,'and the bin is gone at once');
      assert.equal(ended.runs,0,'with nothing animating');
      assert.ok(near(await look(page,0),back.from,1),'the shape is back where it was taken from, at once');
    } finally{await context.close();}
  });

  /* --- 22: no other screen carries a bin --- */
  await check('22. the bin is on no screen that is not a question: not the intro, not the results and the report, not the paper',async()=>{
    const {context,page}=await openVisit({tag:'bin-absent'});
    try{
      await toTravel(page);
      const spots=await binSpots(page,1,{min:200});
      await seeded(page,spots);
      const quiet=await bin(page);
      assert.equal(quiet.painted,false,'a question at rest shows no bin');
      assert.equal(quiet.out,false,'and nothing carries the class that would');
      await page.emulateMedia({media:'print'});
      const printed=await bin(page);
      assert.equal(printed.painted,false,'no bin on paper');
      assert.equal(printed.layer,'none','the layer it lives in is not drawn there either');
      assert.equal(printed.hasBin,false,'and the stage does not claim a carry on paper');
      await page.emulateMedia({media:'screen'});
      await finishByClick(page);
      const results=await bin(page);
      assert.equal(await mode(page),'results','the journey is complete');
      assert.equal(await page.evaluate(()=>document.body.classList.contains('has-report')),true,'and the report is up with it');
      assert.equal(results.painted,false,'no bin on the results or the report');
      assert.equal(results.layer,'none','its layer is hidden there with the stickers');
      assert.equal(results.hasBin,false,'and nothing marks a carry');
      assert.equal(await kept(page),1,'the sticker that was on the stage is kept, not thrown away');
      await page.click('#restart');
      await rest(page);
      assert.equal(await mode(page),'intro','"Start again" is back at the intro');
      const intro=await bin(page);
      assert.equal(intro.painted,false,'no bin on the intro');
      assert.equal(intro.layer,'none','its layer is hidden there');
      assert.equal(intro.hasBin,false,'and the stage says nothing of a carry');
      assert.equal(await total(page),0,'and "Start again" left nothing on the stage to carry');
    } finally{await context.close();}
  });

  /* --- 23 to 28: the room a sticker's centre keeps from a control (CF-C012) --- */
  await check('23. a click in the middle of the gap between two answer tiles drops nothing, answers nothing and leaves the shape in the hand',async()=>{
    const {context,page}=await openVisit({tag:'keep-gap'});
    try{
      await toTravel(page);
      const tiles=await boxesOf(page,'.jr-opt');
      assert.ok(tiles.length>=2,`the travel question shows ${tiles.length} answer tiles`);
      const gaps=tightGaps(tiles).filter((g)=>g.across<KEEP_OFF);
      assert.ok(gaps.length,`no two tiles leave a gap narrower than the keep-off: ${JSON.stringify(tiles.map((b)=>`${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.w)}x${Math.round(b.h)}`))}`);
      const gap=gaps[0];
      const here=await room(page,gap);
      assert.equal(here.ctl,false,`what the page finds in the gap is glass, not a control: ${here.cls}`);
      assert.equal(here.keep,false,`${gap.across} px between two tiles leaves their middle ${here.d} px from a border box, inside the ${KEEP_OFF} px a sticker keeps`);
      const before=await journey(page);
      await page.mouse.click(gap.x,gap.y);
      await rest(page);
      assert.equal(await total(page),0,'the click in between the answers dropped nothing at all');
      assert.deepEqual(await journey(page),before,'nothing was answered, the question did not move and nothing was saved');
      const hand=await glove(page,gap);
      assert.equal(hand.holding,true,'and the hand keeps the shape it holds, instead of the empty hand a drop leaves');
      assert.equal(hand.gesture,'pinch','the same pinching hand as anywhere else on the page');
      assert.deepEqual(await worn(page),[],'and nothing borrowed a cursor for it');
      // Both tiles the gap lies between keep their own click, which is what keeping stickers out of the gap is for.
      await page.mouse.click(tiles[0].cx,tiles[0].cy);
      await settled(page,before.prompt);
      assert.notEqual((await journey(page)).prompt,before.prompt,'the tile above the gap answers on its own click');
      const back=await page.locator('#panel [data-back]').boundingBox();
      assert.ok(back,'and the question has a Back to come home by');
      await page.mouse.click(Math.round(back.x+back.width/2),Math.round(back.y+back.height/2));
      await page.waitForFunction((p)=>!document.body.classList.contains('has-report')&&document.querySelector('.jr-q-prompt')&&document.querySelector('.jr-q-prompt').textContent===p,before.prompt,{timeout:T.question});
      await rest(page);
      const again=await boxesOf(page,'.jr-opt');
      assert.ok(near(again[0],tiles[0],2),`back on the same question, its tiles where they were`);
      await page.mouse.click(again[1].cx,again[1].cy);
      await settled(page,before.prompt);
      assert.notEqual((await journey(page)).prompt,before.prompt,'and so does the tile below the gap');
      assert.equal(await total(page),0,'and none of it put a sticker between the answers');
    } finally{await context.close();}
  });

  await check('24. beside an answer tile: 23 px outside its edge drops nothing, and the same edge at the keep-off drops exactly one there',async()=>{
    const {context,page}=await openVisit({tag:'keep-side'});
    try{
      assert.equal(await mode(page),'seat','the seat chooser, where a tile has card glass all around it');
      const side=await sideWithRoom(page,'.jr-opt');
      assert.ok(side,'a side of an answer tile with card glass 23 px out and clear glass at the keep-off or beyond');
      assert.ok(side.nd<KEEP_OFF,`${side.where}: 23 px outside the tile it is ${side.nd} px from a control, inside the ${KEEP_OFF} px a sticker keeps`);
      assert.ok(side.fd>=KEEP_OFF,`${side.where}: at ${side.far.x},${side.far.y} it is ${side.fd} px, which is the keep-off`);
      const before=await journey(page);
      await page.mouse.click(side.near.x,side.near.y);
      await rest(page);
      assert.equal(await total(page),0,'a click that close to an answer dropped nothing');
      assert.deepEqual(await journey(page),before,'it chose no seat, the question did not move and nothing was saved');
      assert.equal((await glove(page,side.near)).holding,true,'and the hand kept its shape there');
      await page.mouse.click(side.far.x,side.far.y);
      await rest(page);
      assert.equal(await total(page),1,'a click on glass that keeps its distance drops exactly one');
      assert.equal(await kept(page),1,'and it stays on the stage');
      assert.deepEqual(await journey(page),before,'which answered nothing, beside the answer it stands by');
      const on=await sticker(page,0);
      assert.ok(near(on,side.far,2),`it lies where the click was, ${distance(on,side.far).toFixed(1)} px off`);
    } finally{await context.close();}
  });

  await check('25. a sticker carried into the gap between two answer tiles and let go there glides back to where it was picked up',async()=>{
    const {context,page}=await openVisit({tag:'keep-carry'});
    try{
      await toTravel(page);
      const [spot]=await freePoints(page,1,{min:140});
      assert.ok(spot,'a clear place on the photograph to pick a sticker up from');
      await seeded(page,[spot]);
      const tiles=await boxesOf(page,'.jr-opt');
      const gap=tightGaps(tiles).filter((g)=>g.across<KEEP_OFF)[0];
      assert.ok(gap,'the answer tiles leave a gap narrower than the keep-off to let go in');
      assert.equal((await room(page,gap)).ctl,false,'and the gap is glass, so a release there is refused by the rule alone');
      const before=await journey(page);
      const saved=await layer(page);
      const from=point(await sticker(page,0));
      await page.mouse.move(from.x,from.y);
      await page.mouse.down();
      await page.mouse.move(gap.x,gap.y,{steps:10});
      assert.equal(await lifted(page),1,'it is being carried to the gap');
      assert.deepEqual(await journey(page),before,'nothing was answered on the way across');
      await page.mouse.up();
      const gliding=await sticker(page,0);
      assert.ok(gliding.animating>0,'let go between the answers, it glides back');
      assert.equal(gliding.moving,false,'and is no longer lifted');
      await rest(page);
      const home=await sticker(page,0);
      assert.ok(near(home,from,2),`back where it was picked up, ${distance(home,from).toFixed(1)} px off`);
      assert.deepEqual(await journey(page),before,'the release answered nothing and moved nothing');
      assert.deepEqual(await layer(page),saved,'and the page kept the list exactly as it was');
      assert.equal(await total(page),1,'the gap dropped no sticker of its own');
      assert.equal(await lifted(page),0,'nothing left lifted');
      assert.deepEqual(await worn(page),[],'nothing left wearing a cursor');
    } finally{await context.close();}
  });

  await check('26. the seat chooser: a click in the gap between two of its tiles drops nothing and chooses no seat',async()=>{
    const {context,page}=await openVisit({tag:'keep-seat'});
    try{
      assert.equal(await mode(page),'seat','the seat chooser is on screen');
      const tiles=await boxesOf(page,'.jr-opt');
      const gaps=tightGaps(tiles).filter((g)=>g.across<KEEP_OFF);
      assert.ok(gaps.length,`the ${tiles.length} seat tiles leave no gap narrower than the keep-off: ${JSON.stringify(tiles.map((b)=>`${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.w)}x${Math.round(b.h)}`))}`);
      const gap=gaps[0];
      const here=await room(page,gap);
      assert.equal(here.ctl,false,`the page finds the chooser's own glass there, not a control: ${here.cls}`);
      assert.equal(here.keep,false,`${gap.across} px between two seat tiles leaves their middle ${here.d} px from a border box`);
      const before=await journey(page);
      assert.equal(before.chosen,0,'no seat is chosen yet');
      await page.mouse.click(gap.x,gap.y);
      await rest(page);
      assert.equal(await total(page),0,'the click between the seat tiles dropped nothing');
      const now=await journey(page);
      assert.deepEqual(now,before,'no seat was chosen, the question did not move and nothing was saved');
      assert.equal((await glove(page,gap)).holding,true,'and the hand kept its shape there as well');
      await page.mouse.click(tiles[0].cx,tiles[0].cy);
      await settled(page,before.prompt);
      assert.notEqual((await journey(page)).prompt,before.prompt,'while the tile beside that gap chooses on its own click');
      assert.equal(await total(page),0,'and choosing it dropped nothing either');
    } finally{await context.close();}
  });

  await check('27. 360x740 with a finger: a tap on glass that keeps its distance drops one, and no tap between the answers leaves a sticker there',async()=>{
    const {context,page}=await openVisit({tag:'keep-phone',viewport:{width:360,height:740},hasTouch:true});
    try{
      assert.equal(await mode(page),'seat','the seat chooser on a phone');
      const tiles=await boxesOf(page,'.jr-opt');
      const gaps=tightGaps(tiles);
      assert.ok(gaps.length,`the ${tiles.length} seat tiles leave no gap between them at all`);
      // Two kinds of it: a gap wide enough that the finger stays on the card's own glass, where only the keep-off can
      // refuse the place, and the 6 px between two neighbouring tiles, which a browser hands to the tile itself.
      let glass=null,narrow=null;
      for(const g of gaps){
        if(g.across>=KEEP_OFF&&g.across<=48&&!glass)glass={g,r:await room(page,g)};
        if(g.across<10&&!narrow)narrow={g,r:await room(page,g)};
        if(glass&&narrow)break;
      }
      assert.ok(glass,'the seat columns leave a gap of their own for a finger to land in');
      assert.ok(narrow,'and the tiles themselves are nearer to each other than a finger can aim at');
      assert.equal(glass.r.ctl,false,`the wider one is the chooser's glass, not a control: ${glass.r.cls}`);
      assert.equal(glass.r.keep,false,`${glass.g.across} px between them leaves its middle ${glass.r.d} px from a tile, inside the ${KEEP_OFF} px a sticker keeps`);
      assert.equal(narrow.r.keep,false,`and the ${narrow.g.across} px between two tiles leaves them ${narrow.r.d} px apart`);
      const [clear]=await freePoints(page,1,{min:0,pad:0,onCard:true});
      assert.ok(clear,'a place on the card that keeps its distance from every control at this width');
      const there=await room(page,clear);
      assert.equal(there.ctl,false,`it is glass: ${there.cls}`);
      assert.equal(there.keep,true,`and ${there.d} px clear of the nearest control`);
      await page.touchscreen.tap(clear.x,clear.y);
      await rest(page);
      assert.equal(await total(page),1,'a tap on glass that keeps its distance drops exactly one');
      assert.ok(near(await sticker(page,0),clear,2),`where the finger was, ${distance(await sticker(page,0),clear).toFixed(1)} px off`);
      const before=await journey(page);
      await page.touchscreen.tap(glass.g.x,glass.g.y);
      await rest(page);
      assert.equal(await total(page),1,'the tap between the answer groups dropped nothing');
      assert.deepEqual(await journey(page),before,'it chose no seat, moved no question and saved nothing');
      await page.touchscreen.tap(narrow.g.x,narrow.g.y);
      await rest(page);
      assert.equal(await total(page),1,`nor did the tap in the ${narrow.g.across} px between two tiles, whoever the browser gave it to`);
      assert.equal(await kept(page),1,'and the one shape the finger did place is still there');
    } finally{await context.close();}
  });

  await check('28. no sticker these cases dropped stands closer to a control than the keep-off, not even one dropped a px past it',async()=>{
    /** Every sticker on the stage, measured against every control the stage paints at that moment. A layout that
     *  moves under a settled sticker is the case CF-C012 leaves alone, so each screen is swept as it is dropped on. */
    const swept=async(page,where)=>{
      const on=await stickerCentres(page);
      assert.ok(on.length,`${where}: the stage has nothing on it to measure`);
      const list=await probe(page,on);
      const worst=list.reduce((a,b)=>(b.d!==null&&(a.d===null||b.d<a.d))?b:a);
      assert.ok(worst.d===null||worst.d>=KEEP_OFF,`${where}: of ${list.length} stickers the closest stands ${worst.d} px from a control at ${worst.x},${worst.y}, nearer than the ${KEEP_OFF} px each keeps`);
    };
    const {context,page}=await openVisit({tag:'keep-sweep'});
    try{
      const spots=await freePoints(page,3,{min:64,onCard:true});
      assert.equal(spots.length,3,'three places the seat card leaves free');
      const side=await sideWithRoom(page,'.jr-opt');
      assert.ok(side,'and a side of a seat tile with glass at the keep-off: the tightest place a sticker may rest');
      await seeded(page,spots);
      await page.mouse.click(side.far.x,side.far.y);
      await rest(page);
      assert.equal(await total(page),4,'all four of them dropped');
      await swept(page,'the seat question at 1440x900');
    } finally{await context.close();}
    const desk=await openVisit({tag:'keep-sweep-travel',viewport:{width:1440,height:900}});
    try{
      await toTravel(desk.page);
      const spots=await freePoints(desk.page,5,{min:80});
      assert.equal(spots.length,5,'five places the photograph leaves free');
      await seeded(desk.page,spots);
      await swept(desk.page,'a travel question at 1440x900');
    } finally{await desk.context.close();}
    const phone=await openVisit({tag:'keep-sweep-phone',viewport:{width:360,height:740},hasTouch:true});
    try{
      const spots=await freePoints(phone.page,2,{min:0,pad:0,onCard:true});
      assert.equal(spots.length,2,'two places the card leaves with room to keep at this width');
      // Not `seeded` here: a touch page wears no url cursor, so its hand-full wait passes at once and the next click
      // lands while the shape is still being taken back up (450 ms). The shape itself is what has to be waited for.
      for(const s of spots){
        await phone.page.mouse.click(s.x,s.y);
        await shapedHand(phone.page);
      }
      await rest(phone.page);
      assert.equal(await total(phone.page),spots.length,`${spots.length} stickers dropped on the phone`);
      await swept(phone.page,'a phone at 360x740');
    } finally{await phone.context.close();}
  });

  /* --- CF-C018: a click takes a sticker up, the next click puts it down --- */
  await check('29. a click on a sticker lifts it and drops none, and its centre follows the pointer with no button pressed',async()=>{
    const {context,page}=await openVisit({tag:'lift'});
    try{
      await toTravel(page);
      const spots=await binSpots(page,4,{min:200});
      assert.ok(spots.length>=3,'three free places the bin does not sit over');
      await seeded(page,[spots[0]]);
      const at=await takeUp(page,0);
      assert.equal(await kept(page),1,'and dropped no second sticker');
      assert.equal(await total(page),1,'with none of them leaving');
      const b=await bin(page);
      assert.ok(b.out&&b.painted,'the hold brings the bin out, as a carry brings it out');
      const held=await look(page,0);
      assert.ok(near(held,at,1),`its centre is under the pointer, ${distance(held,at).toFixed(2)} px off`);
      assert.equal(held.moving,true,'and it is drawn lifted, as a carry draws it');
      const meant=await glove(page,at);
      assert.equal(meant.gesture,'pinch','the hand over it is a hand');
      assert.equal(meant.holding,false,'and it is the carrying one: nothing in it');
      const before=await journey(page);
      for(const p of [spots[1],spots[2],{x:spots[1].x,y:spots[2].y}]){
        await page.mouse.move(p.x,p.y,{steps:5});
        await rest(page);
        const it=await look(page,0);
        assert.ok(near(it,p,1),`no button is pressed and its centre is under the pointer at ${p.x},${p.y}, ${distance(it,p).toFixed(2)} px off`);
        assert.equal(await lifted(page),1,'it stays lifted the whole way, with no button holding it');
      }
      assert.deepEqual(await journey(page),before,'and nothing on the way answered, navigated or dropped a sticker');
      await page.keyboard.press('Escape');
      await rest(page);
      await nothingHeld(page,'the hold');
    } finally{await context.close();}
  });

  await check('30. the next click puts it down where the pointer then is: a free place settles it, a place nearer to a control than the keep-off sends it back, the bin takes it — and no listener, observer or style is left behind',async()=>{
    const {context,page}=await openVisit({tag:'put-down'});
    try{
      await toTravel(page);
      const spots=await binSpots(page,3,{min:200});
      await seeded(page,[spots[0]]);
      const before=await journey(page);
      // 1. a free place: the drop an answer makes, at the point of the click
      await takeUp(page,0);
      await page.mouse.click(spots[1].x,spots[1].y);
      const landing=await sticker(page,0);
      assert.equal(landing.moving,false,'the click let go of it');
      assert.ok(landing.animating>0,'and it settles with the same drop an answer makes');
      assert.ok(near(landing,spots[1],1),`its centre at the point of that click, ${distance(landing,spots[1]).toFixed(2)} px off`);
      await rest(page);
      assert.equal(await kept(page),1,'one sticker, the same one, and no new one');
      await nothingHeld(page,'a put-down on the free place');
      // 2. a place nearer to a control than the keep-off: back to where it was picked up
      await handFull(page);
      const side=await sideWithRoom(page,'.jr-opt');
      assert.ok(side,'a side of an answer tile with card glass at 23 px out: nearer than the keep-off');
      const home=point(await sticker(page,0));
      await takeUp(page,0);
      await page.mouse.click(side.near.x,side.near.y);
      await rest(page);
      assert.ok(near(await look(page,0),home,2),`it glides back to where it was picked up, ${distance(await look(page,0),home).toFixed(1)} px off`);
      assert.equal(await kept(page),1,'and the click dropped nothing there either');
      await nothingHeld(page,'a put-down nearer to a control than the keep-off');
      // 3. the bin: the same throw-away a carry makes over it
      await handFull(page);
      await takeUp(page,0);
      const parked=await bin(page);
      await page.mouse.click(parked.fx,parked.fy);
      await rest(page);
      assert.equal(await kept(page),0,'the click on the bin threw the sticker away');
      assert.equal(await total(page),0,'and it is off the page');
      await nothingHeld(page,'a throw-away by a click');
      assert.deepEqual(await journey(page),before,'and none of the three endings answered or moved the question');
      // and the layer takes stickers again, so the click paths still work after all three
      await shapedHand(page);
      const [again]=await binSpots(page,1,{min:200,away:await stickerCentres(page)});
      await page.mouse.click(again.x,again.y);
      await rest(page);
      assert.equal(await kept(page),1,'the next free click drops one, as it always did');
    } finally{await context.close();}
  });

  await check('31. the click that ends a hold is the end of the sticker and of nothing else: it answers nothing, saves nothing, drops no new sticker, takes up no other — and the tile answers on its own next click',async()=>{
    const {context,page}=await openVisit({tag:'only-that'});
    try{
      await toTravel(page);
      const spots=await binSpots(page,2,{min:200});
      await seeded(page,[spots[0]]);
      const saved=await layer(page);
      const at=await takeUp(page,0);
      const before=await journey(page);
      const [tile]=await centres(page,'.jr-opt');
      assert.ok(tile&&tile.there,'the question has an answer to stand on');
      await page.mouse.click(tile.x,tile.y);
      await rest(page);
      assert.deepEqual(await journey(page),before,'the tile under the release answered nothing and saved nothing');
      assert.equal(await kept(page),1,'it dropped no new sticker');
      assert.equal(await lifted(page),0,'and it ended the hold');
      assert.deepEqual(await layer(page),saved,'one sticker, the same turn, the same place in the list');
      assert.ok(near(await look(page,0),at,2),'it went back to where it was picked up');
      await nothingHeld(page,'the release over a tile');
      // the tile is one click away still, and takes it
      await page.mouse.click(tile.x,tile.y);
      await settled(page,before.prompt);
      assert.notEqual(await page.locator('.jr-q-prompt').textContent(),before.prompt,'the very same tile answered on its own next click');
      assert.equal(await mode(page),'travel','and the journey moved on a question');
    } finally{await context.close();}
  });

  await check('32. a press that drags during a hold ends it at its release, a press begun on a control ends it there, and a press and release 3 px apart lifts then puts down',async()=>{
    const {context,page}=await openVisit({tag:'mixed-press'});
    try{
      await toTravel(page);
      const spots=await binSpots(page,3,{min:200});
      // 1. the button comes down during a hold and travels: the release is the end of it, at its own point
      await seeded(page,[spots[0]]);
      await takeUp(page,0);
      await page.mouse.down();
      await page.mouse.move(spots[1].x,spots[1].y,{steps:8});
      assert.equal(await lifted(page),1,'it is still held, and the pointer carries it with the button down');
      assert.equal(await kept(page),1,'and still no second sticker');
      await page.mouse.up();
      await rest(page);
      assert.equal(await lifted(page),0,'the release ended the hold');
      assert.ok(near(await look(page,0),spots[1],2),`at its own point, ${distance(await look(page,0),spots[1]).toFixed(1)} px from where it was let go`);
      await nothingHeld(page,'a drag that ended a hold');
      // 2. a press begun on a control: the hold ends there, its click swallowed so the control answers to nothing
      await seeded(page,[spots[0]]);
      const home=point(await sticker(page,0));
      await takeUp(page,0);
      const [tile]=await centres(page,'.jr-opt');
      const before=await journey(page);
      await page.mouse.move(tile.x,tile.y,{steps:6});
      assert.equal(await lifted(page),1,'the way to a tile still carries it');
      await page.mouse.down();
      await page.mouse.up();
      await rest(page);
      assert.deepEqual(await journey(page),before,'the press begun on the tile answered nothing');
      assert.equal(await kept(page),1,'and dropped nothing');
      assert.ok(near(await look(page,0),home,2),`the sticker went back to where it was picked up, ${distance(await look(page,0),home).toFixed(1)} px off`);
      await nothingHeld(page,'a release begun on a control');
      // 3. a press and its release 3 px apart, twice: the lift, then the put-down
      const p0=point(await sticker(page,0));
      const end=await firstClear(page,[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:p0.x+dx*6,y:p0.y+dy*6})));
      assert.ok(end,`a place 6 px from ${p0.x},${p0.y} that a sticker may rest at`);
      const raw={x:end.x-p0.x,y:end.y-p0.y};
      const len=Math.hypot(raw.x,raw.y)||1;
      const step={x:Math.round(raw.x/len),y:Math.round(raw.y/len)};
      const mid={x:p0.x+step.x*3,y:p0.y+step.y*3};
      const far={x:p0.x+step.x*6,y:p0.y+step.y*6};
      await page.mouse.move(p0.x,p0.y);
      await page.mouse.down();
      await page.mouse.move(mid.x,mid.y,{steps:2});
      await page.mouse.up();
      await rest(page);
      assert.equal(await lifted(page),1,'a press and release 3 px apart lifted it');
      assert.ok(near(await look(page,0),mid,1),`its centre under the release, ${distance(await look(page,0),mid).toFixed(1)} px off`);
      await page.mouse.move(mid.x,mid.y);
      await page.mouse.down();
      await page.mouse.move(far.x,far.y,{steps:2});
      await page.mouse.up();
      await rest(page);
      assert.equal(await lifted(page),0,'and the next press and release 3 px apart put it down');
      assert.ok(near(await look(page,0),far,1),`there, ${distance(await look(page,0),far).toFixed(1)} px off`);
      assert.equal(await kept(page),1,'still the one sticker');
      await nothingHeld(page,'the pair of 3 px presses');
    } finally{await context.close();}
  });

  await check('33. the results, the report and "Start again" end a hold with no listener, observer or style left behind, each by the page’s own control',async()=>{
    const {context,page}=await openVisit({tag:'ending-hold'});
    try{
      await toTravel(page);
      const spots=await binSpots(page,2,{min:200});
      await seeded(page,[spots[0]]);
      const saved=await layer(page);
      await takeUp(page,0);
      // the journey answered to its end with the keyboard, so no release ends the hold on the way
      await finishByKey(page);
      await rest(page);
      assert.equal(await mode(page),'results','the journey is over');
      assert.equal(await page.evaluate(()=>document.body.classList.contains('has-report')),true,'and the report is up');
      await nothingHeld(page,'a hold the report ended');
      const gone=await sticker(page,0);
      assert.ok(Math.abs(gone.left/100-saved[0].x)<0.01&&Math.abs(gone.top/100-saved[0].y)<0.01,
        `it went back to where it was picked up, at ${gone.left/100},${gone.top/100} instead of ${saved[0].x},${saved[0].y}`);
      // the intro, by the page’s own "Start again", with the keyboard so no release ends it first. The ending arms
      // the guard the way an Escape mid-carry does today, so the first Enter reaches nothing: that is the swallow, and
      // the second is the control answering on its own.
      await page.locator('#restart').focus();
      await page.keyboard.press('Enter');
      await rest(page);
      assert.equal(await mode(page),'results','the guard the ending left armed swallowed that Enter, as it does today');
      await page.locator('#restart').focus();
      await page.keyboard.press('Enter');
      await page.waitForFunction(()=>document.querySelector('#journey').dataset.mode==='intro',null,{timeout:T.question});
      await rest(page);
      await nothingHeld(page,'"Start again"');
      assert.equal(await total(page),0,'and the fresh stage shows no sticker, as it always did');
      // the page is ordinary again: a hold lifts, follows and ends exactly once
      await page.locator('#begin').click();
      await page.waitForSelector('.jr-q-prompt',{state:'visible'});
      await rest(page);
      await toTravel(page);
      const sp=await binSpots(page,3,{min:160});
      assert.ok(sp.length>=3,`three places clear of the bin for a fresh hold, ${sp.length} found`);
      await page.mouse.click(sp[0].x,sp[0].y);
      await handFull(page);
      await takeUp(page,0);
      await page.mouse.move(sp[1].x,sp[1].y,{steps:5});
      await rest(page);
      assert.ok(near(await look(page,0),sp[1],2),'the new hold follows the pointer');
      await page.mouse.click(sp[2].x,sp[2].y);
      await rest(page);
      assert.equal(await kept(page),1,'and ends at its own click, once');
      await nothingHeld(page,'the hold after the report');
    } finally{await context.close();}
  });

  await check('34. 360x740 with a finger: a tap takes a sticker up where it lies and brings the bin out, the next tap puts its centre at the tapped point and a tap on the bin throws it away, the page neither scrolls nor zooms across it and its touch-action comes back',async()=>{
    const {context,page}=await openVisit({tag:'finger-hold',viewport:{width:360,height:740},hasTouch:true});
    try{
      const spots=await freePoints(page,2,{min:110,pad:30,onCard:true});
      assert.ok(spots.length>=2,'two places on the card with room between them');
      const offsets=async()=>page.evaluate(()=>({y:scrollY,x:scrollX,scale:window.visualViewport?window.visualViewport.scale:1,
        inner:[...document.querySelectorAll('.jr-q,.jr-panel')].map((e)=>[String(e.className).split(' ')[0],e.scrollTop,e.scrollLeft])}));
      await page.touchscreen.tap(spots[0].x,spots[0].y);
      await shapedHand(page);
      await rest(page);
      assert.equal(await kept(page),1,'a tap on a free place drops one, as it always did');
      const before=await offsets();
      const at=point(await sticker(page,0));
      await page.touchscreen.tap(at.x,at.y);
      await rest(page);
      assert.equal(await lifted(page),1,'the tap on it lifted it where it lay');
      assert.equal(await kept(page),1,'and dropped nothing');
      const b=await bin(page);
      assert.ok(b.out&&b.painted,'the bin came out for the finger too');
      assert.equal(await page.evaluate(()=>document.querySelector('.jr-stage').style.touchAction),'none',
        'the stage holds the panning rules for as long as the hold lives');
      await page.touchscreen.tap(spots[1].x,spots[1].y);
      await rest(page);
      assert.equal(await lifted(page),0,'the next tap put it down');
      assert.ok(near(await look(page,0),spots[1],1),`its centre at the tapped point, ${distance(await look(page,0),spots[1]).toFixed(1)} px off`);
      assert.equal(await kept(page),1,'and nothing new came of that tap');
      assert.equal(await page.evaluate(()=>document.querySelector('.jr-stage').style.touchAction),'',
        'the panning rules come back with the hold');
      // a tap on the bin throws the shape away, as a finger carry onto it does
      await page.touchscreen.tap(spots[1].x,spots[1].y);
      await rest(page);
      assert.equal(await lifted(page),1,'a second tap takes it up again');
      const parked=await bin(page);
      assert.ok(parked.out,'and brings the bin out');
      await page.touchscreen.tap(parked.fx,parked.fy);
      await rest(page);
      assert.equal(await kept(page),0,'the tap on the bin threw the shape away');
      await nothingHeld(page,'a hold ended by a tap on the bin');
      assert.deepEqual(await offsets(),before,'the page neither scrolled nor zoomed across any of it');
      const wide=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,inner:innerWidth}));
      assert.ok(wide.scroll<=wide.inner,`no horizontal overflow: ${JSON.stringify(wide)}`);
    } finally{await context.close();}
  });

  await check('35. a click that picks one up while 20 are on the stage removes none of them',async()=>{
    const {context,page}=await openVisit({tag:'cap-hold'});
    try{
      await toTravel(page);
      const spots=await freePoints(page,21,{min:56});
      assert.equal(spots.length,21,'twenty-one places with room between them on the photograph');
      await seeded(page,spots.slice(0,20));
      assert.equal(await kept(page),20,'twenty of them dropped by hand');
      const saved=await layer(page);
      await handFull(page);
      await takeUp(page,7);
      assert.equal(await total(page),20,'the lift added none');
      assert.equal(await kept(page),20,'and removed none');
      assert.equal(await fading(page),0,'nothing is on its way out: the cap is a rule about drops');
      const list=await layer(page);
      assert.deepEqual(list.map((s)=>s.tilt),saved.map((s)=>s.tilt),'the same twenty, in the same order');
      await page.keyboard.press('Escape');
      await rest(page);
      await nothingHeld(page,'a hold on a full stage');
      const [last]=await freePoints(page,1,{min:60,away:spots});
      assert.ok(last,'and one more place for the twenty-and-first');
      await handFull(page);
      await watchFade(page);
      await page.mouse.click(last.x,last.y);
      await until(page,'the twenty-and-first to be added',()=>window.__fade.added>0,null,T.question);
      const cap=await fadeState(page);
      await letFadeFinish(page);
      await rest(page);
      assert.equal(cap.added,1,'the twenty-and-first is the one thing that arrived');
      assert.equal(cap.kept,20,'twenty of them stay');
      assert.equal(cap.fading,1,'and exactly one is on its way out: the next drop on a full stage fades the oldest, as it always did');
      assert.equal(cap.place,0,'and it is the first in the layer, the oldest of them');
      assert.equal(await total(page),20,'the fade took it off the page');
      assert.equal(await fading(page),0,'nothing left fading');
    } finally{await context.close();}
  });

  await check('36. with motion reduced the lift, the follow and the put-down paint at once, with nothing animating at any of them, and an Escape leaves nothing lifted',async()=>{
    const {context,page}=await openVisit({tag:'reduced-hold',reducedMotion:'reduce'});
    try{
      await toTravel(page);
      const spots=await binSpots(page,3,{min:200});
      await seeded(page,[spots[0]]);
      const at=await takeUp(page,0);
      const held=await look(page,0);
      assert.ok(near(held,at,1),`lifted at once, ${distance(held,at).toFixed(2)} px from the pointer`);
      assert.equal(held.runs,0,'with nothing animating the lift');
      const b=await bin(page);
      assert.ok(b.out&&b.painted,'the bin is out at once');
      assert.equal(b.runs,0,'and nothing runs to bring it out');
      await page.mouse.move(spots[1].x,spots[1].y,{steps:5});
      const along=await look(page,0);
      assert.ok(near(along,spots[1],1),'it follows the pointer at once');
      assert.equal(along.runs,0,'with nothing following');
      await page.mouse.click(spots[2].x,spots[2].y);
      const landed=await sticker(page,0);
      assert.equal(landed.moving,false,'let go at once');
      assert.equal(landed.animating,0,'nothing animates the put-down either');
      assert.ok(near(landed,spots[2],1),'and it is there at once');
      await rest(page);
      await nothingHeld(page,'a hold with motion reduced');
      await handFull(page);
      await takeUp(page,0);
      await page.keyboard.press('Escape');
      const back=await sticker(page,0);
      assert.equal(back.moving,false,'Escape lets go of it');
      assert.equal(back.animating,0,'with nothing gliding it home');
      assert.ok(near(back,spots[2],1),'it is back at once where it was picked up');
      await nothingHeld(page,'a hold ended by Escape with motion reduced');
    } finally{await context.close();}
  });

  await check('37. the pointer leaving the window leaves the sticker held, and a secondary press and release changes nothing about a hold',async()=>{
    const {context,page}=await openVisit({tag:'away'});
    try{
      await toTravel(page);
      const spots=await binSpots(page,2,{min:200});
      await seeded(page,[spots[0]]);
      const before=await journey(page);
      const at=await takeUp(page,0);
      await page.mouse.move(spots[1].x,spots[1].y,{steps:6});
      await rest(page);
      await page.mouse.move(-40,-40,{steps:4}); // out of the window, the way a hand leaving the screen does
      await rest(page);
      assert.equal(await lifted(page),1,'a pointer that leaves the window leaves the sticker held');
      assert.equal(await kept(page),1,'and dropped nothing');
      assert.deepEqual(await journey(page),before,'and answered nothing on the way out');
      const b=await bin(page);
      assert.ok(b.out&&b.painted,'the bin stayed out for it');
      assert.equal(await page.evaluate(()=>document.querySelector('.jr-stage').style.touchAction),'none','its claim on the page stands');
      const gone=await look(page,0);
      const box=await stageBox(page);
      assert.ok(gone.x>=box.x&&gone.x<=box.x+box.width&&gone.y>=box.y&&gone.y<=box.y+box.height,
        `its centre stayed inside the stage with the pointer gone: ${JSON.stringify(gone)} out of ${JSON.stringify(box)}`);
      // the hold is alive out there: back inside the window the sticker follows again
      await page.mouse.move(spots[1].x,spots[1].y,{steps:6});
      await rest(page);
      assert.equal(await lifted(page),1,'still held when the pointer comes back');
      assert.ok(near(await look(page,0),spots[1],1),
        `and it follows again, ${distance(await look(page,0),spots[1]).toFixed(2)} px off`);
      await page.mouse.down({button:'right'});
      await page.mouse.up({button:'right'});
      await rest(page);
      assert.equal(await lifted(page),1,'a secondary press and release changes nothing about it');
      assert.equal(await kept(page),1,'it drops nothing');
      assert.deepEqual(await journey(page),before,'and answers nothing');
      const held=await look(page,0);
      assert.ok(near(held,spots[1],1),`and the sticker stayed under the pointer it never left, ${distance(held,spots[1]).toFixed(2)} px off`);
      // and the next primary click, wherever it is, ends the hold as it always does
      await page.mouse.click(spots[0].x,spots[0].y);
      await rest(page);
      assert.equal(await lifted(page),0,'the click after it put it down');
      assert.ok(near(await look(page,0),spots[0],1),`at the point that was let go at, ${distance(await look(page,0),spots[0]).toFixed(2)} px off`);
      await nothingHeld(page,'a hold the pointer left behind');
    } finally{await context.close();}
  });

  await check('38. a click on another sticker while one is held puts the held one down on it, lifts nothing and moves nothing else',async()=>{
    const {context,page}=await openVisit({tag:'other-sticker'});
    try{
      await toTravel(page);
      const spots=await binSpots(page,3,{min:180});
      assert.equal(spots.length,3,'three free places with room enough between them to tell one sticker from another');
      await seeded(page,spots);
      const saved=await layer(page);
      const before=await journey(page);
      const on=point(await sticker(page,2));
      assert.equal((await room(page,on)).ctl,false,'the sticker clicked on lies on glass, so a drop there settles');
      const at=await takeUp(page,0);
      await page.mouse.click(on.x,on.y); // the next click belongs to a different sticker than the one held
      await rest(page);
      const down=await sticker(page,0);
      assert.ok(near(down,on,2),`the held one went down on the sticker that was clicked, ${distance(down,on).toFixed(1)} px off its centre`);
      assert.equal(down.moving,false,'and it is no longer lifted');
      assert.equal(down.animating,0,'it settled there of itself, rather than gliding back');
      assert.equal(await lifted(page),0,'the click on a second sticker took neither of them up');
      assert.ok(near(await sticker(page,1),spots[1],2),
        `the sticker nobody touched stayed where it lay, ${distance(await sticker(page,1),spots[1]).toFixed(1)} px off`);
      assert.ok(near(await sticker(page,2),on,1),
        `and so did the one that was clicked on, ${distance(await sticker(page,2),on).toFixed(1)} px off its own centre`);
      assert.equal(await total(page),3,'the layer still holds the same three, no new one dropped by the click');
      assert.equal(await kept(page),3,'none of them thrown away');
      assert.equal(await fading(page),0,'and none of them leaving');
      assert.deepEqual(await journey(page),before,'the click answered, moved and saved nothing but that sticker');
      await nothingHeld(page,'a hold another sticker ended');
      const now=await layer(page);
      const again=await takeUp(page,2); // the one it landed on lifts on its own next click, in its own place
      assert.ok(near(again,on,1),`and taking it up again starts from where it lies, ${distance(again,on).toFixed(1)} px off`);
      await page.keyboard.press('Escape');
      await rest(page);
      assert.deepEqual(await layer(page),now,'and giving it back leaves the list exactly as the click had left it');
      assert.deepEqual(now[1],saved[1],'the sticker nobody touched kept both its place and its turn');
      assert.deepEqual(now[2],saved[2],'and so did the one the click landed on');
    } finally{await context.close();}
  });

  await check('39. the window losing focus during a click-hold sends the sticker home and leaves the page to itself',async()=>{
    const {context,page}=await openVisit({tag:'lost-focus'});
    try{
      await toTravel(page);
      const spots=await binSpots(page,2,{min:200});
      await seeded(page,[spots[0]]);
      const saved=await layer(page);
      const before=await journey(page);
      const at=await takeUp(page,0);
      await page.mouse.move(spots[1].x,spots[1].y,{steps:6});
      await rest(page);
      assert.ok(near(await sticker(page,0),spots[1],1),'it is held away from where it lay');
      // headless Chrome never blurs a window of its own, so the event the app listens for is the one it is given
      await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
      const back=await sticker(page,0);
      assert.ok(back.animating>0,'the lost focus sends it back with an animation of its own');
      assert.equal(back.moving,false,'and ends the hold');
      await rest(page);
      assert.ok(near(await sticker(page,0),at,2),
        `back where it was picked up, ${distance(await sticker(page,0),at).toFixed(1)} px off`);
      assert.deepEqual(await layer(page),saved,'the list is exactly as it was, place and turn both');
      assert.deepEqual(await journey(page),before,'the blur answered nothing and saved nothing');
      assert.equal(await total(page),1,'and dropped nor threw away nothing');
      await nothingHeld(page,'a click-hold the window lost');
      const [free]=await binSpots(page,1,{min:200,away:await stickerCentres(page)});
      await page.mouse.click(free.x,free.y);
      await rest(page);
      assert.equal(await kept(page),2,'a fresh click drops one again, the way it did before the focus was lost');
      assert.ok(near(await sticker(page,1),free,2),`and there, ${distance(await sticker(page,1),free).toFixed(1)} px from the point clicked`);
    } finally{await context.close();}
  });

  await check('40. an Escape during a click-hold with motion on glides the sticker back, keeps the list and leaves the page clean',async()=>{
    const {context,page}=await openVisit({tag:'escape-motion'});
    try{
      await toTravel(page);
      const spots=await binSpots(page,2,{min:200});
      await seeded(page,[spots[0]]);
      const saved=await layer(page);
      const before=await journey(page);
      const at=await takeUp(page,0);
      await page.mouse.move(spots[1].x,spots[1].y,{steps:6});
      await rest(page);
      assert.equal(await lifted(page),1,'the hold is on with motion as the page ships it');
      assert.equal(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),false,'which this page has not asked to reduce');
      await page.keyboard.press('Escape');
      const back=await sticker(page,0);
      assert.ok(back.animating>0,'Escape sends it back with an animation of its own, motion being on');
      assert.equal(back.moving,false,'and it is no longer the one being carried');
      await rest(page);
      assert.ok(near(await sticker(page,0),at,2),
        `home again, ${distance(await sticker(page,0),at).toFixed(1)} px from where it was picked up`);
      assert.deepEqual(await layer(page),saved,'the list is as it was, place and turn both');
      assert.deepEqual(await journey(page),before,'nothing was answered or saved on the way back');
      assert.equal(await total(page),1,'nothing dropped and none thrown away');
      await nothingHeld(page,'a click-hold Escape ended');
      const [free]=await binSpots(page,1,{min:200,away:await stickerCentres(page)});
      await page.mouse.click(free.x,free.y);
      await rest(page);
      assert.equal(await kept(page),2,'and a fresh click drops one after it');
      assert.ok(near(await sticker(page,1),free,2),`at the point clicked, ${distance(await sticker(page,1),free).toFixed(1)} px off`);
    } finally{await context.close();}
  });

  await check('41. a click-hold released in the gap between two answer tiles is refused by the keep-off alone and glides back',async()=>{
    const {context,page}=await openVisit({tag:'gap-click-hold'});
    try{
      await toTravel(page);
      const [spot]=await freePoints(page,1,{min:140});
      assert.ok(spot,'a clear place on the photograph to take a sticker up from');
      await seeded(page,[spot]);
      const tiles=await boxesOf(page,'.jr-opt');
      const gap=tightGaps(tiles).filter((g)=>g.across<KEEP_OFF)[0];
      assert.ok(gap,'the answer tiles leave a gap narrower than the keep-off to let go in');
      assert.equal((await room(page,gap)).ctl,false,'and the gap is glass, so a release there is refused by the rule alone');
      const before=await journey(page);
      const saved=await layer(page);
      const at=await takeUp(page,0);
      await page.mouse.move(gap.x,gap.y,{steps:10});
      await rest(page);
      assert.equal(await lifted(page),1,'it is held over the gap between the answers');
      assert.deepEqual(await journey(page),before,'nothing was answered on the way across');
      await page.mouse.click(gap.x,gap.y);
      const back=await sticker(page,0);
      assert.ok(back.animating>0,'the click let go between the answers glides it back');
      assert.equal(back.moving,false,'and ends the hold');
      await rest(page);
      assert.ok(near(await sticker(page,0),at,2),`back where it was picked up, ${distance(await sticker(page,0),at).toFixed(1)} px off`);
      assert.deepEqual(await journey(page),before,'the click in the gap answered nothing and moved nothing');
      assert.deepEqual(await layer(page),saved,'and the page kept the list exactly as it was');
      assert.equal(await total(page),1,'the gap dropped no sticker of its own');
      await nothingHeld(page,'a hold let go between two answers');
    } finally{await context.close();}
  });

  /* --- 42: the place the bin was given, at the eight sizes this file reads (CF-C018, CF-C020) ------------------ */
  const LIMIT=[];
  await check('42. the bin stands where its rule says at all eight sizes on both screens: 12 px from the stage’s right edge and 12 px above its bottom above 760 px, and at phone width at the right end of the header row, its edge on that of the row’s last control and its centre on that control’s — remeasured when the window grows under the hold; its circle inside the stage, clear of the caption tile, the caption at full and animating nothing, over no control but the row’s own and the row dimmed for it, and the bin never moves while it can be seen — it keeps its place through the fade that hides it, in a throw-away’s fall and at the next width a carry is begun at, only the resize listener it borrowed going back with the hold',async()=>{
    const CORNER=['1440x900','1440x600','1024x768','768x1024'];
    const SEAT_ARMED=['1440x900','1440x600','768x1024']; // the corner seat armed: 1024x768 is measured and printed
    for(const [w,h] of [[1440,900],[1440,600],[1024,768],[768,1024],[320,568],[360,740],[390,844],[412,915]]){
      for(const screen of ['seat','travel']){
        const {context,page}=await openVisit({tag:`place-${w}x${h}-${screen}`,viewport:{width:w,height:h},hasTouch:w<=760});
        try{
          if(screen==='travel')await toTravel(page);
          const phone=w<=760,where=`${w}x${h} ${screen}`,size=`${w}x${h}`;
          // A seat question gives its stage over to its card, and so does a phone, so the place it offers is on the card
          // itself — item 28's reading. Where the card leaves no room all around a place, it is asked for bare, the way
          // items 27 and 34 ask a phone: `off` still holds it the app's own keep-off from every control, which is the
          // rule the app applies; the room around it is this file being tidy. Where the bin stands does not care which.
          let [spot]=await freePoints(page,1,{min:140});
          if(!spot)spot=(await freePoints(page,1,{min:140,onCard:true}))[0];
          if(!spot)spot=(await freePoints(page,1,{min:140,pad:0,onCard:true}))[0];
          assert.ok(spot,`${where}: no clear place on the stage to take a sticker up from, so the bin was never read out`);
          await seeded(page,[spot]);
          // CF-C018: a phone's place is kept true by a resize listener the carry borrows, so count them from here on and
          // require the borrow back below. The listeners the page installed before this hold are not in the count.
          await page.evaluate(()=>{window.__rz=0;const a=window.addEventListener.bind(window),r=window.removeEventListener.bind(window);
            window.addEventListener=(t,f,o)=>{if(t==='resize')window.__rz+=1;return a(t,f,o)};
            window.removeEventListener=(t,f,o)=>{if(t==='resize')window.__rz-=1;return r(t,f,o)};});
          await takeUp(page,0); // a hold brings the bin out and keeps it out, the way a visitor does
          const say=(p,when)=>{const n=p.nearest?`${p.nearest.cls} at ${p.nearest.gap} px`:'no control on the stage at all';
            return `${where} ${when}: its r${p.r} circle at ${p.cx},${p.cy} `
              +(p.on.length?`stands on ${p.on.map((o)=>`${o.cls} ${o.box} by ${o.into} px`).join(' and ')}`:`is over no control (nearest ${n})`);};
          // CF-C020: at phone width the bin takes the right end of the header row, so what its circle is over is that
          // row — every control under it is one of the row's own, other than the logo, and each of them is dimmed for
          // the bin while the logo is not. No button is named: the row is read as the page has it. Above 760 px the
          // corner is over nothing at all and nothing is dimmed.
          const overRow=async(p,when)=>{
            assert.deepEqual(p.on.filter((o)=>!o.hdr),[],`${say(p,when)}: at the row's end the circle is over the row's own controls and over nothing else`);
            const wrong=p.on.filter((o)=>o.logo||o.tile||o.back||o.unsure||o.capLink);
            assert.deepEqual(wrong,[],`${say(p,when)}: it stands on ${wrong.map((o)=>`${o.name} ${o.box} by ${o.into} px`).join(' and ')}, which no place in the row may take`);
            const ink=await rowInk(page);
            assert.ok(ink.some((c)=>!c.brand),`${where} ${when}: the row holds nothing but the logo, so there was no control for the bin to stand over and dim`);
            for(const c of ink) assert.equal(c.op,c.brand?1:0.35,`${where} ${when}: the header's ${c.cls}${c.brand?' (the logo)':''} reads ${c.op} while the bin is out, not ${c.brand?1:0.35}`);
          };
          const atRest=await placed(page);
          assert.ok(atRest.there&&atRest.cap,`${where}: neither the bin nor its caption could be read`);
          const box=await bin(page);
          // the place itself, read off the page: the corner above 760 px, the header row's right end at phone width
          if(phone){
            assert.ok(box.last,`${where}: no last control in the header row to read the phone's place from`);
            assert.ok(Math.abs(box.lastGap)<1,`${where}: its right edge stands ${box.lastGap} px off the row's end, not on it (last control ${box.last}, bin ${box.x},${box.y} ${box.w}x${box.h})`);
            assert.ok(Math.abs(box.lastCy-box.fy)<1,`${where}: and its centre is at ${box.fy}, the row's last control's vertical centre being ${box.lastCy}`);
          }else{
            assert.ok(Math.abs(box.offStage.right-12)<1,`${where}: the bin stands ${box.offStage.right} px from the stage’s right edge, not the 12 px it was given`);
            assert.ok(Math.abs(box.offStage.bottom-12)<1,`${where}: and ${box.offStage.bottom} px above its bottom edge, not the 12 px it was given`);
          }
          if(phone&&size==='360x740'){ // and the place is measured again when the window changes under the hold
            await page.setViewportSize({width:390,height:844});
            await rest(page);
            const wider=await bin(page);
            assert.ok(wider.out,`${where}: the hold carries on across a window that grows`);
            assert.ok(Math.abs(wider.lastGap)<1,`${where}: grown to 390x844 its edge stands ${wider.lastGap} px off the row's end, not on it (last control ${wider.last})`);
            assert.ok(Math.abs(wider.lastCy-wider.fy)<1,`${where}: and its centre is on that control's again, ${wider.fy} against ${wider.lastCy}`);
            await page.setViewportSize({width:360,height:740});
            await rest(page);
          }
          assert.equal(atRest.armed,false,`${where}: the shape is held away from the bin, so this is the circle at rest`);
          for(const side of ['left','right','top','bottom'])
            assert.ok(atRest.edge[side]>=0,`${where} at rest: the circle reaches ${-atRest.edge[side]} px out of the stage at its ${side} (r${atRest.r} at ${atRest.cx},${atRest.cy}, its box ${phone?`on the row's end at ${box.lastGap} px`:`${box.offStage.bottom} px above the bottom edge`})`);
          assert.equal(atRest.cap.opacity,1,`${where} at rest: the caption reads ${atRest.cap.opacity} while the bin is out, not 1 (${atRest.cap.box})`);
          assert.equal(atRest.cap.runs,0,`${where} at rest: ${atRest.cap.runs} animations running on the caption while the bin is out`);
          assert.equal(atRest.capOn,false,`${where} at rest: the circle at ${atRest.cx},${atRest.cy} r${atRest.r} touches the caption tile at ${atRest.cap.box} by ${-atRest.capGap} px`);
          if(phone)await overRow(atRest,'at rest');
          else assert.deepEqual(atRest.on,[],`${say(atRest,'at rest')}: the corner is over nothing at all at this size`);
          await page.mouse.move(box.fx,box.fy,{steps:4}); // the held shape onto the bin: the same circle, grown
          await rest(page);
          const grown=await placed(page);
          assert.equal(grown.armed,true,`${where}: carried onto itself it arms, so this is the grown circle`);
          // The corner is read inside the stage as ever. The row's place is asserted inside it where the grown circle holds by
          // more than a px on every side, and measured and printed where it does not — the header row is that near the
          // stage's top edge at 320x568.
          const grownInSide=(!phone)||['left','right','top','bottom'].every((side)=>grown.edge[side]>1);
          for(const side of ['left','right','top','bottom']){
            if(grownInSide)assert.ok(grown.edge[side]>=0,`${where} armed: the circle reaches ${-grown.edge[side]} px out of the stage at its ${side} (r${grown.r} at ${grown.cx},${grown.cy}, its box ${phone?`on the row's end at ${box.lastGap} px`:`${box.offStage.bottom} px above the bottom edge`})`);
            else if(side==='top')LIMIT.push(`${where} armed: the grown r${grown.r} circle at ${grown.cx},${grown.cy} reaches ${grown.edge[side]>=0?`inside the stage’s ${side} by ${grown.edge[side]}`:`${-grown.edge[side]} px past the stage’s ${side} edge`} — the header row it stands in being that near the top at this width, measured and not asserted`);
          }
          assert.equal(grown.cap.opacity,1,`${where} armed: the caption reads ${grown.cap.opacity} while the grown circle is out, not 1`);
          assert.equal(grown.cap.runs,0,`${where} armed: ${grown.cap.runs} animations running on the caption while the grown circle is out`);
          assert.equal(grown.capOn,false,`${where} armed: the grown circle at ${grown.cx},${grown.cy} r${grown.r} touches the caption tile at ${grown.cap.box} by ${-grown.capGap} px`);
          if(phone)await overRow(grown,'armed'); // the row's own controls are what the grown circle is over here, dimmed as the rest of the row
          else if(screen==='travel')assert.deepEqual(grown.on,[],`${say(grown,'armed')}: on a travel question nothing is under it at all`);
          else if(SEAT_ARMED.includes(size))assert.deepEqual(grown.on,[],`${say(grown,'armed')}: the seat chooser is clear of the grown circle at this size too`);
          else if(CORNER.includes(size))LIMIT.push(`${say(grown,'armed')} — clear by that margin, measured and not asserted`);
          await page.keyboard.press('Escape');
          await rest(page);
          await nothingHeld(page,where);
          if(phone){ // the bin is gone and its fade has run out: the row it stood at comes back to full ink
            const back=await rowInk(page);
            for(const c of back) assert.equal(c.op,1,`${where}: ${c.cls}${c.brand?' (the logo)':''} is left at ${c.op} after the hold and its fade, not back at 1`);
            assert.equal(back.reduce((n,c)=>n+c.runs,0),0,`${where}: ${back.reduce((n,c)=>n+c.runs,0)} animation(s) left running on the header row after the hold and its fade`);
          }
          assert.equal(await page.evaluate(()=>window.__rz),0,`${where}: ${await page.evaluate(()=>window.__rz)} resize listener(s) the bin borrowed are left on the window after its hold`);
        } finally{await context.close();}
      }
    }
    {
      const {context,page}=await openVisit({tag:'place-fade',viewport:{width:390,height:844},hasTouch:true});
      try{
        await toTravel(page);
        let [spot]=await freePoints(page,1,{min:140});
        if(!spot)spot=(await freePoints(page,1,{min:140,onCard:true}))[0];
        if(!spot)spot=(await freePoints(page,1,{min:140,pad:0,onCard:true}))[0];
        assert.ok(spot,'390x844 travel: no clear place on the stage to take a sticker up from');
        await seeded(page,[spot]);
        await takeUp(page,0);
        const out=await bin(page);
        assert.ok(Math.abs(out.lastGap)<1,`390x844 travel: the header place was not read before the fade, ${out.lastGap} px off the row's end`);
        const same=(where,b2)=>assert.ok(Math.abs(out.x-b2.x)<1&&Math.abs(out.y-b2.y)<1&&b2.w===out.w&&b2.h===out.h,
          `390x844 travel, ${where}: its box is ${b2.x},${b2.y} ${b2.w}x${b2.h}, not the ${out.x},${out.y} ${out.w}x${out.h} it stood at while it was out (last control ${out.last})`);
        const fade=await fadeOut(page);
        assert.ok(fade.runs>0,'390x844 travel: nothing animated as the bin went, so there was no fade to read at all');
        assert.equal(fade.out,false,`390x844 travel: the hold ended, so it is no longer out (${JSON.stringify(fade.at)})`);
        same('the frame the hold ended on',fade.at);
        same('halfway through its fade',fade.half);
        same('at the end of its fade',fade.gone);
        assert.ok(fade.halfOp>0&&fade.halfOp<1,`390x844 travel: halfway through the fade its opacity is ${fade.halfOp}, not between 0 and 1 — it was not read while the fade ran`);
        assert.equal(fade.endOp,0,`390x844 travel: and at rest on that place it is painted at ${fade.endOp}, not 0`);
        await rest(page);
        { // CF-C020: the fade having been driven, the row the bin stood at is at full ink again with nothing running
          const back=await rowInk(page);
          for(const c of back) assert.equal(c.op,1,`390x844 travel: ${c.cls}${c.brand?' (the logo)':''} is left at ${c.op} after its fade, not back at 1`);
          assert.equal(back.reduce((n,c)=>n+c.runs,0),0,`390x844 travel: ${back.reduce((n,c)=>n+c.runs,0)} animation(s) left running on the header row after its fade`);
        }
        await nothingHeld(page,'390x844 travel, its bin faded out');
        await takeUp(page,0); // a throw-away: the shape falls into the circle, and the circle is where it was
        const parked=await bin(page);
        const armed=await overBin(page);
        await page.mouse.click(armed.fx,armed.fy); // the click that ends a hold is a press and release, no button held
        const fall=await fadeOut(page,{escape:false,ms:300});
        const fellIn=(where,b2)=>assert.ok(Math.abs(parked.x-b2.x)<1&&Math.abs(parked.y-b2.y)<1&&b2.w===parked.w&&b2.h===parked.h,
          `390x844 travel, thrown away ${where}: the bin stands at ${b2.x},${b2.y} ${b2.w}x${b2.h} while the shape falls, not the ${parked.x},${parked.y} ${parked.w}x${parked.h} it was armed at`);
        fellIn('at the release',fall.at);
        fellIn('halfway through the fade',fall.half);
        fellIn('past the end of the fall',fall.gone);
        await rest(page); // the shape's fall is an animation of its own: it has to run before the stage is one emptier
        assert.equal(await total(page),0,'and the shape is gone into it');
        await shapedHand(page);
        await nothingHeld(page,'390x844 travel, its shape thrown away');
        await page.setViewportSize({width:1024,height:768});
        await rest(page);
        const kept=await page.evaluate(()=>document.querySelector('.sticker-bin').getAttribute('style')||'');
        assert.ok(/inset|left|top/.test(kept),`the width changed but no carry came out, so the phone place is still written on the invisible bin (${kept||'nothing'})`);
        const [here]=await binSpots(page,1,{min:140});
        assert.ok(here,'1024x768: no clear place to drop a sticker on');
        await page.mouse.click(here.x,here.y);
        await handFull(page);
        await rest(page);
        await takeUp(page,await total(page)-1);
        const corner=await bin(page);
        assert.ok(Math.abs(corner.offStage.right-12)<1,`the carry begun at 1024x768 stands ${corner.offStage.right} px from the right edge, not the 12 px the corner is given`);
        assert.ok(Math.abs(corner.offStage.bottom-12)<1,`and ${corner.offStage.bottom} px above its bottom edge, not the 12 px it was given`);
        assert.equal(await page.evaluate(()=>document.querySelector('.sticker-bin').getAttribute('style')||''),'',
          'and placeBin() took the phone place back: no inline place is left on it');
        await fadeOut(page);
        await rest(page);
        await nothingHeld(page,'1024x768 after a phone hold');
        await page.setViewportSize({width:390,height:844});
        await rest(page);
        const [back]=await binSpots(page,1,{min:140,pad:0,onCard:true});
        assert.ok(back,'390x844 again: no clear place to drop a sticker on');
        await page.mouse.click(back.x,back.y);
        await handFull(page);
        await rest(page);
        await takeUp(page,await total(page)-1);
        const row=await bin(page);
        assert.ok(Math.abs(row.lastGap)<1,`the carry begun back at 390x844 stands ${row.lastGap} px off the row's end, not on it (last control ${row.last})`);
        assert.ok(Math.abs(row.lastCy-row.fy)<1,`and its centre is on that control’s, ${row.fy} against ${row.lastCy}`);
        await fadeOut(page);
        await rest(page);
        await nothingHeld(page,'390x844 after a desktop hold');
      } finally{await context.close();}
    }
  },()=>LIMIT.join('; '));

  await check('43. no page errors or console errors in any of it',()=>assert.equal(errors.length,0,errors.join(' | ')));}finally{
  await browser.close();
  server.close();
}
console.log(failed?`STICKER MOVE CHECK FAIL (${failed})`:'STICKER MOVE CHECK PASS');
process.exitCode=failed?1:0;
