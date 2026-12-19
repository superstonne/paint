/* 《猴子捞月亮》：民间故事，文字自己写 */
{
/* 从树枝往下数的次序，和各自的大小 */
const APES=['oldmonkey','bigmonkey','flowermonkey','roundmonkey','monkey'],SIZE=[.385,.375,.33,.33,.275],BANK=[1158,862,962,1060,758],SEAT=[1212,1080,956,842,732],BIG=[.45,.44,.39,.39,.335];
const HX=566,BRANCH=[[1290,-110],[1080,-158],[860,-176],[HX,-182],[400,-200]],MX=536,MY=556,HAND=134;/* 挂的地方、水里月亮的地方、倒挂时手伸到多高（角色自己的坐标） */
const soft=e=>{e.style.pointerEvents='none';return e},f2=n=>(+n).toFixed(2);
Object.assign(DEF,{
  oldmonkey:{fur:'#b7a8a0',head:'#b7a8a0',face:'#ffe6cf',belly:'#efe4da',beard:'#ffffff'},
  bigmonkey:{fur:'#b4713f',head:'#b4713f',face:'#ffd9ae',belly:'#f3c795',scarf:'#ef5b52'},
  flowermonkey:{fur:'#f2ae4e',head:'#f2ae4e',face:'#ffeccb',belly:'#ffe3ae',flower:'#ff8fc0',heart:'#ffe45e'},
  roundmonkey:{fur:'#e07f55',head:'#e07f55',face:'#ffe0c4',belly:'#ffd0ab',tuft:'#b9552f'},
  monkey:{fur:'#cf9256',head:'#cf9256',face:'#fff0d8',belly:'#ffe6bd',tuft:'#8d5730'},
  moon:{moon:'#ffe27a'},
  'scene-moon':{star:'#fff0a8',hill:'#5d6cc0',water:'#4c70cc',leaf:'#43a37c',trunk:'#94684f',grass:'#55a877',pad:'#69c48d',lotus:'#ffb3d1'}});

/* ---------- 猴子：站着、倒挂都是这一个。脚底是原点，倒挂就是整个转过来 ---------- */
const armsOf=(a,s,t,i)=>{const m=i?1:-1;
  if(a.hang&&a.nod>40)return[[m*56,386],[m*62,300],[m*44,210],[m*19,HAND-4]];
  if(a.hang){const d=a.dip||0,w=Math.sin(t*3+i)*(a.free?9:0);return[[m*56,386],[m*128,330],[m*150,236],[m*(108+(a.free?10:0)),166-d*24],[m*(a.free?46:19)+w+d*m*18,HAND-4-d*52+(a.free?Math.cos(t*2.6+i*2)*7:0)]]}
  if(a.fly)return[[m*56,386],[m*120,350],[m*158,290]];
  if(a.scared)return[[m*56,386],[m*112,372],[m*96,318]];/* 双手捧脸 */
  return arms0(a,s,t,i).map(([x,y])=>[x*1.04,y+12])};
function ape(g,who,o={}){
  const p=brushFor(g,who),tail=p('','fur'),legs=[1,-1].map(()=>({leg:p('','fur'),foot:p('','face')})),W=o.wide||1;
  p(`M${f(400-74*W)} 446C${f(400-76*W)} 386 360 362 400 362C440 362 ${f(400+76*W)} 386 ${f(400+74*W)} 446C${f(400+74*W)} 494 442 516 400 516C358 516 ${f(400-74*W)} 494 ${f(400-74*W)} 446Z`,'fur');p(el(400,450,45*W,46),'belly');
  const armG=add(g,'g'),arms=[1,-1].map(()=>p('','fur',armG)),H=add(g,'g'),h=(d,k)=>p(d,k,H);
  o.back&&o.back(h);[-1,1].forEach(m=>{h(el(400+m*122,272,39,41),'head');h(el(400+m*125,273,21,23),'face').setAttribute('stroke','none')});
  h('M286 268C286 194 334 160 400 160C466 160 514 194 514 268C514 336 466 372 400 372C334 372 286 336 286 268Z','head');o.hair&&o.hair(h);
  h('M400 214C376 184 310 192 308 250C307 268 314 280 322 290C314 328 348 360 400 360C452 360 486 328 478 290C486 280 493 268 492 250C490 192 424 184 400 214Z','face').setAttribute('stroke-width',4.5);
  o.under&&o.under(h);const face=makeFace(H,{x:400,y:250,k:.62,mouth:o.mouth||96,gap:66,cheekGap:112,brow:false,cheek:'#ff9aa8',big:o.big||1,lash:o.lash});soft(H.lastChild);
  soft(add(H,'path',{d:'M392 287Q389 290 391 293M408 287Q411 290 409 293',...LINE,'stroke-width':5,fill:'none'}));o.over&&o.over(h);
  const handG=add(g,'g'),hands=[1,-1].map(()=>p('','face',handG));let up=null,nod=0;
  return{base:566,update(t,a,s){
    const hang=!!a.hang;if(hang!==up){up=hang;g.insertBefore(armG,hang?H:handG)}/* 倒挂时胳膊从脑袋后面绕过去，脸和耳朵都露着 */
    const w=Math.sin(t*(a.hang?1.8:2.6)+(a.ph||0))*(a.hang?9:12)+s.energy*Math.sin(t*12)*12;
    tail.setAttribute('d',tube(a.hook?[[418,500],[474,520],[486,582],[440,606],[396,598],[376,566]]:a.hang?[[424,498],[500,512],[566,470],[574,400+w],[530,376+w],[506,404+w]]:[[424,498],[508,526],[582,480+w*.3],[584,404+w],[534,384+w],[516,418+w]],[15,15,14,13,12,11]).d);
    legs.forEach((l,i)=>{const m=i?-1:1;let k,q;if(a.hang){k=[[m*34,486],[m*27,520],[m*(a.hook?30:17),552]];q=el(+f(400+m*(a.hook?31:17)),562,a.hook?24:18,a.hook?17:21)}
      else{const v=a.walking?Math.sin(t*12+i*Math.PI)*22:a.fly?Math.sin(t*20+i*3)*16:0;k=[[m*38,484],[m*44+v*.4,520],[m*46+v,546]];q=el(+f(400+m*54+v),552,32,16)}
      l.leg.setAttribute('d',tube(k.map(([x,y])=>[400+x,y]),[21,18,15]).d);l.foot.setAttribute('d',q)});
    [0,1].forEach(i=>{const A=armsOf(a,s,t,i).map(([x,y])=>[400+x,y]),e=A[A.length-1];arms[i].setAttribute('d',tube(A,A.length>3?[17,16,15,14,13]:[17,16,14]).d);hands[i].setAttribute('d',el(+f(e[0]),+f(e[1]),18,17))});
    nod+=((a.nod||0)-nod)*.12;set(H,{transform:`rotate(${f(nod+(a.hang?Math.sin(t*1.5+(a.ph||0))*3:Math.sin(t*1.7+(a.ph||0))*2))} 400 366)`});face(t,a.hang&&s.mood==='happy'?{...s,mood:'calm',talk:s.talk||.3}:s)}}}/* 倒过来以后，笑弯的眼睛会像哭，所以倒挂时睁着眼睛笑 */
const tuftD='M372 170C350 142 352 116 372 100C372 122 384 130 394 138C392 112 404 92 428 84C420 104 426 122 430 132C440 124 450 122 462 124C448 134 444 152 434 170Q402 178 372 170Z';
RIG.oldmonkey=g=>ape(g,'oldmonkey',{mouth:84,under:h=>h('M400 316C376 300 344 304 326 290C314 328 326 362 344 376C342 402 360 410 372 402C374 432 394 438 400 426C406 438 426 432 428 402C440 410 458 402 456 376C474 362 486 328 474 290C456 304 424 300 400 316Z','beard'),over:h=>[-1,1].forEach(m=>{const X=x=>400+m*x;h(`M${X(14)} 212C${X(30)} 184 ${X(66)} 182 ${X(88)} 206C${X(96)} 216 ${X(94)} 226 ${X(86)} 228C${X(66)} 212 ${X(40)} 212 ${X(20)} 224C${X(12)} 224 ${X(10)} 218 ${X(14)} 212Z`,'beard')})});
RIG.bigmonkey=g=>ape(g,'bigmonkey',{wide:1.1,hair:h=>h('M360 168C352 146 362 130 374 122C376 134 384 140 392 144C396 130 406 122 420 120C416 132 424 142 440 168Q400 178 360 168Z','head'),back:h=>{h('M334 366Q400 410 466 366L474 392Q400 438 326 392Z','scarf');h('M440 392L492 424L470 452L424 410Z','scarf')}});
RIG.flowermonkey=g=>ape(g,'flowermonkey',{lash:true,over:h=>{h([0,1,2,3,4].map(i=>el(f1(474+24*Math.cos(i*1.257-.3)),f1(180+24*Math.sin(i*1.257-.3)),18,18)).join(''),'flower');h(el(474,180,14,14),'heart')}});
RIG.roundmonkey=g=>ape(g,'roundmonkey',{wide:1.34,hair:h=>h('M330 190C340 158 372 150 400 150C428 150 460 158 470 190C448 178 424 178 400 190C376 178 352 178 330 190Z','tuft')});
RIG.monkey=g=>ape(g,'monkey',{big:1.14,hair:h=>h(tuftD,'tuft')});

/* ---------- 月亮：天上的和水里的是同一个名字，涂一个，另一个跟着变 ---------- */
let wet=false;
RIG.moon=function(g){
  let hue='';const p=brushFor(g,'moon'),R=100,water=wet,halo=[1.9,1.55,1.26].map(k=>{const e=soft(p(el(0,0,R*k,R*k*(water?.9:1)),'moon'));set(e,{stroke:'none',opacity:.11});return e});
  const disc=add(g,'g'),D=p(el(0,0,R,water?R*.92:R),'moon',disc);D.setAttribute('stroke','none');
  soft(add(disc,'path',{d:water?'M-92 -36A100 92 0 0 0 92 36A100 92 0 0 1 -92 -36Z':'M-70 -71.4A100 100 0 1 0 84 54A104 104 0 0 1 -70 -71.4Z',fill:'#d98a2b',opacity:.16}));
  [[-58,-44,15,11],[58,-58,11,8],[70,30,8,6]].forEach(([x,y,a,b])=>soft(add(disc,'ellipse',{cx:x,cy:y,rx:a,ry:b,fill:'#d98a2b',opacity:.2})));
  const fg=add(disc,'g'),face=makeFace(fg,{x:0,y:-14,k:.62,mouth:62,brow:false,cheek:'#ff9a7d',cheekGap:100});soft(fg);
  const rows=water?[-76,-51,-26,0,26,51,76].map((y,i)=>({y,w:Math.sqrt(1-(y/92)**2)*R,e:p('','moon'),e2:p('','moon'),q:i%2?1:-1})):[];rows.forEach(r=>[r.e,r.e2].forEach(e=>e.setAttribute('stroke','none')));
  const blob=(x,y,w,h)=>`M${f(x-w)} ${f(y)}C${f(x-w*.7)} ${f(y-h*1.3)} ${f(x-w*.2)} ${f(y-h)} ${f(x)} ${f(y-h*.8)}C${f(x+w*.3)} ${f(y-h*.6)} ${f(x+w*.7)} ${f(y-h*1.5)} ${f(x+w)} ${f(y)}C${f(x+w*.7)} ${f(y+h*1.2)} ${f(x+w*.2)} ${f(y+h*.8)} ${f(x)} ${f(y+h)}C${f(x-w*.3)} ${f(y+h*1.2)} ${f(x-w*.7)} ${f(y+h*1.3)} ${f(x-w)} ${f(y)}Z`;
  return{base:0,flat:true,update(t,a,s){const b=a.broken||0,G=a.glow==null?1:a.glow;const hc=D.getAttribute('fill');if(hc!==hue){hue=hc;halo.forEach(e=>e.setAttribute('fill',shadeOf(hc,.55)))}halo.forEach((e,i)=>set(e,{opacity:f2((.07+.07*G)*(1-b*.6)),transform:`scale(${f2(1+Math.sin(t*1.6+i*.5)*.02*(1+G)+(G-1)*.05)})`}));
    disc.style.display=b>.06?'none':'';/* 碎开：切成一条一条的，越碎散得越开 */
    rows.forEach((r,i)=>{const v=b>.06?'visible':'hidden';r.e.setAttribute('visibility',v);r.e2.setAttribute('visibility',v);if(b<=.06)return;const n=Math.sin(t*5+i*1.7)*14*b,gap=r.w*(.06+b*.5),h=14.5*(1-b*.42),y=r.y*(1+b*.42),sh=r.q*b*(26+i*3)+n,cut=r.q*.3*r.w;
      const L=-r.w-gap*.6,M=cut-gap*.35,N=cut+gap*.35,Q=r.w+gap*.6;r.e.setAttribute('d',blob((L+M)/2+sh,y+n*.12,Math.max(7,(M-L)/2*(1-b*.36)),h));r.e2.setAttribute('d',blob((N+Q)/2+sh*.6,y-n*.16+b*6*r.q,Math.max(7,(Q-N)/2*(1-b*.36)),h*.92))});
    set(fg,{transform:water?`translate(${f(Math.sin(t*1.9)*2.5)} 0)`:''});face(t,s)}}
};
const hung=(v,who,x,y,k,th,a,o={})=>{const g=add(v,'g',{transform:`translate(${f(x)} ${f(y)}) rotate(${180+th}) scale(${k}) translate(-400 -566)`}),r=RIG[who](g,{});for(let i=0;i<20;i++)r.update(1.4,{hang:true,ph:0,...a},{energy:0,mood:'happy',look:[0,-.5],...o});return g};
/* 一串的下一节在哪儿：从脚到手，顺着角度走 */
const next=(x,y,k,th,k2)=>{const d=(566-HAND)*k-30*k2,r=th*Math.PI/180;return[x-d*Math.sin(r),y+d*Math.cos(r)]};

/* ---------- 景 ---------- */
const clump=list=>list.map(([x,y,r])=>el(x,y,r,r*.9)).join('');
const reeds=(w,x,y,k,n)=>{const g=soft(add(w,'g',{transform:`translate(${x} ${y}) scale(${k})`}));for(let i=0;i<n;i++){const X=i*22-n*11,h=96+(i*37%58),b=(i%2?1:-1)*(8+i*3%9);add(g,'path',{d:`M${X} 0Q${X} ${-h*.6} ${X+b} ${-h}`,fill:'none',stroke:'#2f7a68','stroke-width':6,'stroke-linecap':'round'});if(i%2===0)add(g,'path',{d:`M${X+b} ${-h-30}V${-h+4}`,stroke:'#a56a45','stroke-width':14,'stroke-linecap':'round'});add(g,'path',{d:`M${X+6} 0Q${X+14+b} ${-h*.4} ${X+26+b*1.6} ${-h*.62}Q${X+20} ${-h*.2} ${X+16} 0Z`,fill:'#3c9179'})}return g};
const ALL='oldmonkey+bigmonkey+flowermonkey+roundmonkey+monkey';

BOOKS.push({
id:'moon',title:['猴子捞月亮','Monkeys and the Moon'],
lines:{
  s1:['narr','晚上，小猴子看见水里有个月亮。','One night, Little Monkey saw a moon in the pond.'],
  s2:['monkey','“不好啦，月亮掉到水里啦！”','“Oh no! The moon fell in!”'],
  'ask-call':['narr','把大家叫来吧！','Call the others!'],
  s3:['bigmonkey+flowermonkey+roundmonkey','“不好啦，月亮掉到水里啦！”','“Oh no! The moon fell in!”'],
  s4:['oldmonkey','“别急，我们把它捞上来！”','“Do not worry. We will get it out!”'],
  s5:['narr','老猴子跳上大树，倒挂在树枝上。','Old Monkey hung from the tree, upside down.'],
  h1:['oldmonkey','“大猴子，大猴子，拉住我！”','“Big Monkey! Take my hands!”'],
  h2:['bigmonkey','“花猴子，花猴子，拉住我！”','“Flower Monkey! Take my hands!”'],
  h3:['flowermonkey','“胖猴子，胖猴子，拉住我！”','“Round Monkey! Take my hands!”'],
  h4:['roundmonkey','“小猴子，小猴子，拉住我！”','“Little Monkey! Take my hands!”'],
  s6:['narr','一只拉一只，接成长长的一串！','One, two, three, four, five! A monkey chain!'],
  s7:['monkey','“我来捞！”','“I can reach it!”'],
  'ask-scoop':['narr','捞月亮吧！','Catch the moon!'],
  no:[ALL,'“哗啦啦，哗啦啦，捞不到！”','“Splash, splash! No moon!”'],
  s8:['narr','手一碰水，月亮碎成一片片。','They touched the water. The moon broke up!'],
  s9:['narr','水静了，月亮又圆了。','The water was still. The moon was round again.'],
  s10:['monkey','“又圆啦！再捞！”','“It is back! Try again!”'],
  s11:[ALL,'“一、二、三，一起捞！”','“One, two, three, scoop!”'],
  s12:['oldmonkey','“哎哟，脖子好酸呀。”','“Oh, my poor neck!”'],
  s13:['narr','老猴子一抬头，咦？','Old Monkey looked up. Oh!'],
  'ask-moon':['oldmonkey','“快看天上！”','“Look up in the sky!”'],
  s14:['oldmonkey','“月亮好好地挂在天上呢！”','“The moon is still up there!”'],
  s15:[ALL,'“哈哈哈！”','“Ha ha ha!”'],
  s16:['narr','原来，水里的是月亮的影子。','The pond was just like a mirror.'],
  end:['narr','大家在水塘边，一起看月亮。','So they all looked at the moon together.']
},
words:{monkey:['小猴子','little monkey'],bigmonkey:['大猴子','big monkey'],flowermonkey:['花猴子','flower monkey'],roundmonkey:['胖猴子','round monkey'],oldmonkey:['老猴子','old monkey'],moon:['月亮','moon']},
voices:{monkey:['mouse',.95],bigmonkey:['dog',.92],flowermonkey:['girl',1],roundmonkey:['cat',.88],oldmonkey:['grandpa',1]},
cover(v){
  add(v,'rect',{width:600,height:740,fill:GRAD(v,['#27327f','#4557b4','#a3aaf0','#b9bdf5'])});for(let i=0;i<26;i++)add(v,'circle',{cx:(i*137)%600,cy:(i*83)%430,r:2+i%3,fill:'#fff6cf',opacity:.8});
  add(v,'path',{d:'M-20 520Q120 440 280 500Q440 430 620 500V600H-20Z',fill:colorOf('scene-moon','hill')});add(v,'rect',{y:540,width:600,height:200,fill:colorOf('scene-moon','water')});add(v,'rect',{y:540,width:600,height:200,fill:GRAD(v,['#ffffff55','#1b2a6d66'])});
  wet=false;pose(v,'moon',150,310,.92,{look:[.6,.3]});wet=true;[[96,16],[132,24]].forEach(([a,b])=>add(v,'ellipse',{cx:390,cy:628,rx:a,ry:b,fill:'none',stroke:'#e6f0ff','stroke-width':4,opacity:.6}));pose(v,'moon',392,676,.7,{mood:'happy'});wet=false;
  [[60,600,70],[250,586,50],[520,610,60],[110,690,90],[560,700,50]].forEach(([x,y,w])=>add(v,'path',{d:`M${x-w/2} ${y}Q${x} ${y-7} ${x+w/2} ${y}`,fill:'none',stroke:'#cfe0ff',opacity:.6,'stroke-width':5,'stroke-linecap':'round'}));
  const lf=colorOf('scene-moon','leaf');add(v,'path',{d:tube([[640,150],[500,186],[400,186],[300,166]],[30,22,17,8]).d,fill:colorOf('scene-moon','trunk')});add(v,'path',{d:clump([[590,120,70],[520,90,60],[610,200,46],[300,150,30],[270,172,22]]),fill:lf});
  let x=410,y=186;const T=[-3,2,5],K=[.4,.36,.3],P=[];K.forEach((k,i)=>{P.push([x,y]);[x,y]=next(x,y,k,T[i],K[i+1]||0)});['bigmonkey','flowermonkey','monkey'].map((w,i)=>[w,i]).reverse().forEach(([w,i])=>hung(v,w,...P[i],K[i],T[i],{hook:!i,free:i===2,dip:i===2?.5:0},{mood:'happy',look:[i?.4:-.4,-.5]}));
},
scene(v){
  Object.assign(S,{to:{x:650,z:1.42,y:458},kick:0,phase:0,chain:[],fly:[],rip:[],broken:0,floor:MY+200,stars:[]});Object.assign(S.cam,S.to);const C=tint;
  SCENE.sky(v,['#27327f','#4254b0','#8a94e2']);const sk=S.sky=add(v,'g');
  for(let i=0;i<46;i++){const e=soft(add(sk,'circle',{cx:(i*211+37)%820,cy:(i*97)%520-130,r:1.6+i%3*.9,fill:'#fff6cf'}));S.stars.push({e,p:i*1.3})}
  [[70,150,15],[236,20,12],[372,118,16],[470,-20,12],[610,70,15],[742,-10,13],[560,190,11],[170,-76,13],[690,160,12]].forEach(([x,y,r],i)=>{const g=add(sk,'g',{transform:`translate(${x} ${y})`}),e=C(add(g,'path',{d:starPath(0,0,r,.5),stroke:'none'}),'star');S.stars.push({e,p:i*2.1,big:true});
    g.addEventListener('pointerdown',ev=>{if(pot.on||S.onTap)return;ev.stopPropagation();e.boost=1;tone(1200+i*110,.5,1200+i*110,.07);tone(1800+i*110,.4,1800+i*110,.04,'sine',.08)})});
  const w=S.world=add(v,'g');
  /* 天上的月亮。一开始在画面外面，抬头才看见 */
  wet=false;S.sky2=new Actor(add(w,'g'),{who:'moon',x:-90,y:-120,s:.98,mood:'sleep',look:[.6,.3],glow:.3});S.props.push(S.sky2);S.skyAt=[-90,-120];
  C(add(w,'path',{d:'M-500 420V330Q-260 230 -40 318Q140 226 330 322Q520 250 700 330Q900 236 1080 318Q1300 250 1700 340V420Z'}),'hill');soft(add(w,'path',{d:'M-500 420V372Q-300 320 -120 372Q60 330 230 378Q420 336 600 380Q800 340 980 376Q1200 336 1700 380V420Z',fill:'#3f4f9f',opacity:.45}));
  const wa=C(add(w,'rect',{x:-600,y:400,width:2600,height:700}),'water');soft(add(w,'rect',{x:-600,y:400,width:2600,height:260,fill:GRAD(v,['#cfdcffaa','#7f9bea33','#16246844'])}));soft(add(w,'rect',{x:-600,y:660,width:2600,height:500,fill:'#162468',opacity:.27}));
  wa.addEventListener('pointerdown',e=>{if(S.onTap||pot.on)return;e.stopPropagation();const m=S.world.getScreenCTM().inverse();drip(e.clientX*m.a+m.e,e.clientY*m.d+m.f,1)});
  S.shine=[[40,440,90],[300,432,120],[760,436,80],[120,492,110],[330,520,60],[20,560,120],[260,590,130],[700,560,70],[500,622,120],[400,470,60],[200,650,160],[620,668,110]].map(([x,y,n],i)=>({p:i,e:soft(add(w,'path',{d:`M${x-n/2} ${y}Q${x} ${y-6} ${x+n/2} ${y}`,fill:'none',stroke:'#d5e2ff',opacity:.45,'stroke-width':4.5,'stroke-linecap':'round'}))}));
  S.beams=[[0,600,46],[12,617,30],[-8,633,17]].map(([x,y,n])=>soft(add(w,'path',{d:`M${MX+x-n} ${y}Q${MX+x} ${y-6} ${MX+x+n} ${y}Q${MX+x} ${y+7} ${MX+x-n} ${y}Z`,fill:'#fff2b8',opacity:.5})));
  wet=true;S.moon=new Actor(add(w,'g'),{who:'moon',x:MX,y:MY,s:.7,mood:'calm',look:[.5,-.4],glow:.8});wet=false;S.props.push(S.moon);
  S.ripple=soft(add(w,'g'));
  const pad=(x,y,k,fl)=>{const g=add(w,'g',{transform:`translate(${x} ${y}) scale(${k})`});soft(add(g,'ellipse',{cx:4,cy:9,rx:62,ry:20,fill:'#1d2f7c',opacity:.35}));C(add(g,'path',{d:'M6 0L58 -10A60 20 0 1 0 60 4Z'}),'pad');soft(add(g,'path',{d:'M4 0L-34 -10M4 0L-30 12M4 0L12 -16M4 0L22 15',stroke:'#2f7d5f','stroke-width':3,opacity:.5,'stroke-linecap':'round'}));
    if(fl)[[-34,30],[34,30],[-20,44],[20,44],[0,52]].forEach(([q,h])=>C(add(g,'path',{d:`M-12 -8Q${q*1.5-14} ${-h*.7} ${q} ${-h-8}Q${q*1.3+16} ${-h*.6} 12 -8Z`,stroke:'#e783ae','stroke-width':2.5}),'lotus'))};
  pad(250,470,.8);pad(385,610,1.15,true);pad(120,612,1.3);pad(690,612,.8);pad(60,486,.7,true);
  /* 岸、大树 */
  const BK='M640 760C600 610 640 486 760 452C900 424 1200 430 2000 420V900H600Z',bk=add(w,'g');soft(add(bk,'path',{d:BK,fill:'#2c5f74',opacity:.55,transform:'translate(-13 14)'}));C(add(bk,'path',{d:BK}),'grass');soft(add(bk,'path',{d:'M668 560C680 500 720 474 780 462C920 438 1200 444 2000 434V452C1200 462 930 456 800 480C730 494 700 520 668 560Z',fill:'#fff',opacity:.14}));
  const tr=add(w,'g');C(add(tr,'path',{d:'M1180 486C1236 440 1240 300 1232 150C1226 20 1210 -100 1190 -330H1420V486Q1300 506 1180 486Z'}),'trunk');C(add(tr,'path',{d:tube(BRANCH,[46,32,27,23,9]).d}),'trunk');
  soft(add(tr,'path',{d:tube(BRANCH.map(([x,y])=>[x,y-11]),[10,8,7,6,3]).d,fill:'#fff',opacity:.16}));soft(add(tr,'path',{d:'M1262 60Q1276 180 1268 300M1290 -40Q1306 90 1300 200M1250 360Q1256 400 1246 440',fill:'none',stroke:'#5f3f33',opacity:.45,'stroke-width':7,'stroke-linecap':'round'}));
  const leaf=l=>{C(add(tr,'path',{d:clump(l)}),'leaf');soft(add(tr,'path',{d:clump(l.map(([x,y,r])=>[x-r*.18,y-r*.22,r*.62])),fill:'#fff',opacity:.13}))};
  leaf([[1240,-330,120],[1120,-350,90],[1030,-372,70],[1330,-260,100],[1180,-260,66]]);leaf([[770,-206,24],[796,-212,28],[822,-204,20]]);leaf([[960,-198,22],[988,-206,30],[1016,-196,22]]);leaf([[410,-222,30],[380,-198,25],[432,-196,20],[352,-212,17]]);leaf([[1180,-120,30],[1212,-96,34],[1160,-94,20],[1230,-52,30]]);
  for(let i=0;i<16;i++){const x=720+(i*173)%560,y=512+(i*59)%120;soft(add(w,'path',{d:`M${x-7} ${y}L${x-10} ${y-13}M${x} ${y}V${y-18}M${x+7} ${y}L${x+10} ${y-12}`,stroke:'#2f7d5f','stroke-width':4,'stroke-linecap':'round'}))}
  SCENE.flowers(soft(add(w,'g')),[[700,560,'#ffd0e4'],[830,590,'#fff3b0'],[1010,570,'#ffd0e4'],[1180,600,'#e5dcff'],[930,620,'#e5dcff']]);
  S.top=add(w,'g');reeds(w,664,694,.9,5);reeds(w,-10,600,1.1,6);reeds(w,200,690,1,4);S.fx=add(w,'g');
  S.flies=[0,1,2,3,4,5,6,7,8].map(i=>{const g=soft(add(w,'g'));add(g,'circle',{r:15,fill:'#dcff7d',opacity:.34});add(g,'circle',{r:6,fill:'#fff9c4'});return{g,x:160+(i*263)%1000,y:170+(i*131)%330,p:i*1.9}})
},
tap:a=>{if(a===S.moon){scoop(.55);return S.mode!=='free'}if(!a.hang)return false;a.tickle=1;S.kick=Math.min(7,S.kick+2.5);SFX.giggle();return true},
async story(my){
  const enter=(who,o={})=>{const i=APES.indexOf(who),a=new Actor(S.top,{who,x:BANK[i],y:506+(i%2)*6,s:SIZE[i],speed:480,...o});S.team.push(a);return a},m=enter('monkey',{look:[-.8,.4]});
  await wait(500);check(my);await say('s1');m.mood='wow';m.scared=true;m.play('hop');S.moon.mood='wow';tone(700,.25,1100,.1,'triangle');await say('s2');S.moon.mood='calm';
  /* 1. 叫大家来：点一下，来一只 */
  S.to={x:862,z:1,y:388};m.scared=false;m.mood='calm';m.pose='call';m.look=[.9,0];say('ask-call').catch(()=>{});point(BANK[4]+38,462);const come=['bigmonkey','flowermonkey','roundmonkey','oldmonkey'];
  await until(4,i=>{[0,1].forEach(k=>later(k*130,()=>ring2(BANK[4]+34,418,90+i*26,'#fff6cf')));tone(520+i*90,.2,780+i*120,.13,'triangle');m.play('hop');const a=enter(come[i],{from:BANK[APES.indexOf(come[i])]+560,look:[-.9,.3]});a.pose='cheer';later(260,SFX.plop)},'ask-call');check(my);
  m.pose=null;while(S.team.some(a=>Math.abs(a.x-a.cx)>4)){await wait(60);check(my)}const A=APES.map(w=>S.team.find(a=>a.who===w)),old=A[0];A.forEach(a=>{a.pose=null;a.look=[-.9,.4]});A.slice(1,4).forEach((a,i)=>later(i*130,()=>{a.mood='wow';a.scared=true;a.play('hop')}));await say('s3');
  A.forEach(a=>{a.scared=false;a.mood='calm';a.look=a.x<1100?[.8,-.1]:[-.8,.1]});old.mood='happy';old.pose='cheer';await say('s4');old.pose=null;
  /* 2. 一只拉一只 */
  S.to={x:770,z:.76,y:206};await calm();const b5=say('s5');b5.catch(()=>{});A.forEach(a=>a.look=[-.4,-.7]);await wait(350);check(my);leap(old,0);await b5;
  for(let i=1;i<5;i++){const a=A[i],up=A[i-1];up.mood='happy';up.look=[0,-.8];await say('h'+i);a.mood='happy';a.pose='cheer';a.look=[-.8,-.5];point(a.x,a.y-70);await until(1,()=>{a.pose=null;leap(a,i);tone(260+i*60,.5,720+i*90,.12,'triangle')},'h'+i);check(my);while(!a.hang){await wait(50);check(my)}await word(a.who,true)}
  A[4].free=true;S.to={x:620,z:.73,y:214};S.kick=4;A.forEach(a=>{a.mood='happy';a.look=[0,.2]});[0,1,2,3,4].forEach(i=>later(i*170,()=>{tone(420+i*95,.22,520+i*120,.1,'triangle');A[i].tickle=1}));await say('s6');
  /* 3. 捞月亮，捞三回，一回比一回使劲 */
  S.to={x:570,z:1.16,y:392};A[4].look=[0,-.9];A[3].look=[0,-.9];await say('s7');
  for(let r=0;r<3;r++){
    if(r){S.moon.mood='happy';A.forEach(a=>{a.mood='happy';a.look=[0,-.9]});if(r===2)S.to={x:600,z:.76,y:220};await say(r===1?'s10':'s11')}else say('ask-scoop').catch(()=>{});
    point(MX+66,MY+22);await until(3,i=>{S.calm=0;scoop([.55,.8,1][i],r*.35+i*.25);A[4].mood=i===2?'wow':'happy';S.kick=Math.min(9,2+r*2+i*1.6)},r===2?'s11':'ask-scoop');check(my);
    S.calm=0;A.forEach((a,i)=>{a.mood='wow';a.look=[i%2?.7:-.7,-.5]});await say('no');
    if(r===0){A.forEach(a=>a.mood='wow');await say('s8');S.calm=1;SFX.shine();await say('s9')}else{S.calm=1;await wait(700);check(my)}
  }
  /* 4. 抬头一看 */
  A.forEach(a=>{a.mood='calm';a.look=[0,-.3]});S.to={x:600,z:1.12,y:16};old.mood='sleep';old.tickle=1;await say('s12');await spotlight(my);old.mood='calm';old.nod=62;old.look=[.9,-.2];S.skyAt=[226,-60];S.to={x:420,z:1.02,y:14};tone(400,.6,1250,.09,'sine');later(500,()=>old.mood='wow');await say('s13');
  say('ask-moon').catch(()=>{});point(288,6);await until(3,i=>{const k=S.sky2;k.mood=i?'happy':'calm';k.look=[.7,.4];k.glow=[1,1.8,2.8][i];k.play('wiggle');S.moon.mood=k.mood;S.moon.glow=k.glow*.7;SFX.shine();[0,120,240].slice(0,i+1).forEach(d=>later(d,()=>ring2(k.x,k.y,230,'#fff2b8')));spark(k.x,k.y,7+i*6);S.boost=1},'ask-moon');check(my);
  old.mood='happy';A.forEach((a,i)=>{if(i){a.mood='wow';a.look=[.8,.6]}});S.to={x:560,z:.72,y:212};await say('s14');
  A.forEach(a=>{a.mood='happy';a.nod=0;a.look=[0,.2];a.laugh=true});S.kick=6;SFX.giggle();later(500,SFX.giggle);await say('s15');
  /* 一只一只翻下来，落在岸上。镜头回到水边，天上一个月亮，水里一个影子 */
  S.skyAt=[MX,66];S.to={x:842,z:.81,y:292};for(const i of[4,3,2,1,0]){A[i].laugh=false;A[i].free=false;land(A[i],i);tone(380+(4-i)*80,.3,760+(4-i)*110,.11,'triangle');await wait(330);check(my)}
  while(A.some(a=>a.fly)){await wait(60);check(my)}A.forEach(a=>{a.look=[-.9,0];a.mood='happy'});await say('s16');
  S.moon.mood=S.sky2.mood='happy';A.forEach((a,i)=>later(i*120,()=>a.pose='cheer'));confetti();SFX.party();spark(MX,66,16);await wait(1300);check(my);A.forEach(a=>a.pose=null);await say('end')
},
frame(t,dt){
  const c=S.cam,e=Math.min(1,dt*2.4),M=S.sky2;M.cx=M.x+=(S.skyAt[0]-M.x)*e;M.y+=(S.skyAt[1]-M.y)*e;c.y+=((S.to.y==null?187:S.to.y)-c.y)*e;set(S.world,{transform:`translate(400 254) scale(${c.z.toFixed(4)}) translate(${f(-c.x)} ${f(-c.y)})`});set(S.sky,{transform:`translate(${f((700-c.x)*.06)} ${f((300-c.y)*.22)})`});/* 镜头能上下走，抬头才看得见月亮 */
  S.boost=Math.max(0,(S.boost||0)-dt*.7);S.stars.forEach(q=>{q.e.boost=Math.max(0,(q.e.boost||0)-dt*1.6);const k=.78+.22*Math.sin(t*1.8+q.p);q.e.setAttribute('opacity',f2(Math.min(1,k+S.boost+q.e.boost)));if(q.big)q.e.setAttribute('transform',`scale(${f2(1+q.e.boost*.8+S.boost*.35)}) rotate(${f(Math.sin(t+q.p)*8+q.e.boost*70)})`)});
  S.shine.forEach(q=>set(q.e,{transform:`translate(${f(Math.sin(t*.7+q.p)*12)} 0)`,opacity:f2(.32+.16*Math.sin(t*1.3+q.p*2))}));S.beams.forEach((q,i)=>set(q,{fill:shadeOf(colorOf('moon','moon'),.35),transform:`translate(${f(Math.sin(t*1.8+i)*6*(1+S.broken*3))} 0)`,opacity:f2(.42+.12*Math.sin(t*2+i))}));
  S.flies.forEach(q=>set(q.g,{transform:`translate(${f(q.x+Math.sin(t*.5+q.p)*50)} ${f(q.y+Math.cos(t*.7+q.p*2)*34)})`,opacity:f2(.5+.5*Math.sin(t*1.7+q.p))}));
  /* 水：碎了以后慢慢合拢 */
  S.broken+=((S.calm?0:Math.min(S.broken,.62))-S.broken)*Math.min(1,dt*(S.calm?2.2:.9));if(S.calm&&S.broken<.05)S.broken=0;S.moon.broken=S.broken;
  S.parts.forEach(p=>{if(!p.paper&&p.vy>0&&p.y>MY-34+p.r*6)p.age=p.life});/* 水珠落回水里就没了 */
  S.rip=S.rip.filter(r=>{r.age+=dt;const k=r.age/r.len;if(k>=1){r.e.remove();return false}if(k>=0){const R=r.r*(.15+k);set(r.e,{rx:f(R),ry:f(R*r.q),opacity:f2((1-k)*r.o),visibility:'visible'})}return true});
  /* 一串猴子：从树枝往下算，每只的脚在上一只的手里 */
  S.kick*=1-Math.min(1,dt*.55);S.phase+=dt*(1.5+S.kick*.18);let x=HX,y=BRANCH[3][1]+2;S.spot=[];
  for(let i=0;i<5;i++){const a=S.chain[i],th=1.2+i*.3+(1.5+S.kick*.95)*Math.sin(S.phase-i*.5)*(.55+.2*i)+(a&&a.laugh?Math.sin(t*15+i)*1.6:0);S.spot[i]=[x,y,180+th];if(!a||!a.hang)break;if(a.tickle){a.jig=1;a.tickle=0}a.jig=Math.max(0,(a.jig||0)-dt*1.5);
    a.x=a.cx=x;a.y=y;a.rot=a.lean=180+th;a.act=null;a.dip=Math.max(0,(a.dip||0)-dt*2.2);[x,y]=next(x,y,a.s,th,SIZE[i+1]||0)}
  S.fly=S.fly.filter(q=>{q.k=Math.min(1,q.k+dt/q.len);const [X,Y,R]=q.to(),k=q.k,u=k*k*(3-2*k),a=q.a;a.x=a.cx=q.x+(X-q.x)*u;a.y=q.y+(Y-q.y)*u-Math.sin(k*Math.PI)*q.h;a.rot=a.lean=q.r+(R+q.spin-q.r)*u;a.s=q.s+(q.s2-q.s)*u;if(k<1)return true;a.fly=false;a.rot=a.lean=R;q.done();return false});
}
});

/* 跳上去接住：在空中翻个跟头，落到上一只的手里 */
function leap(a,i){a.fly=true;a.act=null;S.fly.push({a,k:0,len:.95,x:a.cx,y:a.y,r:0,s:a.s,s2:a.s,h:i?110+i*10:60,spin:-360,to:()=>S.spot[i]||[HX,-180,180],done(){a.hang=true;a.hook=!i;a.hold=true;a.look=[0,.2];S.chain[i]=a;S.top.prepend(a.g);S.kick=Math.min(8,S.kick+3.4);a.tickle=1;SFX.knock();tone(300,.25,160,.12,'triangle');if(!i)burst(HX,-190,9,['#43a37c','#6cc79c'],160)}})}
/* 翻个跟头落回岸上。这时候每只都大一点，合影看得清 */
function land(a,i){S.chain.length=Math.min(S.chain.length,i);a.hang=a.hook=false;a.fly=true;S.top.append(a.g);const x=SEAT[i];S.fly.push({a,k:0,len:.9,x:a.cx,y:a.y,r:a.rot,s:a.s,s2:BIG[i],h:60,spin:360,to:()=>[x,512+(i%2)*8,0],done(){a.x=a.cx=x;a.hold=false;a.speed=260;a.nod=0;SFX.plop();burst(x,510,5,['#55a877','#8fd6a8'],150)}})}
/* 捞一下：手伸进水里，水花、波纹、月亮碎开。k 越大越厉害 */
function scoop(k,more=0){S.broken=Math.max(S.broken,k);const a=S.chain[4],x=MX+rnd(-16,16);if(a)a.dip=1;drip(x,MY-36,1+more+k);burst(x,MY-34,Math.round(10+k*14+more*10),['#e6f4ff','#a9d8ff','#7fb8f5','#fff2b8'],260+k*170+more*130);SFX.splash();if(S.mode==='free'||!a){S.calm=0;later(700,()=>S.calm=1)}}
function drip(x,y,k){if(k<=1)SFX.plop();for(let i=0;i<3;i++)S.rip.push({e:add(S.ripple,'ellipse',{cx:f(x),cy:f(y),fill:'none',stroke:'#e6f0ff','stroke-width':5,visibility:'hidden'}),age:-i*.2,len:1.3,r:70+k*46,q:.3,o:.85})}
/* 一圈一圈的：小猴子喊人、月亮发光 */
function ring2(x,y,r,c){S.rip.push({e:soft(add(S.fx,'ellipse',{cx:x,cy:y,fill:'none',stroke:c,'stroke-width':7,visibility:'hidden'})),age:0,len:.9,r,q:1,o:.85})}
/* 月亮边上蹦出来的小星星 */
function spark(x,y,n){for(let i=0;i<n;i++){const a=i/n*TAU;S.parts.push({x:x+Math.cos(a)*96,y:y+Math.sin(a)*96,vx:Math.cos(a)*rnd(90,220),vy:Math.sin(a)*rnd(90,220)-190,r:rnd(6,11),e:soft(add(S.fx,'circle',{fill:['#fff2b8','#ffd45e','#ffffff'][i%3]})),life:1,age:0})}}
}
