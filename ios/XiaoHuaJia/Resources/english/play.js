/* 涂好的画活过来玩英语。
   在 App 里：window.ARTS 是她在小画家里画好的画（原样的图，画笔、魔法笔、贴纸都在），window.START 是 play 或 knock
   在浏览器里：自己挑一张、涂一涂，试玩用 */
{
const hueOf=hex=>HUES.find(h=>h.hex===hex),/* 玩的时候浅绿也算绿、天蓝也算蓝；肤色、灰色、白色不拿来问 */
  KIN={'light-green':'green','light-blue':'blue',peach:null,gray:null,white:null},kin=hex=>{const h=hueOf(hex);if(!h)return null;const k=h.id in KIN?KIN[h.id]:h.id;return k&&HUES.find(q=>q.id===k)};
const ready=Object.keys(PAGES).filter(id=>WORD[id]),SHOW=['fish','car','cat','flower','rainbow'];

/* ---------- 她画好的画：按零件裁开，认出每块是什么颜色 ---------- */
const ART={},S={kill:null};
async function prepare(a){
  if(ART[a.page]||!PAGES[a.page])return;const load=src=>src?new Promise(ok=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ok(null);i.src=src}):null,img=await load(a.image);if(!img)return;
  const W=img.naturalWidth,k=W/800,H=600*k,make=(w,h)=>{const c=document.createElement('canvas');c.width=Math.ceil(w);c.height=Math.ceil(h);return c},all=make(W,H),q=all.getContext('2d',{willReadFrequently:true});q.drawImage(img,0,0,W,H);
  const d=q.getImageData(0,0,all.width,all.height).data,at=(x,y)=>{const i=(Math.round(y*k)*all.width+Math.round(x*k))*4;return[d[i],d[i+1],d[i+2]]},near=c=>{let b=null,m=1e9;for(const h of HUES){const n=parseInt(h.hex.slice(1),16),e=2*(c[0]-(n>>16))**2+4*(c[1]-(n>>8&255))**2+3*(c[2]-(n&255))**2;if(e<m){m=e;b=h.hex}}return b};
  const svg=document.createElementNS(NS,'svg');svg.setAttribute('style','position:absolute;width:0;height:0');document.body.append(svg);const test=q,out={hex:{},crop:[],body:a.body,scene:a.scene},hole=make(W,H),g=hole.getContext('2d');g.drawImage(all,0,0);g.scale(k,k);g.fillStyle=g.strokeStyle=a.bg||'#ffffff';g.lineWidth=7;
  /* 先认颜色，再裁：被别的零件盖住的地方补上自己的颜色，免得那个零件动开以后还留个影子 */
  const list=PAGES[a.page].regions,order=PAGES[a.page].parts.flatMap(q=>q.regions),P2=list.map(d=>new Path2D(d));const size=list.map(d=>{const e=add(svg,'path',{d});return e.getBBox()});
  list.forEach((path,i)=>{const e=add(svg,'path',{d:path}),b=e.getBBox(),p=new Path2D(path),n={};let sum=0;const step=Math.max(3,Math.sqrt(b.width*b.height)/16);
    for(let y=Math.max(1,b.y);y<Math.min(598,b.y+b.height);y+=step)for(let x=Math.max(1,b.x);x<Math.min(798,b.x+b.width);x+=step)if(test.isPointInPath(p,x,y)){const h=near(at(x,y));n[h]=(n[h]||0)+1;sum++}
    /* 占到四成以上才算这个颜色；一大半没涂就不算 */
    const top=Object.entries(n).sort((u,v)=>v[1]-u[1])[0];if(top&&top[1]>=sum*.4)out.hex[i]=top[0]});
  list.forEach((path,i)=>{const b=size[i],p=P2[i];
    const x=Math.max(0,b.x-3),y=Math.max(0,b.y-3),w=Math.min(800,b.x+b.width+3)-x,h=Math.min(600,b.y+b.height+3)-y;if(w>1&&h>1){const c=make(w*k,h*k),t=c.getContext('2d');t.scale(k,k);t.translate(-x,-y);t.clip(p);t.drawImage(all,0,0,800,600);t.fillStyle=t.strokeStyle=out.hex[i]||a.bg||'#ffffff';t.lineWidth=7;for(const j of order.slice(order.indexOf(i)+1)){const o=size[j];if(o.x<b.x+b.width&&b.x<o.x+o.width&&o.y<b.y+b.height&&b.y<o.y+o.height){t.fill(P2[j]);t.stroke(P2[j])}}out.crop[i]={x,y,w,h,src:c.toDataURL()}}
    g.fill(p);g.stroke(p)});
  svg.remove();out.back=hole.toDataURL('image/jpeg',.9);ART[a.page]=out}

/* ---------- 把画纸画出来：每一块一个组，能单独动 ---------- */
const PEN={stroke:'#1c1c1e','stroke-width':5,'stroke-linejoin':'round','stroke-linecap':'round'},v=$('self');
let P=null;/* 当前这张：{id,g:整张,actor:主角,r:[每一块的组]} */
const paintOf=id=>ART[id]?ART[id].hex:CAST.paint['page-'+id]||{};
function draw(outer,id,live,loose,dress){
  const svg=loose?outer:add(outer,'svg',{width:800,height:600,viewBox:'0 0 800 600'});/* 套一层，画边外面的裁掉 */
  const d=PAGES[id],mine=paintOf(id),own=dress&&!ART[id]&&!Object.keys(mine).length?dressed(id):mine,art=ART[id],root=add(svg,'g'),out={id,g:root,r:[],items:[]},full={width:800,height:600,preserveAspectRatio:'none'};root.dataset.who='page-'+id;if(art)add(root,'image',{href:art.back,...full}).style.pointerEvents='none';
  let body=null;
  for(const part of d.parts){const still=part.role==='back'||part.role==='front';if(!still&&!body)body=out.actor=add(root,'g');const g=add(still?root:body,'g');if(still)out[part.role]=g;if(part.role==='item')out.items.push(part.regions);
    for(const i of part.regions){const c=add(g,'g'),m=art&&art.crop[i];if(m)add(c,'image',{href:m.src,x:m.x,y:m.y,width:m.w,height:m.h,preserveAspectRatio:'none'}).style.pointerEvents='none';const e=add(c,'path',{d:d.regions[i],...PEN,fill:art?'#ffffff00':own[i]||'#ffffff'});e.style.pointerEvents='all';if(live)e.dataset.k=i;out.r[i]=c}
    if(part.lines)add(g,'path',{d:part.lines,fill:'none',...PEN}).style.pointerEvents='none';if(part.ink)add(g,'path',{d:part.ink,fill:'#1c1c1e'}).style.pointerEvents='none'}
  if(!body)out.actor=root;
  /* 贴纸：贴在主角身上的跟着主角走 */
  if(art&&art.body)add(out.actor,'image',{href:art.body,...full}).style.pointerEvents='none';if(art&&art.scene)add(root,'image',{href:art.scene,...full}).style.pointerEvents='none';
  return out}
const box=list=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const i of list){const q=P.r[i].getBBox();a=Math.min(a,q.x);b=Math.min(b,q.y);c=Math.max(c,q.x+q.width);d=Math.max(d,q.y+q.height)}return{x:(a+c)/2,y:(b+d)/2,w:c-a,h:d-b,top:b,bottom:d,left:a,right:c}};

