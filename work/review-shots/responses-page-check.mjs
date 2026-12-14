/** Run from the repo root: node work/review-shots/responses-page-check.mjs
 * Loads a generated records file into app/responses.html (no server, no endpoint) and screenshots it;
 * also screenshots the seat question at 1280x720 (where the pilot bar tightened the fit). */
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const pw=await import(pathToFileURL('/usr/lib/node_modules/@playwright/cli/node_modules/playwright/index.mjs'));
const R=await import(pathToFileURL(resolve('app/js/responses.js')));
const P=await import(pathToFileURL(resolve('app/js/pathfinder.js')));
const bank=JSON.parse(await readFile('app/data/journey.json','utf8'));
const seats=P.scenario(bank,'seat').options.map(o=>o.id), scopes=P.scenario(bank,'scope').options.map(o=>o.id);
const uuid=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
function walk(seat,scope,pick){let s=P.createJourney(bank);s=P.answer(bank,s,seat);s=P.answer(bank,s,scope);while(!P.isComplete(s))s=P.answer(bank,s,pick(P.getSituation(bank,s)));return P.optionIds(s);}
// 30 records: mostly one desk and scope, a few small groups to show suppression.
const plan=[['sme','regional',12],['craftsperson','regional',9],['student','national',6],['researcher','local',2],['policymaker','cross-border',1]];
const records=[];let n=1;
for(const [seat,scope,count] of plan)for(let i=0;i<count;i++){
 const choice=['regular','often','rarely'][i%3];
 const ids=walk(seat,scope,sit=>(sit.options.find(o=>o.id===choice)||sit.options[0]).id);
 records.push(R.storedRecord(bank,{id:uuid(n++),optionIds:ids},'2026-11-01'));
}
await mkdir('work/review-shots',{recursive:true});
await writeFile('work/review-shots/sample-records.json',JSON.stringify(records,null,1));
const root=resolve('app');
const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.woff':'font/woff','.svg':'image/svg+xml','.webp':'image/webp','.avif':'image/avif','.png':'image/png'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://x');const p=resolve(root,'.'+decodeURIComponent(u.pathname==='/'?'/self-assessment-tool.html':u.pathname));if(!p.startsWith(root+'/'))throw Error();res.writeHead(200,{'Content-Type':types[extname(p)]||'application/octet-stream'});res.end(await readFile(p));}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${server.address().port}`;
const browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
let fail=0;
try{
 const page=await browser.newPage({viewport:{width:1100,height:900}});
 const reqs=[];page.on('request',r=>reqs.push(`${r.method()} ${new URL(r.url()).pathname}`));
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(`${base}/responses.html`);
 await page.setInputFiles('#records-file','work/review-shots/sample-records.json');
 await page.waitForSelector('#results:not([hidden])');
 await page.screenshot({path:'work/review-shots/responses-page.png',fullPage:true});
 const text=await page.textContent('#results');
 const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#csv')]);
 const csv=await readFile(await dl.path(),'utf8');
 const lines=csv.trim().split('\r\n');
 try{
  assert.match(text,/30\s*responses/);
  assert.match(text,/fewer than 5/);
  const cols=lines[0].split(',');
  assert.equal(lines.length,31);assert.equal(cols.length,71);
  assert.equal(cols.at(-1),'company_size','the size band stays the last column');
  assert.equal(cols[39],'estimated_statements','the single-visitor columns are where they were');
  assert.ok(cols.slice(40,70).every((c)=>c.endsWith('_estimate')),'cells 40 to 69 are the estimate columns');
  assert.deepEqual(errors,[]);
  assert.equal(reqs.filter(r=>!r.startsWith('GET ')).length,0,'no POST or upload');
  console.log('PASS responses page: totals, suppression, CSV with 30 rows and 71 columns, no upload');
 }catch(e){fail++;console.log('FAIL',e.message);}
 await page.close();
 const seat=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
 await seat.goto(`${base}/?review=1`);await seat.waitForFunction(()=>!!window.craftitReview);
 await seat.evaluate(()=>window.craftitReview.show('seat'));await seat.waitForTimeout(400);
 await seat.screenshot({path:'work/review-shots/pilot-bar-seat-1280x720.png'});
 const ph=await browser.newPage({viewport:{width:360,height:740},reducedMotion:'reduce'});
 await ph.goto(`${base}/?review=1`);await ph.waitForFunction(()=>!!window.craftitReview);
 await ph.evaluate(()=>window.craftitReview.show('seat'));await ph.waitForTimeout(400);
 await ph.screenshot({path:'work/review-shots/pilot-bar-seat-360x740.png'});
 await seat.close();
}finally{await browser.close();server.close();}
process.exitCode=fail?1:0;
