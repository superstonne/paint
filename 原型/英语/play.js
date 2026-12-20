/* 涂好的画活过来玩英语。只给看效果，没进 App。
   画纸就是小画家里的画纸（pages.js 由 content.json 取出），她涂的每一块都能单独动 */
{
const HUES=BOXES[0][1].map(([zh,hex],i)=>({zh:zh.endsWith('色')?zh:zh+'色',hex,en:EN_COLORS[i],id:EN_COLORS[i].replace(' ','-')})),hueOf=hex=>HUES.find(h=>h.hex===hex),/* 玩的时候浅绿也算绿、天蓝也算蓝；肤色和灰色不拿来问 */
  KIN={'light-green':'green','light-blue':'blue',peach:null,gray:null},kin=hex=>{const h=hueOf(hex);if(!h)return null;const k=h.id in KIN?KIN[h.id]:h.id;return k&&HUES.find(q=>q.id===k)};
/* 每张画：main 是主角最大的一块，决定“It's a blue fish”；els 是能单独玩的零件，act 是它怎么动 */
const INFO={
  fish:{en:'fish',zh:'小鱼',main:[6],say:'fish',els:{tail:{r:[5],act:'flap',zh:'尾巴'},eye:{r:[11],act:'blink',zh:'眼睛'},bubbles:{r:[0,1,2],act:'pop',zh:'泡泡'}}},
  car:{en:'car',zh:'小汽车',main:[6],say:'car',els:{wheels:{r:[9,10,11,12],act:'spin',zh:'轮子'},windows:{r:[4,5],act:'blink',zh:'车窗'},sun:{r:[1],act:'glow',zh:'太阳'},cloud:{r:[2],act:'rain',zh:'云'}}},
  cat:{en:'cat',zh:'小猫',main:[4],say:'cat',els:{ears:{r:[0,1,2,3],act:'flap',zh:'耳朵'},eyes:{r:[5,6],act:'blink',zh:'眼睛'},nose:{r:[9],act:'sneeze',zh:'鼻子'},bow:{r:[10,11,12],act:'twirl',zh:'领结'}}},
  flower:{en:'flower',zh:'花朵',main:[6,7,8,9,10,11],say:'flower',els:{sun:{r:[0],act:'glow',zh:'太阳'},cloud:{r:[1],act:'rain',zh:'云'},leaves:{r:[3,4],act:'flap',zh:'叶子'},petals:{r:[6,7,8,9,10,11],act:'twirl',zh:'花瓣'}}}},ORDER=Object.keys(INFO);
const DO={go:['Go!','开车！','🟢'],stop:['Stop!','停车！','🔴'],beep:['Beep beep!','按喇叭！','📣'],jump:['Jump!','跳一跳！','⬆️'],sleep:['Go to sleep!','睡觉啦！','🌙'],dance:["Let's dance!",'跳舞！','🎵'],rain:['Rain, please!','下点雨吧！'],shine:['Sunshine, please!','出太阳吧！']};

const lines={wow:['narr','哇！','Wow!'],sayhi:['narr','跟它打个招呼吧！','Say hello!'],bye:['narr','再见！','Bye-bye!'],pick:['narr','想涂哪一张？','Pick a picture!']};
for(const p of ORDER){const I=INFO[p];lines['hello-'+p]=[p,`你好，我是${I.zh}！`,`Hello! I'm a ${I.en}!`];lines['me-'+p]=[p,`咚咚咚，是我，${I.zh}！`,`Knock, knock! It's me, the ${I.en}!`];for(const h of HUES)lines[`its-${p}-${h.id}`]=['narr',`这是${h.zh}的${I.zh}！`,`It's ${/^[aeiou]/.test(h.en)?'an':'a'} ${h.en} ${I.en}!`];for(const e in I.els){lines['touch-'+e]=['narr',`碰一碰${I.els[e].zh}！`,`Touch the ${e}!`];lines['that-'+e]=['narr',`这是${I.els[e].zh}！`,e==='tail'||e==='eye'||e==='nose'||e==='sun'||e==='cloud'||e==='bow'?`That's the ${e}!`:`Those are the ${e}!`]}}
for(const h of HUES){lines['where-'+h.id]=['narr',`${h.zh}在哪儿？`,`Where is ${h.en}?`];lines['is-'+h.id]=['narr',`这是${h.zh}！`,`This is ${h.en}!`];lines['pop-'+h.id]=['narr',`戳破${h.zh}的泡泡！`,`Pop the ${h.en} bubble!`]}
for(const d in DO)lines['do-'+d]=['narr',DO[d][1],DO[d][0]];
window.LINES=lines;BOOK={id:'play',title:['',''],lines,words:{}};

/* ---------- 把画纸画出来：每一块一个组，能单独动 ---------- */
const PEN={stroke:'#1c1c1e','stroke-width':5,'stroke-linejoin':'round','stroke-linecap':'round'},v=$('self');
let P=null;/* 当前这张：{id,g:整张,actor:主角,r:[每一块的组]} */
const paintOf=id=>CAST.paint['page-'+id]||{};
function draw(svg,id,live){
  const d=PAGES[id],own=paintOf(id),root=add(svg,'g'),out={id,g:root,r:[]};root.dataset.who='page-'+id;
  for(const part of d.parts){const g=add(root,'g');if(part.role==='body')out.actor=g;else out[part.role]=g;for(const i of part.regions){const c=add(g,'g'),e=add(c,'path',{d:d.regions[i],...PEN,fill:own[i]||'#ffffff'});if(live)e.dataset.k=i;out.r[i]=c}
    if(part.lines)add(g,'path',{d:part.lines,fill:'none',...PEN}).style.pointerEvents='none';if(part.ink)add(g,'path',{d:part.ink,fill:'#1c1c1e'}).style.pointerEvents='none'}
  return out}
const box=list=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const i of list){const q=P.r[i].getBBox();a=Math.min(a,q.x);b=Math.min(b,q.y);c=Math.max(c,q.x+q.width);d=Math.max(d,q.y+q.height)}return{x:(a+c)/2,y:(b+d)/2,w:c-a,h:d-b,top:b,bottom:d,left:a,right:c}};