/* ---------- 动起来 ---------- */
let guests=[],acts=[],mood='',T=0,drops=[],speed=0,road=0,grow=1,growTo=1,hide=false;
const act=(list,kind,len=1.1)=>{acts=acts.filter(a=>!a.list.some(i=>list.includes(i)));const b=box(list),each=kind==='spin'||kind==='blink'||kind==='flap'?list.map(i=>box([i])):null;if(kind==='spin')each.forEach((q,n)=>{/* 轮毂跟着外圈一个圆心 */});acts.push({list,kind,t:0,len,b,each})};
const puff=(x,y,n,colors,up=300)=>{for(let i=0;i<n;i++){const e=add(v,'circle',{r:rnd(5,12),fill:colors[i%colors.length]});e.style.pointerEvents='none';drops.push({e,x:x+rnd(-20,20),y,vx:rnd(-190,190),vy:rnd(-up,-up*.3),g:700,life:1.1,t:0})}};
const rain=list=>{const b=box(list);for(let i=0;i<26;i++)later(i*55,()=>{const e=add(v,'path',{d:'M0 -9Q7 3 0 8Q-7 3 0 -9Z',fill:'#5ac8fa',stroke:'#2f8fd0','stroke-width':2});e.style.pointerEvents='none';drops.push({e,x:b.x+rnd(-b.w*.45,b.w*.45),y:b.bottom,vx:0,vy:260,g:500,life:1.3,t:0})})};
const SOUND={flap:()=>SFX.plop(),blink:()=>tone(700,.1,1100,.1),spin:()=>tone(180,.6,520,.12,'triangle'),glow:()=>SFX.shine(),rain:()=>[0,.1,.2,.3,.4].forEach(w=>tone(rnd(700,1100),.08,500,.05,'sine',w)),pop:()=>SFX.plop(),sneeze:()=>{tone(500,.2,900,.1);tone(1100,.25,200,.2,'triangle',.26)},twirl:()=>SFX.giggle(),bounce:()=>SFX.giggle()};
const react=(list,kind)=>{SOUND[kind]&&SOUND[kind]();act(list,kind);if(kind==='rain')rain(list);if(kind==='pop')list.forEach(i=>{const b=box([i]);puff(b.x,b.y,7,[paintOf(P.id)[i]||'#cfe8ff','#fff'],200)});if(kind==='sneeze'){const b=box(list);later(260,()=>puff(b.x,b.y,12,['#fff','#bfe4f7'],160));later(240,()=>hop())}};
const hop=()=>{if(P)P.hop=0};
const setT=(g,b,{x=0,y=0,r=0,sx=1,sy=1})=>g.setAttribute('transform',`translate(${f(b.x+x)} ${f(b.y+y)}) rotate(${f(r)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(${f(-b.x)} ${f(-b.y)})`);
function tick(){
  const dt=Math.min(.05*SPEED,1/60*SPEED);T+=dt;
  if(P&&P.alive){
    acts=acts.filter(a=>{a.t+=dt;const q=a.t/a.len,fin=q>=1,k=1-q;a.list.forEach((i,n)=>{const g=P.r[i],b=a.b,e=a.each&&a.each[n];if(fin)return g.removeAttribute('transform');const w=Math.sin(a.t*22)*k;
      if(a.kind==='spin')setT(g,e,{r:a.t*720*k+q*0,y:-Math.abs(Math.sin(a.t*9))*10*k});else if(a.kind==='blink')setT(g,e,{sy:Math.max(.08,Math.abs(Math.cos(a.t*9)))});else if(a.kind==='flap')setT(g,P.id==='fish'?{x:a.b.left,y:a.b.y}:{x:e.x,y:e.bottom},{r:w*26});
      else if(a.kind==='glow')setT(g,b,{sx:1+.35*Math.sin(q*Math.PI),sy:1+.35*Math.sin(q*Math.PI),r:a.t*200});else if(a.kind==='rain')setT(g,b,{x:w*10,sy:1-.12*Math.abs(w)});else if(a.kind==='pop')setT(g,box0(a,i,n),{sx:q<.3?1+q*2:Math.max(.01,Math.min(1,(q-.5)*2)),sy:q<.3?1+q*2:Math.max(.01,Math.min(1,(q-.5)*2))});
      else if(a.kind==='sneeze')setT(g,b,{sx:1+Math.sin(q*Math.PI)*.8,sy:1+Math.sin(q*Math.PI)*.8});else if(a.kind==='no')setT(g,b,{x:Math.sin(a.t*26)*18*k});else if(a.kind==='twirl')setT(g,b,{r:360*(1-(1-q)**3)});else setT(g,b,{y:-Math.abs(Math.sin(a.t*9))*30*k,sx:1+w*.08,sy:1-w*.08})});return!fin});
    /* 主角自己的样子：呼吸、说话时一鼓一鼓、跳、睡、跳舞、开车 */
    P.k=(P.k||1)+((P.kTo||1)-(P.k||1))*Math.min(1,dt*3);if(P.swim!=null){P.swim+=dt*620;P.x=P.swim<800?-P.swim:1600-P.swim;if(P.swim>=1600){P.swim=null;P.x=0}}/* 游出画面，从另一边回来 */
    const b=P.b,talk=P.talk?meter.on?meter.v:.3+.3*Math.sin(T*20):0;let x=P.x||0,y=0,r=0,sx=1+Math.sin(T*2)*.012,sy=1-Math.sin(T*2)*.012+talk*.09;
    if(P.hop!=null){P.hop+=dt/.75;if(P.hop>=1)P.hop=null;else{y-=Math.sin(P.hop*Math.PI)*110;r+=Math.sin(P.hop*Math.PI*2)*7;const l=P.hop<.12||P.hop>.9;if(l){sy*=.86;sx*=1.1}}}
    if(P.no>0){P.no-=dt;x+=Math.sin(P.no*30)*22*Math.min(1,P.no*2)}/* 摇摇头：不是这个 */
    if(P.tilt>0){P.tilt-=dt;r+=13*Math.min(1,P.tilt*2,(1.6-P.tilt)*4)}/* 歪着头凑过来：没听清 */if(mic.on){r+=Math.sin(T*9)*mic.v*9;sy*=1+mic.v*.1}
    /* 在场景里：站到哪儿、多大、看不看得见 */
    if(P.tx!=null){const n=Math.min(1,dt*6);P.ax=(P.ax||0)+(P.tx-(P.ax||0))*n;P.ay=(P.ay||0)+(P.ty-(P.ay||0))*n;x+=P.ax;y+=P.ay;P.round=(P.round||1)+((P.fat||1)-(P.round||1))*n;sx*=P.round;P.op=(P.op??1)+((P.opTo??1)-(P.op??1))*Math.min(1,dt*(P.opTo?20:9));P.actor.setAttribute('opacity',f(P.op<.05?0:P.op))}
    if(P.fx){const q=(P.fx.t+=dt)/P.fx.len,s=Math.sin(Math.min(1,q)*Math.PI),k=P.fx.k;if(q>=1)P.fx=null;else if(k==='fly'){y-=s*200;x+=Math.sin(q*TAU)*130;r+=Math.sin(T*9)*5}else if(k==='run')y-=Math.abs(Math.sin(T*13))*30;else if(k==='spin')sx*=Math.cos(q*TAU*2);else if(k==='hide')y+=Math.min(1,s*2.2)*(640-b.top);else if(k==='roar'){sx*=1+s*.16;sy*=1+s*.16;x+=Math.sin(T*46)*9*s}else if(k==='glow'){sx*=1+Math.abs(Math.sin(q*TAU*1.5))*.12;sy*=1+Math.abs(Math.sin(q*TAU*1.5))*.12}}
    if(mood==='dance'){y-=Math.abs(Math.sin(T*7))*34;r+=Math.sin(T*7)*9}if(mood==='sleep'){r+=8;sy*=.9+Math.sin(T*2)*.03;if(Math.random()<dt*1.4)zzz()}
    if(P.id==='fish'&&mood!=='sleep'){y+=Math.sin(T*1.7)*14;r+=Math.sin(T*1.7+1)*3;P.r[5].hasAttribute('transform')&&acts.some(a=>a.list.includes(5))||setT(P.r[5],{x:P.tail.left,y:P.tail.y},{r:Math.sin(T*8)*9})}
    if(P.id==='flower'){grow+=(growTo-grow)*Math.min(1,dt*3);sx*=grow;sy*=grow;r+=Math.sin(T*1.6)*3}
    const foot=P.id==='fish'?b.y:b.bottom;P.actor.setAttribute('transform',`translate(${f(b.x+x)} ${f(foot+y)}) rotate(${f(r)}) scale(${(sx*P.k).toFixed(3)} ${(sy*P.k).toFixed(3)}) translate(${f(-b.x)} ${f(-foot)})`);
    if(P.id==='car'){road+=((speed)-P.v)*Math.min(1,dt*3);P.v=road;P.run=(P.run||0)+P.v*dt;if(Math.abs(P.v)>4){[[9,11],[10,12]].forEach(w=>w.forEach(i=>acts.some(a=>a.list.includes(i))||setT(P.r[i],box([w[0]]),{r:P.run*.9})));if(Math.random()<dt*7)puff(b.left+6,b.bottom-26,1,['#d9d9e2'],60)}P.dash.setAttribute('stroke-dashoffset',f(P.run));acts.some(a=>a.list.includes(2))||P.r[2].setAttribute('transform',`translate(${f(820-(P.run*.2+820)%1060)} 0)`)}}
  for(const a of guests){if(a.hop!=null){a.hop+=dt/.7;if(a.hop>=1)a.hop=null}const j=a.hop>0?Math.sin(a.hop*Math.PI)*70:0;a.g.setAttribute('transform',`translate(${f(a.x)} ${f(a.y-j+(a.id==='fish'?Math.sin(T*1.6)*10:0))}) rotate(${f(Math.sin(T*1.8+a.n)*(a.id==='rainbow'?0:2.5)+(a.no>0?Math.sin((a.no-=dt)*30)*12:0))}) scale(1 ${(1+Math.sin(T*2.4+a.n)*.015).toFixed(3)})`)}
  for(const q of bubbles){q.t+=dt;q.x=q.x0+Math.sin(q.t*1.3+q.p)*22;q.y+=(q.ty-q.y)*Math.min(1,dt*1.6);q.g.setAttribute('transform',`translate(${f(q.x)} ${f(q.y+Math.sin(q.t*2+q.p)*9)}) rotate(${f(q.no>0?Math.sin((q.no-=dt)*30)*14:0)}) scale(${(q.show?1.18+Math.sin(T*7)*.1:1).toFixed(3)})`)}
  if(mic.on&&APP)mic.v=mic.nv||0;else if(mic.on&&mic.node){const d=new Uint8Array(256);mic.node.getByteTimeDomainData(d);let m=0;for(const x of d)m+=((x-128)/128)**2;mic.v=Math.min(1,Math.sqrt(m/256)*6)}else mic.v=0;$('mic').style.setProperty('--lv',mic.v.toFixed(2));
  scene&&scene.tick(dt);
  drops=drops.filter(p=>{p.t+=dt;if(p.t>p.life){p.e.remove();return false}p.vy+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.e.setAttribute('transform',`translate(${f(p.x)} ${f(p.y)})`);p.e.setAttribute('opacity',f(1-p.t/p.life*.6));return true});
  requestAnimationFrame(tick)}
const box0=(a,i,n)=>(a.one=a.one||a.list.map(k=>{const q=P.r[k].getBBox();return{x:q.x+q.width/2,y:q.y+q.height/2}}))[n];
const zzz=()=>{const b=P.b,e=add(v,'text',{'font-size':rnd(26,44),'font-weight':800,fill:'#7f9bea'});e.textContent='z';e.style.pointerEvents='none';drops.push({e,x:b.x+90,y:b.top+30,vx:rnd(10,40),vy:-70,g:0,life:1.8,t:0})};
let bubbles=[],scene=null;
const bubble=(hex,x,ty)=>{const g=add(v,'g',{style:'cursor:pointer'});add(g,'circle',{r:56,fill:hex,'fill-opacity':.82,stroke:'#1c1c1e','stroke-width':5});add(g,'path',{d:'M-30 -22A38 38 0 0 1 -8 -38',fill:'none',stroke:'#fff','stroke-width':9,'stroke-linecap':'round'}).style.pointerEvents='none';const q={g,hex,x0:x,x,y:720,ty,t:0,p:rnd(0,6)};g.addEventListener('pointerdown',e=>{e.stopPropagation();onTap&&onTap({bubble:q})});bubbles.push(q);return q};
const pop=q=>{SFX.plop();tone(900,.08,1500,.12);puff(q.x,q.y,12,[q.hex,'#fff'],260);q.g.remove();bubbles=bubbles.filter(b=>b!==q)};

/* ---------- 听和点 ---------- */
let onTap=null;
v.addEventListener('pointerdown',e=>{if(!P||!P.alive)return;const k=e.target.closest&&e.target.closest('[data-k]');if(k){const i=+k.dataset.k;if(onTap)onTap({i});else{const el=Object.values(infoOf(P.id).els).find(q=>q.r.includes(i));el?react(el.r,el.act):(react([i],'bounce'),hop())}}else SFX.plop()});
const speak=async(id,mouth)=>{if(P&&mouth)P.talk=true;try{await say(id)}finally{if(P)P.talk=false}};
/* 最后点的地方，绿勾就跳在那儿 */
let spot=null;document.addEventListener('pointerdown',e=>spot=[e.clientX,e.clientY],true);

