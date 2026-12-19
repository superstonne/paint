/* ================= 基本工具 ================= */
const $=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg',INK='#1c1c1e',TAU=Math.PI*2,ASKED=new URLSearchParams(location.search),SPEED=+ASKED.get('speed')||1;/* 检查时可以快放：?speed=4，快放没有配音 */
/* 所有的书：每个书文件往这里放一本。VOICES 是配音，按书分开，base 是公用的 */
const BOOKS=[],VOICES={};let BOOK=null;
/* 故事里一开始没有颜色，像没涂过的画纸：能涂的地方是白的，涂不了的装饰变成淡淡的灰。
   INKED 打开时才用原来的颜色：封面、脸上的嘴和红脸蛋。S.fx 里的水花、彩纸一直是彩色的 */
let INKED=false;
const colored=fn=>{const was=INKED;INKED=true;try{return fn()}finally{INKED=was}};
const pale=(c,line)=>{const m=/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c);if(!m)return c;const h=m[1].length===3?[...m[1]].map(x=>x+x).join(''):m[1],[a,b,d]=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)),l=a*.3+b*.59+d*.11;if(l<60)return c;const g=Math.round(255-(255-l)*(line?.5:.16)).toString(16).padStart(2,'0');return'#'+g+g+g};
const isBlank=parent=>!INKED&&parent&&(parent.id==='pic'||parent.ownerSVGElement&&parent.ownerSVGElement.id==='pic')&&!(typeof S!=='undefined'&&S.fx&&S.fx.contains(parent));
const add=(parent,tag,a={})=>{const e=document.createElementNS(NS,tag),blank=isBlank(parent);for(const k in a)e.setAttribute(k,blank&&(k==='fill'||k==='stop-color')?pale(String(a[k])):blank&&k==='stroke'?pale(String(a[k]),true):a[k]);parent&&parent.append(e);return e};
const set=(e,a)=>{for(const k in a)e.setAttribute(k,a[k])},f=n=>(+n).toFixed(1),rnd=(a,b)=>a+Math.random()*(b-a),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const LINE={stroke:INK,'stroke-width':6,'stroke-linejoin':'round','stroke-linecap':'round'};
const el=(x,y,a,b=a)=>`M${x-a} ${y}A${a} ${b} 0 1 1 ${x+a} ${y}A${a} ${b} 0 1 1 ${x-a} ${y}Z`;
const flip=d=>d.replace(/(-?[\d.]+) (-?[\d.]+)/g,(m,x,y)=>f(800-x)+' '+y);
const starPath=(x,y,r,q=.46)=>'M'+Array.from({length:10},(_,i)=>{const a=-Math.PI/2+i*Math.PI/5,k=i%2?r*q:r;return f(x+k*Math.cos(a))+' '+f(y+k*Math.sin(a))}).join('L')+'Z';
const shadeOf=(hex,k)=>{const t=k>0?255:0,a=Math.abs(k);return'#'+[1,3,5].map(i=>{const v=parseInt(hex.slice(i,i+2),16);return Math.round(v+(t-v)*a).toString(16).padStart(2,'0')}).join('')};
/* 粗细会变、能扭动的管子：触手、尾巴、胳膊、水草 */
function tube(pts,w){
  const at=(a,b,c,d,t)=>.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t),n=6,N=pts.length-1,c=[],p=k=>pts[clamp(k,0,N)];
  for(let i=0;i<N;i++)for(let j=0;j<n+(i===N-1?1:0);j++){const t=j/n;c.push([at(p(i-1)[0],p(i)[0],p(i+1)[0],p(i+2)[0],t),at(p(i-1)[1],p(i)[1],p(i+1)[1],p(i+2)[1],t),w[i]+(w[i+1]-w[i])*t])}
  const L=[],R=[];let a=0;
  c.forEach((q,i)=>{const u=c[Math.max(0,i-1)],v=c[Math.min(c.length-1,i+1)];a=Math.atan2(v[1]-u[1],v[0]-u[0]);const s=Math.sin(a)*q[2],o=Math.cos(a)*q[2];L.push([q[0]+s,q[1]-o]);R.unshift([q[0]-s,q[1]+o])});
  const e=c[c.length-1];for(let k=1;k<6;k++){const t=a-Math.PI/2+k*Math.PI/6;L.push([e[0]+e[2]*Math.cos(t),e[1]+e[2]*Math.sin(t)])}
  const o=L.concat(R),mid=(a,b)=>f((a[0]+b[0])/2)+' '+f((a[1]+b[1])/2);let d='M'+mid(o[o.length-1],o[0]);o.forEach((q,i)=>d+='Q'+f(q[0])+' '+f(q[1])+' '+mid(q,o[(i+1)%o.length]));
  return {d:d+'Z',mid:c,angle:a};
}

/* ================= 声音 ================= */
let audio;const wake=()=>{try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();audio.resume()}catch(e){}};
function tone(a,len=.14,b=a,vol=.1,type='sine',wait=0){if(!audio||MUTE.sound)return;const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+wait;o.type=type;o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(b,t+len);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0007,t+len);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+len+.03)}
const SFX={plop:()=>tone(rnd(300,520),.13,rnd(900,1300)),giggle:()=>[0,.1,.2,.3].forEach((w,i)=>tone(i%2?620:500,.12,i%2?480:700,.08,'triangle',w)),page:()=>{tone(900,.22,240,.05,'triangle')},
  splash:()=>{tone(520,.5,90,.14,'triangle');[.1,.2,.32,.45].forEach(w=>tone(rnd(400,700),.14,rnd(1000,1500),.06,'sine',w))},knock:()=>{tone(190,.12,120,.25,'triangle');tone(380,.06,240,.12,'square')},
  snap:()=>[0,.16,.32].forEach(w=>{tone(1300,.05,700,.08,'square',w)}),sob:()=>tone(520,.5,330,.07,'triangle'),shine:()=>[784,988,1175,1568,1976].forEach((n,i)=>tone(n,.5,n,.07,'sine',i*.09)),
  party:()=>[523,659,784,1047,784,1047,1319].forEach((n,i)=>tone(n,.28,n,.09,'triangle',i*.15)),night:()=>[659,587,523,440,392].forEach((n,i)=>tone(n,1.1,n,.06,'sine',i*.34))};