/* ---------- 动起来 ---------- */
let acts=[],mood='',T=0,drops=[],speed=0,road=0,grow=1,growTo=1,hide=false;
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
      else if(a.kind==='sneeze')setT(g,b,{sx:1+Math.sin(q*Math.PI)*.8,sy:1+Math.sin(q*Math.PI)*.8});else if(a.kind==='twirl')setT(g,b,{r:360*(1-(1-q)**3)});else setT(g,b,{y:-Math.abs(Math.sin(a.t*9))*30*k,sx:1+w*.08,sy:1-w*.08})});return!fin});
    /* 主角自己的样子：呼吸、说话时一鼓一鼓、跳、睡、跳舞、开车 */
    P.k=(P.k||1)+((P.kTo||1)-(P.k||1))*Math.min(1,dt*3);if(P.swim!=null){P.swim+=dt*620;P.x=P.swim<800?-P.swim:1600-P.swim;if(P.swim>=1600){P.swim=null;P.x=0}}/* 游出画面，从另一边回来 */
    const b=P.b,talk=P.talk?meter.on?meter.v:.3+.3*Math.sin(T*20):0;let x=P.x||0,y=0,r=0,sx=1+Math.sin(T*2)*.012,sy=1-Math.sin(T*2)*.012+talk*.09;
    if(P.hop!=null){P.hop+=dt/.75;if(P.hop>=1)P.hop=null;else{y-=Math.sin(P.hop*Math.PI)*110;r+=Math.sin(P.hop*Math.PI*2)*7;const l=P.hop<.12||P.hop>.9;if(l){sy*=.86;sx*=1.1}}}
    if(mood==='dance'){y-=Math.abs(Math.sin(T*7))*34;r+=Math.sin(T*7)*9}if(mood==='sleep'){r+=8;sy*=.9+Math.sin(T*2)*.03;if(Math.random()<dt*1.4)zzz()}
    if(P.id==='fish'&&mood!=='sleep'){y+=Math.sin(T*1.7)*14;r+=Math.sin(T*1.7+1)*3;P.r[5].hasAttribute('transform')&&acts.some(a=>a.list.includes(5))||setT(P.r[5],{x:P.tail.left,y:P.tail.y},{r:Math.sin(T*8)*9})}
    if(P.id==='flower'){grow+=(growTo-grow)*Math.min(1,dt*3);sx*=grow;sy*=grow;r+=Math.sin(T*1.6)*3}
    const foot=P.id==='fish'?b.y:b.bottom;P.actor.setAttribute('transform',`translate(${f(b.x+x)} ${f(foot+y)}) rotate(${f(r)}) scale(${(sx*P.k).toFixed(3)} ${(sy*P.k).toFixed(3)}) translate(${f(-b.x)} ${f(-foot)})`);
    if(P.id==='car'){road+=((speed)-P.v)*Math.min(1,dt*3);P.v=road;P.run=(P.run||0)+P.v*dt;if(Math.abs(P.v)>4){[[9,11],[10,12]].forEach(w=>w.forEach(i=>acts.some(a=>a.list.includes(i))||setT(P.r[i],box([w[0]]),{r:P.run*.9})));if(Math.random()<dt*7)puff(b.left+6,b.bottom-26,1,['#d9d9e2'],60)}P.dash.setAttribute('stroke-dashoffset',f(P.run));acts.some(a=>a.list.includes(2))||P.r[2].setAttribute('transform',`translate(${f(820-(P.run*.2+820)%1060)} 0)`)}}
  for(const q of bubbles){q.t+=dt;q.x=q.x0+Math.sin(q.t*1.3+q.p)*22;q.y+=(q.ty-q.y)*Math.min(1,dt*1.6);q.g.setAttribute('transform',`translate(${f(q.x)} ${f(q.y+Math.sin(q.t*2+q.p)*9)})`)}
  drops=drops.filter(p=>{p.t+=dt;if(p.t>p.life){p.e.remove();return false}p.vy+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.e.setAttribute('transform',`translate(${f(p.x)} ${f(p.y)})`);p.e.setAttribute('opacity',f(1-p.t/p.life*.6));return true});
  requestAnimationFrame(tick)}