/* ---------- 词卡：一个词长什么样，就用她画里的那一块 ---------- */
let GOTS=[];
/* 她没涂过的画（题目里要用到别的东西时），替她配一套好看的颜色，免得是黑白线稿 */
const DRESS={},dressed=id=>DRESS[id]=DRESS[id]||Object.fromEntries(PAGES[id].regions.map((_,i)=>[i,['#ff8fa3','#ffd60a','#5ac8fa','#8fd14f','#ff9f0a','#a259e6','#ffd9b8'][(i*5+id.length)%7]]));
const bare=(svg,id)=>{/* 只留主角，按主角大小取景 */const d=draw(svg,id,false,false,true),t=d.actor;if(t!==d.g)[...d.g.children].forEach(c=>c!==t&&c.remove());let a=1e9,b=1e9,c=-1e9,e=-1e9;d.r.forEach(g=>{if(!t.contains(g))return;const q=g.getBBox();a=Math.min(a,q.x);b=Math.min(b,q.y);c=Math.max(c,q.x+q.width);e=Math.max(e,q.y+q.height)});const w=c-a,h=e-b;svg.setAttribute('viewBox',`${f(a-w*.3)} ${f(b-h*.3)} ${f(w*1.6)} ${f(h*1.5)}`);return t};
const pose=(box,id,k)=>{const svg=add(box,'svg',{viewBox:'0 0 800 600'}),t=bare(svg,id);t.classList.add('pose','p-'+k);return svg};
const itemOf=q=>{const page=window.PAGE;
  if(q.h)return{w:q.h.id,text:q.h.en,zh:q.h.zh,say:'c-'+q.h.id,make:p=>{const g=add(p,'svg',{viewBox:'0 0 100 100'});add(g,'path',{d:'M50 8C70 2 92 14 90 36C104 52 92 74 78 78C74 96 48 98 38 86C18 92 4 74 12 56C0 40 12 18 30 20C34 12 42 8 50 8Z',fill:q.h.hex,stroke:'#1c1c1e','stroke-width':4})}};
  if(q.id)return{w:q.w,text:WORD[q.id],zh:ZH[WORD[q.id]],say:'its-'+word(q.id),make:p=>draw(add(p,'svg',{viewBox:'0 0 800 600'}),q.id,false,false,true)};
  if(q.e){const e=INFO[page].els[q.e];return{w:q.e,text:q.e,zh:e.zh,say:'that-'+q.e,make:p=>{const g=add(p,'svg',{viewBox:'0 0 800 600'}),d=draw(g,page);let a=1e9,b=1e9,c=-1e9,h=-1e9;e.r.forEach(i=>{const t=d.r[i].getBBox();a=Math.min(a,t.x);b=Math.min(b,t.y);c=Math.max(c,t.x+t.width);h=Math.max(h,t.y+t.height)});const m=Math.max(c-a,h-b)*.14+8;g.setAttribute('viewBox',`${f(a-m)} ${f(b-m)} ${f(c-a+m*2)} ${f(h-b+m*2)}`)}}}
  if(q.n)return{w:'n'+q.n,text:NUMBERS[q.n-1],zh:NUM_ZH[q.n-1],say:'n-'+q.n,make:p=>{const g=add(p,'svg',{viewBox:'0 0 100 100'});const t=add(g,'text',{x:50,y:80,'text-anchor':'middle','font-size':84,'font-weight':800,fill:'#ff9f0a'});t.textContent=q.n}};
  return{w:q.d,text:DO[q.d][0],zh:DO[q.d][1].replace('！',''),say:'do-'+q.d,make:p=>{if(!DO[q.d][2]||movesOf(page).flat().includes(q.d))return pose(p,page,q.d);const g=add(p,'svg',{viewBox:'0 0 100 100'}),t=add(g,'text',{x:50,y:74,'text-anchor':'middle','font-size':66});t.textContent=DO[q.d][2]}}};
const cue=item=>{const c=$('cue');c.innerHTML='';item&&item.make(c)};
/* 学到一个词，词卡从点的地方飞到右上角 */
const earn=item=>{if(GOTS.length>=6||GOTS.some(g=>g.w===item.w))return;GOTS.push(item);CAST.last=GOTS.map(g=>g.text.replace(/[!.]/g,''));const c=document.createElement('div');c.className='chip';$('got').append(c);item.make(c);
  const a=c.getBoundingClientRect(),p=$('paper').getBoundingClientRect(),[x,y]=spot||[p.left+p.width/2,p.top+p.height/2];c.animate([{transform:`translate(${x-a.left-a.width/2}px,${y-a.top-a.height/2}px) scale(.6)`},{transform:`translate(${x-a.left-a.width/2}px,${y-a.top-a.height/2}px) scale(2.6)`,offset:.35},{transform:'none'}],{duration:1100/SPEED,delay:350/SPEED,fill:'backwards',easing:'ease-in-out'})};
const cheer=()=>{SFX.yes();const b=$('badge'),a=$('app').getBoundingClientRect(),p=$('paper').getBoundingClientRect(),[x,y]=spot||[p.left+p.width/2,p.top+p.height/2];b.style.left=x-a.left+'px';b.style.top=Math.max(80,y-a.top)+'px';b.animate([{opacity:0,transform:'scale(.2)'},{opacity:1,transform:'scale(1.2)',offset:.2},{opacity:1,transform:'scale(1)',offset:.3},{opacity:1,transform:'scale(1)',offset:.8},{opacity:0,transform:'scale(.8)'}],{duration:1200/SPEED})};

/* 等她点对。对：一串铃、绿勾、Yes!，词卡收好。不对：低低的两下、摇摇头、Oops!，说出点到的是什么，马上再问一遍；
   错两次，或者一直没动静，就给看这个词的样子、小手指着，最后说中文。lead：第一次听到的口令，直接指给她看 */
/* sure：选项够三个才算数，不算数的只记见过。skip：点到别的不算选。hint：先轻轻晃一晃，再不行才用小手指。mouth：是它在说 */
const ask=(my,id,{word,item,lead,right,wrong,show,bored,sure=true,skip,hint,mouth})=>new Promise((ok,no)=>{
  const tell=()=>speak(id,mouth);let miss=0,lazy=0,timer,over=false;const help=()=>{if(hint)hint();if(!hint||miss>2||lazy>2)aim=show;item&&!item.d&&cue(item)},arm=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(my!==alive||over)return;lazy++;if(lazy>=3&&bored)return bored();if(lazy>=3){voice('zh:'+id,LINES[id][1],'zh','narr',()=>{});help()}else{tell().catch(()=>{});if(lazy===2)help()}arm()},6500/SPEED)};
  S.kill=()=>{over=true;clearTimeout(timer);cue(null);no('stop')};
  onTap=t=>{if(over)return;if(skip&&skip(t)){SFX.giggle();hop();return}if(right(t)){over=true;clearTimeout(timer);onTap=null;aim=null;cue(null);word&&(sure?learn(word,!miss&&lazy<2&&!lead):met(word));cheer();item&&earn(item);ok(t);return}
    miss++;const n=miss,is=wrong&&wrong(t),still=()=>!over&&n===miss&&my===alive;SFX.nope();if(P)P.no=.8;if(miss>=2)help();arm();
    (async()=>{await say('oops');if(is&&still())await say(is);if(still()){await tell();still()&&arm()}})().catch(()=>{})};
  if(lead)aim=show;tell().catch(()=>{});arm()});
const praise=async id=>{await say('yes');id&&await say(id)};

/* ---------- 循序渐进：记住每个词会不会，决定这次问什么 ---------- */
const today=()=>Math.floor((Date.now()-new Date().getTimezoneOffset()*60000)/864e5);
/* ok 是没提示、第一下就点对的日子，两个不同的日子才算听得懂；没点对就退一步；已经听懂的，点错一次不算忘 */
const learn=(w,good)=>{const q=CAST.words[w]=CAST.words[w]||{ok:[],n:0};q.n++;q.last=today();if(good){if(!q.ok.includes(q.last))q.ok=[...q.ok,q.last].slice(-6)}else if(!knows(w))q.ok=q.ok.slice(0,-1);save()};
const met=w=>{const q=CAST.words[w]=CAST.words[w]||{ok:[],n:0};q.n++;q.last=today();save()};
/* 学会：两个不同的日子第一下就点对，还要说出来过一次（App 里还没有“说”，先不要求） */
const noSay=!!APP&&window.HEAR!=='available',knows=w=>(CAST.words[w]?.ok.length||0)>=2&&(noSay||!!(CAST.said&&CAST.said[w])),fresh=w=>!CAST.words[w],unit=()=>{const i=UNITS.findIndex(u=>u.words.filter(knows).length<PASS);return i<0?UNITS.length-1:i},firstDone=()=>unit()>0;
/* 这张画上能问的里挑几个：先是还没听稳的，再是学过的，最多一个新的；没听稳的有四个时不加新的 */
function choose(list,n){
  const shaky=Object.keys(CAST.words).filter(w=>!knows(w)&&!(w in DO)).length,old=mix(list.filter(q=>!fresh(q.w))).sort((a,b)=>knows(a.w)-knows(b.w)||(CAST.words[a.w].last-CAST.words[b.w].last)),fresh1=list.filter(q=>fresh(q.w)),room=shaky<4||!old.length?(old.length?1:2):0;
  return mix([...old.slice(0,n-Math.min(room,fresh1.length)),...fresh1.slice(0,room)].slice(0,n))}
const elOf=i=>Object.entries(infoOf(P.id).els).find(([,q])=>q.r.includes(i));
const isNew=w=>!(CAST.words[w]&&CAST.words[w].ok.length);/* 还没自己答对过，先教再问 */
const tools=(list,go)=>{const D=$('tools');D.innerHTML='';dock('tools');for(const k of list){const b=document.createElement('button');b.ariaLabel=DO[k][0];b.dataset.d=k;b.onclick=()=>go(k);D.append(b);itemOf({d:k}).make(b)}};
/* 这次出哪三个动作：按得少的先来 */
const pickMoves=id=>{const n=CAST.moves=CAST.moves||{},out=[];for(const u of mix(movesOf(id)).sort((a,b)=>(n[a[0]]||0)-(n[b[0]]||0)))if(out.length+u.length<=3)out.push(...u);out.forEach(k=>n[k]=(n[k]||0)+1);save();return out};

