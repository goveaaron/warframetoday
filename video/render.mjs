// node render.mjs out 0 1            -> shard 0 of 1;  node render.mjs out list 3,20,50 -> stills
import {chromium} from '/opt/node22/lib/node_modules/playwright/index.mjs';import http from 'http';import fs from 'fs';import path from 'path';
const dir=import.meta.dirname,[,,out,a,bb]=process.argv;fs.mkdirSync(out,{recursive:true});
const M={'.js':'text/javascript','.html':'text/html','.json':'application/json','.png':'image/png','.woff2':'font/woff2'};
const s=http.createServer((q,r)=>{const f=path.join(dir,q.url.split('?')[0]);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':M[path.extname(f)]??'text/plain'});fs.createReadStream(f).pipe(r)}).listen(0);
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:1080,height:1920}});p.on('console',m=>['error','warning'].includes(m.type())&&console.log(m.text().slice(0,600)));p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto(`http://localhost:${s.address().port}/${process.env.PAGE??"index"}.html`);await p.waitForFunction('window.ready',null,{timeout:60000});
const N=await p.evaluate('TOTAL');const fr=a==='list'?bb.split(',').map(Number):[...Array(N).keys()].filter(i=>i%+bb===+a);const t0=Date.now();
for(const f of fr){const fn=`${out}/${String(f).padStart(4,'0')}.jpg`;if(a!=='list'&&fs.existsSync(fn))continue;const d=await p.evaluate(f=>{frame(f);return document.querySelector('canvas').toDataURL('image/jpeg',.96)},f);fs.writeFileSync(fn,Buffer.from(d.split(',')[1],'base64'))}
console.log('frames',fr.length,'s/frame',((Date.now()-t0)/1000/fr.length).toFixed(2));await b.close();s.close();