/* ================= 脸：所有角色共用，表情都在这里 ================= */
const makeFace=(...a)=>colored(()=>faceOf(...a));/* 嘴和红脸蛋一直有颜色，表情才看得清 */
function faceOf(parent,{x=400,y=262,k=1,eyes=null,cheek='#ff5f6d',mouth=58,brow=true,lash=false,gap=62,cheekGap=98,big=1,bead=false}){
  const g=add(parent,'g'),at=eyes||[[x-gap*k,y],[x+gap*k,y]],my=y+mouth*k,w=5.5*Math.max(.8,k);
  const L={...LINE,'stroke-width':w},cheeks=[-1,1].map(s=>add(g,'ellipse',{cx:x+s*cheekGap*k,cy:my+2*k,rx:25*k,ry:16*k,fill:cheek,opacity:.8}));
  const es=at.map(([ex,ey],i)=>{const q=add(g,'g');return{x:ex,y:ey,white:add(q,'ellipse',{cx:ex,cy:ey,rx:34*k*big,ry:40*k*big,fill:'#fff',...L,...(bead?{opacity:0}:{})}),pupil:add(q,'circle',{r:20*k,fill:INK}),shine:add(q,'circle',{r:7.5*k,fill:'#fff'}),dot:add(q,'circle',{r:3.6*k,fill:'#fff'}),lid:add(q,'path',{fill:'none',...L}),lash:lash?add(q,'path',{fill:'none',...L,'stroke-width':w*.8,d:[0,1].map(n=>{const s=i?1:-1;return`M${f(ex+s*(30-n*7)*k)} ${f(ey-(20+n*12)*k)}L${f(ex+s*(44-n*8)*k)} ${f(ey-(30+n*16)*k)}`}).join('')}):null}});
  const brows=brow?at.map(()=>add(g,'path',{fill:'none',...L})):[],hole=add(g,'path',{fill:'#7a1f3d',...L}),tongue=add(g,'ellipse',{fill:'#ff7d95'});
  const tears=[0,1,2,3].map(()=>add(g,'path',{fill:'#8fdcff',stroke:'#4bb4e6','stroke-width':2.5,visibility:'hidden'}));
  let blink=rnd(1,4),seed=rnd(0,9);
  return (t,{mood='calm',talk=false,look=[0,0]})=>{
    if(t>blink+.16)blink=t+rnd(1.8,4.6);
    const bl=t>blink?Math.abs((t-blink)/.08-1):1,arc=mood==='happy',nap=mood==='sleep',shut=arc||nap||bl<.35,v=b=>b?'visible':'hidden';
    es.forEach(e=>{[e.white,e.pupil,e.shine,e.dot].forEach(n=>n.setAttribute('visibility',v(!shut)));e.lid.setAttribute('visibility',v(shut));if(e.lash)e.lash.setAttribute('visibility',v(!shut));
      const px=e.x+look[0]*11*k,py=e.y+4*k+look[1]*11*k+(mood==='sad'?5*k:0);set(e.pupil,{cx:f(px),cy:f(py),r:f((mood==='wow'?16:20)*k*(bead?.92:big))});set(e.shine,{cx:f(px-6*k),cy:f(py-8*k)});set(e.dot,{cx:f(px+7*k),cy:f(py+7*k)});
      e.lid.setAttribute('d',arc?`M${f(e.x-26*k)} ${f(e.y+10*k)}Q${e.x} ${f(e.y-26*k)} ${f(e.x+26*k)} ${f(e.y+10*k)}`:`M${f(e.x-27*k)} ${e.y}Q${e.x} ${f(e.y+18*k)} ${f(e.x+27*k)} ${e.y}`)});
    brows.forEach((b,i)=>{const e=es[i],s=i?1:-1,up=mood==='wow'?16:arc?8:nap?-6:0,sl=mood==='sad'?13:0,by=e.y-58*k-up*k;b.setAttribute('d',`M${f(e.x-20*k)} ${f(by+(s<0?sl:-sl*.4)*k)}Q${e.x} ${f(by-12*k)} ${f(e.x+20*k)} ${f(by+(s>0?sl:-sl*.4)*k)}`)});
    const op=typeof talk==='number'?3+talk*30:talk?5+Math.abs(Math.sin(t*11+seed)*Math.cos(t*4.3+seed))*24:arc?20:mood==='wow'?24:0,wd=(op?(mood==='wow'&&!talk?17:24+op*.45):30)*k,o=op*k;
    hole.setAttribute('d',op&&mood==='sad'?`M${f(x-wd*.8)} ${f(my+14*k)}Q${x} ${f(my-16*k)} ${f(x+wd*.8)} ${f(my+14*k)}Q${f(x+wd*.7)} ${f(my+12*k+o)} ${x} ${f(my+12*k+o)}Q${f(x-wd*.7)} ${f(my+12*k+o)} ${f(x-wd*.8)} ${f(my+14*k)}Z`:op?`M${f(x-wd)} ${f(my)}Q${x} ${f(my+(mood==='wow'&&!talk?-o*.7:6*k-o*.12))} ${f(x+wd)} ${f(my)}Q${f(x+wd*.82)} ${f(my+o*1.35)} ${x} ${f(my+o*1.5)}Q${f(x-wd*.82)} ${f(my+o*1.35)} ${f(x-wd)} ${f(my)}Z`
      :mood==='sad'?`M${f(x-24*k)} ${f(my+14*k)}Q${x} ${f(my-10*k)} ${f(x+24*k)} ${f(my+14*k)}Q${x} ${f(my-10*k)} ${f(x-24*k)} ${f(my+14*k)}Z`:`M${f(x-30*k)} ${f(my+2*k)}Q${x} ${f(my+(nap?18:30)*k)} ${f(x+30*k)} ${f(my+2*k)}Q${x} ${f(my+(nap?18:30)*k)} ${f(x-30*k)} ${f(my+2*k)}Z`);
    set(tongue,{cx:x,cy:f(my+o*(mood==='sad'?.9:1.1)),rx:f(op>10?wd*.48:0),ry:f(op>10?o*.3:0)});
    tears.forEach((q,i)=>{const a=(t*.7+i*.25)%1,e=es[i%2];q.setAttribute('visibility',v(mood==='sad'&&!shut));const s=k*(.8+a*.9),X=e.x+(i%2?1:-1)*(26+a*16)*k,Y=e.y+(34+a*a*110)*k;set(q,{d:`M${f(X)} ${f(Y-15*s)}Q${f(X+13*s)} ${f(Y+4*s)} ${f(X)} ${f(Y+11*s)}Q${f(X-13*s)} ${f(Y+4*s)} ${f(X)} ${f(Y-15*s)}Z`,opacity:f(1-a*a)})});
  };
}


/* ================= 故事文字：中文、英文各一份。who 决定谁的嘴在动、用谁的声音 ================= */
let gidc=0;
const SET0={me:null,paint:{},lang:'zh'};
/* 在小画家里打开时，存档、返回和静音都由 App 管；在浏览器里打开就存在本地 */
const APP=window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.story,MUTE=window.MUTE||{};
let CAST={...SET0};try{CAST={...SET0,...JSON.parse((APP?window.SAVED:localStorage.getItem('turnip3'))||'{}')}}catch(e){}
/* 语言由 App 的设定决定，只显示那一种的书；浏览器里试英文：网址后面加 ?lang=en */
CAST.lang=(window.LANG||ASKED.get('lang'))==='en'?'en':'zh';document.documentElement.lang=CAST.lang;
const save=()=>{if(APP){APP.postMessage({save:JSON.stringify(CAST)});return}try{localStorage.setItem('turnip3',JSON.stringify(CAST))}catch(e){}};
/* 公用的话。每本书自己的话写在书里 */
const LINES0={'ask-me':['narr','来，做一个你自己！','Let us make you!'],'ask-who':['narr','哪一个是你呀？','Which one is you?']};
const lineOf=id=>BOOK&&BOOK.lines[id]||LINES0[id];
/* 颜色：和小画家同一份，三盒，每盒 14 种 */
const BOXES=[["鲜艳",[["红","#ff3b30"],["橙","#ff9f0a"],["黄","#ffd60a"],["草绿","#8fd14f"],["绿","#34c759"],["天蓝","#5ac8fa"],["蓝","#0a84ff"],["紫","#a259e6"],["粉","#ff8fa3"],["肤色","#ffd9b8"],["棕","#a2845e"],["灰","#8e8e93"],["黑","#1c1c1e"],["白","#ffffff"]]],["糖果",[["浅红","#ffb3ba"],["蜜桃","#ffcba4"],["奶油黄","#fff3a3"],["嫩绿","#d4f0a5"],["薄荷","#a8e6cf"],["冰蓝","#b5e8f7"],["雾蓝","#a9c9ff"],["淡紫","#c9b6f2"],["泡泡糖","#f5b8e8"],["桃红","#ff6fae"],["珊瑚","#ff7f6b"],["湖绿","#40d0c2"],["蓝紫","#7f7bff"],["奶茶","#e4d4c0"]]],["自然",[["深红","#b3261e"],["南瓜","#d9601a"],["芥末黄","#e0a800"],["橄榄","#7a8f2a"],["森林绿","#1e7a3c"],["孔雀绿","#0f6e78"],["深蓝","#1d4e9e"],["葡萄紫","#4b2e83"],["酒红","#8e2a5b"],["驼色","#c98f5a"],["咖啡","#6b4226"],["沙色","#f2c9a1"],["深灰","#4a4a4f"],["银灰","#c9ced6"]]]];
const EN_COLORS=["red","orange","yellow","light green","green","light blue","blue","purple","pink","peach","brown","gray","black","white"];/* 英文书里，第一盒的颜色念英文 */
const textOf=(id,lang)=>{const v=lineOf(id)[lang==='en'?2:1];return typeof v==='function'?v():v};

/* ================= 角色 ================= */
/* 没涂过的时候是什么颜色。涂过的以她涂的为准 */
const SK='#ffe0c8',DEF={grandpa:{hat:'#ffd98a',band:'#e2614f',beard:'#f4f4f8',skin:SK,shirt:'#fff1d6',pants:'#4f78b8',shoe:'#8a5a3a'},grandma:{hair:'#d9d7e2',skin:SK,dress:'#b59ae8',apron:'#fff6e4',shoe:'#7a5a9a'},
  girl:{hair:'#3a2c33',skin:SK,top:'#ff8fc0',hem:'#ffc7de',collar:'#ffffff',shoe:'#a65a7c',band:'#ffd45e',extra:'#ffd45e'},dog:{tail:'#e0a366',feet:'#e0a366',fur:'#e0a366',head:'#e0a366',belly:'#fff0d9',muzzle:'#fff0d9',patch:'#fff0d9',ear1:'#b87840',ear2:'#b87840'},
  cat:{tail:'#a9b6cf',feet:'#a9b6cf',fur:'#a9b6cf',head:'#a9b6cf',ear1:'#a9b6cf',ear2:'#a9b6cf',belly:'#f3f6ff',muzzle:'#f3f6ff'},mouse:{tail:'#cfc6dd',feet:'#cfc6dd',fur:'#cfc6dd',head:'#cfc6dd',ear1:'#cfc6dd',ear2:'#cfc6dd',inner:'#ffc2d8',belly:'#ffffff',muzzle:'#ffffff'}};
