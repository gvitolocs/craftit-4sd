/** Run from the repo root: node work/review-shots/resource-card-shots.mjs
 * Screenshots of a card with a real picture of its resource and a themed card (no photo), on the resources page.
 * Writes work/review-shots/resource-card-real.png, resource-card-themed.png and resource-cards-grid.png.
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
const shots=resolve('work/review-shots');
const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2','.woff':'font/woff','.svg':'image/svg+xml','.webp':'image/webp','.avif':'image/avif','.png':'image/png'};
const server=createServer(async(q,s)=>{try{let p=new URL(q.url,'http://x').pathname;if(p==='/')p='/self-assessment-tool.html';const f=resolve(root,'.'+decodeURIComponent(p));if(!f.startsWith(root+'/'))throw Error();s.writeHead(200,{'Content-Type':types[extname(f)]||'application/octet-stream'});s.end(await readFile(f));}catch{s.writeHead(404);s.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}`;
const browser=await pw.chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 await page.goto(`${base}/resources.html`);await page.waitForSelector('.res-card');
 const find=async(q)=>{await page.fill('#search',q);await page.waitForTimeout(700);await page.evaluate(()=>[...document.querySelectorAll('img.res-img')].map(i=>i.loading='eager'));await page.waitForFunction(()=>[...document.querySelectorAll('img.res-img')].every(i=>i.complete));return page.locator('.res-card').first();};
 // Real picture: the paper whose card used to show a generic strand photo.
 let card=await find('Linking technological advances');
 await card.scrollIntoViewIfNeeded();
 await card.screenshot({path:`${shots}/resource-card-real.png`});
 // Themed card: a resource with no picture of its own.
 card=await find('TouchDesigner');
 await card.hover();await page.waitForTimeout(2600);
 await card.screenshot({path:`${shots}/resource-card-themed.png`});
 await page.fill('#search','');await page.waitForTimeout(700);
 await page.evaluate(()=>{const first=[...document.querySelectorAll('.res-card.is-themed')][0];first.scrollIntoView({block:'center'});});
 await page.waitForTimeout(900);
 await page.screenshot({path:`${shots}/resource-cards-grid.png`});
}finally{await browser.close();server.close();}