/* ---------- 一步步 ---------- */
const stage=(id,live)=>{scene=null;v.innerHTML='';bubbles=[];drops=[];acts=[];mood='';speed=0;road=0;grow=growTo=1;guests=[];onTap=null;aim=null;$('reader')?.remove();$('fin').classList.remove('on');P=draw(v,id,true);P.v=0;P.b=(()=>{let a=1e9,b=1e9,c=-1e9,e=-1e9;P.r.forEach(g=>{if(!P.actor.contains(g))return;const q=g.getBBox();a=Math.min(a,q.x);b=Math.min(b,q.y);c=Math.max(c,q.x+q.width);e=Math.max(e,q.y+q.height)});return{x:(a+c)/2,y:(b+e)/2,top:b,bottom:e,left:a,right:c}})();if(id==='fish')P.tail=box([5]);if(id==='car'){P.dash=add(P.back,'path',{d:'M-20 560H820',stroke:'#1c1c1e','stroke-width':7,'stroke-dasharray':'56 44',fill:'none',opacity:0});P.dash.style.pointerEvents='none'}P.alive=live;desk(WORD[id]);cue(null);dock('text');$('text').textContent='';$('palette').style.visibility=live?'hidden':'';mark()};
const word=id=>key(WORD[id]),used=id=>{const m=new Map();Object.values(paintOf(id)).forEach(h=>{const q=kin(h);q&&m.set(q.id,q)});return[...m.values()]};
/* 试看时直接跳到后面几步，还没涂过就先替她涂好 */
const preset=id=>{if(!ART[id]&&Object.keys(paintOf(id)).length<3){const pick={fish:[9,0,5,5,1,1,6,0,2,8,5,13,9],car:[11,2,5,0,5,5,0,2,1,12,12,2,2],cat:[6,6,8,8,1,5,5,8,8,0,0,0,2],flower:[2,5,4,3,3,3,0,1,0,1,0,1,2],rainbow:[2,0,1,2,4,6,3,13,13]}[id]||PAGES[id].regions.map((_,i)=>[0,6,2,4,1,7,8][i%7]);CAST.paint['page-'+id]=Object.fromEntries(pick.map((n,i)=>[i,HUES[n].hex]))}};

async function doPick(my){
  P=null;v.innerHTML='';$('reader')?.remove();$('fin').classList.remove('on');onTap=aim=null;desk('Pick a picture!');dock('text');$('palette').style.visibility='hidden';mark();
  const R=document.createElement('div');R.id='reader';R.className='pick';$('paper').append(R);
  const u=UNITS[unit()],list=[...new Set([...u.pages.filter(id=>PAGES[id]),...SHOW])].slice(0,6);R.classList.toggle('six',list.length>4);
  const got=new Promise((ok,no)=>{S.kill=()=>no('stop');for(const id of list){const b=document.createElement('button');b.ariaLabel=WORD[id];if(u.pages.includes(id)&&!knows(u.words[u.pages.indexOf(id)]))b.classList.add('now');draw(add(b,'svg',{viewBox:'0 0 800 600'}),id);b.onclick=()=>{SFX.shine();ok(id)};R.append(b)}});
  say('pick').catch(()=>{});window.PAGE=await got;check(my);R.remove()}
async function doPaint(my){
  /* 和平时涂色一样：随便涂，选颜色念英文。涂了几块以后，绿勾亮起来，想玩就点，不想玩就接着涂 */
  stage(PAGE,false);await new Promise((ok,no)=>{const t=setInterval(()=>{if(my!==alive){clearInterval(t);return}$('fin').classList.toggle('on',Object.keys(paintOf(PAGE)).length>=3)},200);S.kill=()=>{clearInterval(t);no('stop')};$('fin').onclick=()=>{clearInterval(t);putDown();ok()}});$('fin').classList.remove('on');check(my)}
async function doLive(my){
  /* 活过来：她涂的颜色原样带着，跳起来打招呼 */
  stage(PAGE,true);const b=P.b;SFX.shine();puff(b.x,b.y,22,[...used(PAGE).map(h=>h.hex),'#ffd45e'],420);hop();await wait(900);check(my);hop();await speak('hello-'+word(PAGE),true);check(my);
  if(!firstDone()){await wait(300);return}
  if(PAGE==='car'){P.dash.setAttribute('opacity',.35);speed=260;await wait(1500);speed=0;await wait(600)}else if(PAGE==='fish'){P.swim=0;[0,.3,.6].forEach(w=>tone(300+w*300,.3,900,.06,'sine',w));await wait(2700)}else{for(let i=0;i<2;i++){hop();await wait(800)}mood='dance';await wait(1300);mood=''}check(my);
  await say('sayhi');aim=()=>P.actor;await new Promise((ok,no)=>{const end=()=>{clearTimeout(t);onTap=null;ok()},t=setTimeout(end,6000/SPEED);S.kill=()=>{clearTimeout(t);no('stop')};onTap=end});aim=null;check(my);hop();SFX.giggle();await speak('hello-'+word(PAGE),true);check(my)}
/* 点错的卡片摇一摇、变淡 */
const nope=t=>{if(!t.b)return;t.b.classList.remove('no');void t.b.offsetWidth;t.b.classList.add('no','out');return'its-'+word(t.p)};
/* 三张卡片里找一个：她涂过的用她的，没涂过的是线稿 */
async function card(my,good,nouns){
  const item=itemOf({w:word(good),id:good});
  if(isNew(word(good))){const R=document.createElement('div'),b=document.createElement('button');R.id='reader';R.className='pick knock one';draw(add(b,'svg',{viewBox:'0 0 800 600'}),good);b.classList.add('yes');R.append(b);$('paper').append(R);for(let i=0;i<2;i++){await say('its-'+word(good));check(my)}R.remove()}
  const rest=mix(nouns.map(q=>q.id).filter(id=>WORD[id]!==WORD[good])).filter((id,i,a)=>a.findIndex(x=>WORD[x]===WORD[id])===i).slice(0,2),R=document.createElement('div');R.id='reader';R.className='pick knock three';
  mix([good,...rest]).forEach(k=>{const b=document.createElement('button');b.dataset.p=k;b.ariaLabel=WORD[k];draw(add(b,'svg',{viewBox:'0 0 800 600'}),k);b.onclick=()=>onTap&&onTap({p:k,b});R.append(b)});$('paper').append(R);
  const t=await ask(my,'find-'+word(good),{word:word(good),item,right:t=>t.p===good,wrong:nope,show:()=>R.querySelector(`[data-p="${good}"]`)});check(my);t.b.classList.add('yes');await praise('its-'+word(good));await wait(500);check(my);R.remove()}
/* 没有题，戳哪儿哪儿动，说出那是什么。一阵子没动手就往下走 */
async function freely(my,ms){const own=paintOf(PAGE),els=Object.values(infoOf(PAGE).els),spots=els.length?els.map(e=>e.r[0]):Object.keys(own).filter(i=>kin(own[i])&&P.actor.contains(P.r[i]));let last=performance.now();const till=last+ms/SPEED;
  onTap=t=>{last=performance.now();if(t.i==null)return;const o=elOf(t.i);if(o){react(o[1].r,o[1].act);say('that-'+o[0]).catch(()=>{})}else{react([t.i],'bounce');hop();const h=kin(own[t.i]);h&&say('is-'+h.id).catch(()=>{})}};
  aim=()=>spots.length&&performance.now()-last>2200/SPEED?P.r[spots[Math.floor(T/1.6)%spots.length]]:null;while(performance.now()<till&&performance.now()-last<6000/SPEED){await wait(150);check(my)}onTap=aim=null;while(talking){await wait(80);check(my)}}
async function doFree(my){stage(PAGE,true);await freely(my,15000);check(my)}

/* ---------- 一套题：这次问哪四个，每个几选一 ----------
   有两个以上学过、今天还没答对的，就先复习；不然来一个新的：先只有它自己（教），再二选一，插一个学过的，最后三选一 */
function plan(){
  const t=today(),seen=w=>CAST.words[w],left=FIRST.filter(w=>!knows(w)),due=left.filter(w=>seen(w)&&!CAST.words[w].ok.includes(t)),brandNew=left.filter(w=>!seen(w)),met=mix(FIRST.filter(seen)).sort((a,b)=>knows(a)-knows(b));
  let q;if(brandNew.length&&due.length<2){const a=brandNew[0],b=due[0]||met[0],c=b||brandNew[1];q=[[a,1],[a,2],[c,b?3:1],[a,3]]}
  else{const p=[...new Set([...mix(due),...met])];q=[0,1,2,3].map(i=>[p[i%p.length],3])}
  return withOpts(q)}
const withOpts=(q,pool=FIRST)=>{let was=-1;return q.map(([w,n])=>{let o,i=0;do{o=mix([w,...mix(pool.filter(x=>x!==w)).slice(0,n-1)])}while(n===3&&o.indexOf(w)===was&&i++<9);was=n===3?o.indexOf(w):-1;return{w,n,opts:o}})};
/* 没嘴的不喂 */
const EATS=/^(cat|bear|fish|butterfly|car|rocket|boat|superhero|robot|monster|spaceship|dinosaur|animal|bird|astronaut|caterpillar|snail|octopus|crab|turtle|whale|seahorse|mermaid|princess|unicorn|fairy|dragon|frog|jellyfish)$/;
/* 嘴在画上的哪儿：从左到右、从上到下各占几成。没写的当作在中间 */
const MOUTH={fish:[.06,.55],trex:[.2,.34]};
/* 这次玩哪个：能玩的里面，最久没玩的 */
const suits=id=>[...(EATS.test(WORD[id])?['feed']:[]),'hide','toy'],pickScene=id=>{const n=CAST.plays||{},all=suits(id);return all.reduce((a,b)=>(n[b]||0)<(n[a]||0)?b:a)};
const played=k=>{CAST.plays=CAST.plays||{};CAST.plays[k]=1+Math.max(0,...Object.values(CAST.plays));save()};
const KITS=makeScenes({v,P:()=>P,T:()=>T,puff,hop,later,tap:t=>onTap&&onTap(t),busy:()=>!onTap||!scene||scene.locked(),
  place(x,foot,w,h){const b=P.b,k=Math.min(w/(b.right-b.left),h/(b.bottom-b.top),1.25);P.kTo=k;P.tx=x-b.x;P.ty=P.id==='fish'?foot-(b.bottom-b.y)*k-b.y:foot-b.bottom;const [mx,my]=MOUTH[P.id]||[.5,.55];return[x+(mx-.5)*(b.right-b.left)*k,foot-(1-my)*(b.bottom-b.top)*k]},
  jump(x,foot,w,h){this.place(x,foot,w,h);P.k=P.kTo;P.ax=P.tx;P.ay=P.ty},fade:o=>P.opTo=o,front:()=>v.append(P.g.ownerSVGElement),
  where(){const b=P.b;return{...(({left,top,width,height})=>({left,top,width,height}))(P.actor.getBoundingClientRect()),x:b.x+(P.ax||0),w:(b.right-b.left)*(P.k||1)}},
  mark([x,y]){const m=v.getScreenCTM();spot=[x*m.a+m.e,y*m.d+m.f]},
  pic(parent,id,s,dx=0,dy=0){const svg=add(parent,'svg',{x:dx-s/2,y:dy-s/2,width:s,height:s});bare(svg,id);svg.querySelectorAll('*').forEach(e=>e.style.pointerEvents='none');return svg}});