const box0=(a,i,n)=>(a.one=a.one||a.list.map(k=>{const q=P.r[k].getBBox();return{x:q.x+q.width/2,y:q.y+q.height/2}}))[n];
const zzz=()=>{const b=P.b,e=add(v,'text',{'font-size':rnd(26,44),'font-weight':800,fill:'#7f9bea'});e.textContent='z';e.style.pointerEvents='none';drops.push({e,x:b.x+90,y:b.top+30,vx:rnd(10,40),vy:-70,g:0,life:1.8,t:0})};
let bubbles=[];
const bubble=(hex,x,ty)=>{const g=add(v,'g',{style:'cursor:pointer'});add(g,'circle',{r:56,fill:hex,'fill-opacity':.82,stroke:'#1c1c1e','stroke-width':5});add(g,'path',{d:'M-30 -22A38 38 0 0 1 -8 -38',fill:'none',stroke:'#fff','stroke-width':9,'stroke-linecap':'round'}).style.pointerEvents='none';const q={g,hex,x0:x,x,y:720,ty,t:0,p:rnd(0,6)};g.addEventListener('pointerdown',e=>{e.stopPropagation();onTap&&onTap({bubble:q})});bubbles.push(q);return q};
const pop=q=>{SFX.plop();tone(900,.08,1500,.12);puff(q.x,q.y,12,[q.hex,'#fff'],260);q.g.remove();bubbles=bubbles.filter(b=>b!==q)};

