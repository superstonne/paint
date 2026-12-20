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
function draw(outer,id,live,loose){
  const svg=loose?outer:add(outer,'svg',{width:800,height:600,viewBox:'0 0 800 600'});/* 套一层，画边外面的裁掉 */
  const d=PAGES[id],own=paintOf(id),art=ART[id],root=add(svg,'g'),out={id,g:root,r:[],items:[]},full={width:800,height:600,preserveAspectRatio:'none'};root.dataset.who='page-'+id;if(art)add(root,'image',{href:art.back,...full}).style.pointerEvents='none';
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
const bare=(svg,id)=>{/* 只留主角，按主角大小取景 */const d=draw(svg,id),t=d.actor;if(t!==d.g)[...d.g.children].forEach(c=>c!==t&&c.remove());let a=1e9,b=1e9,c=-1e9,e=-1e9;d.r.forEach(g=>{if(!t.contains(g))return;const q=g.getBBox();a=Math.min(a,q.x);b=Math.min(b,q.y);c=Math.max(c,q.x+q.width);e=Math.max(e,q.y+q.height)});const w=c-a,h=e-b;svg.setAttribute('viewBox',`${f(a-w*.3)} ${f(b-h*.3)} ${f(w*1.6)} ${f(h*1.5)}`);return t};
const pose=(box,id,k)=>{const svg=add(box,'svg',{viewBox:'0 0 800 600'}),t=bare(svg,id);t.classList.add('pose','p-'+k);return svg};
const itemOf=q=>{const page=window.PAGE;
  if(q.h)return{w:q.h.id,text:q.h.en,zh:q.h.zh,say:'c-'+q.h.id,make:p=>{const g=add(p,'svg',{viewBox:'0 0 100 100'});add(g,'path',{d:'M50 8C70 2 92 14 90 36C104 52 92 74 78 78C74 96 48 98 38 86C18 92 4 74 12 56C0 40 12 18 30 20C34 12 42 8 50 8Z',fill:q.h.hex,stroke:'#1c1c1e','stroke-width':4})}};
  if(q.id)return{w:q.w,text:WORD[q.id],zh:ZH[WORD[q.id]],say:'its-'+word(q.id),make:p=>draw(add(p,'svg',{viewBox:'0 0 800 600'}),q.id)};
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
const knows=w=>(CAST.words[w]?.ok.length||0)>=2,fresh=w=>!CAST.words[w],unit=()=>{const i=UNITS.findIndex(u=>u.words.filter(knows).length<PASS);return i<0?UNITS.length-1:i},firstDone=()=>unit()>0;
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
  const got=new Promise((ok,no)=>{S.kill=()=>no('stop');for(const id of SHOW){const b=document.createElement('button');b.ariaLabel=WORD[id];draw(add(b,'svg',{viewBox:'0 0 800 600'}),id);b.onclick=()=>{SFX.shine();ok(id)};R.append(b)}});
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
  let was=-1;return q.map(([w,n])=>{let o,i=0;do{o=mix([w,...mix(FIRST.filter(x=>x!==w)).slice(0,n-1)])}while(n===3&&o.indexOf(w)===was&&i++<9);was=n===3?o.indexOf(w):-1;return{w,n,opts:o}})}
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
  mark([x,y]){const m=v.getScreenCTM();spot=[x*m.a+m.e,y*m.d+m.f]}});
async function doScene(my,name){
  stage(PAGE,true);const first=!(CAST.plays&&CAST.plays[name]),voice=who(WORD[PAGE]),line=k=>`${name}-${k}-${voice}`;played(name);
  /* 背景换成场景的，只留主角 */
  if(P.actor!==P.g)[...P.g.children].forEach(c=>c!==P.actor&&(c.style.display='none'));
  const C=scene=KITS[name]();C.begin();await wait(500);check(my);hop();await speak(line('hello'),true);check(my);
  for(const [i,q] of plan().entries()){
    const toks=C.deal(q.opts.map(w=>({w,hex:HUES.find(h=>h.id===w).hex}))),good=toks.find(t=>t.w===q.w);good.target=true;await wait(C.dealt?C.dealt+(i?450:0):650);check(my);
    const got=await ask(my,line(q.w),{word:q.w,sure:q.n>2,item:itemOf({h:HUES.find(h=>h.id===q.w)}),lead:q.n<2||first&&!i,mouth:true,skip:t=>!t.tok,right:t=>t.tok.w===q.w,wrong:t=>{C.wrong(t.tok);return'is-'+t.tok.w},hint:()=>good.show=true,show:Object.assign(()=>good.g,{to:C.to})});
    check(my);good.show=false;await C.right(got.tok);check(my);await praise('c-'+q.w);check(my);if(ASKS[name].here&&i<1)await speak(line('here'),true);check(my)}
  await C.end();check(my);SFX.party();mood='dance';await speak(line('end'),true);check(my);mood='';scene=null}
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
  const seen=new Set(),pool=mix(window.ARTS?Object.keys(ART):SHOW).filter(id=>!seen.has(WORD[id])&&seen.add(WORD[id])),order=[...pool].sort((a,b)=>knows(word(a))-knows(word(b)));if(pool.length<2)return;
  for(let r=0;r<Math.min(2,pool.length);r++){const good=order[r],set=[good,...mix(pool.filter(x=>x!==good)).slice(0,Math.min(1+r,pool.length-1))],id='me-'+word(good);SFX.knock();await wait(400);check(my);SFX.knock();await wait(300);check(my);
    const R=document.createElement('div');R.id='reader';R.className='pick knock';mix(set).forEach(k=>{const b=document.createElement('button');b.dataset.p=k;b.ariaLabel=WORD[k];draw(add(b,'svg',{viewBox:'0 0 800 600'}),k);b.onclick=()=>onTap&&onTap({p:k,b});R.append(b)});$('paper').append(R);
    const t=await ask(my,id,{word:word(good),item:itemOf({w:word(good),id:good}),right:t=>t.p===good,wrong:nope,show:()=>R.querySelector(`[data-p="${good}"]`),bored:window.ARTS&&leave});check(my);t.b.classList.add('yes');await praise('hello-'+word(good));await wait(900);check(my);R.remove()}
  await say('bye')}