async function doScene(my,name,qs,count){
  stage(PAGE,true);const first=!(CAST.plays&&CAST.plays[name]),voice=who(WORD[PAGE]),line=k=>`${name}-${k}-${voice}`;played(name);
  /* 背景换成场景的，只留主角 */
  if(P.actor!==P.g)[...P.g.children].forEach(c=>c!==P.actor&&(c.style.display='none'));
  const C=scene=KITS[name]();window.SCENE=name;C.begin();await wait(500);check(my);hop();if(LINES[line('hello')])await speak(line('hello'),true);check(my);
  const list=qs||plan();if(count)cells(list.length);
  try{for(const [i,q] of list.entries()){
    const toks=C.deal(q.opts.map(tokOf)),good=toks.find(t=>t.w===q.w);good.target=true;await wait(C.dealt?C.dealt+(i?450:0):650);check(my);
    const own=LINES[line(q.w)],asked=own?line(q.w):isHue(q.w)?(name==='bubbles'?'pop-':'where-')+q.w:'find-'+q.w;
    const got=await ask(my,asked,{word:q.w,sure:q.n>2,item:itemFor(q.w),lead:q.n<2||first&&!i,mouth:!!own,skip:t=>!t.tok,right:t=>t.tok.w===q.w,wrong:t=>{C.wrong(t.tok);return(isHue(t.tok.w)?'is-':'its-')+t.tok.w},hint:()=>good.show=true,show:Object.assign(()=>good.g,{to:C.to})});
    check(my);good.show=false;if(count)cells(list.length,i+1);await C.right(got.tok);check(my);await praise((isHue(q.w)?'c-':'w-')+q.w);check(my);if(ASKS[name]?.here&&i<1)await speak(line('here'),true);check(my)}
  await C.end();check(my);SFX.party();mood='dance';if(LINES[line('end')])await speak(line('end'),true);else await wait(1200);check(my)}finally{mood='';scene=null;if(count)$('cells').innerHTML=''}}
async function doGame(my){const k=pickScene(PAGE);if(k!=='toy')return doScene(my,k);played('toy');await doToy(my)}

async function doTouch(my){
  /* 玩她自己涂的：问什么由 choose 定。刚开始只问四种颜色，问完随便点，点到什么念什么 */
  stage(PAGE,true);const I=infoOf(PAGE),own=paintOf(PAGE),els=I.els,hues=used(PAGE).sort((a,b)=>(FIRST.indexOf(a.id)+1||9)-(FIRST.indexOf(b.id)+1||9)),first=hues.filter(h=>FIRST.includes(h.id)),open=firstDone();
  /* 颜色单元过了以后，加上认东西：这个单元的四样，加上这张画自己 */
  const nouns=open?[...new Set([...UNITS[unit()].pages,PAGE])].map(id=>({w:word(id),id})):[];
  const list=(open||!first.length?hues:first).map(h=>({w:h.id,h})).concat(open||!hues.length?Object.keys(els).map(e=>({w:e,e})):[]).concat(nouns.filter(q=>!infoOf(PAGE).els[q.w]));
  /* 当前单元的词至少问一个 */
  const qs=choose(list,3),now=list.filter(q=>UNITS[unit()].words.includes(q.w)&&!knows(q.w));if(now.length&&!qs.some(q=>now.includes(q)))qs.splice(qs.length>2?2:qs.length,1,mix(now)[0]);
  for(const q of qs){
    if(q.id){await card(my,q.id,nouns);check(my);continue}
    const hits=q.h?Object.keys(own).map(Number).filter(i=>kin(own[i])===q.h):els[q.e].r,item=itemOf(q),wiggle=()=>{acts=[];hits.forEach(i=>act([i],'bounce'))};
    /* 新词先教：别的都变淡，只亮着要学的，念两遍 */
    if(isNew(q.w)){cue(item);P.r.forEach((g,i)=>hits.includes(i)||g.setAttribute('opacity',.18));try{for(let i=0;i<2;i++){q.h?wiggle():act(hits,els[q.e].act);await say(q.h?'is-'+q.h.id:'that-'+q.e);check(my)}}finally{P.r.forEach(g=>g.removeAttribute('opacity'))}cue(null);await wait(250);check(my)}
    if(q.e){const e=els[q.e];await ask(my,'touch-'+q.e,{word:q.w,item,right:t=>e.r.includes(t.i),wrong:t=>{const o=elOf(t.i);act(o?o[1].r:[t.i],'no');return o&&'that-'+o[0]},show:()=>P.r[e.r[0]]});check(my);hop();await wait(350);react(e.r,e.act);await praise('that-'+q.e)}
    else{await ask(my,'where-'+q.h.id,{word:q.w,item,right:t=>kin(own[t.i])===q.h,wrong:t=>{const h=t.i!=null&&kin(own[t.i]);t.i!=null&&act([t.i],'no');return h&&'is-'+h.id},show:()=>P.r[hits[0]]});check(my);wiggle();puff(box(hits).x,box(hits).y,16,[q.h.hex,'#fff'],340);await praise('is-'+q.h.id)}
    check(my);await wait(350);check(my)}
  if(Object.keys(els).length)await freely(my,14000);
  hop();await say('wow');check(my)}
async function doToy(my){
  stage(PAGE,true);const own=used(PAGE),toy=infoOf(PAGE).toy;
  if(toy==='bubbles'){/* 鱼吐出来的泡泡，颜色就是她用过的；最后一把乱戳 */
    P.back.style.display='none';P.kTo=.5;
    const pool=own.length>=3?mix(own).sort((a,b)=>FIRST.includes(b.id)-FIRST.includes(a.id)).slice(0,4):[...own,...HUES.filter(h=>!own.includes(h)&&!(h.id in KIN)).slice(0,3)].slice(0,4);
    for(let n=0;n<3;n++){const set=mix(pool).slice(0,Math.min(pool.length,2+n)),good=set[0];hop();mix(set).forEach((h,i)=>bubble(h.hex,...[[130,130],[670,130],[130,440],[670,440]][i]));tone(300,.5,900,.08);await wait(1100);check(my);
      if(isNew(good.id)){const q=bubbles.find(q=>q.hex===good.hex);q.show=true;await say('is-'+good.id);check(my);q.show=false}
      const t=await ask(my,'pop-'+good.id,{word:good.id,item:itemOf({h:good}),right:t=>t.bubble&&t.bubble.hex===good.hex,wrong:t=>{if(t.bubble){t.bubble.no=.8;return'is-'+hueOf(t.bubble.hex).id}},show:()=>bubbles.find(q=>q.hex===good.hex)?.g});check(my);pop(t.bubble);await praise();check(my);[...bubbles].forEach((q,i)=>later(i*110,()=>pop(q)));await wait(900);check(my)}
    for(let i=0;i<12;i++)bubble(mix(pool)[0].hex,rnd(80,720),rnd(70,520));const end=performance.now()+7000/SPEED;onTap=t=>t.bubble?pop(t.bubble):hop();while(bubbles.length&&performance.now()<end){await wait(120);check(my)}onTap=null;[...bubbles].forEach(pop)}
  else if(toy==='count'){/* 数一数：点一个数一个，点哪个都行 */
    say('count').catch(()=>{});const items=[...P.items],done=new Set();let n=0;aim=()=>{const i=items.findIndex((_,k)=>!done.has(k));return i<0?null:P.r[items[i][0]]};
    while(n<items.length){const k=await new Promise((ok,no)=>{const t=setTimeout(()=>ok(items.findIndex((_,i)=>!done.has(i))),9000/SPEED);S.kill=()=>{clearTimeout(t);no('stop')};onTap=q=>{const i=items.findIndex((l,i)=>l.includes(q.i)&&!done.has(i));if(i>=0){clearTimeout(t);ok(i)}else react([q.i],'bounce')}});onTap=null;check(my);done.add(k);n++;react(items[k],'bounce');tone(380+n*55,.2,500+n*70,.12);puff(box(items[k]).x,box(items[k]).y,8,['#ffd45e','#fff'],240);await say('n-'+n);check(my)}
    aim=null;items.forEach((l,i)=>later(i*130,()=>act(l,'bounce')));SFX.party();earn(itemOf({n}));await wait(1400);check(my)}
  else if(toy==='stripes'){/* The Rainbow：一道一道亮起来，念她自己涂的颜色 */
    const own=paintOf(PAGE);await say('rb-many');check(my);let last='';for(const i of[1,2,3,4,5]){const h=hueOf(own[i]);act([i],'bounce');tone(330+i*80,.5,360+i*90,.14,'triangle');if(h&&h.id!=='white'&&h.id!==last){last=h.id;await say('see-'+h.id);check(my);spot=null;kin(own[i])&&GOTS.length<5&&earn(itemOf({h}))}else await wait(500);check(my)}
    await say('rb-end');check(my);const end=performance.now()+12000/SPEED;let at=performance.now();onTap=t=>{at=performance.now();react([t.i],'bounce');const h=kin(own[t.i]);h&&say('is-'+h.id).catch(()=>{})};while(performance.now()<end&&performance.now()-at<4500/SPEED){await wait(150);check(my)}onTap=null;while(talking){await wait(80);check(my)}}
  else if(toy==='grow'){/* 点她涂的云就下雨，点太阳就出太阳，花越长越大 */
    growTo=.6;grow=.6;await wait(500);for(const [k,e] of [['rain','cloud'],['shine','sun'],['rain','cloud'],['shine','sun']]){const q=INFO.flower.els[e];await ask(my,'do-'+k,{word:k,lead:fresh(k),item:{...itemOf({e}),w:k,text:k,zh:k==='rain'?'下雨':'出太阳',say:'do-'+k},right:t=>q.r.includes(t.i),wrong:t=>{t.i!=null&&act([t.i],'no')},show:()=>P.r[q.r[0]]});check(my);react(q.r,q.act);growTo+=.1;await praise();await wait(900);check(my)}}
  else{const list=toy?[...new Set(toy)]:pickMoves(PAGE),seq=toy||[...mix(list),list[0]];if(PAGE==='car')P.dash.setAttribute('opacity',.35);
    const fx=(k,len)=>P.fx={k,t:0,len},run=k=>{mood='';P.kTo=1;P.fx=null;if(P.swim!=null){P.swim=null;P.x=0}const b=P.b;
      if(k==='go'){speed=420;SOUND.spin()}else if(k==='stop'){speed=0;tone(900,.35,300,.1,'sawtooth')}else if(k==='beep'){[0,.22].forEach(w=>tone(440,.16,440,.2,'square',w));hop()}else if(k==='jump'){hop();SFX.plop();later(800,()=>{hop();SFX.plop()})}else if(k==='sleep'){mood='sleep';SFX.night()}else if(k==='dance'){mood='dance';SFX.party()}
      else if(k==='swim'||k==='run'){P.swim=0;k==='run'?(fx('run',2.6),[0,.25,.5,.75,1,1.25].forEach(w=>tone(260,.07,180,.12,'triangle',w))):[0,.35,.7].forEach(w=>tone(300+w*300,.3,900,.06,'sine',w))}
      else if(k==='fly'){fx('fly',2.8);tone(320,1.2,1100,.1)}else if(k==='spin'){fx('spin',1.8);SOUND.spin()}else if(k==='hide'){fx('hide',3);tone(700,.5,200,.12);later(2300,()=>SFX.giggle())}else if(k==='big'){P.kTo=1.35;tone(260,.7,780,.14,'triangle')}else if(k==='small'){P.kTo=.4;tone(780,.7,260,.12)}
      else if(k==='roar'){fx('roar',1.3);SFX.roar()}else if(k==='glow'){fx('glow',2.2);SFX.shine();puff(b.x,b.y,26,['#ffd45e','#fff3b0','#ffb800'],420)}
      else if(k==='eat')[.76,.52,.28].forEach((z,i)=>later(i*650,()=>{P.kTo=z;SFX.munch();puff(b.x,b.y,9,[...used(PAGE).map(h=>h.hex),'#ffe2b0'],220);if(i===2)later(1000,()=>{P.kTo=1;SFX.shine()})}))};
    let hit;const btn=k=>$('tools').querySelector(`[data-d=${k}]`);tools(list,k=>hit&&hit(k));
    /* 词还不够多时不考，她按哪个就念哪个、做哪个，当遥控器玩；没按过的小手会指一指 */
    if(!firstDone()||Object.keys(CAST.words).filter(knows).length<6){const till=performance.now()+26000/SPEED,tried=new Set();let at=performance.now(),n=0;say('do-'+list[0]).catch(()=>{});aim=()=>{const k=list.find(k=>!tried.has(k));return k&&(!n||performance.now()-at>2600/SPEED)?btn(k):null};hit=d=>{at=performance.now();n++;tried.add(d);run(d);earn(itemOf({d}));say('do-'+d).catch(()=>{})};onTap=t=>t.i!=null&&(hop(),SFX.giggle());while(performance.now()<till&&n<8&&performance.now()-at<7500/SPEED){await wait(150);check(my)}hit=onTap=aim=null;while(talking){await wait(80);check(my)}await wait(1400);check(my)}
    else for(const k of seq){const lead=fresh(k),p=ask(my,'do-'+k,{word:k,lead,item:{...itemOf({d:k}),d:k},right:t=>t.d===k,wrong:t=>{if(t.d){const b=btn(t.d);b.classList.remove('no');void b.offsetWidth;b.classList.add('no','out')}},show:()=>btn(k)});hit=d=>onTap&&onTap({d});dock('tools');await p;hit=null;check(my);$('tools').querySelectorAll('.out').forEach(b=>b.classList.remove('out'));run(k);await praise();await wait(1900);check(my)}
    P.kTo=1;P.fx=null;mood='';speed=0;dock('text')}
  mood='dance';SFX.party();await say('wow');await wait(700);check(my);mood=''}
