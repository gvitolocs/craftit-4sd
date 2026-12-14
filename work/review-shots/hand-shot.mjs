/** Run from the repo root: node work/review-shots/hand-shot.mjs [out.png]
 * Renders the hand cursor (empty and holding each shape) at real size and enlarged ×4 on light and dark glass,
 * so its drawing can be looked at. A real OS cursor never shows in a page screenshot, so this draws the cursor images. */
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
const pw=await import(pathToFileURL('/usr/lib/node_modules/@playwright/cli/node_modules/playwright/index.mjs'));
const root=resolve('app');
const out=resolve(process.argv[2]||'work/review-shots/hand-cursor.png');
const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css'};
const server=createServer(async(q,s)=>{try{let p=new URL(q.url,'http://x').pathname;if(p==='/')p='/self-assessment-tool.html';const f=resolve(root,'.'+decodeURIComponent(p));if(!f.startsWith(root+'/'))throw Error();s.writeHead(200,{'Content-Type':types[extname(f)]||'application/octet-stream'});s.end(await readFile(f));}catch{s.writeHead(404);s.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}`;
const browser=await pw.chromium.launch({channel:'chrome'});
const page=await browser.newPage({viewport:{width:900,height:520}});
await page.goto(base+'/self-assessment-tool.html');
await page.evaluate(async()=>{
  const {handCursor,emptyHand}=await import('/js/journey/hand.js');
  const url=(css)=>css.match(/url\("([^"]+)"\)/)[1];
  const items=[['half',emptyHand?url(emptyHand(0.5)):null],['empty',emptyHand?url(emptyHand()):null],['asterisk','#d9b13b'],['burst','#c4462f'],['coral','#2f7d6b'],['paper','#3b5bd9']]
    .map(([n,c])=>[n, n==='empty'||n==='half'?c:url(handCursor(n,c))]).filter(([,u])=>u);
  document.body.innerHTML='';
  document.body.style.cssText='margin:0;padding:20px;font:13px sans-serif;background:#fff';
  for(const bg of ['#eef2f5','#0b1c2d']){
    const row=document.createElement('div');row.style.cssText=`display:flex;gap:28px;align-items:flex-end;padding:16px;background:${bg};margin-bottom:12px`;
    for(const [n,u] of items){const c=document.createElement('div');c.style.cssText='display:flex;flex-direction:column;align-items:center;gap:6px;color:'+(bg==='#0b1c2d'?'#fff':'#000');
      c.innerHTML=`<img src="${u}" style="width:184px;height:184px;image-rendering:pixelated"><img src="${u}"><span>${n}</span>`;row.append(c);}
    document.body.append(row);
  }
});
await page.waitForTimeout(300);
await page.screenshot({path:out,fullPage:true});
await browser.close();server.close();
console.log('wrote',out);