/* 画一块：k 是这一块的名字；同名的几块一起变 */
/* 白的就看不懂故事的东西，没涂时给一点点颜色，比如瓶子里的水。书里往这儿加 */
const FAINT={};
const colorOf=(who,k,own)=>(own||CAST.paint[who]||{})[k]||(INKED?(DEF[who]||{})[k]:(FAINT[who]||{})[k])||'#ffffff';
/* 景物也能涂：把一块图形交给 tint，起个名字 */
const tint=(e,k)=>{if(!INKED&&!e.hasAttribute('stroke'))set(e,{stroke:'#b9b9c4','stroke-width':4,'stroke-linejoin':'round'});/* 白的要有边才看得出来 */e.dataset.k=k;e.setAttribute('fill',colorOf('scene-'+BOOK.id,k));return e};
const brushFor=(g,who,own)=>(d,k,to=g)=>{const e=add(to,'path',{d,...LINE});if(!k){set(e,{fill:'none'});e.style.pointerEvents='none'}else{e.dataset.k=k;e.setAttribute('fill',colorOf(who,k,own))}return e};
const FACES=['M290 238C290 150 336 106 400 106C464 106 510 150 510 238C510 310 462 352 400 352C338 352 290 310 290 238Z','M302 226C302 140 342 102 400 102C458 102 498 140 498 226C498 322 454 372 400 372C346 372 302 322 302 226Z','M284 250C272 156 334 106 400 106C466 106 528 156 516 250C522 330 458 356 400 356C342 356 278 330 284 250Z','M288 222C286 140 336 102 400 102C464 102 514 140 512 222C508 290 448 366 400 374C352 366 292 290 288 222Z'];
const FRINGE='M284 246C268 130 338 88 400 88C462 88 532 130 516 246C492 222 474 202 466 174C430 204 352 210 322 182C316 210 304 230 284 246Z',CAP='M284 238C270 130 338 88 400 88C462 88 530 130 516 238C504 206 470 192 400 192C330 192 296 206 284 238Z';
const ball=(p,list)=>list.forEach(([x,y,q])=>p(el(x,y,q,q),'hair'));
const HAIRS=[
  {back:p=>p('M400 92C274 92 254 200 260 300C264 372 240 402 222 416C296 446 350 424 360 380L440 380C450 424 504 446 578 416C560 402 536 372 540 300C546 200 526 92 400 92Z','hair'),front:p=>p(FRINGE,'hair')},
  {tails:true,back:p=>p(el(400,232,122,128),'hair'),front:p=>{p(FRINGE,'hair');[288,512].forEach(x=>p(el(x,168,17,17),'band'))}},
  {back:p=>{p(el(400,232,122,128),'hair');[300,500].forEach(x=>p(el(x,118,46,44),'hair'))},front:p=>p(FRINGE,'hair')},
  {back:p=>p('M400 90C268 90 258 190 264 296C266 344 300 348 322 340L478 340C500 348 534 344 536 296C542 190 532 90 400 90Z','hair'),front:p=>p(CAP,'hair')},
  {back:p=>p(el(400,212,118,108),'hair'),front:p=>p('M288 216C274 120 338 80 404 84C472 86 528 124 512 216L492 178L470 198L446 166L420 194L392 160L366 192L340 168L314 200Z','hair')},
  {back:p=>ball(p,[[292,300,40],[276,236,44],[284,170,44],[508,300,40],[524,236,44],[516,170,44]]),front:p=>ball(p,[[318,124,42],[482,124,42],[364,100,42],[436,100,42],[400,112,40]])}
];
const EYES=[{lash:true},{},{bead:true},{big:1.2,lash:true}];
const CLOTHES=[
  {leg:'skin',arm:'skin',body:p=>{p('M352 358Q400 344 448 358L514 488Q400 520 286 488Z','top');p('M306 448Q400 478 494 448L514 488Q400 520 286 488Z','hem');p('M352 358Q400 344 448 358L442 378Q400 398 358 378Z','collar')}},
  {leg:'hem',arm:'top',lw:25,body:p=>{p('M338 362Q400 342 462 362L486 496Q400 516 314 496Z','top');p('M354 404H446L480 500Q400 522 320 500Z','hem');p('M352 362L362 410M448 362L438 410');[366,434].forEach(x=>p(el(x,414,6),'collar'))}},
  {leg:'skin',arm:'top',body:p=>{p('M350 358Q400 344 450 358C470 420 530 470 556 530Q400 566 244 530C270 470 330 420 350 358Z','top');p('M262 498Q296 520 330 500Q364 524 400 504Q436 524 470 500Q504 520 538 498L556 530Q400 566 244 530Z','hem');p('M400 432C384 412 356 418 360 440C364 458 388 468 400 480C412 468 436 458 440 440C444 418 416 412 400 432Z','collar')}},
  {leg:'hem',arm:'top',lw:22,cape:p=>p('M346 356C280 420 240 480 222 548Q400 520 578 548C560 480 520 420 454 356Z','collar'),body:p=>{p('M338 362Q400 342 462 362L478 470H322Z','top');p('M322 462H478L484 504Q400 522 316 504Z','hem');p(starD(400,414,28),'collar')}}
];
const starD=(x,y,q)=>starPath(x,y,q,.5);
const EXTRAS=[null,p=>{[359,441].forEach(x=>p(el(x,258,40,40)));p('M396 256Q400 250 404 256')},p=>{for(let i=0;i<5;i++)p(el(f1(470+20*Math.cos(i*1.257)),f1(128+20*Math.sin(i*1.257)),15,15),'extra');p(el(470,128,11,11),'band')},p=>p('M326 112L312 44L352 72L400 22L448 72L488 44L474 112Q400 130 326 112Z','extra')];
const f1=n=>+n.toFixed(1);
const arms0=(a,s,t,i)=>{const m=i?1:-1;if(a.hold)return[[m*46,376],[-70+i*24,396+i*8],[-(a.reach||170),404+i*16]];if(a.pose==='cheer'||s.act==='hop')return[[m*52,374],[m*112,346],[m*142,286+Math.sin(t*12+i)*14]];if(a.pose==='call')return[[m*52,374],[m*104,338],[m*70,300]];return[[m*52,374],[m*88,420],[m*104,458+Math.sin(t*2.2+i)*5]]};
function people(g,who,o){
  const p=brushFor(g,who,o.paint);o.cape&&o.cape(p);o.back(p);const legs=[1,-1].map(()=>({leg:p('',o.leg),shoe:p('','shoe')}));o.body(p);const arms=[1,-1].map(()=>p('',o.arm));
  p(o.head||FACES[0],'skin');o.hair(p);const face=makeFace(g,{x:400,y:o.eye||256,k:.66,mouth:o.mouth||56,cheek:'#ff8fa3',...(o.eyes||{})});g.lastChild.style.pointerEvents='none';o.front&&o.front(p);
  return{base:566,update(t,a,s){legs.forEach((l,i)=>{const k=a.walking?Math.sin(t*11+i*Math.PI)*24:a.hold?(i?16:-10):0,x=400+(i?32:-32),w=o.lw||18;l.leg.setAttribute('d',tube([[x,470],[x+k*.4,512],[x+k,546]],[w,w-2,w-3]).d);l.shoe.setAttribute('d',el(+f(x+k-6),554,28,15))});
    arms.forEach((q,i)=>q.setAttribute('d',tube(arms0(a,s,t,i).map(([x,y])=>[400+x,y]),[19,17,16]).d));o.move&&o.move(t,s);face(t,s)}}}
function beast(g,who,o){
  const p=brushFor(g,who),tail=p('','tail');o.ears(p);[1,-1].forEach(m=>p(el(400+m*48,548,40,22),'feet'));p('M306 440C306 360 350 330 400 330C450 330 494 360 494 440C494 520 456 556 400 556C344 556 306 520 306 440Z','fur');p('M344 462C344 410 368 390 400 390C432 390 456 410 456 462C456 516 432 542 400 542C368 542 344 516 344 462Z','belly');
  const arms=[1,-1].map(()=>p('','fur'));p('M268 260C268 180 326 148 400 148C474 148 532 180 532 260C532 330 474 364 400 364C326 364 268 330 268 260Z','head');o.mark(p);p(el(400,310,60,42),'muzzle').setAttribute('stroke','none');
  const face=makeFace(g,{x:400,y:246,k:.7,mouth:88,brow:false,cheek:'#ff9db0',cheekGap:128});g.lastChild.style.pointerEvents='none';add(g,'ellipse',{cx:400,cy:288,rx:17,ry:12,fill:o.nose||INK}).style.pointerEvents='none';o.over&&o.over(p);
  return{base:566,update(t,a,s){const w=Math.sin(t*(o.wag||5))*(16+s.energy*18);tail.setAttribute('d',tube(o.tail(w),o.tw).d);arms.forEach((q,i)=>q.setAttribute('d',tube(arms0(a,s,t,i).map(([x,y])=>[400+x,y+4]),[20,18,16]).d));face(t,s)}}}
