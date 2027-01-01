import * as T from 'three';import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const W=1080,H=1920,FPS=30,BF=14,BONE='#f1ead9',GOLD='#ffd257';
const D=await (await fetch('data.json')).json(),F=D.facts;
await document.fonts.load('750 100px Saira');
const R=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});R.setSize(W,H,false);document.body.append(R.domElement);R.toneMapping=T.NoToneMapping;R.autoClear=false;
const load=u=>new T.TextureLoader().loadAsync(u);
const atlas=await load('atlas.png'),heroT=await load('hero.png');for(const t of[atlas,heroT]){t.colorSpace=T.SRGBColorSpace;t.anisotropy=8}
const scene=new T.Scene(),cam=new T.PerspectiveCamera(50,W/H,.05,200);
scene.environment=new T.PMREMGenerator(R).fromScene(new RoomEnvironment(),.03).texture;scene.environmentIntensity=.55;
const key=new T.DirectionalLight('#fff1d0',2.6);key.position.set(3,5,6);scene.add(key);const rim=new T.PointLight('#fff',60,40);rim.position.set(-4,-2,-3);scene.add(rim);
// maths
const cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,out=(t,p=4)=>1-(1-cl(t))**p,inn=(t,p=3)=>cl(t)**p,io=t=>{t=cl(t);return t*t*(3-2*t)},back=t=>{t=cl(t)-1;return 1+2.4*t*t*t+1.4*t*t},rnd=n=>{const s=Math.sin(n*127.1+3.7)*43758.5453;return s-Math.floor(s)};
// full-bleed backdrop: two-tone rays that turn slowly
const bgM=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{a:{value:new T.Color()},b:{value:new T.Color()},r:{value:0},z:{value:0},c:{value:new T.Vector2(.5,.55)},k:{value:1}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,.999,1.);}',fragmentShader:`varying vec2 u;uniform vec3 a,b;uniform float r,z,k;uniform vec2 c;
void main(){vec2 p=(u-c)*vec2(.5625,1.);float d=length(p),t=atan(p.y,p.x);float s=sin(t*9.+r+d*2.*k);float w=fwidth(s)*1.2;float ray=smoothstep(-w,w,s);float ring=.5+.5*sin(d*46.-z);vec3 q=mix(b,a,smoothstep(.75,.0,d));q*=mix(.80,1.06,ray*smoothstep(.02,.2,d));q*=1.+.10*pow(ring,8.);q*=1.-.45*smoothstep(.35,.95,d);gl_FragColor=vec4(q,1.);}`});
const bg=new T.Mesh(new T.PlaneGeometry(2,2),bgM);bg.frustumCulled=false;bg.renderOrder=-10;scene.add(bg);
const COL={teal:['#12b5a6','#04473f'],red:['#ef3b3b','#6a0c18'],blue:['#2c7bff','#0a1d72'],purple:['#9a45f2','#2d0a68'],orange:['#ff8a1e','#8a2a04'],ink:['#1d3f9e','#050a26']};
let bgC='teal';const setBg=n=>{bgC=n;bgM.uniforms.a.value.set(COL[n][0]);bgM.uniforms.b.value.set(COL[n][1])};
// rounded bevelled card shape
function slab(w,h,r,d,bev,seg=4){const s=new T.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.absarc(x+w-r,y+r,r,-Math.PI/2,0);s.lineTo(x+w,y+h-r);s.absarc(x+w-r,y+h-r,r,0,Math.PI/2);s.lineTo(x+r,y+h);s.absarc(x+r,y+h-r,r,Math.PI/2,Math.PI);s.lineTo(x,y+r);s.absarc(x+r,y+r,r,Math.PI,1.5*Math.PI);const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:bev>0,bevelSize:bev,bevelThickness:bev,bevelSegments:seg,curveSegments:10});g.translate(0,0,-d/2);return g}
function plane(w,h,r){const s=new T.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.absarc(x+w-r,y+r,r,-Math.PI/2,0);s.lineTo(x+w,y+h-r);s.absarc(x+w-r,y+h-r,r,0,Math.PI/2);s.lineTo(x+r,y+h);s.absarc(x+r,y+h-r,r,Math.PI/2,Math.PI);s.lineTo(x,y+r);s.absarc(x+r,y+r,r,Math.PI,1.5*Math.PI);const g=new T.ShapeGeometry(s,12),p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/w+.5,p.getY(i)/h+.5);return g}
// shadow sprite
const sc=document.createElement('canvas');sc.width=sc.height=256;{const g=sc.getContext('2d'),q=g.createRadialGradient(128,128,20,128,128,128);q.addColorStop(0,'rgba(0,0,0,.75)');q.addColorStop(.5,'rgba(0,0,0,.35)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,256,256)}
const shT=new T.CanvasTexture(sc);
// HERO card: gold bevel frame, unaltered art, moving light sweep
const gold=new T.MeshPhysicalMaterial({color:'#e9b64a',metalness:1,roughness:.2,clearcoat:.6});
const hero=new T.Group();hero.add(new T.Mesh(slab(2.5,2.5,.2,.16,.09,6),gold));
const inner=new T.Mesh(slab(2.3,2.3,.14,.05,.03),new T.MeshPhysicalMaterial({color:'#14110c',metalness:.4,roughness:.35}));inner.position.z=.15;hero.add(inner);
const artM=new T.ShaderMaterial({uniforms:{m:{value:heroT},s:{value:0}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 u;uniform sampler2D m;uniform float s;void main(){vec3 c=texture2D(m,u).rgb;float d=u.x*.8+u.y*.6-s;float g=exp(-d*d*90.)*.5+exp(-pow(d+.16,2.)*900.)*.3;gl_FragColor=vec4(c+g*vec3(1.,.9,.7),1.);}'});
const art=new T.Mesh(plane(2.16,2.16,.1),artM);art.position.z=.215;hero.add(art);scene.add(hero);
const shadow=new T.Mesh(new T.PlaneGeometry(5,5),new T.MeshBasicMaterial({map:shT,transparent:true,depthWrite:false}));shadow.renderOrder=-5;scene.add(shadow);
// item cards, instanced
const cg=slab(1,1,.09,.07,.02,2);cg.computeBoundingBox();
const cm=new T.ShaderMaterial({uniforms:{m:{value:atlas},fog:{value:new T.Color()},near:{value:20},far:{value:60},sw:{value:0}},vertexShader:`attribute vec2 o;attribute float sh;varying vec2 u;varying vec3 n,l;varying float z,q;void main(){u=(position.xy/1.04+.5+o)/${D.N}.;l=position;q=sh;n=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*normal);vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);z=-p.z;gl_Position=projectionMatrix*p;}`,
fragmentShader:`varying vec2 u;varying vec3 n,l;varying float z,q;uniform sampler2D m;uniform vec3 fog;uniform float near,far,sw;void main(){vec3 N=normalize(n);vec3 c;vec4 t=texture2D(m,u);if(l.z>.05){c=mix(vec3(.02),t.rgb,t.a);float d=l.x*.8+l.y*.6-sw-q;c+=exp(-d*d*40.)*.07;}else{float f=.5+.5*dot(N,normalize(vec3(.4,.8,.5)));c=mix(vec3(.16,.08,.02),vec3(1.,.72,.26),f*f);}
float k=smoothstep(near,far,z);gl_FragColor=vec4(mix(c,fog,k),1.);}`});
const MAX=460;const cards=new T.InstancedMesh(cg.clone(),cm,MAX);cards.frustumCulled=false;const oA=new T.InstancedBufferAttribute(new Float32Array(MAX*2),2),sA=new T.InstancedBufferAttribute(new Float32Array(MAX),1);cards.geometry.setAttribute('o',oA);cards.geometry.setAttribute('sh',sA);scene.add(cards);
let cn=0;const O=new T.Object3D();const put=(id,x,y,z,rx,ry,rz,s)=>{if(cn>=MAX||s<=0)return;O.position.set(x,y,z);O.rotation.set(rx,ry,rz);O.scale.setScalar(s);O.updateMatrix();cards.setMatrixAt(cn,O.matrix);oA.setXY(cn,id%D.N,D.N-1-(id/D.N|0));sA.setX(cn,0);cn++};
// gold coins (plain octagons, not a game asset)
const coinG=new T.CylinderGeometry(.3,.3,.07,8);coinG.rotateX(Math.PI/2);const coins=new T.InstancedMesh(coinG,new T.MeshPhysicalMaterial({color:'#ffbf3d',metalness:1,roughness:.22,flatShading:true}),150);coins.frustumCulled=false;scene.add(coins);
// bullet
const bl=new T.Group();const lathe=(pts,m)=>new T.Mesh(new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),72),m);
const brass=new T.MeshPhysicalMaterial({color:'#e6a73a',metalness:1,roughness:.17,clearcoat:.5}),cop=new T.MeshPhysicalMaterial({color:'#d8693a',metalness:1,roughness:.2,clearcoat:.5});
bl.add(lathe([[0,-1.6],[.42,-1.6],[.46,-1.56],[.46,-1.46],[.38,-1.42],[.38,-1.34],[.46,-1.28],[.44,.55],[.33,.85],[.33,1.12],[.3,1.14]],brass));{const p=[[.29,.95],[.3,1.15]];for(let i=0;i<=20;i++){const t=i/20;p.push([.3*Math.sqrt(1-t**2.1)+.0,1.15+t*1.05])}bl.add(lathe(p,cop))}scene.add(bl);
// dust
const dustN=160,dg=new T.BufferGeometry(),dp=new Float32Array(dustN*3);dg.setAttribute('position',new T.BufferAttribute(dp,3));const dc=document.createElement('canvas');dc.width=dc.height=64;{const g=dc.getContext('2d'),q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'rgba(255,240,200,1)');q.addColorStop(.3,'rgba(255,225,150,.5)');q.addColorStop(1,'rgba(255,220,140,0)');g.fillStyle=q;g.fillRect(0,0,64,64)}
const dust=new T.Points(dg,new T.PointsMaterial({size:.11,map:new T.CanvasTexture(dc),transparent:true,depthWrite:false,blending:T.AdditiveBlending}));dust.frustumCulled=false;scene.add(dust);
function setDust(t,v){for(let i=0;i<dustN;i++){dp[i*3]=(rnd(i)-.5)*9+Math.sin(t+i)*.15;dp[i*3+1]=((rnd(i+500)*12+t*v*(.5+rnd(i+900)))%12)-6;dp[i*3+2]=rnd(i+1300)*7-3.5}dg.attributes.position.needsUpdate=true}
// ---- type layer
const tc=document.createElement('canvas');tc.width=W;tc.height=H;const g=tc.getContext('2d');const tT=new T.CanvasTexture(tc);tT.colorSpace=T.SRGBColorSpace;tT.generateMipmaps=false;tT.minFilter=T.LinearFilter;
function word(s,y,size,{c=BONE,t=9,x=W/2,rot=0,max=880,depth=1,w=750}={}){ // t = frames since hit
 if(t<0)return;g.save();g.font=`${w} ${size}px Saira`;g.textAlign='center';g.textBaseline='alphabetic';const m=g.measureText(s).width;if(m>max)size*=max/m;g.font=`${w} ${size}px Saira`;
 const mw=g.measureText(s).width;const k=1+Math.min(.55,1050/mw-1)*Math.exp(-t*.75)-.05*Math.exp(-(t-4)*(t-4)*.12)+.0022*Math.min(t,40);g.translate(x,y-size*.35);g.rotate(rot+.05*Math.exp(-t*.5));g.scale(k,k);g.translate(0,size*.35);
 const d=Math.round(size*.055*depth);g.fillStyle='rgba(0,0,0,.30)';g.filter=`blur(${Math.round(size*.06)}px)`;g.fillText(s,0,d*2.2);g.filter='none';
 g.fillStyle=c===GOLD?'#8a4b08':'#1b140c';for(let i=d;i>0;i-=2)g.fillText(s,0,i);
 if(c===GOLD){const q=g.createLinearGradient(0,-size*.75,0,0);q.addColorStop(0,'#fff0ad');q.addColorStop(.5,'#ffd257');q.addColorStop(1,'#ffb01f');g.fillStyle=q}else g.fillStyle=c;g.fillText(s,0,0);g.restore()}
function small(s,y,size=50,a=1,c=BONE){g.save();g.globalAlpha=cl(a);g.font=`650 ${size}px Saira`;g.textAlign='center';const m=g.measureText(s).width;g.fillStyle='rgba(8,6,4,.62)';g.beginPath();g.roundRect(W/2-m/2-34,y-size*.98,m+68,size*1.42,14);g.fill();g.fillStyle=c;g.fillText(s,W/2,y);g.restore()}
const date=s=>new Date(s+'T12:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).toUpperCase();
// ---- post
const rt=(w,h,s=0)=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:s});const A=rt(W,H,4),ACC=rt(W,H),B1=rt(W/4,H/4),B2=rt(W/4,H/4);
const qs=new T.Scene(),qc=new T.OrthographicCamera(-1,1,1,-1,0,1),q=new T.Mesh(new T.PlaneGeometry(2,2));qs.add(q);const V='varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const sm=(u,f,o={})=>new T.ShaderMaterial({uniforms:u,vertexShader:V,fragmentShader:f,depthTest:false,depthWrite:false,...o});
const copy=sm({t:{value:null},k:{value:1}},'varying vec2 u;uniform sampler2D t;uniform float k;void main(){gl_FragColor=vec4(texture2D(t,u).rgb*k,1.);}',{blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendEquation:T.AddEquation});
const bright=sm({t:{value:null}},'varying vec2 u;uniform sampler2D t;void main(){vec3 c=texture2D(t,u).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(min(c,vec3(4.))*smoothstep(.75,1.5,l),1.);}');
const blur=sm({t:{value:null},d:{value:new T.Vector2()}},'varying vec2 u;uniform sampler2D t;uniform vec2 d;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-9;i<=9;i++){float k=exp(-float(i*i)/30.);c+=texture2D(t,u+d*float(i)).rgb*k;w+=k;}gl_FragColor=vec4(c/w,1.);}');
const fin=sm({t:{value:null},b:{value:null},x:{value:tT},ab:{value:0},f:{value:0},sk:{value:new T.Vector2()},zm:{value:1}},`varying vec2 u;uniform sampler2D t,b,x;uniform float ab,f,zm;uniform vec2 sk;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+f)*43758.5453);}
vec3 os(vec3 c){return mix(12.92*c,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));}
void main(){vec2 v=(u-.5)/zm+.5+sk;vec2 d=(v-.5)*ab;vec3 c=vec3(texture2D(t,v+d).r,texture2D(t,v).g,texture2D(t,v-d).b);c+=texture2D(b,v).rgb*.55;c=c/(1.+max(vec3(0.),c-.85)*.6);vec4 w=texture2D(x,u+sk*.5);c=mix(c,w.rgb,w.a);c=os(c);c+=(h(u*700.)-.5)*.028;gl_FragColor=vec4(c,1.);}`);
const pass=(m,to,clear=true)=>{q.material=m;R.setRenderTarget(to);if(clear)R.clear();R.render(qs,qc)};
// ---- timeline (beats)
const TUN=4,HIT=16,ZERO=18,DROP=20,PRICE=26,BUL=30,END=34,LEN=39;window.TOTAL=LEN*BF;
const Zs=5.2,NV=D.visits.length;
const visitAt=b=>{const k=b-TUN;if(k<4){const i=Math.floor(k);return i+out((k-i)*1.35,3)*1}const s=cl((k-4)/(HIT-TUN-4));return 4+(NV-4)*(s**1.9*.9+s*.1)};
function cardPose(x,y,z,rx,ry,rz,s){hero.visible=shadow.visible=true;hero.position.set(x,y,z);hero.rotation.set(rx,ry,rz);hero.scale.setScalar(s);shadow.position.set(x+.25*s,y-.55*s,z-1.2);shadow.scale.setScalar(s*.95)}
function world(f){ // f may be fractional (motion blur)
 const b=f/BF,t=f/FPS,pulse=Math.exp(-(b%1)*5);cn=0;hero.visible=shadow.visible=coins.visible=bl.visible=false;dust.visible=true;cam.position.set(0,0,10);cam.rotation.set(0,0,0);cam.fov=50;cam.up.set(0,1,0);rim.position.set(-4,-2,-3);key.intensity=2.6;
 bgM.uniforms.r.value=t*1.1;bgM.uniforms.z.value=t*9;bgM.uniforms.k.value=1;bgM.uniforms.c.value.set(.5,.58);cm.uniforms.near.value=90;cm.uniforms.far.value=120;setDust(t,1.2);
 const heroIdle=(tt,kick)=>cardPose(0,1.0,0,.10+Math.sin(tt*1.7)*.07,-.38+Math.sin(tt*1.3)*.34,.05*Math.sin(tt*1.1),1.28+.07*kick);
 if(b<TUN){setBg('teal');artM.uniforms.s.value=(b*.55)%2.0-.1;heroIdle(t,pulse);if(b>=1&&b<2)hero.rotation.y+=Math.sin((b-1)*Math.PI*4)*.55*(1-(b-1)*.5);if(b>=2&&b<3)hero.rotation.y+=(1-out(b-2,3))*-6.283;if(b>=3)hero.scale.multiplyScalar(1.1);const e=inn((b-3.35)/.65,3);hero.position.z+=e*8.6;hero.position.y-=e*1;hero.scale.multiplyScalar(1+e*.2);shadow.material.opacity=1-e;
 }else if(b<ZERO){
  const v=visitAt(Math.min(b,HIT-.001))+ (b>=HIT?0:0);const col=['red','blue','purple','orange'];setBg(b<8?col[Math.floor(b-TUN)]:b<HIT?['teal','purple','blue','orange'][Math.floor((b-8)/2)]:'red');
  cm.uniforms.fog.value.copy(bgM.uniforms.b.value).lerp(bgM.uniforms.a.value,.45);cm.uniforms.near.value=Zs*2.2;cm.uniforms.far.value=Zs*6.5;
  const vv=b>=HIT?NV+ (b-HIT)*.12:v,cz=-vv*Zs+Zs*1.55;cam.position.set(0,0,cz);cam.fov=72;cam.rotation.z=Math.sin(t*.9)*.12+(b>8?(b-8)*.05:0);bgM.uniforms.c.value.set(.5,.5);bgM.uniforms.k.value=5;
  const i0=Math.max(0,Math.floor(vv-2));for(let i=i0;i<Math.min(NV+8,i0+10);i++){const V=D.visits[i%NV],z=-(i+1)*Zs;if(i>=NV)break;V.items.forEach((id,j)=>{const a=j/V.items.length*Math.PI*2+i*.33+t*.22,x=Math.cos(a)*2.25,y=Math.sin(a)*4.0;put(id,x,y,z+Math.sin(j*2.1+i)*.7,Math.sin(a)*.42,-Math.cos(a)*.5,Math.sin(i+j*1.7)*.14,1.62)})}
  dust.position.z=cz-6;
 }else if(b<DROP){setBg('ink');bgM.uniforms.r.value=t*.25;bgM.uniforms.c.value.set(.5,.5);dust.visible=b<DROP-1;}
 else if(b<PRICE){setBg('purple');bgM.uniforms.c.value.set(.5,.5);bgM.uniforms.k.value=8;const k=b-DROP,p=out(k/4.2,3),dive=inn((k-5)/1,3);
  const dist=mix(mix(4.6,24,p),3.2,dive);cam.position.set(0,0,dist);cam.fov=50;cam.rotation.z=-.5*p-k*.08+dive*.9;cm.uniforms.near.value=60;cm.uniforms.far.value=90;
  const spin=k*.16;D.spiral.forEach((id,i)=>{const n=i+9,r=.66*Math.sqrt(n)*1.02,a=n*2.399963+spin+(1-out(k/2.5,3))*1.4;const pop=back((k*1.0-Math.sqrt(n)*.085)/.55);const wave=Math.sin(Math.sqrt(n)*.95-k*3.2);put(id,Math.cos(a)*r*1.02,Math.sin(a)*r*1.02,wave*.55-r*.05,wave*.18*Math.sin(a),-wave*.18*Math.cos(a),-cam.rotation.z*-1+Math.sin(i)*.06,1.06*pop)});
  cardPose(0,0,.9+.25*pulse,.1*Math.sin(t*2),.3*Math.sin(t*1.6),cam.rotation.z,mix(.62,1.12,p)+.1*pulse-.35*dive);artM.uniforms.s.value=(k*.7)%2-.1;dust.position.z=0;
 }else if(b<BUL){setBg('red');const k=b-PRICE;artM.uniforms.s.value=(k*.6)%2-.1;const e=out(k/1.2,4);cardPose(0,1.75,0,.12+Math.sin(t*2)*.08,mix(-3.6,-.25,e)+Math.sin(t*1.4)*.2,.05*Math.sin(t*1.3),mix(1.5,1.02,e)+.05*pulse);
  coins.visible=true;const burst=Math.max(0,k);for(let i=0;i<150;i++){const a=rnd(i)*6.283,sp=2+rnd(i+50)*5.5,T0=burst*.4667;const ph=(rnd(i+70)*5+T0*(3+rnd(i+33)*3.4));let x=(rnd(i+11)-.5)*8.4,y=7.5-(ph%1e9)*1.6+(rnd(i+5))*3,z=-3.4+rnd(i+99)*6.2;if(z>.2&&Math.abs(x)<2.0)x=Math.sign(x||1)*(2.1+rnd(i)*1.5);y=((y+7.5)%15+15)%15-7.5;O.position.set(x,y,z);O.rotation.set(t*(2+rnd(i)*4)+i,t*(1+rnd(i+3)*4),i);O.scale.setScalar(.75+rnd(i+8)*.7);O.updateMatrix();coins.setMatrixAt(i,O.matrix)}coins.instanceMatrix.needsUpdate=true;
 }else if(b<END){setBg('blue');const k=b-BUL,e=out((k+.12)/.8,5);bl.visible=true;bl.position.set(0,mix(7,1.05,e)+.05*Math.sin(t*2),mix(2,0,e));bl.rotation.set(.32,t*1.8,mix(2.6,.42,out(k/1.6,3))+Math.sin(t*1.5)*.06);const go=inn((k-3.25)/.75,3);bl.position.y+=go*9;bl.rotation.z*=1-cl(go*6);bl.rotation.x*=1-cl(go*6);if(k>3&&k<3.25)bl.position.y-=.35*Math.sin((k-3)*12.5);bl.scale.setScalar(1.28+.05*pulse);shadow.visible=true;shadow.material.opacity=.9*e*(1-cl((k-3.25)*3));shadow.position.set(.3,.3,-1.8);shadow.scale.set(.75,1.15,1);bgM.uniforms.r.value=t*.7;key.intensity=3.4;rim.position.set(3.5,1,2.5);
 }else{setBg('teal');artM.uniforms.s.value=((b-END)*.55)%2-.1;const e=out((b-END)/1,4),z=(LEN*BF-f)/FPS;heroIdle(-z,pulse);hero.rotation.y+=(1-e)*-4;hero.position.y+=(1-e)*-3;shadow.material.opacity=1;}
 if(b<TUN-.7)shadow.material.opacity=1;cards.count=cn;cards.instanceMatrix.needsUpdate=oA.needsUpdate=sA.needsUpdate=true;cards.visible=cn>0;cm.uniforms.sw.value=(t*.9)%3-1.2;if(b<TUN||b>=PRICE)dust.position.z=0;cam.updateProjectionMatrix()}
function type(f){g.clearRect(0,0,W,H);const b=f/BF;if(b>=DROP&&b<PRICE-.5){const q=g.createLinearGradient(0,1000,0,1920),a=cl((b-DROP)*2)*.8;q.addColorStop(0,'rgba(24,4,62,0)');q.addColorStop(.3,`rgba(24,4,62,${a})`);q.addColorStop(.72,`rgba(24,4,62,${a})`);q.addColorStop(1,'rgba(24,4,62,.35)');g.fillStyle=q;g.fillRect(0,1000,W,920)}const bi=Math.floor(b),t=f%BF,since=x=>f-x*BF;
 if(b<TUN){const w=[['BARO',BONE],['NEVER',GOLD],['BRINGS',BONE],['THIS',BONE]][bi];word(w[0],1440,330,{c:w[1],t:f<BF?t+3:t});small('PRIMED CHAMBER',268,54,f<3*BF+8?1:1-(f-3*BF-8)/5)}
 else if(b<HIT){const v=cl(Math.floor(visitAt(b+.0))+1,1,NV);const V=D.visits[v-1];small('VISIT',640,58);word(String(v),1060,470,{c:GOLD,t:b<8?t:9});small(date(V.date),1180,54);
   if(b<8)word(['NO','NOPE','NO','STILL NO'][bi-TUN],1440,bi===TUN+3?230:260,{t});else word(bi%2?'NO':'NOPE',1440,240,{t})}
 else if(b<ZERO){small('SINCE JUNE 2024',640,58);word(String(NV),1060,520,{c:GOLD,t:since(HIT)});word('VISITS',1400,280,{t:since(HIT+.5)})}
 else if(b<DROP){word('0',1130,860,{c:GOLD,t:since(ZERO)});if(b<99)word('TIMES',1400,280,{t:since(ZERO+.5)})}
 else if(b<PRICE){const k=b-DROP;if(k<1)word('EXCEPT',1440,330,{t});else if(k<2)word('ONCE',1440,330,{c:GOLD,t});else if(k<3)word('A YEAR',1440,330,{t});else if(k<5.4){word('TENNOCON',1420,300,{c:GOLD,t:since(DROP+3)});small(`${F.tennoconItems} ITEMS AT ONCE. JULY 2026`,1535,48,(k-3.3)*4)}}
 else if(b<BUL){const k=b-PRICE,n=Math.round(F.heroDucats*out(k/1.5,3));word(n.toLocaleString('en-GB'),1215,330,{c:GOLD,t:k<1.5?9+2*Math.sin(f):since(PRICE+1.5)});if(k>=.5)word('DUCATS',1440,250,{t:since(PRICE+.5)});}
 else if(b<END){const k=b-BUL;if(k<1)word('TO BUFF',1440,300,{t});else if(k<2)word('ONE',1440,400,{c:GOLD,t});else{word('BULLET',1440,330,{t:since(BUL+2)});small('THE FIRST IN EACH MAGAZINE',1535,46,(k-2.3)*4)}}
 else{const k=b-END;small('NEXT VISIT: 8 JANUARY',268,54,k*4);if(k<2)word(k<1?'VISIT':String(NV+1),1440,k<1?330:420,{c:k<1?BONE:GOLD,t});else{word('WILL HE?',1370,260,{t:since(END+2)});word('warframetoday.com',1520,150,{c:GOLD,t:since(END+2.5),max:880});small('FAN-MADE. NOT AFFILIATED WITH DIGITAL EXTREMES',1610,30,(k-2.7)*3);}}
}
window.frame=f=>{const b=f/BF;const fast=b>=TUN&&b<HIT||b>=TUN-.6&&b<TUN||b>=PRICE-1&&b<PRICE+.5||b>=BUL&&b<BUL+.6||b>=END-.75&&b<END+.6||b>=1&&b<2.6||b>=DROP&&b<DROP+1;const K=fast?(b>=9&&b<HIT?18:b>=PRICE-1&&b<PRICE?16:6):1;
 R.setRenderTarget(ACC);R.setClearColor(0,1);R.clear();
 for(let i=0;i<K;i++){const ff=f+(K>1?i/K*.5:0);world(Math.floor(ff/BF)===Math.floor(f/BF)?ff:f);R.setRenderTarget(A);R.clear();R.render(scene,cam);copy.uniforms.t.value=A.texture;copy.uniforms.k.value=1/K;pass(copy,ACC,false)}
 type(f);tT.needsUpdate=true;bright.uniforms.t.value=ACC.texture;pass(bright,B1);for(let i=0;i<2;i++){blur.uniforms.t.value=B1.texture;blur.uniforms.d.value.set((1+i)*4/W,0);pass(blur,B2);blur.uniforms.t.value=B2.texture;blur.uniforms.d.value.set(0,(1+i)*4/H);pass(blur,B1)}
 const t=f%BF,big=[0,TUN,HIT,ZERO,DROP,PRICE,BUL,END].includes(Math.floor(b)),am=big?1:.45,kick=Math.exp(-t*.45)*am;fin.uniforms.t.value=ACC.texture;fin.uniforms.b.value=B1.texture;fin.uniforms.ab.value=.003+.016*kick;fin.uniforms.f.value=f;fin.uniforms.sk.value.set(Math.sin(f*2.3)*.006*kick,Math.cos(f*3.1)*.005*kick);fin.uniforms.zm.value=1.02+.05*kick+(b>=ZERO&&b<DROP?.05*(b-ZERO):0);pass(fin,null);return true};
window.ready=true;