/* ---------- 听和点 ---------- */
let onTap=null;
v.addEventListener('pointerdown',e=>{if(!P||!P.alive)return;const k=e.target.closest&&e.target.closest('[data-k]');if(k){const i=+k.dataset.k;if(onTap)onTap({i});else{const el=Object.values(INFO[P.id].els).find(q=>q.r.includes(i));el?react(el.r,el.act):(react([i],'bounce'),hop())}}else SFX.plop()});
const speak=async(id,who)=>{if(P&&who)P.talk=true;try{await say(id)}finally{if(P)P.talk=false}};
/* 等她点对。点错不说错，告诉她点到的是什么；一直没动静，就再说、再指、最后说中文 */
const ask=(my,id,{right,wrong,show})=>new Promise((ok,no)=>{
  let miss=0,lazy=0,timer,over=false;const arm=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(my!==alive||over)return;lazy++;if(lazy>=3){voice('zh:'+id,lines[id][1],'zh','narr',()=>{});aim=show}else{say(id).catch(()=>{});if(lazy===2)aim=show}arm()},6500/SPEED)};
  S.kill=()=>{over=true;clearTimeout(timer);no('stop')};
  onTap=t=>{if(over)return;if(right(t)){over=true;clearTimeout(timer);onTap=null;aim=null;ok(t)}else{miss++;wrong&&wrong(t);if(miss>=2)aim=show;arm()}};
  say(id).catch(()=>{});arm()});
const mix=a=>[...a].sort(()=>Math.random()-.5);
const elOf=i=>Object.entries(INFO[P.id].els).find(([,q])=>q.r.includes(i));
const tools=(list,go)=>{const D=$('tools');D.innerHTML='';for(const k of list){const b=document.createElement('button');b.textContent=DO[k][2];b.ariaLabel=DO[k][0];b.dataset.d=k;b.onclick=()=>go(k);D.append(b)}dock('tools')};

/* ---------- 一步步 ---------- */
const stage=(id,live)=>{v.innerHTML='';bubbles=[];drops=[];acts=[];mood='';speed=0;road=0;grow=growTo=1;onTap=null;aim=null;$('reader')?.remove();$('fin').classList.remove('on');P=draw(v,id,true);P.v=0;P.b=(()=>{const q=P.actor.getBBox();return{x:q.x+q.width/2,y:q.y+q.height/2,top:q.y,bottom:q.y+q.height,left:q.x,right:q.x+q.width}})();if(id==='fish')P.tail=box([5]);if(id==='car'){P.dash=add(P.back,'path',{d:'M-20 560H820',stroke:'#1c1c1e','stroke-width':7,'stroke-dasharray':'56 44',fill:'none',opacity:0});P.dash.style.pointerEvents='none'}P.alive=live;$('title').firstElementChild.textContent='';desk('make',INFO[id].zh+'  '+INFO[id].en);dock('text');$('text').textContent='';$('palette').style.visibility=live?'hidden':'';mark()};
const used=id=>{const m=new Map();Object.values(paintOf(id)).forEach(h=>{const q=kin(h);q&&m.set(q.id,q)});return[...m.values()]};
/* 试看时直接跳到后面几步，还没涂过就先替她涂好 */
const preset=id=>{if(Object.keys(paintOf(id)).length<3){const pick={fish:[9,0,5,5,1,1,6,0,2,8,5,13,9],car:[11,2,5,0,5,5,0,2,1,12,12,2,2],cat:[6,6,8,8,1,5,5,8,8,0,0,0,2],flower:[2,5,4,3,3,3,0,1,0,1,0,1,2]}[id];CAST.paint['page-'+id]=Object.fromEntries(pick.map((n,i)=>[i,HUES[n].hex]))}};