/* 故事里探头出来的四个小朋友，点哪个就是哪个 */
const KIDS=[{me:{hair:1,clothes:0},paint:{}},{me:{hair:4,clothes:1},paint:{hair:'#33333a',top:'#8fd3ff',hem:'#4f78b8',collar:'#ffd45e',shoe:'#8a5a3a'}},{me:{hair:0,clothes:2},paint:{hair:'#6b4226',top:'#b48cf2',hem:'#dccbff',collar:'#ffffff',shoe:'#7a5a9a'}},{me:{hair:3,clothes:3},paint:{hair:'#a2542f',top:'#ffd45e',hem:'#34a06a',collar:'#ff6b5a',shoe:'#8a5a3a'}}];
const ME0={face:0,hair:1,eyes:0,clothes:0,extra:0};
const RIG={
  grandpa:g=>people(g,'grandpa',{leg:'pants',arm:'shirt',lw:25,eye:250,mouth:76,back:p=>[290,510].forEach(x=>p(el(x,240,28,42),'beard')),body:p=>{p('M338 362Q400 342 462 362L486 496Q400 516 314 496Z','shirt');p('M354 404H446L480 500Q400 522 320 500Z','pants');p('M352 362L362 410M448 362L438 410');[366,434].forEach(x=>p(el(x,414,6),'band'))},
    hair:p=>{p('M306 168C304 78 346 44 400 44C454 44 496 78 494 168Q400 194 306 168Z','hat');p('M303 168Q400 196 497 168L494 142Q400 166 306 142Z','band');p('M226 178C260 150 300 156 400 168C500 156 540 150 574 178C560 206 480 204 400 204C320 204 240 206 226 178Z','hat')},front:p=>p('M400 290C378 274 340 280 324 306C346 322 384 320 400 304C416 320 454 322 476 306C460 280 422 274 400 290Z','beard')}),
  grandma:g=>people(g,'grandma',{leg:'skin',arm:'dress',eye:254,back:p=>{p(el(400,80,52,46),'hair');p(el(400,226,124,124),'hair')},body:p=>{p('M346 358Q400 344 454 358L522 500Q400 528 278 500Z','dress');p('M356 400H444L478 506Q400 522 322 506Z','apron');p('M372 440Q400 470 428 440')},
    hair:p=>p('M286 240C270 130 338 90 400 90C462 90 530 130 514 240C500 190 452 166 400 166C348 166 300 190 286 240Z','hair'),front:p=>{[359,441].forEach(x=>p(el(x,258,36,36)));p('M395 256Q400 250 405 256')}}),
  girl(g,own={}){const M=own.me||CAST.me||ME0,H=HAIRS[M.hair]||{back(){},front(){}},C=CLOTHES[M.clothes],X=m=>x=>400+m*(x-400);let tails=[];
    return people(g,'girl',{paint:own.paint,leg:C.leg,arm:C.arm,lw:C.lw,body:C.body,cape:C.cape,head:FACES[M.face],eyes:EYES[M.eyes],back:p=>{if(H.tails)tails=[1,-1].map(()=>p('','hair'));H.back(p)},hair:H.front,front:EXTRAS[M.extra],
      move:(t,s)=>{const sw=Math.sin(t*2.1)*8+s.energy*Math.sin(t*14)*16;tails.forEach((q,i)=>{const x=X(i?-1:1);q.setAttribute('d',tube([[x(292),170],[x(232),212+sw*.2],[x(214),280],[x(236+sw),350]],[20,38,34,7]).d)})}})},
  dog:g=>beast(g,'dog',{wag:11,tail:w=>[[480,500],[540,470],[566+w,410]],tw:[20,17,12],ears:()=>{},mark:p=>p('M430 186C470 180 506 210 500 258C492 292 440 290 430 252Z','patch'),over:p=>{const d='M292 176C240 176 222 250 238 318C256 340 288 316 292 272C294 240 300 208 318 190Z';p(d,'ear1');p(flip(d),'ear2')}}),
  cat:g=>beast(g,'cat',{nose:'#ff8fa3',wag:2.4,tail:w=>[[476,520],[560,520],[584,440+w*.4],[556+w,380]],tw:[17,17,16,12],ears:p=>{const d='M284 210L276 108L360 160Z';p(d,'ear1');p(flip(d),'ear2')},mark:p=>['M372 152L380 190M400 148V196M428 152L420 190'].forEach(d=>p(d)),over:p=>p('M322 306L262 296M322 322L264 330M478 306L538 296M478 322L536 330')}),
  mouse:g=>beast(g,'mouse',{nose:'#ff8fa3',wag:3,tail:w=>[[470,530],[560,540],[620,490+w*.4],[660+w,510]],tw:[8,8,7,5],ears:p=>[[290,'ear1'],[510,'ear2']].forEach(([x,k])=>{p(el(x,160,66,64),k);p(el(x,164,40,39),'inner')}),mark:()=>{},over:p=>p('M326 310L276 304M474 310L524 304')})
};
/* 画图鉴、封面时，每个角色占多大一块 */
class Actor{
  constructor(layer,o){Object.assign(this,{mood:'calm',s:.42,lean:0},o);this.g=add(layer,'g',{style:'cursor:pointer'});this.in=add(this.g,'g');this.g.dataset.who=o.who;this.rig=RIG[o.who](this.in,{me:o.me,paint:o.paint});this.cx=o.from!=null?o.from:o.x;this.energy=0;this.talk=false;this.ph=rnd(0,6);this.rot=0;this.g.addEventListener('pointerdown',e=>{e.stopPropagation();this.tap?this.tap():tapped(this)})}
  redress(){this.in.innerHTML='';this.rig=RIG[this.who](this.in,{})}
  play(name='hop'){if(!this.act)this.act={name,len:name==='hop'?.8:1.3}}
  update(t,dt){
    const gap=this.x-this.cx,v=this.speed||260;this.walking=Math.abs(gap)>3;this.cx+=Math.abs(gap)<v*dt?gap:Math.sign(gap)*v*dt;let y=0,r=0,sx=1+Math.sin(t*2+this.ph)*.011,sy=2-sx,q=0;
    if(this.walking||this.march)y-=Math.abs(Math.sin(t*10+this.ph))*8;if(this.march)this.walking=true;
    if(this.act){if(this.act.at==null)this.act.at=t;q=(t-this.act.at)/this.act.len;if(q>=1){this.act=null;q=0}}const n=this.act&&this.act.name;
    if(n==='hop'){const j=Math.abs(Math.sin(q*Math.PI*2));y-=j*44*(q<.5?1:.5);sy-=(1-Math.min(1,j*3))*.08;sx+=(1-Math.min(1,j*3))*.07}if(n==='wiggle')r+=Math.sin(q*Math.PI*9)*7*(1-q);
    if(this.tickle){this.tickle=Math.max(0,this.tickle-dt*1.6);r+=Math.sin(t*38)*5*this.tickle}
    if(this.dance){y-=Math.abs(Math.sin(t*6+this.ph))*18;r+=Math.sin(t*6+this.ph)*5}
    this.rot+=((this.fall?62:this.lean)-this.rot)*Math.min(1,dt*(this.fall?11:9));this.energy+=((n||this.dance?1:0)-this.energy)*Math.min(1,dt*6);
    set(this.g,{transform:`translate(${f(this.cx)} ${f(this.y+y+(this.fall?-14:0))}) rotate(${f(r+this.rot)}) scale(${(sx*this.s).toFixed(3)} ${(sy*this.s).toFixed(3)})`});if(!this.rig.flat)set(this.in,{transform:`translate(-400 ${-this.rig.base})`});
    this.rig.update(t,this,{talk:this.talk===true&&meter.on?meter.v:this.talk,mood:n&&!this.fall?'happy':this.mood,energy:this.energy,look:this.look||[-.7,.1],act:n});
  }
}

