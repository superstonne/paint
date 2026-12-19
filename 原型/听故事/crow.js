/* 《乌鸦喝水》：伊索寓言，文字自己写 */
{
/* 瓶子在 BX，瓶底 BB，瓶口 LIP；乌鸦站在树枝上（PX,PY），低头刚好够到瓶口 */
const BX=2060,BB=GY+16,LIP=BB-304,PX=BX-78,PY=BB-270,CS=.38;
const LEVEL=[74,104,134,164,192,214,236,259,281]; // 放进去几颗石子，水就有多高
const SLOT=[[-25,-27],[27,-26],[-77,-28],[78,-28],[-51,-60],[53,-60],[1,-61],[-24,-94]];
const GROUND=[[-150,472],[-203,469],[-256,473],[-308,470],[-176,503],[-229,505],[-282,504],[-123,503]];
const JAR='M-38 -286V-252C-38 -214 -112 -214 -112 -160V-38Q-112 0 -74 0H74Q112 0 112 -38V-160C112 -214 38 -214 38 -252V-286';
const thin=(e,w)=>{e.setAttribute('stroke-width',w);return e},ghost=e=>{e.style.pointerEvents='none';return e},soft=(a,b,k)=>a+(b-a)*Math.min(1,k),f2=n=>(+n).toFixed(3);

Object.assign(DEF,{
  crow:{body:'#6076b4',belly:'#cfdaf5',wing:'#465a96',beak:'#ffb02e',scarf:'#ff5a5f',feet:'#ff9f45'},
  sparrow:{body:'#d39a64',cap:'#a5673c',belly:'#fff0d8',wing:'#a5673c',beak:'#ffc247',feet:'#ff9f45'},
  frog:{body:'#45bd7b',spot:'#2f9f63',belly:'#f6f7c9',feet:'#ffb347'},
  bottle:{glass:'#d8f1fb',water:'#4fbcf2',lip:'#a9ddf2'},
  stone:{s0:'#ffb0a6',s1:'#ffd98a',s2:'#c9b3f0',s3:'#a8dfb0',s4:'#f7b7d8',s5:'#ffc59a',s6:'#b9d4f5',s7:'#f5e3b5'},
  'scene-crow':{sun:'#ffd23f',cloud:'#ffffff',hill:'#cdeb9a',hill2:'#b4df84',grass:'#9ad765',trunk:'#b5824f',leaf:'#5dbb63',petal:'#ffc93c',heart:'#9a5f34',stem:'#5aa84a',mud:'#e2bd86',bucket:'#f28b6c',hoop:'#c9d3de'}});

/* 脸用公用的，只把用不上的嘴（或眼睛）藏起来 */
const faceOf=(g,o,hide)=>{const F=makeFace(g,o),e=ghost(g.lastChild),c=[...e.children];(hide==='mouth'?c.slice(-6,-4):[...c.slice(0,-6),...c.slice(-4)]).forEach(q=>q.style.display='none');return F};

/* ---------- 小鸟：乌鸦和麻雀。脸朝右画，a.fx=-1 就转过去；a.dipv 是低头的角度 ---------- */
const HIP=-70,TIP={crow:[172,-220],sparrow:[138,-232]};
const tipOf=(who,deg,face,s)=>{const [x,y]=TIP[who],q=deg*Math.PI/180,c=Math.cos(q),n=Math.sin(q),u=y-HIP;return[(x*c-u*n)*face*s,(x*n+u*c+HIP)*s]};
const WING='M0 28C44 46 122 42 170 10C180 -6 164 -18 148 -13C152 -34 130 -42 112 -34C110 -56 84 -60 68 -50C46 -62 -8 -50 -16 -14C-18 6 -12 22 0 28Z';
function bird(g0,who,o){
  const g=add(g0,'g'),p=brushFor(g,who);
  const legs=[-34,26].map(x=>{const q=add(g,'g');p(tube([[0,-70],[0,-36],[0,-12]],[8,8,8]).d,'feet',q);p('M-26 0C-28 -14 -12 -20 2 -20C20 -20 38 -14 38 0Z','feet',q);return{q,x}});
  const U=add(g,'g'),tail=p(o.tail,'wing',U),far=p(WING,'wing',U);
  p('M-122 -138C-122 -208 -72 -246 0 -246C76 -246 116 -204 116 -140C116 -72 70 -34 -2 -34C-76 -34 -122 -74 -122 -138Z','body',U);
  p(el(38,-124,66,74),'belly',U).setAttribute('stroke','none');
  const near=p(WING,'wing',U),H=add(U,'g');if(o.tuft)p(o.tuft,'body',H);
  p('M-92 -272C-92 -340 -44 -378 20 -378C84 -378 130 -338 130 -274C130 -212 84 -178 20 -178C-46 -178 -92 -212 -92 -272Z','body',H);
  if(o.patch)p(el(52,-262,74,66),'belly',H).setAttribute('stroke','none');if(o.cap)p(o.cap,'cap',H);
  const face=faceOf(H,{x:44,y:-300,k:.68,eyes:[[4,-300],[84,-302]],mouth:78,cheekGap:104,cheek:'#ff8fa3',brow:o.brow!==false},'mouth');H.lastChild.children[1].style.display='none';
  const hole=p('',null,H);hole.setAttribute('fill','#8a2a3f');const lower=p(o.lower,'beak',H),upper=p(o.upper,'beak',H),[hx,hy]=o.hinge;
  let flag;if(o.scarf){flag=p('','scarf',U);p('M-84 -214C-30 -172 70 -168 120 -206C134 -202 136 -180 126 -170C70 -130 -36 -134 -92 -176C-100 -190 -96 -208 -84 -214Z','scarf',U)}
  return{base:566,update(t,a,s){
    const fx=a.fx==null?1:a.fx,air=a.airv||0,dip=(a.dipv||0)+air*8,cheer=a.pose==='cheer'||a.pose==='call'||s.act==='hop',hot=a.hot?1:0;
    g.setAttribute('transform',`translate(400 566) scale(${f2(Math.abs(fx)<.15?(fx<0?-.15:.15):fx)} 1)`);
    U.setAttribute('transform',`translate(0 ${f(hot*6+air*Math.sin(t*22)*7)}) rotate(${f(dip)} 0 ${HIP})`);
    H.setAttribute('transform',`rotate(${f((a.nodv||0)+hot*7+(s.talk?Math.sin(t*7)*2.5:0))} 6 -190)`);
    legs.forEach((l,i)=>{const w=a.walking&&!air?Math.sin(t*13+i*Math.PI):0;l.q.setAttribute('transform',`translate(${f(l.x+w*16-air*18)} ${f(-Math.max(0,w)*12-air*26)}) rotate(${f(air*38)} 0 -60)`)});
    const flap=Math.sin(t*22),up=cheer?212+Math.sin(t*13)*22:142+Math.sin(t*2)*2-hot*4,w1=up*(1-air)+(188+flap*50)*air,k1=(cheer?1:.84)*(1-air)+1.16*air;
    near.setAttribute('transform',`translate(-34 -176) rotate(${f(w1)}) scale(${f2(k1)})`);far.setAttribute('transform',`translate(4 -186) rotate(${f(w1+(cheer&&!air?26:14*air))}) scale(${f2(k1)})`);
    tail.setAttribute('transform',`rotate(${f(Math.sin(t*3)*3+s.energy*Math.sin(t*14)*8-air*8)} -90 -120)`);
    if(flag){const w=Math.sin(t*3)*6+air*(40+flap*10);const l=1-Math.max(0,dip)/130;flag.setAttribute('d',tube([[70,-172],[78-w*.5,-172+44*l],[70-w*1.5,-172+88*l+air*22]],[17,19,23]).d)}
    const op=a.bite!=null?a.bite:typeof s.talk==='number'?.1+s.talk*.9:s.talk?.15+Math.abs(Math.sin(t*11)*Math.cos(t*4.3))*.85:hot?.4+Math.sin(t*7)*.15:s.mood==='wow'?.75:s.mood==='happy'?.45:0,A=op*26,B=-op*9;
    lower.setAttribute('transform',`rotate(${f(A)} ${hx} ${hy})`);upper.setAttribute('transform',`rotate(${f(B)} ${hx} ${hy})`);
    const r=(L,d)=>f(hx+L*Math.cos(d*Math.PI/180))+' '+f(hy+L*Math.sin(d*Math.PI/180));hole.setAttribute('d',op>.05?`M${hx} ${hy-6}L${r(o.gape,B+8)}L${r(o.gape*.8,A+8)}L${hx} ${hy+8}Z`:'');
    face(t,s)}}
}
RIG.crow=g=>bird(g,'crow',{scarf:true,hinge:[46,-238],gape:92,tuft:'M-12 -366C-34 -398 -22 -420 -2 -424C0 -410 8 -402 16 -398C18 -414 34 -424 50 -418C44 -402 46 -388 48 -368Z',
  tail:'M-74 -166L-190 -168Q-216 -162 -204 -142Q-228 -134 -212 -114Q-228 -100 -206 -86L-76 -84Z',
  upper:'M30 -262C80 -290 142 -272 176 -224C178 -214 170 -212 162 -214C120 -226 76 -232 36 -230C26 -238 22 -252 30 -262Z',lower:'M38 -236C80 -236 116 -228 146 -216C118 -198 74 -198 46 -212C36 -218 32 -230 38 -236Z'});
RIG.sparrow=g=>bird(g,'sparrow',{hinge:[50,-240],gape:56,patch:true,brow:false,
  tail:'M-74 -160L-186 -186Q-210 -184 -202 -162Q-218 -146 -198 -134L-76 -92Z',
  cap:'M-90 -286C-86 -344 -42 -378 20 -378C84 -378 126 -342 130 -288C112 -326 84 -342 46 -342C28 -342 30 -330 8 -334C-36 -342 -66 -320 -90 -286Z',
  upper:'M38 -262C74 -280 118 -268 140 -234C142 -226 134 -224 128 -226C98 -234 70 -236 44 -234C34 -242 32 -254 38 -262Z',lower:'M46 -238C74 -238 98 -234 118 -226C98 -210 66 -210 50 -220C42 -226 40 -234 46 -238Z'});

/* ---------- 小青蛙 ---------- */
RIG.frog=g0=>{
  const g=add(g0,'g',{transform:'translate(400 566)'}),p=brushFor(g,'frog'),m=[-1,1];
  m.forEach(s=>p(el(s*96,-52,50,46),'body'));m.forEach(s=>p(`M${s*60} 2C${s*62} -20 ${s*110} -24 ${s*156} -8C${s*164} -2 ${s*158} 4 ${s*150} 4Z`,'feet'));
  p('M-104 -100C-104 -170 -60 -200 0 -200C60 -200 104 -170 104 -100C104 -34 62 -2 0 -2C-62 -2 -104 -34 -104 -100Z','body');p(el(0,-84,70,70),'belly').setAttribute('stroke','none');
  const arms=m.map(()=>p('','body'));m.forEach(s=>p(el(s*74,-296,48,48),'body'));
  p('M-146 -214C-146 -276 -84 -300 0 -300C84 -300 146 -276 146 -214C146 -156 84 -128 0 -128C-84 -128 -146 -156 -146 -214Z','body');
  m.forEach(s=>p(el(s*74,-296,45,45),'body').setAttribute('stroke','none'));
  [[-114,-234,15,11],[114,-234,15,11],[0,-276,20,10]].forEach(q=>p(el(...q),'spot').setAttribute('stroke','none'));
  const eyes=faceOf(g,{x:0,y:-300,k:.78,eyes:[[-74,-300],[74,-300]],mouth:128,cheekGap:140,cheek:'#ff9db0',brow:false},'mouth'),mouth=faceOf(g,{x:0,y:-300,k:1.35,mouth:66,brow:false},'eyes');
  return{base:566,update(t,a,s){const up=a.pose==='cheer'||s.act==='hop';
    arms.forEach((q,i)=>{const x=m[i];q.setAttribute('d',tube(up?[[x*72,-120],[x*142,-150],[x*168,-222+Math.sin(t*12+i)*12]]:[[x*74,-128],[x*92,-74],[x*66,-22+Math.sin(t*2+i)*2]],[19,17,17]).d)});
    eyes(t,s);mouth(t,{...s,mood:a.gulp?'wow':s.mood})}}
};

/* ---------- 瓶子和石子 ---------- */
RIG.bottle=g=>{
  const p=brushFor(g,'bottle'),id='jar'+(++gidc);add(add(g,'clipPath',{id}),'path',{d:JAR+'Z'});
  const glass=p(JAR+'Z','glass');set(glass,{stroke:'none','fill-opacity':.4});
  const wet=add(g,'g',{'clip-path':`url(#${id})`}),water=p('','water',wet);set(water,{stroke:'none','fill-opacity':.88});
  const pile=add(g,'g'),over=add(g,'g',{'clip-path':`url(#${id})`}),film=ghost(p('','water',over));set(film,{stroke:'none','fill-opacity':.15});
  const top=ghost(add(over,'path',{fill:'none',stroke:'#fff','stroke-width':5,'stroke-linecap':'round',opacity:.85}));
  const front=add(g,'g',{style:'cursor:pointer'});front.dataset.who='bottle';thin(p(JAR,null,front),4.5);
  [['M-88 -62V-150C-88 -176 -64 -190 -46 -202',11,.8],['M-88 -42V-38',11,.8],['M92 -56V-140',5,.55]].forEach(([d,w,o])=>ghost(add(front,'path',{d,fill:'none',stroke:'#fff','stroke-width':w,'stroke-linecap':'round',opacity:o})));
  thin(p('M-44 -304H44Q54 -304 54 -294Q54 -284 44 -284H-44Q-54 -284 -54 -294Q-54 -304 -44 -304Z','lip',front),4.5).setAttribute('fill-opacity',.9);
  return{base:0,flat:true,pile,front,update(t,a){const sl=a.slosh||0,y=-(a.level||LEVEL[0]),w=1.6+sl*11,q=[];for(let x=-120;x<=120;x+=12)q.push(f(x)+' '+f(y+Math.sin(x*.06+t*(3+sl*7))*w+Math.sin(x*.025-t*2)*w*.5));
    const d='M'+q.join('L');water.setAttribute('d',d+'V20H-120Z');film.setAttribute('d',d+'V20H-120Z');top.setAttribute('d',d)}}
};
const PEB=['M-26 4C-27 -12 -12 -20 2 -19C17 -18 27 -8 26 5C25 15 14 18 -1 18C-15 18 -25 15 -26 4Z','M-25 6C-28 -6 -17 -18 -4 -19C12 -20 25 -12 26 1C27 13 15 18 2 18C-12 18 -22 16 -25 6Z','M-27 5C-25 -10 -14 -17 -2 -17C14 -18 25 -11 27 2C27 14 18 18 4 18C-12 19 -26 16 -27 5Z'];
RIG.stone=(g,{me=0})=>{thin(brushFor(g,'stone')(PEB[me%3],'s'+me),3.4);ghost(add(g,'path',{d:'M-14 -6Q-9 -12 0 -12',fill:'none',stroke:'#fff','stroke-width':4.5,'stroke-linecap':'round',opacity:.75}));return{base:0,flat:true,update(){}}};

/* 会飞的：go(到哪儿) 飞过去，到了才算完 */
class Bird extends Actor{
  go(x,y,d=.6,{arc=30,hover=false,bend=0}={}){this.path&&this.path.done();if(Math.abs(x-this.cx)>14)this.face=x>this.cx?1:-1;this.air=true;return new Promise(done=>this.path={x0:this.cx,y0:this.y,x,y,d,arc,hover,bend,q:0,done})}
  update(t,dt){const p=this.path;if(p){p.q=Math.min(1,p.q+dt/p.d);const e=p.q*p.q*(3-2*p.q),late=e*e,soon=1-(1-e)**2,ex=p.bend>0?late:p.bend<0?soon:e,ey=p.bend>0?soon:p.bend<0?late:e;this.cx=this.x=p.x0+(p.x-p.x0)*ex;this.y=p.y0+(p.y-p.y0)*ey-Math.sin(p.q*Math.PI)*p.arc;if(p.q>=1){this.path=null;this.air=p.hover;p.done()}}else if(Math.abs(this.x-this.cx)>3&&!this.back)this.face=this.x>this.cx?1:-1;
    this.fx=soft(this.fx==null?this.face||1:this.fx,this.face||1,dt*14);this.airv=soft(this.airv||0,this.air?1:0,dt*12);this.dipv=soft(this.dipv||0,this.dip||0,dt*13);this.nodv=soft(this.nodv||0,this.nod||0,dt*13);super.update(t,dt);
    if(this.load){const [x,y]=tipOf(this.who,this.dipv+this.airv*8,this.face||1,this.s);this.load.put(this.cx+x,this.y+y+5)}}
}
class Frog extends Actor{update(t,dt){if(this.ty&&this.cx>BX+90)this.y=soft(this.y,this.ty,dt*6);const y=this.y;if(Math.abs(this.x-this.cx)>3)this.y-=Math.abs(Math.sin(t*6))*52;super.update(t,dt);this.y=y}}
/* 不会自己动的：瓶子、石子 */
class Thing extends Actor{
  put(x,y){this.px=x;this.py=y;set(this.g,{transform:`translate(${f(x)} ${f(y)}) rotate(${f(this.r||0)})`})}
  update(t,dt){let r=0;if(this.act){if(this.act.at==null)this.act.at=t;const q=(t-this.act.at)/.7;if(q>=1)this.act=null;else r=Math.sin(q*Math.PI*6)*(this.who==='stone'?16:2.2)*(1-q)}if(this.tickle)this.tickle=Math.max(0,this.tickle-dt*2);this.r=r;this.step(t,dt);this.rig.update(t,this,{})}
}
function dropStep(a,t,dt){
  if(a.st==='fall'){a.vy+=1700*dt;a.py+=a.vy*dt;a.px=soft(a.px,0,dt*12);if(a.py>-S.bottle.level){a.py=-S.bottle.level;a.st='sink';a.k=0;a.from=[a.px,a.py];plop(a.no)}}
  if(a.st==='sink'){a.k=Math.min(1,a.k+dt/.6);const e=1-(1-a.k)**2,[x,y]=SLOT[a.no];a.px=a.from[0]+(x-a.from[0])*e+Math.sin(a.k*Math.PI*2)*7*(1-a.k);a.py=a.from[1]+(y-a.from[1])*a.k**1.3;a.r+=(1-a.k)*70;if(a.k>=1){a.st='in';tone(170,.06,120,.08,'triangle')}}
  a.put(a.px,a.py)}
/* 扑通！一颗比一颗响，一颗比一颗高 */
function plop(n){const b=S.bottle,y=BB-b.level;b.goal=LEVEL[n+1];b.slosh=1;const a=240*Math.pow(1.122,n);tone(a*2.2,.1,a*.8,.2,'sine');tone(a,.2,a*3.2,.2,'sine',.08);tone(a*2,.16,a*4.4,.1,'sine',.2);if(n===7)SFX.shine();
  const neck=n>4,k=10+n*2;for(let i=0;i<k;i++)S.parts.push({x:BX+rnd(-14,14),y:y-4,vx:rnd(-1,1)*(neck?24+n*9:80),vy:neck?rnd(-420,-240)-n*12:rnd(-230,-110),r:rnd(4,8),e:ghost(add(S.fx,'circle',{fill:i%3?colorOf('bottle','water'):'#fff',stroke:'#3aa6dd','stroke-width':1.5})),life:neck?rnd(.6,1):.45,age:0});
  for(let i=0;i<7;i++)S.bubs.push({x:rnd(-40,40),y:rnd(-30,-10),v:rnd(60,130),w:i*.09,r:rnd(3,7),e:ghost(add(b.rig.pile,'circle',{fill:'#fff','fill-opacity':.55,stroke:'#fff','stroke-width':1.5,visibility:'hidden'}))});
  S.pals.forEach((q,i)=>later(90+i*110,()=>{q.play('hop');q.mood='happy'}))}

/* ---------- 景 ---------- */
const sunflower=(w,x,y,k,droop)=>{const g=add(w,'g',{transform:`translate(${x} ${y}) scale(${k})`}),P=(d,c)=>tint(add(g,'path',{d,...LINE,'stroke-width':f(3/k)}),c),hx=droop?34:4,hy=droop?-104:-150;
  P(tube(droop?[[0,4],[-8,-60],[6,-132],[hx,hy]]:[[0,4],[-5,-50],[0,-100],[hx,hy]],[7,7,6,6]).d,'stem');P('M-4 -44C-40 -74 -62 -56 -66 -38C-40 -26 -18 -26 -4 -44Z','stem');P('M-2 -62C26 -92 52 -78 56 -60C34 -46 14 -46 -2 -62Z','stem');
  let d='';const q=(r,z)=>f(hx+r*Math.cos(z))+' '+f(hy+r*Math.sin(z));for(let i=0;i<10;i++){const a=i*TAU/10,b=a+TAU/20,c=a-TAU/20;d+=`${i?'L':'M'}${q(24,c)}Q${q(60,a-.22)} ${q(56,a)}Q${q(60,a+.22)} ${q(24,b)}`}P(d+'Z','petal');P(el(hx,hy,25,25),'heart')};
/* 彩纸：公用的那种落在故事开头的地方，这里要落在瓶子周围 */
const paper=()=>{const C=['#ff6b6b','#ffd45e','#6bcb77','#4dabf7','#f783ac'];for(let i=0;i<56;i++)S.parts.push({x:BX-40+rnd(-390,390),y:rnd(-420,-20),vx:rnd(-20,20),vy:rnd(90,170),r:7,e:ghost(add(S.fx,'rect',{width:11,height:15,rx:3,fill:C[i%5]})),life:5.5,age:0,paper:true})};
const busy=q=>q.gulp||q.path||q.dance;

Object.assign(FAINT,{bottle:{water:'#bfe4f7'}});/* 水位是这个故事的关键，没涂时也要看得见 */
BOOKS.push({
id:'crow',title:['乌鸦喝水','The Thirsty Crow'],
lines:{
  s1:['narr','夏天到了，太阳晒呀晒，小乌鸦口渴极了。','It was a hot, hot day. Crow was so thirsty!'],
  s2:['crow','“好渴呀！哪儿有水呢？”','“I need water! Where is it?”'],
  'ask-fly':['narr','帮小乌鸦飞一飞，找找水！','Help Crow fly! Find some water!'],
  s3:['frog','“呱呱，小水坑干啦，没有水。”','“Ribbit! The pond is dry. No water.”'],
  s4:['sparrow','“叽叽，小水桶空啦，没有水。”','“Tweet! The bucket is empty. No water.”'],
  s5:['crow','“快看，瓶子里有水！”','“Look! Water in a bottle!”'],
  s6:['narr','瓶口小小的，水低低的，嘴巴够不着！','The top was too small. The water was too low!'],
  'ask-push':['narr','帮小乌鸦推一推大瓶子！','Help Crow push the bottle!'],
  s7:['narr','推呀推，推呀推，推不动！','Crow pushed and pushed. It would not move!'],
  s8:['crow','“咦？这里有好多小石子！”','“Oh! Look at all these pebbles!”'],
  'ask-stone':['narr','把小石子放进瓶子里吧！','Put the pebbles in the bottle!'],
  p1:['narr','一颗，扑通！水高了一点点。','One, plop! The water went up.'],
  p2:['narr','两颗，扑通！水高了一点点。','Two, plop! The water went up.'],
  p3:['narr','三颗，扑通！水高了一点点。','Three, plop! The water went up.'],
  p4:['narr','四颗，扑通！水高了一点点。','Four, plop! The water went up.'],
  s9:['crow','“哎呀，还差一点点！”','“Oh! Just a little more!”'],
  'ask-more':['crow','“再放几颗小石子！”','“More pebbles, please!”'],
  p5:['narr','五颗，扑通！水高了一点点。','Five, plop! The water went up.'],
  p6:['narr','六颗，扑通！水高了一点点。','Six, plop! The water went up.'],
  p7:['narr','七颗，扑通！水高了一点点。','Seven, plop! The water went up.'],
  p8:['narr','八颗，扑通！水到瓶口啦！','Eight, plop! The water is at the top!'],
  'ask-drink':['narr','快喝水吧！','Drink, Crow, drink!'],
  s10:['crow','“真好喝！大家一起来喝！”','“So good! Come and drink with me!”'],
  'ask-share':['narr','请大家喝水吧！','Give your friends some water!'],
  end:['narr','一颗，一颗，又一颗，大家都喝到水啦。','One by one by one. Now everyone has water!']
},
words:{crow:['乌鸦','crow'],sparrow:['小麻雀','sparrow'],frog:['小青蛙','frog'],bottle:['瓶子','bottle'],stone:['石子','pebble']},
voices:{crow:['girl',1.06],sparrow:['mouse',1.04],frog:['dog',.94]},
cover(v){
  add(v,'rect',{width:600,height:740,fill:'#8fdcff'});add(v,'circle',{cx:500,cy:262,r:84,fill:'#fff3b8',opacity:.8});add(v,'circle',{cx:500,cy:262,r:52,fill:'#ffd23f'});
  add(v,'path',{d:'M-20 560Q160 470 340 540T640 520V760H-20Z',fill:'#cdeb9a'});add(v,'path',{d:'M-20 628Q200 590 620 622V760H-20Z',fill:'#9ad765'});
  add(v,'path',{d:'M-20 428C60 440 150 428 262 442C276 446 274 460 260 462C160 462 70 486 -20 482Z',fill:'#b5824f',...LINE});add(v,'path',{d:'M196 466C182 498 200 522 228 526C240 498 226 474 196 466Z',fill:'#5dbb63',...LINE});
  const r=pose(v,'bottle',366,706,1.08,{a:{level:206}});for(let i=0;i<6;i++)RIG.stone(add(r.pile,'g',{transform:`translate(${SLOT[i]})`}),{me:i});
  pose(v,'crow',250,446,.56,{look:[.5,.5],a:{dipv:13,bite:.5}});const [x,y]=tipOf('crow',13,1,.56);RIG.stone(add(v,'g',{transform:`translate(${f(250+x-2)} ${f(446+y+6)}) scale(1.15)`}),{me:7});
  add(v,'g',{transform:'translate(366 706) scale(1.08)'}).append(r.front);
  pose(v,'frog',118,700,.5,{look:[.6,-.7]});
},
scene(v){
  Object.assign(S,{follow:false,bubs:[],used:0,queue:null,pals:[],hotAt:0,now:0,idle:false,turn:0});
  SCENE.sky(v,['#74d0ff','#c9efff','#fff4cf']);
  SCENE.sun(v,690,62);set(v.lastChild.previousSibling,{fill:'#fffdf0',opacity:.5});S.rays=add(v,'g',{style:'pointer-events:none'});for(let i=0;i<12;i++)add(S.rays,'path',{d:'M0 -66V-80',stroke:'#ffd23f','stroke-width':9,'stroke-linecap':'round',transform:`rotate(${i*30})`});
  SCENE.clouds(v,[[160,46,.9],[560,20,.6]]);
  const h=S.hills=add(v,'g');tint(add(h,'path',{d:'M-400 420Q-120 280 160 372Q380 280 640 366Q900 270 1160 372Q1400 290 1800 400V640H-400Z'}),'hill');tint(add(h,'path',{d:'M-400 430Q60 340 420 408Q760 330 1080 404Q1400 350 1800 420V640H-400Z'}),'hill2');
  const w=S.world=add(v,'g'),T=(d,k)=>tint(add(w,'path',{d,...LINE,'stroke-width':3.2}),k);
  tint(add(w,'path',{d:'M-700 410Q200 388 900 402T2100 398T3200 400V900H-700Z'}),'grass');
  /* 小草和小花：避开水坑和石子 */
  for(let i=0;i<64;i++){const x=-120+i*41+rnd(-14,14),y=rnd(474,548);if(Math.abs(x-800)<190||x>BX-330&&x<BX+130)continue;ghost(add(w,'path',{d:`M${f(x-7)} ${f(y)}L${f(x-10)} ${f(y-13)}M${f(x)} ${f(y)}V${f(y-18)}M${f(x+7)} ${f(y)}L${f(x+11)} ${f(y-12)}`,stroke:'#74b94b','stroke-width':4,'stroke-linecap':'round'}))}
  SCENE.flowers(w,[[90,500,'#fff'],[470,516,'#ff9fc6'],[560,484,'#fff'],[1080,510,'#ff9fc6'],[1180,486,'#fff'],[1480,512,'#ff9fc6'],[1600,492,'#fff'],[BX+345,524,'#ff9fc6'],[BX+152,534,'#fff']]);
  sunflower(w,96,GY+6,1.1,true);sunflower(w,480,GY+2,.95,true);sunflower(w,1022,GY+2,1,false);sunflower(w,1530,GY,.9,false);
  /* 干掉的小水坑 */
  T('M640 470C640 444 720 438 800 438C884 438 962 446 962 470C962 496 884 504 800 504C716 504 640 496 640 470Z','mud');ghost(add(w,'path',{d:'M690 456L722 470L708 490M722 470L768 462L786 446M768 462L790 484L776 502M790 484L846 476L860 450M846 476L884 492M846 476L906 466L926 478',fill:'none',stroke:'#b78a52','stroke-width':4,'stroke-linecap':'round','stroke-linejoin':'round'}));
  [[660,446,-10],[946,448,12]].forEach(([x,y,r])=>{const g=add(w,'g',{transform:`translate(${x} ${y}) rotate(${r})`});ghost(add(g,'path',{d:'M0 6Q-4 -50 0 -92',fill:'none',stroke:'#8fae55','stroke-width':6,'stroke-linecap':'round'}));tint(add(g,'path',{d:'M-9 -92C-9 -104 9 -104 9 -92V-58C9 -48 -9 -48 -9 -58Z',...LINE,'stroke-width':3.2}),'heart')});
  /* 空水桶，倒在地上 */
  {const g=add(w,'g',{transform:'translate(1330 0)'}),q=(d,k)=>tint(add(g,'path',{d,...LINE,'stroke-width':3.2}),k);ghost(add(g,'path',{d:'M-62 372C-130 390 -130 450 -58 462',fill:'none',stroke:INK,'stroke-width':4,'stroke-linecap':'round'}));q('M-56 364L72 378C92 384 92 452 72 458L-56 470Z','bucket');q('M14 371L34 373C50 390 50 446 34 462L14 464C30 446 30 388 14 371Z','hoop');q(el(-56,417,27,53),'hoop');ghost(add(g,'path',{d:el(-54,417,18,42),fill:'#6d4a44'}))}
  /* 大树，树枝伸到瓶口旁边 */
  T(`M${BX-470} 470C${BX-430} 440 ${BX-440} 200 ${BX-470} -120H${BX-346}C${BX-352} 40 ${BX-352} 130 ${BX-336} ${PY-12}C${BX-260} ${PY+4} ${BX-160} ${PY+4} ${BX-66} ${PY-3}C${BX-50} ${PY+1} ${BX-52} ${PY+16} ${BX-66} ${PY+18}C${BX-170} ${PY+32} ${BX-280} ${PY+40} ${BX-322} ${PY+66}C${BX-322} 330 ${BX-326} 420 ${BX-284} 464C${BX-320} 476 ${BX-430} 480 ${BX-470} 470Z`,'trunk');
  ghost(add(w,'path',{d:`M${BX-346} 300C${BX-352} 340 ${BX-350} 370 ${BX-342} 396M${BX-372} 90C${BX-376} 130 ${BX-374} 150 ${BX-368} 176M${BX-250} ${PY+14}C${BX-220} ${PY+16} ${BX-200} ${PY+15} ${BX-180} ${PY+12}`,fill:'none',stroke:'#8d6036','stroke-width':4,'stroke-linecap':'round'}));
  T(`M${BX-196} ${PY+24}C${BX-216} ${PY+50} ${BX-204} ${PY+72} ${BX-184} ${PY+78}C${BX-170} ${PY+56} ${BX-176} ${PY+34} ${BX-196} ${PY+24}Z`,'leaf');T(`M${BX-190} ${PY+22}C${BX-160} ${PY+26} ${BX-146} ${PY+44} ${BX-148} ${PY+62}C${BX-170} ${PY+62} ${BX-186} ${PY+46} ${BX-190} ${PY+22}Z`,'leaf');
  {const l=[[-452,-26,78],[-372,26,72],[-300,-14,66],[-246,-52,60],[-330,-76,80]];l.forEach(([x,y,r])=>T(el(BX+x,y,r,r*.86),'leaf'));l.forEach(([x,y,r])=>tint(add(w,'path',{d:el(BX+x,y,r-2,r*.86-2)}),'leaf'))}
  ghost(add(w,'ellipse',{cx:BX+10,cy:BB+2,rx:140,ry:13,fill:'#2f6b2a',opacity:.16}));
  /* 前后次序：瓶子背面和水、乌鸦、瓶子正面、石子、朋友 */
  const b=S.bottle=new Thing(add(w,'g'),{who:'bottle',x:BX,y:BB,s:1});b.level=b.goal=LEVEL[0];b.slosh=b.push=0;
  b.step=(t,dt)=>{b.level=soft(b.level,b.goal,dt*4.5);b.slosh=Math.max(0,b.slosh-dt*.9);b.push=Math.max(0,b.push-dt*1.5);b.r+=Math.sin(t*17)*b.push*2.6;b.put(BX,BB);b.rig.front.setAttribute('transform',b.g.getAttribute('transform'))};
  S.air=add(w,'g');add(w,'g').append(b.rig.front);S.near=add(w,'g');b.rig.front.addEventListener('pointerdown',e=>{e.stopPropagation();tapped(b)});
  const L=add(w,'g');S.stones=GROUND.map(([x,y],i)=>{const a=new Thing(L,{who:'stone',me:i,x:BX+x,y,s:1});a.st='ground';a.step=(t,dt)=>{if(a.st==='ground')a.put(a.x,a.y-(S.mode==='drop'?Math.max(0,Math.sin(t*3.2-i*.8)-.6)*16:0));else if(a.st!=='beak')dropStep(a,t,dt)};return a});
  S.props.push(b,...S.stones);
  S.top=add(w,'g');S.fx=add(w,'g');
  const A=(C,l,o)=>{const a=new C(l,o);S.team.push(a);return a};
  S.crow=A(Bird,S.air,{who:'crow',x:330,y:GY+20,s:CS,look:[.3,.1],face:1});
  S.frog=A(Frog,S.top,{who:'frog',x:800,y:GY+28,s:.32,look:[-.8,-.2]});S.spa=A(Bird,S.top,{who:'sparrow',x:1330,y:372,s:.28,look:[.6,-.1],face:-1});
  S.to={x:340,z:1.5};
},
/* 小石子正在路上时，她点了下一颗：先记着，接着就叼 */
tap:a=>{if(S.mode==='drop'&&a.who==='stone'&&a.st==='ground'){a.play('wiggle');tone(620,.08,820,.08);S.queue=a;return true}return false},
async story(my){
  const c=S.crow,fr=S.frog,sp=S.spa,b=S.bottle;
  /* 飞一段：点一下飞一程，越飞越高 */
  const whoosh=i=>{[0,.11].forEach(w=>tone(260+i*70,.13,520+i*130,.1,'triangle',w));for(let k=0;k<6;k++)S.parts.push({x:c.cx-(c.face||1)*30+rnd(-16,16),y:c.y-30+rnd(-20,20),vx:-(c.face||1)*rnd(60,200),vy:rnd(-160,-40),r:rnd(4,8),e:ghost(add(S.fx,'circle',{fill:'#fff',opacity:.85})),life:.6,age:0})};
  const leg=async pts=>{point(c.cx,c.y-60);await until(pts.length,i=>{const [x,y,hover]=pts[i];c.hot=false;c.mood='happy';S.follow=true;whoosh(i);c.go(x,y,.95,{arc:hover||y<300?12:46,hover,bend:i||y>300?0:1});S.to.z=1.15;if(hint){hint.x=x;hint.y=y-60}},'ask-fly');while(c.path){await wait(50);check(my)}S.follow=false;c.mood='calm'};

  c.hot=true;c.mood='sad';await wait(600);check(my);await say('s1');await say('s2');say('ask-fly').catch(()=>{});
  await leg([[490,270,true],[660,GY+16]]);S.to.x=745;c.look=[.6,.2];fr.mood='sad';await say('s3');
  c.mood='sad';c.hot=true;await wait(450);check(my);fr.mood='calm';fr.look=[.8,-.3];
  await leg([[960,236,true],[1166,GY+16]]);S.to.x=1270;sp.mood='sad';await say('s4');c.mood='sad';c.hot=true;await wait(450);check(my);sp.mood='calm';
  fr.cx=880;fr.x=881;fr.speed=560;fr.y=GY+84;fr.ty=GY+34;S.pals=[fr,sp];later(300,()=>{fr.x=BX+190});later(1300,()=>sp.go(BX+300,GY+20,2.2,{arc:110}).then(()=>{sp.face=-1}));
  await leg([[1500,224,true],[1790,212,true],[PX-6,PY]]);S.to={x:BX+2,z:1.08};c.mood='wow';SFX.shine();b.slosh=.5;await say('s5');
  while(fr.x-fr.cx>4||sp.path){await wait(60);check(my)}

  /* 够不着 */
  const peek=()=>{c.x=c.cx=PX+1;c.dip=57;c.bite=.5},sit=()=>{c.x=c.cx=PX-6;c.dip=0;c.bite=null};
  c.mood='calm';peek();const six=say('s6');six.catch(()=>{});for(const n of[9,-8,10,-6]){await wait(520);check(my);c.nod=n;tone(330,.07,260,.05,'triangle')}await six;c.nod=0;sit();c.mood='sad';await wait(350);check(my);
  /* 推不动 */
  S.near.append(c.g);await c.go(BX-190,BB+2,.55,{arc:14,bend:-1});check(my);c.face=1;c.mood='calm';c.x=BX-182;c.look=[.8,0];say('ask-push').catch(()=>{});point(BX+24,360);
  await until(3,i=>{c.lean=10+i*4;b.push=.7+i*.35;b.slosh=.4+i*.3;c.mood='wow';tone(150+i*25,.22,210+i*45,.16,'triangle');tone(1200+i*160,.12,900,.04,'sine',.06);burst(BX-118,BB,4+i*2,['#d9c39a','#fff'],140);later(330,()=>{c.lean=0})},'ask-push');
  c.lean=0;c.mood='sad';fr.mood=sp.mood='sad';await say('s7');fr.mood=sp.mood='calm';
  c.face=-1;c.look=[.7,.7];c.mood='wow';S.mode='drop';SFX.shine();await say('s8');

  /* 一颗一颗放进去：她点哪颗就叼哪颗 */
  const drop=async a=>{
    a.used=true;a.play('wiggle');tone(520,.08,760,.1);const no=a.no=S.used++;c.mood='calm';c.look=[.5,.5];c.dip=0;
    const face=a.x<BX-215?-1:1,[ox,oy]=tipOf('crow',62,face,CS),high=c.y<GY-40;
    S.near.append(c.g);await c.go(a.x-ox,a.y-oy-12,high?.5:.34,{arc:high?10:26,bend:high?-1:0});check(my);c.face=face;c.dip=62;c.bite=.35;await wait(190);check(my);
    a.st='beak';c.load=a;tone(700,.06,900,.08);c.dip=0;await c.go(PX-4,PY,.55,{arc:24,bend:1});check(my);S.air.append(c.g);c.face=1;c.dip=15;c.look=[.7,.8];await wait(170);check(my);
    c.load=null;b.rig.pile.append(a.g);const [tx,ty]=tipOf('crow',15,1,CS);Object.assign(a,{st:'fall',vy:60,px:c.cx+tx-BX,py:c.y+ty+5-BB});c.bite=.8;tone(900,.22,420,.05,'sine');
    while(a.st==='fall'){await wait(30);check(my)}c.mood='happy';c.pose='cheer';c.play('wiggle');await wait(700);check(my);c.pose=null;c.bite=null;c.dip=0};
  const feed=async(from,to,ask)=>{for(let n=from;n<=to;n++){let job;const run=a=>{job=Promise.all([drop(a),say('p'+n)]);job.catch(()=>{})},q=S.queue;S.queue=null;
      if(q&&!q.used)run(q);else{const nxt=S.stones.find(a=>!a.used);point(nxt.x,nxt.y-4);const t0=S.now;S.turn=n;if(S.idle)later(5000,()=>{if(S.turn===n&&!pot.on&&S.onTap)S.onTap()});/* 上一颗是替她放的，这一颗就不让她等那么久 */
        await until(1,(i,a)=>{S.idle=S.now-t0>(S.idle?4.8:15);S.turn=0;run(a&&a.who==='stone'&&!a.used?a:nxt)},ask);check(my)}
      await job;check(my)}};
  say('ask-stone').catch(()=>{});await feed(1,4,'ask-stone');
  S.mode='';S.queue=null;c.mood='happy';c.look=[.6,.6];await wait(250);check(my);peek();b.slosh=.3;await wait(450);check(my);c.nod=8;await wait(350);check(my);c.mood='wow';await say('s9');c.nod=0;sit();c.mood='happy';
  S.mode='drop';say('ask-more').catch(()=>{});await feed(5,7,'ask-more');await spotlight(my);await feed(8,8,'ask-more');S.mode='';

  /* 喝水 */
  const gulp=n=>{for(let i=0;i<3;i++)tone(300+n*70+i*40,.12,170+n*40,.16,'sine',i*.17)};
  $('palette').classList.remove('off');burst(BX,LIP,14,[colorOf('bottle','water'),'#fff'],300);c.mood='happy';say('ask-drink').catch(()=>{});point(BX+26,LIP+36);
  await until(3,i=>{c.x=c.cx=PX-12;c.dip=56;c.bite=.25;b.slosh=.5;gulp(i);[180,360,540].forEach((m,j)=>later(m,()=>{c.nod=j%2?0:-9}));later(760,()=>{if(i<2){c.dip=26;c.bite=.1}});b.goal=LEVEL[8]-4*(i+1)},'ask-drink');
  await wait(650);check(my);c.nod=0;sit();c.mood='happy';c.pose='cheer';await say('s10');c.pose=null;
  const ox=tipOf('sparrow',58,-1,.28);sp.go(BX+30-ox[0],LIP-4-ox[1],.9,{arc:40,hover:true}).then(()=>sp.face=-1);await wait(700);check(my);say('ask-share').catch(()=>{});point(BX+26,LIP+40);
  await until(3,i=>{if(i===0){sp.dip=58;sp.bite=.2;b.slosh=.5;gulp(4);later(420,()=>{sp.dip=0;sp.mood='happy';sp.bite=null})}
    else{if(i===1)sp.go(BX-224,PY+9,.75,{arc:44}).then(()=>sp.face=1);/* 乌鸦用嘴一甩，水珠飞到小青蛙嘴里 */c.x=c.cx=PX-12;c.dip=56;c.bite=.3;fr.gulp=true;fr.look=[-.6,-.9];later(230,()=>{c.dip=-14;c.bite=.8;b.slosh=.8;tone(500,.3,1100,.12);for(let k=0;k<12+i*5;k++)later(k*16,()=>S.parts.push({x:BX-6+rnd(-6,6),y:LIP-34,vx:rnd(172,196),vy:rnd(-300,-260),r:rnd(5,9),e:ghost(add(S.fx,'circle',{fill:colorOf('bottle','water'),stroke:'#3aa6dd','stroke-width':1.5})),life:.98,age:0}))});later(1150,()=>{gulp(2);fr.play('hop');fr.mood='happy'});later(1350,()=>{c.dip=0;c.bite=null;c.x=c.cx=PX-6})}},'ask-share');
  await wait(1250);check(my);c.bite=null;c.dip=0;fr.gulp=false;fr.mood=c.mood=sp.mood='happy';
  S.to={x:BX-34,z:1.1};paper();SFX.party();await wait(900);check(my);fr.dance=true;[c,sp].forEach(q=>{q.pose='cheer';q.look=[.4,.1]});await wait(900);check(my);await say('end')
},
frame(t,dt){
  S.now=t;
  set(S.rays,{transform:`translate(690 62) rotate(${f(t*7)}) scale(${f2(1+Math.sin(t*2)*.03)})`});
  const c=S.crow;if(S.follow)S.to.x=c.cx+60;
  /* 热得直冒汗 */
  if(c.hot&&t-S.hotAt>.55){S.hotAt=t;S.parts.push({x:c.cx-8+rnd(-14,6),y:c.y-150,vx:rnd(-70,-30),vy:rnd(-130,-80),r:5.5,e:ghost(add(S.fx,'circle',{fill:'#8fdcff',stroke:'#4bb4e6','stroke-width':2})),life:.7,age:0})}
  /* 朋友一直看着乌鸦 */
  S.pals.forEach(q=>{if(S.mode==='free'||busy(q))return;const dx=c.cx-q.cx,dy=c.y+30-q.y,m=Math.hypot(dx,dy)||1;q.look=[dx/m*(q===S.spa?(q.face||1):1),dy/m]});
  S.bubs=S.bubs.filter(q=>{if((q.w-=dt)>0)return true;q.y-=q.v*dt;if(q.y<-S.bottle.level+6){q.e.remove();return false}set(q.e,{visibility:'visible',cx:f(q.x+Math.sin(t*9+q.v)*4),cy:f(q.y),r:f(q.r)});return true})
}
});
}
