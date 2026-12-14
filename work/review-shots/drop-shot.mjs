/** Run from the repo root: node work/review-shots/drop-shot.mjs
 * Frames of the sticker drop: the hand holding the shape over a seat tile, then two frames during the drop and one after.
 * A page screenshot never shows the OS pointer, so a copy of the element's computed cursor image is drawn at the
 * pointer (minus its hotspot). Also asserts the pointer is the empty hand after the press. Frames go to
 * work/review-shots/drop-*.png. */
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const pw=await import(pathToFileURL('/usr/lib/node_modules/@playwright/cli/node_modules/playwright/index.mjs'));
const root=resolve('app');
const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.webp':'image/webp','.avif':'image/avif','.png':'image/png','.mp4':'video/mp4','.webm':'video/webm'};
const server=createServer(async(q,s)=>{try{let p=new URL(q.url,'http://x').pathname;if(p==='/')p='/self-assessment-tool.html';const f=resolve(root,'.'+decodeURIComponent(p));if(!f.startsWith(root+'/'))throw Error();s.writeHead(200,{'Content-Type':types[extname(f)]||'application/octet-stream'});s.end(await readFile(f));}catch{s.writeHead(404);s.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}`;
const browser=await pw.chromium.launch({channel:'chrome'});
const page=await browser.newPage({viewport:{width:1280,height:800}});
const errors=[];page.on('pageerror',e=>errors.push(String(e)));
await page.goto(base+'/self-assessment-tool.html');
await page.locator('#begin').click();
const tile=page.locator('.jr-opt').nth(4);
await tile.waitFor();await page.waitForTimeout(900);
const box=await tile.boundingBox();
const px=box.x+box.width*0.62, py=box.y+box.height*0.5;
await page.mouse.move(px,py);
// The fake pointer: follows the computed cursor of whatever is under the point.
await page.evaluate(([x,y])=>{
  const img=document.createElement('img');img.id='fake-pointer';
  img.style.cssText='position:fixed;z-index:99999;pointer-events:none;width:48px;height:48px';
  document.body.append(img);
  const tick=()=>{const el=document.elementFromPoint(x,y);const c=el?getComputedStyle(el).cursor:'';const m=c.match(/url\("([^"]+)"\)\s+(\d+)\s+(\d+)/);
    if(m){img.src=m[1];img.style.left=(x-+m[2])+'px';img.style.top=(y-+m[3])+'px';img.dataset.kind=m[1].includes('%3Csvg%20x%3D')?'holding':'empty';}
    requestAnimationFrame(tick);};tick();
},[px,py]);
await page.waitForTimeout(150);
const clip={x:box.x-20,y:box.y-40,width:box.width+40,height:box.height+80};
assert.equal(await page.locator('#fake-pointer').getAttribute('data-kind'),'holding','hand holds a shape before the press');
await page.screenshot({path:'work/review-shots/drop-0-before.png',clip});
const t0=Date.now();
await page.mouse.down();await page.mouse.up();
// Read before any screenshot: two page screenshots cost 500-900 ms under load, and by then the next question is up.
// The wait takes in the rAF mirror of the cursor too: under load it lags a frame or three behind the real one.
await page.waitForFunction(el=>!!el.querySelector('.jr-sticker')&&document.querySelector('#fake-pointer').dataset.kind==='empty',await tile.elementHandle(),{timeout:3000});
const now=await page.evaluate(([x,y])=>{const s=document.querySelector('.jr-sticker');const b=s?.parentElement.getBoundingClientRect();
  return {kind:document.querySelector('#fake-pointer').dataset.kind,stickers:document.querySelectorAll('.jr-sticker').length,
    anchor:s?[b.left+parseFloat(s.style.left)-x,b.top+parseFloat(s.style.top)-y]:null}},[px,py]);
const read=Date.now()-t0;
console.log('checked',read,'ms after the press',now);
assert.equal(now.kind,'empty','hand is empty after the press');
assert.equal(now.stickers,1,'one sticker on the chosen tile');
assert.ok(Math.abs(now.anchor[0])<5&&Math.abs(now.anchor[1])<5,'sticker drops from under the pointer (the chosen tile scales a little, so a few px)');
assert.ok(read<400,`machine too slow to observe the drop (read after ${read} ms)`);
await page.screenshot({path:'work/review-shots/drop-a.png',clip});
await page.screenshot({path:'work/review-shots/drop-b.png',clip});
await page.waitForTimeout(300);
await page.screenshot({path:'work/review-shots/drop-c.png',clip});
assert.deepEqual(errors,[]);
await browser.close();server.close();
console.log('DROP SHOT PASS');