async function doPick(my){
  P=null;v.innerHTML='';$('reader')?.remove();$('fin').classList.remove('on');onTap=aim=null;desk('make','Pick a picture!');dock('text');$('palette').style.visibility='hidden';mark();
  const R=document.createElement('div');R.id='reader';R.className='pick';$('paper').append(R);
  const got=new Promise((ok,no)=>{S.kill=()=>no('stop');for(const id of ORDER){const b=document.createElement('button');b.ariaLabel=INFO[id].en;draw(add(b,'svg',{viewBox:'0 0 800 600'}),id);b.onclick=()=>{SFX.shine();ok(id)};R.append(b)}});
  say('pick').catch(()=>{});window.PAGE=await got;check(my);R.remove()}
async function doPaint(my){
  /* 和平时涂色一样：随便涂，选颜色念英文。涂了几块以后，绿勾亮起来，想玩就点，不想玩就接着涂 */
  stage(PAGE,false);await new Promise((ok,no)=>{const t=setInterval(()=>{if(my!==alive){clearInterval(t);return}$('fin').classList.toggle('on',Object.keys(paintOf(PAGE)).length>=3)},200);S.kill=()=>{clearInterval(t);no('stop')};$('fin').onclick=()=>{clearInterval(t);putDown();ok()}});$('fin').classList.remove('on');check(my)}
async function doLive(my){
  /* 活过来：她涂的颜色原样带着，跳起来打招呼 */
  stage(PAGE,true);const b=P.b;SFX.shine();puff(b.x,b.y,22,[...used(PAGE).map(h=>h.hex),'#ffd45e'],420);hop();await wait(900);check(my);hop();await speak('hello-'+PAGE,true);check(my);
  if(PAGE==='car'){P.dash.setAttribute('opacity',.35);speed=260;await wait(1500);speed=0;await wait(600)}else if(PAGE==='fish'){P.swim=0;[0,.3,.6].forEach(w=>tone(300+w*300,.3,900,.06,'sine',w));await wait(2700)}else{for(let i=0;i<2;i++){hop();await wait(800)}mood='dance';await wait(1300);mood=''}check(my);
  await say('sayhi');aim=()=>P.actor;await new Promise((ok,no)=>{const end=()=>{clearTimeout(t);onTap=S.onLoud=null;ok()},t=setTimeout(end,6000/SPEED);S.kill=()=>{clearTimeout(t);no('stop')};onTap=S.onLoud=end});aim=null;check(my);hop();SFX.giggle();await speak('hello-'+PAGE,true);check(my)}
async function doTouch(my){
  /* 玩她自己涂的零件：两个找颜色，两个找零件，穿插着来 */
  stage(PAGE,true);const I=INFO[PAGE],own=paintOf(PAGE),cs=mix(used(PAGE)).slice(0,2),es=mix(Object.keys(I.els)).slice(0,cs.length>1?2:3),qs=[];for(let i=0;i<3;i++){es[i]&&qs.push(['el',es[i]]);cs[i]&&qs.push(['hue',cs[i]])}
  for(const [kind,q] of qs){
    if(kind==='el'){const e=I.els[q];await ask(my,'touch-'+q,{right:t=>e.r.includes(t.i),wrong:t=>{const o=elOf(t.i);o?(react(o[1].r,o[1].act),say('that-'+o[0]).catch(()=>{})):react([t.i],'bounce')},show:()=>P.r[e.r[0]]});check(my);react(e.r,e.act);await wait(1250)}
    else{const list=Object.keys(own).filter(i=>kin(own[i])===q).map(Number);await ask(my,'where-'+q.id,{right:t=>own[t.i]&&kin(own[t.i])===q,wrong:t=>{const h=kin(own[t.i]);react([t.i],'bounce');h&&say('is-'+h.id).catch(()=>{})},show:()=>P.r[list[0]]});check(my);SFX.giggle();acts=[];list.forEach(i=>acts.push({list:[i],kind:'bounce',t:0,len:1.1,b:box([i])}));puff(box(list).x,box(list).y,16,[q.hex,'#fff'],340);await say('is-'+q.id)}
    check(my);await wait(350);check(my)}
  hop();await say('wow');check(my)}
