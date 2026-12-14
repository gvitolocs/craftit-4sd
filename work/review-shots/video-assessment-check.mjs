import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, extname } from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || '/usr/lib/node_modules/@playwright/cli/node_modules/playwright/index.mjs');
const root = resolve('app');
const types = {'.mp4':'video/mp4','.webm':'video/webm','.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.avif':'image/avif','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const {rewrites=[]} = JSON.parse(await readFile(root+'/vercel.json'));
const server = createServer(async (req,res)=>{
  let path = new URL(req.url,'http://localhost').pathname;
  path = rewrites.find(r=>r.source===path)?.destination || path;
  const file = resolve(root,'.'+(path==='/'?'/index.html':extname(path)?path:path+'.html'));
  try {
    assert.ok(file.startsWith(root+'/'));
    const bytes=await readFile(file);
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'});res.end(bytes);
  } catch {res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base = process.env.PILOT || 'http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:'chrome',args:['--no-sandbox']});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
  page.setDefaultTimeout(7500);
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{
    window.clips=[];
    document.addEventListener('playing',e=>window.clips.push(e.target.currentSrc.split('/').pop()),true);
  });
  await page.goto(base+'/self-assessment-video');
  await page.waitForFunction(()=>window.clips.length===1);
  assert.equal(await page.locator('video').evaluate(v=>v.muted&&!v.loop&&v.playsInline),true);
  if(process.env.SHOT)await page.screenshot({path:process.env.SHOT});
  await page.locator('#begin').click();
  await page.waitForSelector('#panel button[data-id]');
  assert.equal(await page.locator('video').count(),0);
  let count=0;
  while (await page.locator('#results').isHidden()) {
    assert.ok(count++<22);
    const button=page.locator('#panel button[data-id]').first();
    /* Two questions after each other can offer the same first answer, so the tiles say nothing about the change.
       The question itself does: panel.js writes its text into #question-title, the label of every question card. */
    const question=await page.locator('#question-title').textContent();
    await button.click();
    await page.waitForFunction(text=>!document.querySelector('#results').hidden||document.querySelector('#question-title')?.textContent!==text,question);
    if(await page.locator('video').count())await page.waitForFunction(()=>!document.querySelector('video')||document.querySelector('video').currentTime>0.1);
  }
  await page.waitForFunction(()=>window.clips.length===8);
  console.log(count,'answers',await page.evaluate(()=>window.clips));
  await page.waitForSelector('video',{state:'detached'});
  assert.ok(await page.locator('#report').isVisible());
  await page.goto(base+'/self-assessment-tool');
  await page.waitForSelector('#begin');
  assert.equal(await page.locator('video,.resume-link').count(),0);
  await page.goto(base+'/videos');
  await page.waitForFunction(()=>document.querySelectorAll('video').length===8&&[...document.querySelectorAll('video')].every(v=>v.readyState>=1));
  const phone=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'reduce'});
  phone.on('pageerror',e=>errors.push(String(e)));
  const films=[];
  phone.on('request',req=>{if(req.resourceType()==='media')films.push(req.url())});
  await phone.goto(base+'/self-assessment-video');
  await phone.waitForSelector('.jr-still');
  assert.ok(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('.pilot-bar').scrollWidth<=innerWidth));
  assert.deepEqual(films,[]);
  await phone.click('#motion-toggle');
  await phone.reload();
  await phone.waitForSelector('video');
  await phone.click('#motion-toggle');
  await phone.waitForSelector('video',{state:'detached'});
  await phone.click('#begin');
  await phone.waitForSelector('#panel button[data-id]');
  assert.deepEqual(errors,[]);
  console.log('PASS report, original visit isolation, review playback, phone and reduced motion');
} finally {await browser.close();server.close();}