/* ================= 说话：家人的声音优先，没有就用系统朗读。嘴巴跟着音量动 ================= */
const meter={on:false,v:0,node:null};let alive=0;
const packed=key=>(BOOK&&VOICES[BOOK.id]||{})[key]||(VOICES.base||{})[key];
const loadVoice=id=>new Promise(r=>{if(VOICES[id])return r();const s=document.createElement('script');s.src=id+'-voice.js';s.onload=r;s.onerror=()=>{s.remove();r()};document.body.append(s)});
/* 检查用：哪些话还没有配音 */
async function missing(){const out=[];for(const b of BOOKS){await loadVoice(b.id);BOOK=b;for(const l of['zh','en'])for(const k of[...Object.keys(b.lines),...Object.keys(LINES0),...Object.keys(b.words).map(w=>'w-'+w)])if(!packed(l+':'+k))out.push(b.id+' '+l+':'+k)}BOOK=null;return out.join()}
const wait=ms=>new Promise(r=>setTimeout(r,ms/SPEED));
/* 过一会儿做：已经离开这个故事就不做了 */
const later=(ms,fn)=>{const my=alive;setTimeout(()=>my===alive&&fn(),ms/SPEED)};
const MALE=/yunxi|yunjian|yunyang|yunye|kangkang|guy|davis|ryan|eric|david|mark/i;
function pickVoice(lang,who){const man=who==='grandpa'||who==='dog',vs=speechSynthesis.getVoices().filter(v=>lang==='en'?/^en[-_](US|GB)/i.test(v.lang):/^zh[-_]CN/i.test(v.lang));const score=v=>(/natural|premium|enhanced|优质|增强/i.test(v.name)?10:0)+(MALE.test(v.name)===man?4:0)+(/xiaoxiao|xiaoyi|aria|jenny|ana/i.test(v.name)&&!man?1:0);return vs.sort((a,b)=>score(b)-score(a))[0]}
const PITCH={narr:1.05,grandpa:.75,grandma:.95,girl:1.4,dog:1.05,cat:1.5,mouse:1.85};
let turnNo=0;
async function voice(key,text,lang,who,onlen){
  hush();const turn=turnNo;/* 一次只有一个声音 */
  if(MUTE.speech||SPEED>1)return false;
  const b64=packed(key);
  if(b64&&audio){const raw=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),buf=await audio.decodeAudioData(raw.buffer);if(turn!==turnNo)return true;const src=audio.createBufferSource(),an=audio.createAnalyser();an.fftSize=512;src.buffer=buf;src.connect(an).connect(audio.destination);meter.node=an;meter.on=true;onlen(buf.duration*1000);await new Promise(r=>{src.onended=r;src.start();const late=()=>setTimeout(()=>resting?late():r(),buf.duration*1000+1500);late();voice.stop=()=>{try{src.stop()}catch(e){}r()}});meter.on=false;return true}
  if(!APP&&audio&&'speechSynthesis'in window){const v=pickVoice(lang,who);if(v){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text.replace(/[“”]/g,''));u.voice=v;u.lang=v.lang;u.rate=lang==='en'?.8:.9;u.pitch=/natural/i.test(v.name)?1+((PITCH[who]||1)-1)*.4:PITCH[who]||1;await Promise.race([new Promise(r=>{u.onend=u.onerror=r;voice.stop=r;speechSynthesis.speak(u)}),wait(text.length*(lang==='en'?130:420)+2500)]);return true}}
  return false}
let resting=false;
/* 休息提醒弹出来、切到后台时停住，回来接着讲 */
window.nap=on=>{resting=on;if(audio)on?audio.suspend():audio.resume()};
document.addEventListener('visibilitychange',()=>nap(document.hidden));addEventListener('pointerdown',()=>{if(audio&&!resting&&audio.state!=='running')audio.resume()},true);
function hush(){turnNo++;voice.stop&&voice.stop();if('speechSynthesis'in window)speechSynthesis.cancel();meter.on=false}
const langNow=()=>CAST.lang;
let talking=0,lastSaid=null;
async function say(id){
  const before=alive;await calm();check(before);talking++;lastSaid=id;try{await sayNow(id)}finally{talking--}}
async function sayNow(id){
  const my=alive,lang=langNow(),text=textOf(id,lang),who=lineOf(id)[0],P=$('text');P.innerHTML='';
  const bits=(lang==='en'?text.match(/\S+\s*/g):[...text]).map(c=>{const b=document.createElement('b');b.textContent=c;P.append(b);return b}),loud=b=>/[\u4e00-\u9fa5A-Za-z]/.test(b.textContent)?(lang==='en'?1.7:1):/[，。！？]/.test(b.textContent)?.9:.1,sum=bits.reduce((n,b)=>n+loud(b),0);let timers=[];
  const light=ms=>{timers.forEach(clearTimeout);let t=0;timers=bits.map(b=>{const at=t;t+=loud(b)/sum*ms*.96;return setTimeout(()=>b.classList.add('on'),at/SPEED)})};
  const est=sum*(lang==='en'?250:235)+200;light(est);const mouths=[...S.team,...S.props].filter(a=>who.split('+').includes(a.who));mouths.forEach(a=>a.talk=true);
  await Promise.all([voice(lang+':'+id,text,lang,who,light),wait(packed(lang+':'+id)&&SPEED===1?0:est)]);mouths.forEach(a=>a.talk=false);if(my===alive){timers.forEach(clearTimeout);bits.forEach(b=>b.classList.add('on'))}
  check(my);await wait(420);check(my)}
const check=my=>{if(my!==alive)throw'stop'};
let cardT=0;
async function word(w,flow){if(!BOOK.words[w])return;const [zh,en]=BOOK.words[w],c=$('card'),my=alive;c.innerHTML=CAST.lang==='en'?`<b>${en}</b>`:`<b>${zh}</b><i>${en}</i>`;c.classList.add('on');const n=++cardT;S.met&&S.met.add(w);
  if(CAST.lang!=='en'&&!flow)await voice('zh:w-'+w,zh,'zh','narr',()=>{});check(my);await voice('en:w-'+w,en,'en','narr',()=>{})
  ;await wait(900);if(n===cardT)c.classList.remove('on');check(my)}