async function doToy(my){
  stage(PAGE,true);const own=used(PAGE);
  if(PAGE==='fish'){/* 鱼吐出来的泡泡，颜色就是她用过的；最后一把乱戳 */
    P.back.style.display='none';P.kTo=.5;
    const pool=own.length>=3?own:[...own,...HUES.filter(h=>!own.includes(h)&&!(h.id in KIN)).slice(0,3)].slice(0,4);
    for(let n=0;n<3;n++){const set=mix(pool).slice(0,Math.min(pool.length,2+n)),good=set[0];hop();mix(set).forEach((h,i)=>bubble(h.hex,...[[130,130],[670,130],[130,440],[670,440]][i]));tone(300,.5,900,.08);await wait(1100);check(my);
      const t=await ask(my,'pop-'+good.id,{right:t=>t.bubble&&t.bubble.hex===good.hex,wrong:t=>{if(t.bubble){t.bubble.y-=34;const h=hueOf(t.bubble.hex);say('is-'+h.id).catch(()=>{})}else hop()},show:()=>bubbles.find(q=>q.hex===good.hex)?.g});check(my);pop(t.bubble);await wait(500);[...bubbles].forEach((q,i)=>later(i*110,()=>pop(q)));await wait(900);check(my)}
    for(let i=0;i<12;i++)bubble(mix(pool)[0].hex,rnd(80,720),rnd(70,520));const end=performance.now()+7000/SPEED;onTap=t=>t.bubble?pop(t.bubble):hop();while(bubbles.length&&performance.now()<end){await wait(120);check(my)}onTap=null;[...bubbles].forEach(pop)}
  else if(PAGE==='flower'){/* 点她涂的云就下雨，点太阳就出太阳，花越长越大 */
    growTo=.6;grow=.6;await wait(500);for(const [k,e] of [['rain','cloud'],['shine','sun'],['rain','cloud'],['shine','sun']]){const q=INFO.flower.els[e];await ask(my,'do-'+k,{right:t=>q.r.includes(t.i),wrong:t=>react([t.i],'bounce'),show:()=>P.r[q.r[0]]});check(my);react(q.r,q.act);growTo+=.1;await wait(1500);check(my)}}
  else{const list=PAGE==='car'?['go','stop','beep']:['jump','sleep','dance'],seq=PAGE==='car'?['go','beep','stop','go']:['jump','sleep','jump','dance'];if(PAGE==='car')P.dash.setAttribute('opacity',.35);
    const run=k=>{mood='';if(k==='go'){speed=420;SOUND.spin()}if(k==='stop'){speed=0;tone(900,.35,300,.1,'sawtooth')}if(k==='beep'){[0,.22].forEach(w=>tone(440,.16,440,.2,'square',w));hop()}if(k==='jump'){hop();SFX.plop()}if(k==='sleep'){mood='sleep';SFX.night()}if(k==='dance'){mood='dance';SFX.party()}};let hit;tools(list,k=>hit&&hit(k));
    for(const k of seq){const p=ask(my,'do-'+k,{right:t=>t.d===k,wrong:t=>{if(t.d){run(t.d);say('do-'+t.d).catch(()=>{})}else hop()},show:()=>$('tools').querySelector(`[data-d=${k}]`)});hit=d=>onTap&&onTap({d});dock('tools');await p;hit=null;check(my);run(k);await wait(2000);check(my)}
    mood='';speed=0;dock('text')}
  mood='dance';SFX.party();await say('wow');await wait(700);check(my);mood=''}