async function doParty(my){
  /* 大家都来：把她涂过的画里的主角请到一起，听名字、听颜色找 */
  await coming;check(my);const ids=SHOW.filter(id=>Object.keys(paintOf(id)).length);if(ids.length<3)return;P=null;v.innerHTML='';bubbles=[];drops=[];acts=[];onTap=aim=null;$('reader')?.remove();desk('');dock('text');$('palette').style.visibility='hidden';mark();
  add(v,'rect',{width:800,height:600,fill:'#e4f5ff'});add(v,'path',{d:'M-20 400Q200 350 420 392T820 380V620H-20Z',fill:'#cfeeb9'});
  const AT={rainbow:[330,330,.72],flower:[110,545,.55],car:[370,560,.52],cat:[665,560,.56],fish:[650,170,.4]};
  guests=SHOW.filter(id=>ids.includes(id)).sort((a,b)=>(b==='rainbow')-(a==='rainbow')).map((id,n)=>{const [x,y,k]=AT[id],g=add(v,'g',{style:'cursor:pointer'});if(id==='fish')add(g,'circle',{cx:0,cy:0,r:118,fill:'#ffffff99',stroke:'#8fd0f0','stroke-width':4});const h=add(g,'g'),tmp=draw(h,id,false,true);[...tmp.g.children].forEach(c=>c!==tmp.actor&&c.remove());const b=tmp.actor.getBBox(),a={id,g,x,y,k,n,cx:b.x+b.width/2,cy:id==='fish'?b.y+b.height/2:b.y+b.height,hop:n*-.2};h.setAttribute('transform',`scale(${k}) translate(${f(-a.cx)} ${f(-a.cy)})`);g.addEventListener('pointerdown',e=>{e.stopPropagation();if(onTap)onTap({who:a});else a.hop=0});return a});
  SFX.party();await say('party');check(my);const main=id=>{const m=(INFO[id].main||[]).map(i=>kin(paintOf(id)[i]));return m.length&&m.every(h=>h&&h===m[0])?m[0]:null},heads=ids.map(id=>({id,h:main(id)})).filter(q=>q.h),solo=heads.filter(q=>heads.filter(o=>o.h===q.h).length===1&&!ids.includes('rainbow')&&!ids.includes('flower')),qs=choose(ids.map(id=>({w:word(id),id})),3).concat(solo.slice(0,1).map(q=>({w:q.h.id,id:q.id,h:q.h})));
  for(const q of qs){const good=guests.find(a=>a.id===q.id);await ask(my,q.h?'where-'+q.h.id:'find-'+q.w,{word:q.w,item:itemOf(q.h?{h:q.h}:{w:q.w,id:q.id}),right:t=>t.who===good,wrong:t=>{if(t.who){t.who.no=.8;return'its-'+word(t.who.id)}},show:()=>good.g});check(my);good.hop=0;SFX.shine();puff(good.x,good.y-60,16,['#ffd45e','#fff','#ff8fa3'],380);await praise('hello-'+word(q.id));check(my)}
  guests.forEach((a,i)=>later(i*160,()=>a.hop=0));SFX.party();await say('wow');await wait(600);check(my);guests=[]}
async function doBook(my){
  /* 她的画原样放进书里，句子按她涂的颜色来 */
  stage(PAGE,true);P.alive=false;const own=paintOf(PAGE),n={},main=infoOf(PAGE).main;for(const i of main||[]){const h=own[i]||'#ffffff';n[h]=(n[h]||0)+1}const top=Object.entries(n).sort((a,b)=>b[1]-a[1])[0],h=top&&hueOf(top[0]),id=main&&h&&h.id!=='white'?`its-${PAGE}-${h.id}`:'its-'+word(PAGE);
  const R=document.createElement('div');R.id='reader';const c=document.createElement('div');c.className='leaf';draw(add(c,'svg',{viewBox:'0 0 800 600'}),PAGE);const p=document.createElement('p');LINES[id][2].split(' ').forEach(w=>{const b=document.createElement('b');b.textContent=w;p.append(b,' ')});c.append(p);R.append(c);$('paper').append(R);SFX.page();await wait(600);check(my);
  for(let k=0;k<2;k++){[...p.children].forEach(b=>b.classList.remove('on'));[...p.children].forEach((b,i)=>later(120+i*330,()=>b.classList.add('on')));await say(id);await wait(900);check(my)}
  await new Promise((ok,no)=>{const t=setTimeout(ok,3000/SPEED);S.kill=()=>{clearTimeout(t);no('stop')};R.onclick=ok});R.remove()}
async function doKnock(my){
  /* 以前涂的画来敲门，听是谁。先挑还没听稳的 */
  P=null;v.innerHTML='';guests=[];$('reader')?.remove();$('fin').classList.remove('on');desk('');dock('text');$('palette').style.visibility='hidden';mark();if(!window.ARTS)SHOW.forEach(preset);
  const seen=new Set(),pool=mix(window.ARTS?Object.keys(ART):SHOW).filter(id=>!seen.has(WORD[id])&&seen.add(WORD[id])),order=[...pool].sort((a,b)=>dueness(word(b))-dueness(word(a)));if(pool.length<2)return;
  for(let r=0;r<Math.min(2,pool.length);r++){const good=order[r],set=[good,...mix(pool.filter(x=>x!==good)).slice(0,Math.min(1+r,pool.length-1))],id='me-'+word(good);SFX.knock();await wait(400);check(my);SFX.knock();await wait(300);check(my);
    const R=document.createElement('div');R.id='reader';R.className='pick knock';mix(set).forEach(k=>{const b=document.createElement('button');b.dataset.p=k;b.ariaLabel=WORD[k];draw(add(b,'svg',{viewBox:'0 0 800 600'}),k);b.onclick=()=>onTap&&onTap({p:k,b});R.append(b)});$('paper').append(R);
    const t=await ask(my,id,{word:word(good),item:itemOf({w:word(good),id:good}),right:t=>t.p===good,wrong:nope,show:()=>R.querySelector(`[data-p="${good}"]`),bored:window.ARTS&&leave});check(my);t.b.classList.add('yes');await praise('hello-'+word(good));await wait(900);check(my);R.remove()}
  await say('bye')}

/* 今天的词：刚才收的词卡一张张放出来，念一遍；放完留在那儿，点哪张念哪张 */
async function doToday(my){
  if(!GOTS.length&&!window.ARTS&&L){earn(L.item);await wait(900)}/* 试玩时直接跳到这一步 */
  if(!GOTS.length)return;onTap=aim=null;cue(null);$('reader')?.remove();desk("Today's words!");dock('text');$('text').textContent='';mark();if(P)P.alive=false;save();
  const R=document.createElement('div');R.id='reader';R.className='today'+(GOTS.length<3?' few':'');$('paper').append(R);
  const all=GOTS.map(g=>{const b=document.createElement('button'),t=document.createElement('span');b.ariaLabel=g.text;R.append(b);g.make(b);t.textContent=g.text;b.append(t);if(CAST.said&&CAST.said[g.w]===today())b.classList.add('spoke');return b}),read=async(g,b)=>{all.forEach(q=>q.classList.toggle('say',q===b));await say(g.say)};
  SFX.page();await voice('zh:today',LINES.today[1],'zh','narr',()=>{});check(my);
  for(let i=0;i<all.length;i++){all[i].classList.add('in');tone(420+i*90,.16,620+i*110,.12);await wait(250);check(my);await read(GOTS[i],all[i]);check(my)}
  all.forEach((b,i)=>{b.classList.remove('say');b.onclick=()=>{read(GOTS[i],b).then(()=>b.classList.remove('say')).catch(()=>{})}});await say('bye');check(my)}

/* ---------- 一堂小课：涂、认、玩、练、说 ----------
   照洪恩识字一个字一课的路子：先亮出今天学什么，玩一个有理由的小游戏，再认、再练、再开口说。
   颜色单元学一个颜色（挑她这张画里用了、还没听懂的），后面的单元学这张画的名字 */
