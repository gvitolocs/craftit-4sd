/** Run from the repo root: node work/review-shots/report-au-estimated.mjs
 * Screenshot of the report's "Original AU survey" with estimates: a researcher on a regional route (one heritage
 * statement answered, four estimated). Saves work/review-shots/report-au-estimated.png (the open section) and
 * report-au-estimated-top.png (the first screen of it), and checks the page loads data/au-estimates.json with no errors.
 * Uses a locally installed Playwright/Chrome, never adds app dependencies.
 */
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const pw=await import(pathToFileURL('/usr/lib/node_modules/@playwright/cli/node_modules/playwright/index.mjs'));
const {createJourney,answer,getSituation,isComplete,optionIds}=await import(pathToFileURL(resolve('app/js/pathfinder.js')));
const bank=JSON.parse(await readFile('app/data/journey.json','utf8'));
const root=resolve('app');
const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.woff':'font/woff','.svg':'image/svg+xml','.webp':'image/webp','.avif':'image/avif','.png':'image/png','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm'};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');const p=resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/self-assessment-tool.html':url.pathname));if(!p.startsWith(root+'/'))throw Error();const bytes=await readFile(p);res.writeHead(200,{'Content-Type':types[extname(p)]||'application/octet-stream'});res.end(bytes);}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
// A researcher, regional scope, answers cycling between regular, embedded and ad-hoc.
let state=answer(bank,answer(bank,createJourney(bank),'researcher'),'regional');
const cycle=['regular','embedded','ad-hoc'];let i=0;
while(!isComplete(state)){const s=getSituation(bank,state);const want=cycle[i++%3];state=answer(bank,state,s.options.some(o=>o.id===want)?want:s.options[0].id);}
const ids=optionIds(state);
const browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
const errors=[];const requests=[];
try{
 const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'});
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('request',r=>requests.push(`${r.method()} ${new URL(r.url()).pathname}`));
 await page.addInitScript(v=>localStorage.setItem('craftit.journey.v1',v),JSON.stringify(ids));
 await page.goto(`http://127.0.0.1:${server.address().port}/`);
 await page.click('.resume-link');
 await page.waitForSelector('#au-survey');
 assert.ok(requests.includes('GET /data/au-estimates.json'),'the page loads the estimates table');
 assert.equal(requests.filter(r=>r.startsWith('POST')).length,0,'nothing is sent anywhere');
 await page.evaluate(()=>{document.querySelector('#au-survey').open=true;});
 await page.evaluate(()=>document.fonts.ready);
 const text=await page.locator('#au-survey').innerText();
 assert.match(text,/Estimated: from your other answers, or with machine learning from plausible scenarios/);
 const ours=await page.evaluate(()=>[...document.querySelectorAll('#au-survey .au-key, #au-survey .au-intro, #au-survey .au-score, .scoring')].map(e=>e.innerText).join(' '));
 assert.ok(!/simulated|real respondents|real.world|1000/i.test(ours),'our wording says nothing about simulated profiles or real data');
 assert.match(text,/rests on 1 answered and 4 estimated of 5 statements/);
 const estimated=await page.locator('#au-survey .au-item.is-estimated').count();
 const answered=await page.locator('#au-survey .au-item:not(.is-estimated)').count();
 console.log(`answered ${answered}, estimated ${estimated}`);
 assert.equal(answered+estimated,30);
 await page.locator('#au-survey').screenshot({path:'work/review-shots/report-au-estimated.png'});
 await page.locator('#au-survey .au-key').scrollIntoViewIfNeeded();
 await page.screenshot({path:'work/review-shots/report-au-estimated-top.png'});
 // The one-row CSV download carries the estimates and says which ones.
 const [download]=await Promise.all([page.waitForEvent('download'),page.click('#download')]);
 const csv=(await readFile(await download.path(),'utf8')).replace(/^﻿/,'');
 const [head,row]=csv.trim().split('\r\n');
 const cols=head.split(',');assert.equal(cols.at(-1),'estimated_statements');
 const cells=row.split(',');
 console.log('estimated_statements:',cells.at(-1));
 assert.ok(cells.at(-1).split(';').length>=8);
 assert.equal(errors.length,0,errors.join('\n'));
}finally{await browser.close();server.close();}
console.log('OK');