/* ================= 舞台 ================= */
const S={team:[],props:[],kids:[]},GY=446;/* GY：地面的高度 */
const GRAD=(v,list)=>{const id='k'+Math.random().toString(36).slice(2),q=add(v,'linearGradient',{id,x1:0,y1:0,x2:0,y2:1});list.forEach((c,i)=>add(q,'stop',{offset:i/(list.length-1),'stop-color':c}));return`url(#${id})`};
/* 草叶这样的细线涂不了，跟着那一块的颜色深一点 */
const shades=k=>{const c=(CAST.paint['scene-'+BOOK.id]||{})[k];if(c)document.querySelectorAll(`#pic [data-shade="${k}"]`).forEach(e=>e.setAttribute('stroke',shadeOf(c,c==='#ffffff'?-.2:-.22)))};
/* 现成的景：每本书挑着用，也可以自己画 */
const SCENE={
  /* 天空也能涂。night：没涂时也留着颜色，不然看不出是晚上 */
  sky(v,colors=['#9fe0ff','#e9faff'],night=false){const e=add(v,'rect',{y:-60,width:800,height:700}),c=(CAST.paint['scene-'+BOOK.id]||{}).sky;e.dataset.k='sky';e.setAttribute('fill',c||(night||INKED?colored(()=>GRAD(v,colors)):'#ffffff'));return e},
  sun(v,x=690,y=60){add(v,'circle',{cx:x,cy:y,r:92,fill:'#fff6c9',opacity:.7}).style.pointerEvents='none';tint(add(v,'circle',{cx:x,cy:y,r:50}),'sun')},
  clouds(v,list=[[120,60,1],[420,26,.7],[600,120,.55]]){S.clouds=list.map(([x,y,s])=>({x,y,s,e:tint(add(v,'path',{d:'M-64 22A30 30 0 0 1 -48 -22A44 44 0 0 1 32 -34A38 38 0 0 1 68 22Z'}),'cloud')}))},
  hills(v){const g=S.hills=add(v,'g');tint(add(g,'path',{d:'M-400 420Q-160 270 80 380Q280 250 520 372Q760 260 1200 400V620H-400Z'}),'hill');return g},
  ground(w){return tint(add(w,'path',{d:'M-900 410Q0 384 500 402T2000 396V900H-900Z'}),'grass')},
  tufts(w,ok=()=>true,color='#6fb552',n=26){for(let i=0;i<n;i++){const x=rnd(-200,1100),y=rnd(470,560);if(ok(x,y))add(w,'path',{d:`M${f(x-7)} ${f(y)}L${f(x-9)} ${f(y-13)}M${f(x)} ${f(y)}V${f(y-18)}M${f(x+7)} ${f(y)}L${f(x+10)} ${f(y-12)}`,stroke:color,'stroke-width':4,'stroke-linecap':'round','data-shade':'grass'}).style.pointerEvents='none'}shades('grass')},
  flowers(w,list=[[70,486,'#ff9fc6'],[420,520,'#ffd45e'],[560,500,'#fff'],[760,514,'#ff9fc6']]){list.forEach(([x,y,c])=>{const edge=INKED?{}:{stroke:'#b9b9c4','stroke-width':2.5};for(let i=0;i<5;i++)tint(add(w,'circle',{cx:f(x+8*Math.cos(i*1.257)),cy:f(y+8*Math.sin(i*1.257)),r:6,...edge}),'flower');tint(add(w,'circle',{cx:x,cy:y,r:5,...edge}),'pollen')})}
};
/* 搭舞台：书的 scene 画好景，要有 S.world（会跟着镜头动的那一层）；人和东西放 S.team、S.props */
function build(){
  const v=$('pic');v.innerHTML='';for(const k in S)delete S[k];Object.assign(S,{team:[],props:[],kids:[],cycle:null,parts:[],mode:'',met:new Set(),cam:{x:330,z:1.3},to:{x:330,z:1.3},floor:GY+26});
  v.dataset.who='scene-'+BOOK.id;BOOK.scene(v);Object.assign(S.cam,S.to);S.fx=S.fx||add(S.world,'g');
  S.hand=add(S.world,'g',{visibility:'hidden',style:'pointer-events:none'});add(S.hand,'circle',{r:40,fill:'#fff',opacity:.55});add(S.hand,'path',{d:'M-12 44C-30 34 -44 12 -36 4C-30 -2 -22 4 -16 12V-34C-16 -46 2 -46 2 -34V-4C4 -14 20 -12 20 0C24 -8 36 -4 36 6V22C36 38 26 46 18 50Z',fill:'#fff',...LINE,'stroke-width':5});
}
function burst(x,y,n,colors,up=420){for(let i=0;i<n;i++){const c=colors[i%colors.length];S.parts.push({x:x+rnd(-50,50),y,vx:rnd(-260,260),vy:rnd(-up,-up*.35),r:rnd(5,13),e:add(S.fx,'circle',{fill:c}),life:rnd(.9,1.7),age:0})}}
/* 彩纸撒在镜头看得到的地方 */
function confetti(){const X=S.to.x-400/S.to.z,W=800/S.to.z;const C=['#ff6b6b','#ffd45e','#6bcb77','#4dabf7','#f783ac'];for(let i=0;i<60;i++)S.parts.push({x:rnd(X,X+W),y:rnd(-420,0),vx:rnd(-20,20),vy:rnd(90,170),r:7,e:add(S.fx,'rect',{width:11,height:15,rx:3,fill:C[i%5]}),life:6,age:0,paper:true})}
/* 现在只让孩子做一件事：小手在哪儿，就点哪儿 */
let hint=null;const point=(x,y,up=0)=>{hint=x==null?null:{x,y,up};S.hand.setAttribute('visibility',hint?'visible':'hidden')};
const HELP=[7000,8000,5000,3000].map(n=>n/SPEED);/* 第几次没反应，等多久 */
/* 等她点 n 下，每一下做 each(第几下, 点到的角色)；一直不点就提醒，再不点就替她做 */
const until=(n,each,ask)=>new Promise((ok,no)=>{
  const my=alive;let left=n,busy=0,lazy=0,timer,over=false;
  const nap=()=>{clearTimeout(timer);if(over)return;timer=setTimeout(()=>{if(my!==alive)return;if(pot.on)return nap();lazy++;S.big=true;setTimeout(()=>S.big=false,1600);if(lazy>=3)hit(true);else if(ask&&lazy<3)say(ask).catch(()=>{});nap()},HELP[Math.min(lazy,3)])};
  const hit=(auto,a)=>{if(over)return;if(my!==alive)return no('stop');const t=performance.now();if(t<busy)return;busy=t+430/SPEED;if(!auto)lazy=0;nap();each(n-left,a);if(--left<=0){over=true;S.onTap=null;clearTimeout(timer);point();hush();setTimeout(()=>calm().then(()=>my===alive?ok():no('stop')),520/SPEED)}};
  S.onTap=a=>hit(false,a);S.kill=()=>{over=true;clearTimeout(timer);no('stop')};nap()});
function tapped(a){if(a.kid!=null){S.onPick&&S.onPick(a);return}if(S.onTap){S.onTap(a);return}if(BOOK&&BOOK.tap&&BOOK.tap(a))return;a.play(a.rig.flat?'wiggle':'hop');SFX.giggle();if(S.mode==='free')word(a.who).catch(()=>{})}

/* ================= 涂色：手里有颜色，点就是涂；没有颜色，点就是玩 ================= */
const HOLD=3000/SPEED;/* 停多久不涂，颜色就自动放下。试玩时主要调这个 */
const pot={on:false,color:null,box:0,timer:0},calm=async()=>{while(pot.on)await wait(100)};
function palette(){
  const W=$('swatches'),B=$('boxes'),night=document.body.classList.contains('night');W.innerHTML='';B.innerHTML='';document.body.style.setProperty('--hold',HOLD+'ms');
  BOXES[pot.box][1].forEach(([name,c],i)=>{const b=document.createElement('button'),q=document.createElement('i');b.ariaLabel=name;b.dataset.c=c;q.style.background=c;if(c==='#ffffff')q.style.setProperty('--line','#c7c7cc');if(night&&['#1c1c1e','#4b2e83','#4a4a4f'].includes(c))q.style.setProperty('--line','#ffffff80');b.append(q);b.onpointerdown=e=>{e.preventDefault();wake();take(c,i);dragFrom=true};W.append(b)});
  BOXES.forEach(([name,list],i)=>{const b=document.createElement('button'),q=document.createElement('span');b.ariaLabel=name+'的颜色';[0,2,4,6].forEach(n=>{const d=document.createElement('i');d.style.background=list[n][1];q.append(d)});b.append(q);b.classList.toggle('on',i===pot.box);b.onpointerdown=e=>{e.preventDefault();wake();putDown();pot.box=i;tone(480+i*120,.08,undefined,.1);palette();if(!talking&&CAST.lang==='zh')voice('zh:box-'+i,name+'的颜色','zh','narr',()=>{})};B.append(b)})}
let dragFrom=false;
function take(c,i){
  pot.on=true;pot.color=c;document.body.classList.add('painting');document.body.style.setProperty('--pot',c==='#ffffff'?'#c7c7cc':c);tone(400+i*45,.09,undefined,.12);ring();
  /* 故事正在说话就不抢，只响一声 */
  if(!talking){const key=CAST.lang==='en'?(pot.box?null:'en'):'zh';if(key)voice(key+':c-'+c.slice(1),key==='en'?EN_COLORS[i]:BOXES[pot.box][1][i][0],key,'narr',()=>{})}}
/* 选中的圈慢慢变细，圈没了就是放下了 */
function ring(){clearTimeout(pot.timer);$('swatches').querySelectorAll('button').forEach(b=>{b.classList.remove('going');b.classList.toggle('on',b.dataset.c===pot.color)});void $('swatches').offsetWidth;if($('desk').dataset.mode==='make')return;/* 打扮自己时只有涂色，不用放下 */$('swatches').querySelector('.on')?.classList.add('going');pot.timer=setTimeout(()=>{if(pressing)return ring();tone(480,.1,320,.06);putDown()},HOLD)}
function putDown(){clearTimeout(pot.timer);pot.on=false;pot.color=null;document.body.classList.remove('painting');$('swatches').querySelectorAll('button').forEach(b=>b.classList.remove('on','going'))}
/* 手指点不准，就找旁边最近的一块。还没走过来的人不能涂 */
function blockAt(x,y){const u=$('paper').clientWidth/768;let sky=null;/* 点在天上、旁边又有东西，就算点那个东西 */for(const q of[0,13,26])for(let i=0;i<(q?8:1);i++){const e=document.elementFromPoint(x+q*u*Math.cos(i*TAU/8),y+q*u*Math.sin(i*TAU/8)),k=e&&e.closest&&e.closest('#paper [data-k]');if(k&&!k.closest('[data-guest]')){if(k.dataset.k!=='sky')return k;sky=sky||k;if(q>13)return sky}}return sky}
let lastBlock=null;
function paintAt(x,y,moving){
  const e=blockAt(x,y);if(!e){if(!moving)ring();return}const owner=e.closest('[data-who]'),who=owner.dataset.who,k=e.dataset.k;if(moving&&lastBlock===who+k)return;lastBlock=who+k;ring();
  if(colorOf(who,k)===pot.color){tone(300,.06,undefined,.08);return}
  (CAST.paint[who]=CAST.paint[who]||{})[k]=pot.color;save();$('paper').querySelectorAll(`[data-who="${who}"]`).forEach(g=>g.querySelectorAll(`[data-k="${k}"]`).forEach(q=>{if(q.closest('[data-who]')===g)q.setAttribute('fill',pot.color)}));if(BOOK&&who==='scene-'+BOOK.id)shades(k);tone(520,.16,900,.16);
  const a=[...S.props,...S.team,ROOM.me].find(q=>q&&q.g===owner);if(a&&!a.act&&!a.hold)a.play('wiggle');else if(a)a.tickle=1;
  const svg=e.ownerSVGElement,m=svg.getScreenCTM().inverse(),c=add(svg,'circle',{cx:f(x*m.a+m.e),cy:f(y*m.d+m.f),r:8,fill:'none',stroke:pot.color==='#ffffff'?'#c7c7cc':pot.color,'stroke-width':9});c.style.pointerEvents='none';const a0=performance.now(),grow=()=>{const q=(performance.now()-a0)/420;if(q>=1)return c.remove();set(c,{r:f(8+q*62),opacity:f(1-q),'stroke-width':f(9*(1-q)+1)});requestAnimationFrame(grow)};grow()}