let L=null;const LESSON=['paint','meet','play','drill','speak'];
/* 这个词是颜色还是东西；东西用哪张画来表示：她这张是就用她的，不然用单元里那张 */
const isHue=w=>HUES.some(h=>h.id===w);
const pageOf=w=>{if(window.PAGE&&WORD[PAGE]&&key(WORD[PAGE])===w)return PAGE;for(const u of UNITS){const i=u.words.indexOf(w);if(i>=0&&WORD[u.pages[i]]&&key(WORD[u.pages[i]])===w)return u.pages[i]}return Object.keys(WORD).find(id=>key(WORD[id])===w&&PAGES[id])};
const tokOf=w=>isHue(w)?{w,hex:HUES.find(h=>h.id===w).hex}:{w,id:pageOf(w)},itemFor=w=>isHue(w)?itemOf({h:HUES.find(h=>h.id===w)}):itemOf({w,id:pageOf(w)});
/* 复习的间隔：答对 0、1 次的隔天，2 次隔 3 天，3 次隔一周，再往后隔两周。超过得越多越先复习 */
const GAPS=[1,1,3,7,14],dueness=w=>{const q=CAST.words[w];return q?today()-q.last-GAPS[Math.min(q.ok.length,4)]:-99};
const reviewFor=w=>Object.keys(CAST.words).filter(x=>x!==w&&!(x in DO)&&isHue(x)===isHue(w)&&(isHue(x)||pageOf(x))).sort((a,b)=>dueness(b)-dueness(a))[0];
/* 选项从哪些词里挑：颜色就是四个颜色；东西是这个单元的四个，加上以前学过的东西 */
const poolFor=w=>isHue(w)?FIRST:[...new Set([...UNITS[unit()].words,...Object.keys(CAST.words).filter(x=>!isHue(x)&&!(x in DO))])].filter(x=>pageOf(x));
/* 一课学一个词：当前单元里还没学会的。她这张画对得上（用了这个颜色、画的就是它）就先学它，对不上就按顺序，她的画来当演员 */
function lessonOf(id){
  const u=UNITS[unit()],left=u.words.filter(w=>!knows(w)),fits=w=>isHue(w)?used(id).some(h=>h.id===w):!!WORD[id]&&key(WORD[id])===w,w=left.find(fits)||left[0]||u.words.find(fits)||u.words[0];
  if(isHue(w)){const h=HUES.find(q=>q.id===w);
    /* 主角整个是这个颜色，就说 It's a red cat!，不然说 This is red! */
    const n={};for(const i of infoOf(id).main||[]){const c=kin(paintOf(id)[i]);if(c)n[c.id]=(n[c.id]||0)+1}const top=Object.entries(n).sort((a,b)=>b[1]-a[1])[0],line=`its-${id}-${w}`;
    return{page:id,w,h,kind:'hue',text:h.en,say:'c-'+w,sentence:top&&top[0]===w&&LINES[line]?line:'is-'+w,item:itemOf({h})}}
  const t=pageOf(w);return{page:id,w,kind:'noun',thing:t,mine:t===id,text:w.replace('-',' '),say:'w-'+w,sentence:'its-'+w,item:itemOf({w,id:t})}}
const need=()=>{if(!L||L.page!==PAGE)L=lessonOf(PAGE);return L};
/* 玩：先二选一，后三选一。练：四轮三选一，第二轮是该复习的旧词 */
const lessonPlan=(w,kind)=>{const pool=poolFor(w),other=reviewFor(w)||mix(pool.filter(x=>x!==w))[0];return withOpts(kind==='play'?[[w,isNew(w)?1:2],[w,2],[w,3],[w,3]]:[[w,3],[other,3],[w,3],[w,3]],pool)};
/* 玩和练各用一个场景，挑最久没玩过的，所以每堂课、每天都不一样。喂它吃只给颜色、只给有嘴的画 */
const SCENE_OK={feed:w=>isHue(w)&&EATS.test(WORD[PAGE]),hide:()=>true,bubbles:()=>true,river:()=>true};
const freshest=(w,not)=>{const n=CAST.plays||{};return Object.keys(SCENE_OK).filter(k=>k!==not&&SCENE_OK[k](w)).sort((a,b)=>(n[a]||0)-(n[b]||0)||Math.random()-.5)[0]};
const sheet=cls=>{$('reader')?.remove();const R=document.createElement('div');R.id='reader';R.className=cls;$('paper').append(R);return R},el=(p,tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;p.append(e);return e};
/* 顶上五个图标：走到哪一步，亮哪个；做过的打勾 */
const strip=()=>{const i=LESSON.indexOf(window.STEP),on=i>=0||window.STEP==='today';document.body.classList.toggle('lesson',on);document.querySelectorAll('#steps [data-k]').forEach((b,n)=>{b.classList.toggle('on',n===i);b.classList.toggle('done',window.STEP==='today'||i>n)})};
const cells=(n,done=0)=>{const c=$('cells');c.innerHTML='';for(let i=0;i<n;i++)el(c,'i',i<done?'got':'')};
const waitTaps=(my,R,ms)=>new Promise((ok,no)=>{let t;const idle=()=>{clearTimeout(t);t=setTimeout(ok,ms/SPEED)};S.kill=()=>{clearTimeout(t);no('stop')};R.addEventListener('pointerdown',idle,true);idle()});

async function doMeet(my){
  need();stage(PAGE,true);const b=P.b;SFX.shine();puff(b.x,b.y,22,[...used(PAGE).map(h=>h.hex),'#ffd45e'],420);hop();await wait(800);check(my);await speak('hello-'+word(PAGE),true);check(my);
  /* 1. 今天学这个：一张大卡片，念两遍 */
  let R=sheet('meet');const big=el(R,'button','big say');L.item.make(big);el(big,'span').textContent=L.text;SFX.page();await wait(500);check(my);
  for(let i=0;i<2;i++){await say(L.say);check(my);await wait(250);check(my)}R.remove();
  /* 2. 在她的画里：别的变淡，只亮着这个颜色的地方 */
  const own=paintOf(PAGE),hits=L.h?Object.keys(own).map(Number).filter(i=>kin(own[i])===L.h&&P.r[i]):[];
  if(hits.length){P.r.forEach((g,i)=>g&&!hits.includes(i)&&g.setAttribute('opacity',.18));try{for(let i=0;i<2;i++){acts=[];hits.forEach(i=>act([i],'bounce'));await say('is-'+L.w);check(my)}}finally{P.r.forEach(g=>g&&g.removeAttribute('opacity'))}}
  else{hop();await say(L.sentence);check(my)}/* 东西的课：它自己就是，或者它来介绍这一位 */
  /* 3. 东西、词、句子，一层层出来，点哪个念哪个 */
  R=sheet('meet layers');const thing=el(R,'button','thing'),wd=el(R,'button','word'),sn=el(R,'button','line');L.item.make(thing);wd.textContent=L.text;if(L.h)wd.style.color=L.h.hex==='#ffd60a'?'#e0a800':L.h.hex;sn.textContent=LINES[L.sentence][2];
  const parts=[[thing,L.say],[wd,L.say],[sn,L.sentence]];
  for(const [e,id] of parts){e.classList.add('in','say');tone(520,.12,780,.1);await say(id);e.classList.remove('say');check(my)}
  parts.forEach(([e,id])=>e.onclick=()=>{parts.forEach(([q])=>q.classList.toggle('say',q===e));tone(620,.08,900,.08);say(id).then(()=>e.classList.remove('say')).catch(()=>{})});
  aim=()=>performance.now()%5000<2600?thing:null;await waitTaps(my,R,5500);aim=null;check(my);while(talking){await wait(80);check(my)}R.remove();
  /* 4. 儿歌：拍着手念三遍，再说一句。它跟着节奏跳 */
  mood='dance';try{for(let i=0;i<3;i++){[0,.18].forEach(w=>tone(1600,.05,900,.12,'square',w));hop();await say(L.say);check(my)}SFX.giggle();await say(L.sentence);check(my)}finally{mood=''}}

async function doPlay(my){need();L.play=freshest(L.w);await doScene(my,L.play,lessonPlan(L.w,'play'))}
/* 练：换一个场景，顶上格子显示还剩几轮 */
async function doDrill(my){need();await doScene(my,freshest(L.w,L.play),lessonPlan(L.w,'drill'),true)}

/* ---------- 说：要听懂才算。只在本机识别，录音放完就扔 ---------- */
const mic={on:false,v:0,node:null,stream:null};
const hearOff=()=>{mic.on=false;mic.nv=0;mic.node=null;mic.stream&&mic.stream.getTracks().forEach(t=>t.stop());mic.stream=null;$('mic').classList.remove('live');$('fake').classList.remove('on')};
/* 小孩发音不准，识别器常写错一个字母：四个字母以上的词，差一个字母也算（yello、bloo、grean） */
const off1=(a,b)=>{if(Math.abs(a.length-b.length)>1)return false;let i=0;while(i<a.length&&a[i]===b[i])i++;return a.slice(i+1)===b.slice(i+1)||a.slice(i+1)===b.slice(i)||a.slice(i)===b.slice(i+1)};
const heardIt=(w,alts)=>{const words=[w.replace('-',' '),w.replace('-',' ')+'s',...(SOUNDS_LIKE[w]||[])];return alts.some(a=>{const t=a.toLowerCase().replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim(),s=' '+t+' ';return words.some(x=>s.includes(' '+x+' ')||!x.includes(' ')&&x.length>=4&&t.split(' ').some(y=>off1(x,y)))})};
/* 这台电脑能不能在本机听英语：available 能；downloadable 要先下载一次；别的都不行。不用联网识别 */
async function hearing(){if(APP)return window.HEAR==='available'?'available':null;const R=window.SpeechRecognition;if(!R||!R.available)return null;try{return await R.available({langs:['en-US'],processLocally:true})}catch(e){return null}}
/* 听一次：按下话筒开始，说完或者 6 秒停。返回听到的几种可能，和她说的那段声音 */
async function listen(my,real){
  if(APP)return hearNative(my);
  /* 先进入“在听”，麦克风慢慢开：第一次要等家长在系统弹窗里允许，录不到她的声音也照样往下走 */
  mic.on=true;$('mic').classList.add('live');tone(660,.08,990,.08);let rec=null,chunks=[],closed=false;
  const opening=navigator.mediaDevices?.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}}).then(stream=>{if(closed||!mic.on){stream.getTracks().forEach(t=>t.stop());return}
    mic.stream=stream;if(audio){const an=audio.createAnalyser();an.fftSize=512;audio.createMediaStreamSource(stream).connect(an);mic.node=an}try{rec=new MediaRecorder(stream);rec.ondataavailable=e=>chunks.push(e.data);rec.start()}catch(e){rec=null}}).catch(()=>{});
  const alts=await new Promise((ok,no)=>{let got=[],r=null;const done=()=>{clearTimeout(t);ok(got)},t=setTimeout(()=>{if(r)try{r.stop()}catch(e){done()}else done()},(real?6000:20000)/SPEED);
    S.kill=()=>{clearTimeout(t);closed=true;if(r)try{r.abort()}catch(e){}hearOff();no('stop')};
    if(real){r=new SpeechRecognition();r.lang='en-US';r.processLocally=true;r.maxAlternatives=5;r.interimResults=false;
      try{if(window.SpeechRecognitionPhrase)r.phrases=[new SpeechRecognitionPhrase(L.text,5)]}catch(e){}/* 告诉它这次要听哪个词 */
      r.onresult=e=>{for(const res of e.results)for(const a of res)got.push(a.transcript)};r.onerror=()=>{};r.onend=done;try{r.start()}catch(e){done()}}
    else{/* 试玩：电脑听不了，由家长按 */$('fake').classList.add('on');$('heard').onclick=()=>{got=[L.text];done()};$('missed').onclick=()=>{got=['mm'];done()}}});
  closed=true;let clip=null;if(rec&&rec.state==='recording'){await new Promise(r=>{rec.onstop=r;try{rec.stop()}catch(e){r()};setTimeout(r,1500)});try{clip=await audio.decodeAudioData(await new Blob(chunks).arrayBuffer())}catch(e){}}
  hearOff();void opening;return{alts,clip}}
