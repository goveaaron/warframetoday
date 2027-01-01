// Turns the site's records into everything the video shows. No number in the video is typed by hand except those marked OUTSIDE.
import fs from 'fs';import sharp from 'sharp';import {imageName} from '../core/images.js';
const d='../games/warframe/';const rd=f=>JSON.parse(fs.readFileSync(d+'data/'+f));
const h=rd('history.json'),c=rd('catalogue.json').items,s=rd('state.json');
const HERO='/Lotus/Upgrades/Mods/Rifle/EventSniperReloadDamageMod';
const SOLID=Date.UTC(2024,5,10);               // the site's own cut-off: older records have gaps
const baro=h.offers.filter(o=>o.shop==='baro');
const file=k=>{const u=c[k]?.image;const f=u&&d+'images/'+imageName(u);return f&&fs.existsSync(f)?f:null};
const ord=h.visits.filter(v=>v.shop==='baro'&&v.start>=SOLID&&v.label!=='TennoCon visit').sort((a,b)=>a.start-b.start);
const ten=h.visits.filter(v=>v.label==='TennoCon visit').sort((a,b)=>a.start-b.start).at(-1);
const at=v=>baro.filter(o=>o.start===v.start);
const du=o=>o.price.find(p=>p[1]==='ducats')?.[0];
const ids=new Map(),files=[];const id=k=>{if(ids.has(k))return ids.get(k);const f=file(k);if(!f)return -1;ids.set(k,files.length);files.push(f);return files.length-1};
id(HERO);
const seed=(a,n)=>a.map((x,i)=>[Math.sin(i*91.7+n*13.3)*1e4%1,x]).sort((p,q)=>p[0]-q[0]).map(x=>x[1]);
const visits=ord.map((v,n)=>({date:new Date(v.start).toISOString().slice(0,10),total:at(v).length,hero:at(v).some(o=>o.item===HERO),items:seed(at(v).map(o=>o.item).filter(k=>!/BaroTreasureBox|MummyQuest/.test(k)).map(id).filter(i=>i>=0),n).slice(0,9)}));
const tc=at(ten),hero=tc.find(o=>o.item===HERO);
const med=a=>{a=a.filter(Boolean).sort((x,y)=>x-y);return a[a.length>>1]};
const facts={visitsSinceJune2024:ord.length,heroOrdinary:visits.filter(v=>v.hero).length,firstVisit:visits[0].date,lastVisit:visits.at(-1).date,tennocon:new Date(ten.start).toISOString().slice(0,10),tennoconItems:tc.length,heroDucats:du(hero),heroCredits:hero.price.find(p=>p[1]==='credits')[0],heroTennoCons:baro.filter(o=>o.item===HERO).length,medianDucatsOrdinary:med(ord.flatMap(at).map(du)),maxOtherDucats:Math.max(...baro.filter(o=>o.item!==HERO).map(o=>du(o)||0)),next:new Date(s.snapshot.next.baro.start).toISOString()};
if(facts.heroOrdinary!==0)throw Error('story is false now');
const spiral=seed(tc.map(o=>o.item).filter(k=>k!==HERO).map(id).filter(i=>i>=0),7);
const C=256,N=Math.ceil(Math.sqrt(files.length));
// each item becomes a small plate lit with its own strongest colour
const comp=[];for(let i=0;i<files.length;i++){
 const {data,info}=await sharp(files[i]).resize(48,48,{fit:'inside'}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 let r=0,g=0,b=0,w=0,clear=0;for(let p=0;p<data.length;p+=4){if(data[p+3]<128){clear++;continue}const m=Math.max(data[p],data[p+1],data[p+2]),l=Math.min(data[p],data[p+1],data[p+2]),q=((m-l)/255)**2*(m/255)+1e-4;r+=data[p]*q;g+=data[p+1]*q;b+=data[p+2]*q;w+=q}
 r/=w;g/=w;b/=w;const m=Math.max(r,g,b,1),avg=(r+g+b)/3;const sat=x=>Math.max(0,Math.min(255,(avg+(x-avg)*1.9)*190/m))|0;
 const P=[[24,196,180],[255,92,72],[58,138,255],[168,88,255],[255,160,36],[255,76,150]];let col=P[(i*7+(i/6|0))%6]; // vivid plate behind the unaltered art
 const full=clear<20,rgb=col.join();
 const svg=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${C}" height="${C}"><defs><radialGradient id="g" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="rgb(${rgb})"/><stop offset=".55" stop-color="rgb(${col.map(x=>x*.62|0)})"/><stop offset="1" stop-color="rgb(${col.map(x=>x*.3+8|0)})"/></radialGradient></defs><rect width="${C}" height="${C}" fill="url(#g)"/></svg>`);
 const edge=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${C}" height="${C}"><rect x="4" y="4" width="${C-8}" height="${C-8}" rx="20" fill="none" stroke="#f1ead9" stroke-opacity=".55" stroke-width="3"/></svg>`);
 const mask=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${C}" height="${C}"><rect x="3" y="3" width="${C-6}" height="${C-6}" rx="21" fill="#fff"/></svg>`);
 const sz=full?C:228;const im=await sharp(files[i]).resize(sz,sz,{fit:full?'cover':'contain',background:'#0000'}).png().toBuffer();
 const t=await sharp(svg).composite([{input:im},{input:edge},{input:mask,blend:'dest-in'}]).png().toBuffer();
 comp.push({input:t,left:(i%N)*C,top:(i/N|0)*C});}
await sharp({create:{width:N*C,height:N*C,channels:4,background:'#0000'}}).composite(comp).png({compressionLevel:3}).toFile('atlas.png');
await sharp(files[0]).resize(1024,1024,{kernel:'lanczos3'}).png().toFile('hero.png');
fs.writeFileSync('data.json',JSON.stringify({facts,visits,spiral,N,names:null}));fs.copyFileSync('../core/assets/saira.woff2','saira.woff2');
console.log(facts,'atlas',N,files.length,'spiral',spiral.length,Math.min(...visits.map(v=>v.items.length)));