/* 让她自己上场。第一次：四个小朋友探头，点哪个就是哪个；以后直接上。make 返回她的 Actor（who:'girl'），站哪儿、多大由书定
   to 是这时候的镜头，xs 是四个小朋友站的位置 */
async function chooseMe(make,{z=.84,x=30+400/z,xs=[566,678,790,902],y=GY+18,s=.35}={}){
  if(CAST.me)return make();
  const my=alive;S.to={z,x};S.kids=KIDS.map((k,i)=>{const a=new Actor(S.top,{who:'girl',me:{...ME0,...k.me},paint:{},kid:i,x:xs[i],y,s,from:xs[i]+620,mood:'happy',speed:560});a.pose=i%2?null:'cheer';a.g.dataset.guest=1;return a});SFX.plop();
  while(S.kids.some(a=>Math.abs(a.x-a.cx)>4)){await wait(60);check(my)}say('ask-who').catch(()=>{});S.cycle=S.kids;
  const one=await new Promise((ok,no)=>{let n=0,timer;const again=()=>{timer=setTimeout(()=>{if(my!==alive)return;if(pot.on)return again();if(++n>=3)return S.onPick(S.kids[0]);if(n===1)say('ask-who').catch(()=>{});again()},7000/SPEED)};S.kill=()=>{clearTimeout(timer);no('stop')};S.onPick=a=>{clearTimeout(timer);S.onPick=null;my===alive?ok(a):no('stop')};again()});
  S.cycle=null;point();hush();SFX.shine();CAST.me={...ME0,...KIDS[one.kid].me};CAST.paint.girl={};save();covers();one.play('hop');S.kids.forEach(a=>{if(a!==one){a.x=xs[3]+620;a.pose=null;a.speed=620}});await wait(850);check(my);
  const b=make();b.cx=one.cx;one.g.remove();const rest=S.kids.filter(a=>a!==one);S.kids=rest;later(1600,()=>{rest.forEach(a=>a.g.remove());if(S.kids===rest)S.kids=[]});return b}
/* ================= 故事自己往下走，只在要她动手时停下来等 ================= */
async function story(){
  hush();const my=++alive;S.kill&&S.kill();S.kill=S.onTap=S.onPick=null;putDown();build();point();$('card').classList.remove('on');$('paper').classList.remove('photo');$('palette').classList.remove('off');dock('text');$('text').textContent='';
  invite();
  try{await loadVoice(BOOK.id);check(my);await BOOK.story(my);check(my);S.mode='free';point();await wait(700);check(my);photo()}catch(e){if(e!=='stop')throw e}
}
/* 还什么都没涂过：小手先指颜色，再指第一个角色，告诉她这里能涂。她拿起颜色、或者轮到她动手，就收起来 */
function invite(){
  if(Object.values(CAST.paint).some(o=>Object.keys(o).length))return;let from=null;
  aim=t=>{if(from==null)from=t;const a=S.team[0]||S.props[0];if(pot.on||hint||!a||t-from>9.6)return aim=null;return Math.floor((t-from)/1.6)%2?a.g:$('swatches').children[8]}}
/* 最精彩的一下，先把颜色收起来；讲完会自己放回来 */
const spotlight=async my=>{await calm();check(my);$('palette').classList.add('off')};
/* 讲完拍一张合影。大家都在，点谁谁说自己的名字，也还能继续涂 */
function photo(){S.team.forEach(q=>{q.dance=false;q.pose='cheer'});const F=$('flash');F.classList.remove('on');void F.offsetWidth;F.classList.add('on');tone(1800,.05,900,.12,'square');tone(1200,.06,600,.1,'square',.09);$('paper').classList.add('photo');$('palette').classList.remove('off');dock('end')}
const dock=k=>$('desk').dataset.dock=k;

/* ================= 小手：指着现在要点的地方 ================= */
{const v=$('finger');add(v,'circle',{r:40,fill:'#fff',opacity:.6});add(v,'path',{d:'M-12 44C-30 34 -44 12 -36 4C-30 -2 -22 4 -16 12V-34C-16 -46 2 -46 2 -34V-4C4 -14 20 -12 20 0C24 -8 36 -4 36 6V22C36 38 26 46 18 50Z',fill:'#fff',...LINE,'stroke-width':5})}
let aim=null;/* 一个返回元素的函数 */
function finger(t){const v=$('finger'),e=aim&&aim(t);if(!e){v.style.display='none';return}const a=$('app').getBoundingClientRect(),b=e.getBoundingClientRect(),w=v.clientWidth||100;v.style.display='block';v.style.transform=`translate(${b.left-a.left+b.width*.5-w*.42}px,${b.top-a.top+b.height*(b.height>w*.9?.7:.56)-w*.1-Math.abs(Math.sin(t*5))*w*.12}px)`}
const isOpen=id=>$(id).classList.contains('on');

/* ================= 每一帧 ================= */
let last=0;
function frame(ms){
  const t=ms/1000*SPEED,dt=Math.min(.05*SPEED,t-last||.016);last=t;if(meter.on&&meter.node){const d=new Uint8Array(256);meter.node.getByteTimeDomainData(d);let m=0;for(const x of d)m+=((x-128)/128)**2;meter.v=clamp(Math.sqrt(m/256)*5,.01,1)}
  const making=$('desk').dataset.mode==='make';if(isOpen('desk')&&making&&ROOM.me)ROOM.me.update(t,dt);
  if(S.world&&!making){
    const c=S.cam;c.x+=(S.to.x-c.x)*Math.min(1,dt*2.4);c.z+=(S.to.z-c.z)*Math.min(1,dt*2.4);set(S.world,{transform:`translate(400 ${GY}) scale(${c.z.toFixed(4)}) translate(${f(-c.x)} ${-GY})`});S.hills&&set(S.hills,{transform:`translate(${f((330-c.x)*.25)} 0)`});S.clouds&&S.clouds.forEach((q,i)=>set(q.e,{transform:`translate(${f((q.x+t*(5+i*2))%960-80)} ${q.y}) scale(${q.s})`}));
    BOOK&&BOOK.frame&&BOOK.frame(t,dt);S.props.forEach(a=>a.update(t,dt));S.team.forEach(a=>a.update(t,dt));S.kids.forEach(a=>a.update(t,dt));if(S.cycle){const a=S.cycle[Math.floor(t/1.1)%S.cycle.length];hint={x:a.cx,y:a.y-60,up:0}}
    S.hand.setAttribute('visibility',hint&&!pot.on?'visible':'hidden');/* 涂色时不催 */
    if(hint){const u=(t*1.1)%1,e=hint.up?-70*Math.sin(Math.min(1,u*1.5)*Math.PI/2)+35:Math.abs(Math.sin(t*4))*-10;set(S.hand,{transform:`translate(${hint.x+18} ${f(hint.y+30+e)}) scale(${(hint.up?1:1+.08*Math.sin(t*8))/c.z*(S.big?1.75:1.15)})`,opacity:hint.up?f(1-Math.max(0,u-.72)*3.4):1})}
    S.parts=S.parts.filter(p=>{p.age+=dt;if(p.age>p.life){p.e.remove();return false}if(!p.paper)p.vy+=900*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;if(!p.paper&&p.y>S.floor&&p.vy>0){p.y=S.floor;p.vx*=.6}set(p.e,p.paper?{transform:`translate(${f(p.x+Math.sin(t*2+p.age)*10)} ${f(p.y)}) rotate(${f(t*120+p.x)})`}:{cx:f(p.x),cy:f(p.y),r:f(p.r*(1-p.age/p.life*.6))});return true});
  }
  finger(t);requestAnimationFrame(frame)}