/* 今天的词：刚才收的词卡一张张放出来，念一遍；放完留在那儿，点哪张念哪张 */
async function doToday(my){
  if(!GOTS.length)return;onTap=aim=null;cue(null);$('reader')?.remove();desk("Today's words!");dock('text');$('text').textContent='';mark();if(P)P.alive=false;save();
  const R=document.createElement('div');R.id='reader';R.className='today'+(GOTS.length<3?' few':'');$('paper').append(R);
  const all=GOTS.map(g=>{const b=document.createElement('button'),t=document.createElement('span');b.ariaLabel=g.text;R.append(b);g.make(b);t.textContent=g.text;b.append(t);return b}),read=async(g,b)=>{all.forEach(q=>q.classList.toggle('say',q===b));await say(g.say)};
  SFX.page();await voice('zh:today',LINES.today[1],'zh','narr',()=>{});check(my);
  for(let i=0;i<all.length;i++){all[i].classList.add('in');tone(420+i*90,.16,620+i*110,.12);await wait(250);check(my);await read(GOTS[i],all[i]);check(my)}
  all.forEach((b,i)=>{b.classList.remove('say');b.onclick=()=>{read(GOTS[i],b).then(()=>b.classList.remove('say')).catch(()=>{})}});await say('bye');check(my)}

const STEPS={pick:doPick,paint:doPaint,live:doLive,free:doFree,game:doGame,feed:my=>doScene(my,'feed'),hide:my=>doScene(my,'hide'),touch:doTouch,toy:doToy,party:doParty,book:doBook,today:doToday,knock:doKnock};
/* 一次怎么走。颜色单元玩场景，一次一个；后面的单元等场景里能放东西了再换，先照旧。again：再玩一次，不用从头打招呼 */
const flow=({again,all}={})=>firstDone()?['live','touch','toy',...(all?['party']:[]),'book','today']:all?['live','party','today']:again?['game','today']:['live','free','game','today'];
const mark=()=>document.querySelectorAll('#tour [data-s]').forEach(b=>b.classList.toggle('on',b.dataset.s===window.STEP));
let coming=null;/* 别的画在后面慢慢准备 */
/* 给家长看的一句话，跟存档放在一起 */
window.NOTE=()=>{const u=unit(),all=Object.keys(CAST.words).filter(w=>knows(w)&&!(w in DO)).length;return`第 ${u+1} 单元·${UNITS[u].zh}：${UNITS[u].words.map(w=>w+(knows(w)?' ✓':'')).join('、')}。听懂 ${all} 个词${CAST.last&&CAST.last.length?'。刚学了 '+CAST.last.slice(0,3).join('、'):''}`};
const leave=()=>{hush();alive++;S.kill&&S.kill();S.kill=null;APP&&APP.postMessage({exit:true})};
async function run(list,page){hush();const my=++alive;S.kill&&S.kill();S.kill=null;putDown();window.PAGE=page||window.PAGE||'fish';
  if(!window.ARTS&&!['pick','paint','knock'].includes(list[0]))preset(PAGE);
  try{for(const k of list){window.STEP=k;await STEPS[k](my);check(my)}return true}catch(e){if(e!=='stop')throw e;return false}}
/* 试玩用：从某一步接着往下走 */
const wholeWay=s=>{const w=['pick','paint',...flow()],i=w.indexOf(s);return s==='knock'?['knock']:i<0?[s,'today']:w.slice(i)};
window.jump=async(s,p)=>{wake();clearGot();document.querySelector('#begin')?.remove();if(await run(s==='again'?flow({again:true}):wholeWay(s),p)){if(GOTS.length)dock('ends');else jump('pick')}};
window.wipe=()=>{CAST.paint={};CAST.words={};delete CAST.party;delete CAST.plays;delete CAST.moves;delete CAST.last;save();jump('pick')};
/* 在 App 里：涂完一张，活过来、玩一玩、进小书。五张都涂过以后，大家每天聚一次 */
const clearGot=()=>{GOTS=[];$('got').innerHTML=''};
async function playArt(again){const id=window.ARTS[0].page,all=SHOW.every(p=>ARTS.some(a=>a.page===p))&&CAST.party!==today();clearGot();if(!await run(flow({again,all}),id))return;if(all){CAST.party=today();save()}
  if(GOTS.length)return dock('ends');stage(id,true);mood='dance';dock('ends');const my=alive;await wait(2500);if(my===alive)mood=''}
window.begin=async()=>{document.querySelector('#begin')?.remove();wake();const [first,...rest]=window.ARTS;
  if(window.START==='knock'){for(const a of window.ARTS)await prepare(a);await run(['knock'])&&leave();return}
  await prepare(first);if(!ART[first.page])return leave();coming=(async()=>{for(const a of rest){await wait(80);await prepare(a)}})().catch(()=>{});playArt()};
$('replay').onclick=()=>window.ARTS?playArt(true):jump('again');$('home').onclick=()=>window.ARTS?leave():jump('pick');$('back').onclick=()=>window.ARTS?leave():jump('pick');
requestAnimationFrame(tick);requestAnimationFrame(frame);window.DBG=()=>({unit,plan,pickScene,suits,flow,scene,CAST,itemOf,pickMoves,GOTS,P,onTap,bubbles,guests,ART,ready,choose,learn,knows,paintOf,prepare});
}
