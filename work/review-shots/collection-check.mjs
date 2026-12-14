/** Run from the repo root: node work/review-shots/collection-check.mjs
 * Headless proof of the optional response collection and the pilot bar.
 *  1. Collection OFF (the shipped data/collection.json): a full journey makes no POST,
 *     no request except GETs for the app's own files, and shows no share card.
 *  2. Collection ON against a tiny local test endpoint (the real file is not touched;
 *     the test server serves an enabled collection.json): the card appears, one click
 *     shares, the endpoint stores { id, date, version, optionIds } plus the size band
 *     chosen on the report's size step, when there was one.
 * Screenshots go to work/review-shots/.
 */
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const pw=await import(pathToFileURL('/usr/lib/node_modules/@playwright/cli/node_modules/playwright/index.mjs'));
const {validateSubmission,storedRecord,parseSubmission,dateOnly}=await import(pathToFileURL(resolve('app/js/responses.js')));
const bank=JSON.parse(await readFile('app/data/journey.json','utf8'));
const root=resolve('app');
const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.woff':'font/woff','.svg':'image/svg+xml','.webp':'image/webp','.avif':'image/avif','.png':'image/png','.mp4':'video/mp4','.webm':'video/webm'};

/** mode 'off' serves the repo as it is; 'on' serves an enabled collection.json and a /collect endpoint. */
async function start(mode){
 const log=[];const stored=new Map();
 const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  log.push(`${req.method} ${url.pathname}`);
  if(url.pathname==='/collect'){
   if(mode!=='on'){res.writeHead(404);return res.end();}
   if(req.method!=='POST'){res.writeHead(405);return res.end();}
   let text='';for await(const c of req)text+=c;
   const parsed=parseSubmission(text);
   const checked=parsed.ok?validateSubmission(bank,parsed.body):parsed;
   if(!checked.ok){res.writeHead(422);return res.end(checked.error);}
   const had=stored.get(checked.id);
   if(had){
    // The documented rule: the same id with the same answers and the same size is a retry (200),
    // anything else about the same id is a different response (409) and is not stored.
    const same=had.optionIds.join(',')===checked.optionIds.join(',')&&(had.size??null)===(checked.size??null);
    res.writeHead(same?200:409);return res.end();
   }
   stored.set(checked.id,storedRecord(bank,parsed.body,dateOnly()));
   res.writeHead(201);return res.end();
  }
  if(mode==='on'&&url.pathname==='/data/collection.json'){
   res.writeHead(200,{'Content-Type':'application/json'});
   return res.end(JSON.stringify({enabled:true,endpoint:'/collect',privacyContact:'privacy@example.org'}));
  }
  try{
   const p=resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/self-assessment-tool.html':url.pathname));
   if(!p.startsWith(root+'/'))throw Error();
   const bytes=await readFile(p);res.writeHead(200,{'Content-Type':types[extname(p)]||'application/octet-stream'});res.end(bytes);
  }catch{res.writeHead(404);res.end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 return {server,log,stored,base:`http://127.0.0.1:${server.address().port}`};
}

/** Click the first answer at every question until the report opens; `seat` answers the seat question with that id. */
async function finishJourney(page,seat=null){
 await page.click('#begin');
 for(let i=0;i<25;i++){
  if(await page.evaluate(()=>document.body.classList.contains('has-report')))return;
  await page.waitForSelector('.jr-opt',{state:'visible',timeout:5000});
  await (i===0&&seat?page.locator(`.jr-opt[data-id="${seat}"]`):page.locator('.jr-opt').first()).click();
  await page.waitForTimeout(120);
 }
 await page.waitForFunction(()=>document.body.classList.contains('has-report'));
}

const browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
const shots=resolve('work/review-shots');
let failed=0;
const check=(name,fn)=>{try{fn();console.log('PASS',name);}catch(e){failed++;console.log('FAIL',name,'-',e.message);}};
try{
 /* ---- 1. collection OFF ---- */
 {
  const s=await start('off');
  const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
  const requests=[];page.on('request',r=>requests.push(`${r.method()} ${new URL(r.url()).pathname}`));
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(s.base);await page.waitForSelector('#begin');
  const intro=await page.textContent('#intro-foot');
  await page.screenshot({path:`${shots}/pilot-bar-intro-desktop.png`});
  await finishJourney(page);
  await page.waitForSelector('#share-slot',{state:'attached'});
  await page.waitForTimeout(300);
  check('off: intro line is the truthful one',()=>assert.equal(intro,'A self-assessment for craft and fashion ecosystems that want to take up the CRAFT-IT4SD approach. Answer 14 to 16 short questions and you get a score for six areas, what to build on and what to explore next, and project resources matched to your answers. Use the report to start a conversation with your partners and to plan your next steps. Your answers stay in your browser.'));
  const card=await page.locator('.share-card').count();
  const footText=await page.textContent('.report-foot');
  check('off: no share card on the report',()=>assert.equal(card,0));
  check('off: report foot does not mention sharing',()=>assert.ok(!/share/i.test(footText),footText));
  check('off: no POST of any kind',()=>assert.equal(requests.filter(r=>!r.startsWith('GET ')).length,0,requests.filter(r=>!r.startsWith('GET ')).join(',')));
  check('off: no request to the endpoint or any /api path',()=>assert.equal(requests.filter(r=>/\/collect$|\/api\//.test(r)).length,0));
  check('off: server saw no POST',()=>assert.equal(s.log.filter(l=>l.startsWith('POST')).length,0));
  check('off: no page errors',()=>assert.deepEqual(errors,[]));
  await page.screenshot({path:`${shots}/pilot-bar-results-desktop.png`});
  // The pilot bar on the report and in print.
  const bar=await page.locator('.pilot-bar').first().textContent();
  check('off: pilot bar text on the report',()=>assert.match(bar,/Pilot demo.*A test version for review by CRAFT-IT4SD, not the final tool\./));
  await page.pdf({path:`${shots}/print-first-page.pdf`,format:'A4',printBackground:false});
  await page.close();
  // Phone and embed: pilot bar visible, short text on phones.
  const phone=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'reduce'});
  await phone.goto(s.base);await phone.waitForSelector('#begin');
  await phone.screenshot({path:`${shots}/pilot-bar-intro-phone.png`});
  const vis=await phone.evaluate(()=>({long:getComputedStyle(document.querySelector('.pilot-long')).display,short:getComputedStyle(document.querySelector('.pilot-short')).display,overflowX:document.documentElement.scrollWidth>innerWidth,h:document.querySelector('.pilot-bar').offsetHeight}));
  check('phone: short text only, no horizontal overflow',()=>{assert.equal(vis.long,'none');assert.notEqual(vis.short,'none');assert.equal(vis.overflowX,false);});
  await phone.close();
  const embed=await browser.newPage({viewport:{width:1100,height:800},reducedMotion:'reduce'});
  await embed.goto(s.base+'/?embed=1');await embed.waitForSelector('#begin');
  const e=await embed.evaluate(()=>({bar:document.querySelector('.pilot-bar').getBoundingClientRect().height,doc:document.documentElement.scrollHeight,vh:innerHeight}));
  check('embed: bar present and the page still fits the frame',()=>{assert.ok(e.bar>0);assert.ok(e.doc<=e.vh,`${e.doc} > ${e.vh}`);});
  await embed.screenshot({path:`${shots}/pilot-bar-embed.png`});
  await embed.close();
  for(const p of ['resources.html','privacy.html','responses.html']){
   const pg=await browser.newPage({viewport:{width:1100,height:800}});await pg.goto(`${s.base}/${p}`);
   const has=await pg.locator('.pilot-bar').count();const title=await pg.title();
   check(`${p}: pilot bar and "Pilot demo" in title`,()=>{assert.equal(has,1);assert.match(title,/Pilot demo/);});
   if(p==='privacy.html'){
    const shared=(await pg.locator('section[aria-labelledby="p-shared"]').textContent()).replace(/\s+/g,' ');
    check('privacy: the shared list names the chosen size band and rules out the guess',()=>assert.ok(
     shared.includes('the size band of your organisation (for example "10 to 49 people"), only if you picked one on your report; the guess the tool makes when you do not pick one is never sent;'),
     shared,
    ));
    await pg.screenshot({path:`${shots}/privacy-note.png`,fullPage:true});
   }
   if(p==='responses.html'){
    const hidden=await pg.locator('#results').isHidden();
    check('responses: no data before a file is chosen',()=>assert.equal(hidden,true));
   }
   await pg.close();
  }
  s.server.close();
 }

 /* ---- 2. collection ON against the local test endpoint ---- */
 {
  const s=await start('on');
  const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(s.base);await page.waitForSelector('#begin');
  await page.waitForFunction(()=>document.querySelector('#intro-foot').textContent.includes('unless'));
  const intro=await page.textContent('#intro-foot');
  check('on: intro line mentions sharing',()=>assert.equal(intro,'A self-assessment for craft and fashion ecosystems that want to take up the CRAFT-IT4SD approach. Answer 14 to 16 short questions and you get a score for six areas, what to build on and what to explore next, and project resources matched to your answers. Use the report to start a conversation with your partners and to plan your next steps. Your answers stay in your browser unless you choose to share them.'));
  await page.screenshot({path:`${shots}/pilot-bar-intro-collection-on-desktop.png`});
  const phone=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'reduce'});
  await phone.goto(s.base);await phone.waitForSelector('#intro-foot');
  await phone.waitForFunction(()=>document.querySelector('#intro-foot').textContent.includes('unless'));
  await phone.screenshot({path:`${shots}/intro-collection-on-phone.png`});
  await phone.close();
  await finishJourney(page,'sme');
  await page.waitForSelector('.share-card',{state:'attached'});
  check('on: no POST before the click',()=>assert.equal(s.log.filter(l=>l.startsWith('POST')).length,0));
  const cardText=(await page.textContent('.share-body')).replace(/\s+/g,' ');
  check('on: the card says a picked size is sent too',()=>assert.ok(cardText.includes('If you picked an organisation size above, that is sent too.'),cardText));
  await page.click('.size-opt[data-size="large"]');
  await page.waitForTimeout(300);
  await page.locator('.share-card').scrollIntoViewIfNeeded();
  await page.locator('.share-card').screenshot({path:`${shots}/share-card.png`});
  await page.screenshot({path:`${shots}/share-card-in-report.png`});
  await page.click('#share-send');
  await page.waitForFunction(()=>document.querySelector('#share-status').textContent.startsWith('Thank you'));
  await page.locator('.share-card').screenshot({path:`${shots}/share-card-thanks.png`});
  check('on: exactly one POST after the click',()=>assert.equal(s.log.filter(l=>l.startsWith('POST')).length,1));
  check('on: one record stored',()=>assert.equal(s.stored.size,1));
  const record=[...s.stored.values()][0];
  check('on: with "250 or more people" picked the record has id, date, version, optionIds and that size',()=>{assert.deepEqual(Object.keys(record).sort(),['date','id','optionIds','size','version']);assert.equal(record.size,'large');assert.match(record.date,/^\d{4}-\d{2}-\d{2}$/);});
  // Reload and resume: the thanks state is remembered, and the button cannot send a second copy.
  // A reload in the same tab goes straight back to the report; a new page in the same browser opens on the intro with the Continue link.
  await page.reload();
  await page.waitForSelector('.share-card',{state:'attached'});
  const after=await page.textContent('#share-status');
  check('on: after a reload the card still says thanks',()=>assert.match(after,/^Thank you/));
  const visit=await browser.newContext({storageState:await page.context().storageState()});
  const again=await visit.newPage();
  await again.goto(s.base);await again.waitForSelector('#begin');
  await again.click('.resume-link');
  await again.waitForSelector('.share-card',{state:'attached'});
  const afterNew=await again.textContent('#share-status');
  check('on: after Continue in a new page the card still says thanks',()=>assert.match(afterNew,/^Thank you/));
  check('on: still only one record',()=>assert.equal(s.stored.size,1));
  await visit.close();
  // A second journey in a clean browser, where nobody picks a size: the record has no size key at all.
  const fresh=await browser.newContext({viewport:{width:1280,height:800},reducedMotion:'reduce'});
  const second=await fresh.newPage();
  const secondErrors=[];second.on('pageerror',e=>secondErrors.push(String(e)));
  await second.goto(s.base);await second.waitForSelector('#begin');
  await finishJourney(second,'sme');
  await second.waitForSelector('.share-card',{state:'attached'});
  await second.click('#share-send');
  await second.waitForFunction(()=>document.querySelector('#share-status').textContent.startsWith('Thank you'));
  check('on: the second journey is a second record',()=>assert.equal(s.stored.size,2));
  const plain=[...s.stored.values()].find((r)=>!('size' in r));
  check('on: with no size picked the record has exactly id, date, version, optionIds',()=>{assert.ok(plain,'a record without a size');assert.deepEqual(Object.keys(plain).sort(),['date','id','optionIds','version']);});
  check('on: the same route, only the size differs',()=>assert.deepEqual(plain&&plain.optionIds,record.optionIds));
  check('on: two POSTs in all',()=>assert.equal(s.log.filter(l=>l.startsWith('POST')).length,2));
  check('on: no page errors in the second run',()=>assert.deepEqual(secondErrors,[]));
  await fresh.close();
  check('on: no page errors',()=>assert.deepEqual(errors,[]));
  await page.close();
  s.server.close();
 }
}finally{await browser.close();}
console.log(failed?`COLLECTION CHECK FAIL (${failed})`:'COLLECTION CHECK PASS');
process.exitCode=failed?1:0;
