// Every number in the Limbo Prime video comes from the site's records. It stops if the story is no longer true.
import fs from 'fs';import sharp from 'sharp';
const d='../games/warframe/data/',rd=f=>JSON.parse(fs.readFileSync(d+f)),h=rd('history.json'),c=rd('catalogue.json').items,DAY=864e5,BACK=Date.UTC(2027,0,7);
const iso=t=>new Date(t).toISOString().slice(0,10),day=t=>Math.floor(t/DAY),SOLID=Date.UTC(2024,5,1);
const sold=h.offers.filter(o=>o.shop==='prime'&&/^\w+ Prime$/.test(c[o.item]?.name??'')&&o.price.some(p=>p[0]===3&&p[1]==='regal')).map(o=>({n:c[o.item].name.replace(' Prime',''),s:o.start,e:o.end}));
const by={};for(const o of sold)(by[o.n]??=[]).push(o);
const last=n=>Math.max(...by[n].map(o=>o.e)),L=last('Limbo');
const gaps=[];for(const n in by){const v=by[n].sort((a,b)=>a.s-b.s);for(let i=1;i<v.length;i++){const g=day(v[i].s)-day(v[i-1].e);if(g>1&&v[i-1].e>=SOLID)gaps.push([g,n])}}gaps.sort((a,b)=>a[0]-b[0]);
const wins=new Map();for(const o of sold)if(o.s>=L-36e5&&o.n!=='Limbo'){const k=iso(o.s);(wins.get(k)??wins.set(k,new Set).get(k)).add(o.n)}
const rotations=[...wins].sort((a,b)=>a[0]<b[0]?-1:1).map(([date,s])=>({date,names:[...s]}));
const notice=fs.readFileSync('../games/warframe/notices.js','utf8').match(/items: (\[.*?\])/)[1],back=JSON.parse(notice).map(x=>x.replace(' Prime',''));
const now=new Set(rotations.at(-1).names),PERM=['Ash','Ember','Frost','Loki','Mag','Nova','Nyx','Rhino','Volt','Mesa'];
const wait=Object.keys(by).filter(n=>!back.includes(n)&&!now.has(n)&&!PERM.includes(n)).map(n=>[day(BACK)-day(last(n)),n]).sort((a,b)=>b[0]-a[0]);
const facts={days:day(BACK)-day(L),lastSold:iso(L),rotations:rotations.length,usual:(gaps[(gaps.length-1)>>1][0]+gaps[gaps.length>>1][0])/2,longest:gaps.at(-1),back,next:wait.filter(w=>w[0]===wait[0][0])};
if(rotations.some(r=>r.names.includes('Limbo'))||facts.days<=facts.longest[0]||!back.includes('Limbo'))throw Error('story is false now');
await sharp({create:{width:4,height:4,channels:4,background:'#0000'}}).png().toFile('blank.png');
fs.writeFileSync('limbo.json',JSON.stringify({facts,rotations,N:1}));fs.copyFileSync('../core/assets/saira.woff2','saira.woff2');console.log(JSON.stringify(facts),rotations.map(r=>r.date+':'+r.names.join('+')).join(' '));