/* iPad 里：App 用本机识别听，听完把几种可能交回来；录音留在 App 里，要放时再叫它 */
window.level=x=>{mic.nv=x};let hearNo=0;
/* 每次听都带个号，App 回话也带着：上一次迟到的回话不会被当成这一次的。off 是家长没允许用麦克风 */
async function hearNative(my){mic.on=true;mic.nv=0;$('mic').classList.add('live');tone(660,.08,990,.08);const n=++hearNo;
  const got=await new Promise((ok,no)=>{let t=setTimeout(()=>ok({alts:[]}),60000);/* 第一次要等家长在系统弹窗里点允许，先等久一点；真开始听了再按 12 秒算 */
    window.listening=k=>{if(k!==n)return;clearTimeout(t);t=setTimeout(()=>ok({alts:[]}),12000)};
    window.heard=(a,k,why)=>{if(k!==undefined&&k!==n)return;/* 旧版 App 回话不带号 */clearTimeout(t);ok({alts:Array.isArray(a)?a:[],why})};
    S.kill=()=>{clearTimeout(t);APP.postMessage({hush:true});hearOff();no('stop')};APP.postMessage({listen:L.text,no:n})});
  hearOff();if(audio&&!resting&&audio.state!=='running')audio.resume();/* 录完音换回平时的声音设置，网页的声音接着响 */
  check(my);return{alts:got.alts,clip:'app',off:got.why==='off'}}
/* 用尖一点的声音放一遍她刚说的 */
const playBack=clip=>new Promise(r=>{if(clip==='app'){if(MUTE.speech)return r();const t=setTimeout(r,4000);window.played=()=>{clearTimeout(t);r()};APP.postMessage({playBack:true});return}if(!clip||!audio||MUTE.speech)return r();const s=audio.createBufferSource();s.buffer=clip;s.playbackRate.value=1.3;s.connect(audio.destination);s.onended=r;s.start();setTimeout(r,clip.duration*1000/1.3+500)});
async function doSpeak(my){
  need();stage(PAGE,true);const can=await hearing();check(my);if(can===null&&APP)return;/* App 里等原生的识别做好再开 */
  let real=can==='available';$('say-word').textContent=L.text;dock('speak');
  /* 能下载就给家长一个按钮，下载要家长自己点 */
  const get=$('get');get.hidden=APP||can!=='downloadable';get.onclick=async()=>{get.textContent='正在下载……';try{await SpeechRecognition.install({langs:['en-US'],processLocally:true});real=(await hearing())==='available';get.textContent=real?'好了，下一次就真的听':'下载没成功'}catch(e){get.textContent='下载没成功'}};
  $('fake-note').textContent=real?'':can==='downloadable'?'这台电脑还没有英语识别，先由家长按':'这台电脑不能在本机识别英语，先由家长按';
  let ok=false,off=false;
  for(let n=1;n<=3&&!ok;n++){
    await speak(L.say,true);check(my);await say(n===1?'your-turn':'say-again');check(my);
    /* 等她按话筒 */
    aim=()=>$('mic');await new Promise((go,no)=>{S.kill=()=>no('stop');$('mic').onclick=()=>{$('mic').onclick=null;go()}});aim=null;check(my);
    const got=await listen(my,real),{alts,clip}=got;check(my);if(off=!!got.off)break;/* 不能用麦克风：这次不说了，不让她白说三遍 */ok=heardIt(L.w,alts);
    if(ok){const a=P.actor.getBoundingClientRect(),q=$('paper').getBoundingClientRect();spot=[Math.min(q.right-70,a.right+30),Math.max(q.top+70,a.top+40)];/* 绿勾放在旁边，别盖住脸 */cheer();hop();(CAST.said=CAST.said||{})[L.w]=today();save();earn(L.item);await wait(700);check(my);await playBack(clip);check(my);await speak(L.say,true);check(my)}
    else{/* 没听清：不说错，歪着头凑过来，慢一点再说一遍 */P.tilt=1.6;const ears=infoOf(PAGE).els.ears;ears&&react(ears.r,'flap');await wait(900);check(my)}}
  if(!ok&&!off){await speak('good-try',true);check(my)}
  $('get').hidden=true;dock('text')}

const STEPS={meet:doMeet,play:doPlay,drill:doDrill,speak:doSpeak,pick:doPick,paint:doPaint,live:doLive,free:doFree,game:doGame,feed:my=>doScene(my,'feed'),hide:my=>doScene(my,'hide'),touch:doTouch,toy:doToy,party:doParty,book:doBook,today:doToday,knock:doKnock};
/* 一次怎么走。颜色单元玩场景，一次一个；后面的单元等场景里能放东西了再换，先照旧。again：再玩一次，不用从头打招呼 */
/* 一堂小课：认、玩、练、说，最后回顾。涂在前面，App 里是在小画家涂的。again：再来一次，不用再认 */
const flow=({again,all}={})=>[...(again?[]:['meet']),'play','drill','speak',...(all?['party']:[]),'today'];
const mark=()=>{document.querySelectorAll('#tour [data-s]').forEach(b=>b.classList.toggle('on',b.dataset.s===window.STEP));strip()};
let coming=null;/* 别的画在后面慢慢准备 */
/* 给家长看的一句话，跟存档放在一起 */
window.NOW=()=>{const u=UNITS[unit()];return u.pages.filter((id,i)=>!knows(u.words[i]))};
window.NOTE=()=>{const u=unit(),all=Object.keys(CAST.words).filter(w=>knows(w)&&!(w in DO)).length;return`第 ${u+1} 单元·${UNITS[u].zh}：${UNITS[u].words.map(w=>w+(knows(w)?' ✓':'')).join('、')}。听懂 ${all} 个词${CAST.last&&CAST.last.length?'。刚学了 '+CAST.last.slice(0,3).join('、'):''}`};
const leave=()=>{hush();alive++;S.kill&&S.kill();S.kill=null;APP&&APP.postMessage({exit:true})};
async function run(list,page){hush();let my=++alive;S.kill&&S.kill();S.kill=null;putDown();window.PAGE=page||window.PAGE||'fish';if(list[0]==='pick'||list[0]==='paint'||!L||L.page!==PAGE)L=null;
  if(!window.ARTS&&!['pick','paint','knock'].includes(list[0]))preset(PAGE);
  for(const k of list){window.STEP=k;try{await STEPS[k](my);check(my)}catch(e){if(e!=='stop')throw e;if(!skipping)return false;/* 点了下一步：收拾好接着走 */skipping=false;my=alive;quiet()}}return true}
let skipping=false;const quiet=()=>{$('get').hidden=true;$('cells').innerHTML='';onTap=aim=null;scene=null;bubbles.forEach(q=>q.g.remove());bubbles=[];$('reader')?.remove();cue(null);P&&(P.tilt=0);hearOff();dock('text')};
window.skip=()=>{if(!LESSON.includes(window.STEP))return;skipping=true;hush();alive++;S.kill&&S.kill();S.kill=null};
/* 试玩用：从某一步接着往下走 */
const wholeWay=s=>{const w=['pick','paint',...flow()],i=w.indexOf(s);if(i<0&&s==='today')return['meet','today'];return s==='knock'?['knock']:i<0?[s,'today']:w.slice(i)};
window.jump=async(s,p)=>{wake();clearGot();document.querySelector('#begin')?.remove();if(await run(s==='again'?flow({again:true}):wholeWay(s),p)){if(GOTS.length)dock('ends');else jump('pick')}};
window.wipe=()=>{CAST.paint={};CAST.words={};delete CAST.said;delete CAST.party;delete CAST.plays;delete CAST.moves;delete CAST.last;save();jump('pick')};
/* 在 App 里：涂完一张，活过来、玩一玩、进小书。五张都涂过以后，大家每天聚一次 */
const clearGot=()=>{GOTS=[];$('got').innerHTML=''};
async function playArt(again){L=null;const id=window.ARTS[0].page,all=SHOW.every(p=>ARTS.some(a=>a.page===p))&&CAST.party!==today();clearGot();if(!await run(flow({again,all}),id))return;if(all){CAST.party=today();save()}
  if(GOTS.length)return dock('ends');stage(id,true);mood='dance';dock('ends');const my=alive;await wait(2500);if(my===alive)mood=''}
window.begin=async()=>{document.querySelector('#begin')?.remove();wake();const [first,...rest]=window.ARTS;
  if(window.START==='knock'){for(const a of window.ARTS)await prepare(a);await run(['knock'])&&leave();return}
  await prepare(first);if(!ART[first.page])return leave();coming=(async()=>{for(const a of rest){await wait(80);await prepare(a)}})().catch(()=>{});playArt()};
$('skip').onclick=()=>skip();$('replay').onclick=()=>window.ARTS?playArt(true):jump('again');$('home').onclick=()=>window.ARTS?leave():jump('pick');$('back').onclick=()=>window.ARTS?leave():jump('pick');
requestAnimationFrame(tick);requestAnimationFrame(frame);window.DBG=()=>({L,dueness,reviewFor,poolFor,freshest,pageOf,lessonOf,lessonPlan,heardIt,hearing,unit,plan,pickScene,suits,flow,scene,CAST,itemOf,pickMoves,GOTS,P,onTap,bubbles,guests,ART,ready,choose,learn,knows,paintOf,prepare});
}