/* ================= 书架、桌子、打扮自己 ================= */
function show(id){document.querySelectorAll('.screen').forEach(q=>q.classList.toggle('on',q.id===id));if(id==='shelf'){BOOK=null;aim=null;alive++;S.kill&&S.kill();S.kill=S.onTap=S.onPick=null;hush();putDown();covers()}}
const desk=(mode,name)=>{show('desk');$('desk').dataset.mode=mode;$('title').firstElementChild.textContent=name;palette()};
$('back').onclick=()=>{tone(500,.08,undefined,.1);show('shelf')};$('bye').onclick=()=>show('shelf');$('replay').onclick=()=>{wake();story()};
/* 点上面的名字，再说一遍 */
$('title').onclick=()=>{wake();if(lastSaid&&!talking&&!pot.on&&$('desk').dataset.mode==='read'){const l=CAST.lang,id=lastSaid;voice(l+':'+id,textOf(id,l),l,lineOf(id)[0],()=>{})}};
/* 手指在画纸上：有颜色就是涂，点和拖都行；没颜色就是玩，点、往上拉、按住都算在拔 */
let pressing=false;
{let y=0,hold;const P=$('paper'),end=()=>clearInterval(hold);
  P.addEventListener('pointerdown',e=>{pressing=true;lastBlock=null;end();if(pot.on){e.stopPropagation();e.preventDefault();paintAt(e.clientX,e.clientY);return}y=e.clientY;hold=setInterval(()=>!pot.on&&S.onTap&&S.onTap(),480)},true);
  P.addEventListener('pointermove',e=>{if(pot.on){if(pressing)paintAt(e.clientX,e.clientY,true);return}if(pressing&&S.onTap&&y-e.clientY>46){y=e.clientY;S.onTap()}});
  $('pic').addEventListener('pointerdown',e=>{if(S.onTap)S.onTap();else{SFX.plop();bloom(e)}});
  addEventListener('pointerup',e=>{end();if(dragFrom&&pot.on){const b=P.getBoundingClientRect();if(e.clientX>b.left&&e.clientX<b.right&&e.clientY>b.top&&e.clientY<b.bottom){lastBlock=null;paintAt(e.clientX,e.clientY)}}pressing=dragFrom=false});for(const n of['pointercancel','blur'])addEventListener(n,()=>{end();pressing=dragFrom=false})}
/* 点空地，开一朵小花 */
function bloom(e){if(!S.world)return;const m=S.world.getScreenCTM().inverse(),x=e.clientX*m.a+m.e,y=e.clientY*m.d+m.f,g=add(S.fx,'g'),c=['#ff9fc6','#ffd45e','#fff','#b48cf2'][Math.floor(Math.random()*4)];g.style.pointerEvents='none';for(let i=0;i<5;i++)add(g,'circle',{cx:f(10*Math.cos(i*1.257)),cy:f(10*Math.sin(i*1.257)),r:8,fill:c});add(g,'circle',{r:6,fill:'#ffb52e'});const a0=performance.now(),tick=()=>{const q=(performance.now()-a0)/1400;if(q>=1)return g.remove();set(g,{transform:`translate(${f(x)} ${f(y)}) scale(${f(Math.min(1,q*6)*(q>.75?(1-q)*4:1))})`});requestAnimationFrame(tick)};tick()}
document.addEventListener('contextmenu',e=>e.preventDefault());

/* 打扮自己：下面五个按钮，点一下换一种；右边的颜色直接涂。和画画一个样，随时走，不用完成 */
const PARTS=[['face',FACES.length,'240 70 320 320'],['hair',HAIRS.length,'190 30 420 420'],['eyes',EYES.length,'290 190 220 160'],['clothes',CLOTHES.length,'190 310 420 290'],['extra',EXTRAS.length,'250 10 300 260']];
const ROOM={me:null};
function makeMe(){
  BOOK=null;++alive;S.kill=S.onTap=S.onPick=null;S.team=[];S.props=[];S.world=null;hush();desk('make',CAST.lang==='en'?'Me':'我自己');dock('parts');CAST.me=CAST.me||{...ME0};const my=alive,v=$('self');let touched=false;
  const self=()=>{v.innerHTML='';add(v,'ellipse',{cx:400,cy:566,rx:150,ry:20,fill:'#00000012'}).style.pointerEvents='none';ROOM.me=new Actor(v,{who:'girl',x:400,y:566,s:.98,mood:'happy',look:[0,.1]});ROOM.me.cx=400;ROOM.me.tap=()=>{ROOM.me.play('hop');SFX.giggle()}},B=$('parts'),
  draw=()=>{B.innerHTML='';PARTS.forEach(([key,n,box],i)=>{const b=document.createElement('button');b.ariaLabel=['脸','头发','眼睛','衣服','小东西'][i];RIG.girl(add(add(b,'svg',{viewBox:box}),'g'),key==='face'?{me:{...CAST.me,hair:-1,extra:0}}:{}).update(1,{},{energy:0,look:[0,0],mood:'calm'});b.onclick=()=>{touched=true;CAST.me[key]=(CAST.me[key]+1)%n;save();SFX.shine();self();ROOM.me.play('hop');draw()};B.append(b)})};
  self();draw();save();voice(CAST.lang+':ask-me',textOf('ask-me',CAST.lang),CAST.lang,'narr',()=>{});aim=t=>touched||pot.on?null:B.children[Math.floor(t/1.1)%PARTS.length]}
const titleOf=b=>b.title[CAST.lang==='en'?1:0];
function covers(){
  const en=CAST.lang==='en',B=document.querySelector('.books');$('shelf').firstElementChild.textContent=en?'Stories':'听故事';B.innerHTML='';
  const shelf=ASKED.get('shelf')!=null?ASKED.get('shelf').split(','):window.SHELF,/* ?shelf=a,b 是后台预览用的 */shown=shelf?shelf.map(id=>BOOKS.find(b=>b.id===id)).filter(Boolean):BOOKS;B.classList.toggle('one',shown.length<4);
  const n=shown.length<4?shown.length:Math.ceil(shown.length/2);let row;shown.forEach((k,i)=>{if(i%n===0){row=document.createElement('div');row.className='row';B.append(row)}
    const b=document.createElement('button'),v=add(b,'svg',{viewBox:'0 0 600 740'});b.className='cover';b.ariaLabel=titleOf(k);b.dataset.book=k.id;b.style.animationDelay=-i*.7+'s';const now=BOOK;BOOK=k;colored(()=>k.cover(v));BOOK=now;
    add(v,'rect',{x:50,y:40,width:500,height:118,rx:59,fill:'#fffdf6'});const x=add(v,'text',{x:300,y:en?117:122,'text-anchor':'middle','font-size':en?50:66,'font-weight':800,fill:'#2b2a33'});x.textContent=titleOf(k);if(en&&titleOf(k).length>16)set(x,{textLength:450,lengthAdjust:'spacingAndGlyphs'});b.onclick=()=>{wake();SFX.shine();begin(k)};row.append(b)});
  const m=$('mirror').firstElementChild;m.innerHTML='';colored(()=>RIG.girl(add(m,'g')).update(1,{},{energy:0,look:[0,0],mood:'happy'}))}
/* 封面上放一个角色：k 是大小，x、y 是脚底（或 flat 角色的中心） */
const pose=(v,who,x,y,k,{mood='happy',look=[0,0],a={}}={})=>{const g=add(v,'g'),r=RIG[who](add(g,'g'),{});set(g,{transform:`translate(${x} ${y}) scale(${k})`+(r.flat?'':` translate(-400 ${-r.base})`)});r.update(1,a,{energy:0,look,mood});return r};
const begin=k=>{BOOK=k;desk('read',titleOf(k));BOOK=k;story()};
$('mirror').onclick=()=>{wake();makeMe()};
if(window.LOOK==='night')document.body.classList.add('night');
if(APP){$('out').style.display='';$('out').onclick=()=>{hush();APP.postMessage({exit:true})}}
/* 所有书都放好以后由 index.html 叫一次 */
function start(){
  covers();requestAnimationFrame(frame);if(APP)APP.postMessage({ready:true});/* 告诉 App 已经打开了 */
  /* 检查和截图用：直接打开某一步。?book=turnip，或存档里写 demo */
  const d=CAST.demo||ASKED.get('book');delete CAST.demo;if(d==='make')makeMe();else if(d)begin(BOOKS.find(b=>b.id===d)||BOOKS[0])}