async function doBook(my){
  /* 她的画原样放进书里，句子按她涂的颜色来 */
  stage(PAGE,true);P.alive=false;const own=paintOf(PAGE),n={};for(const i of INFO[PAGE].main){const h=own[i]||'#ffffff';n[h]=(n[h]||0)+1}const h=hueOf(Object.entries(n).sort((a,b)=>b[1]-a[1])[0][0])||HUES[13],id=`its-${PAGE}-${h.id}`;
  const R=document.createElement('div');R.id='reader';const c=document.createElement('div');c.className='leaf';draw(add(c,'svg',{viewBox:'0 0 800 600'}),PAGE);const p=document.createElement('p');lines[id][2].split(' ').forEach(w=>{const b=document.createElement('b');b.textContent=w;p.append(b,' ')});c.append(p);R.append(c);$('paper').append(R);SFX.page();await wait(600);check(my);
  for(let k=0;k<2;k++){[...p.children].forEach(b=>b.classList.remove('on'));[...p.children].forEach((b,i)=>later(120+i*330,()=>b.classList.add('on')));await say(id);await wait(900);check(my)}
  await new Promise((ok,no)=>{const t=setTimeout(ok,3000/SPEED);S.kill=()=>{clearTimeout(t);no('stop')};R.onclick=ok});R.remove()}
async function doKnock(my){
  /* 第二天：以前涂的画来敲门，听是谁 */
  P=null;v.innerHTML='';$('reader')?.remove();$('fin').classList.remove('on');desk('make','Knock, knock!');dock('text');$('palette').style.visibility='hidden';mark();ORDER.forEach(preset);
  for(let r=0;r<2;r++){const set=mix(ORDER).slice(0,2+r),good=set[0],id='me-'+good;SFX.knock();await wait(400);check(my);SFX.knock();await wait(300);check(my);
    const R=document.createElement('div');R.id='reader';R.className='pick knock';mix(set).forEach(k=>{const b=document.createElement('button');b.dataset.p=k;b.ariaLabel=INFO[k].en;draw(add(b,'svg',{viewBox:'0 0 800 600'}),k);b.onclick=()=>onTap&&onTap({p:k,b});R.append(b)});$('paper').append(R);
    const t=await ask(my,id,{right:t=>t.p===good,wrong:t=>{t.b.classList.remove('no');void t.b.offsetWidth;t.b.classList.add('no');say('hello-'+t.p).catch(()=>{})},show:()=>R.querySelector(`[data-p=${good}]`)});check(my);SFX.party();t.b.classList.add('yes');await say('hello-'+good);await wait(900);check(my);R.remove()}
  await say('bye')}

const STEPS={pick:doPick,paint:doPaint,live:doLive,touch:doTouch,toy:doToy,book:doBook,knock:doKnock},KEYS=Object.keys(STEPS);
const mark=()=>document.querySelectorAll('#tour [data-s]').forEach(b=>b.classList.toggle('on',b.dataset.s===window.STEP));
async function go(step,page){hush();const my=++alive;S.kill&&S.kill();S.kill=null;putDown();window.PAGE=page||window.PAGE||'fish';await loadVoice('play');if(my!==alive)return;
  if(!['pick','paint','knock'].includes(step))preset(PAGE);
  try{for(let k=KEYS.indexOf(step);k<KEYS.length;k++){window.STEP=KEYS[k];if(STEP==='knock'&&step!=='knock'){k=-1;continue}await STEPS[STEP](my);check(my)}window.STEP='pick';go('pick')}catch(e){if(e!=='stop')throw e}}
window.jump=(s,p)=>{wake();document.querySelector('#begin')?.remove();go(s,p)};
window.wipe=()=>{ORDER.forEach(id=>delete CAST.paint['page-'+id]);save();jump('pick')};
let mic;window.listenMic=async btn=>{try{wake();const m=await navigator.mediaDevices.getUserMedia({audio:true}),an=audio.createAnalyser(),d=new Uint8Array(512);audio.createMediaStreamSource(m).connect(an);let hot=0;clearInterval(mic);mic=setInterval(()=>{an.getByteTimeDomainData(d);let s=0;for(const x of d)s+=((x-128)/128)**2;hot=Math.sqrt(s/512)>.06&&!meter.on?hot+1:0;if(hot>2&&S.onLoud){hot=0;S.onLoud()}},50);btn.textContent='麦克风已开'}catch(e){btn.textContent='没打开麦克风'}};
requestAnimationFrame(tick);window.DBG=()=>({P,onTap,bubbles,INFO,ORDER});
}
