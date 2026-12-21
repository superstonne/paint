/* 场景：题目都是“听一个词，挑出来”，场景只管它为什么要、东西长什么样、手怎么动、对错以后发生什么。
   加一个场景，就照着写这几件事：begin 布置、deal 摆选项、right 对了、wrong 不对、end 大结局、tick 每一帧，再到 lines.js 的 ASKS 里加它说的话。
   K 是 play.js 给的工具：v 画纸，P() 当前这张画，place 把它放到哪儿，tap 选中了一个，busy 现在能不能选 */
const makeScenes=K=>{
  const {v}=K,ink={stroke:'#1c1c1e','stroke-width':5,'stroke-linejoin':'round','stroke-linecap':'round'},ease=(a,b,dt,n)=>a+(b-a)*Math.min(1,dt*n);
  const at=e=>{const m=v.getScreenCTM().inverse();return[e.clientX*m.a+m.e,e.clientY*m.d+m.f]};
  const under=(tag,a)=>{const e=document.createElementNS(NS,tag);set(e,a);v.insertBefore(e,K.P().g.ownerSVGElement);e.style.pointerEvents='none';return e};
  /* 手指拖：down 按下，move 拖着，up 松手 */
  const drag=(g,{down,move,up})=>{let id=null,a=null,far=0;g.style.cursor='pointer';g.style.touchAction='none';
    g.addEventListener('pointerdown',e=>{e.stopPropagation();if(id!==null||K.busy())return;id=e.pointerId;a=at(e);far=0;try{g.setPointerCapture(id)}catch(x){}down&&down(a)});
    g.addEventListener('pointermove',e=>{if(e.pointerId!==id)return;const b=at(e);far=Math.max(far,Math.hypot(b[0]-a[0],b[1]-a[1]));move&&move(b,a)});
    const end=(e,gone)=>{if(e.pointerId!==id)return;id=null;up(at(e),a,{far,gone,e})};g.addEventListener('pointerup',e=>end(e,false));g.addEventListener('pointercancel',e=>end(e,true))};

  /* 同一个场景按词换东西：红的是草莓，蓝的是蓝莓，绿的是苹果，黄的是香蕉，别的颜色还是饼干 */
  const food=(g,w,hex)=>{const dot=(x,y,r=4)=>add(g,'circle',{cx:x,cy:y,r,fill:'#fff6c8',stroke:'#1c1c1e','stroke-width':2});
    if(w==='red'){add(g,'path',{d:'M0 58C-40 30 -56 0 -50 -22C-44 -42 -18 -46 0 -36C18 -46 44 -42 50 -22C56 0 40 30 0 58Z',fill:hex,...ink});[[-22,-14],[0,-20],[22,-14],[-26,8],[0,2],[26,8],[-10,26],[12,26]].forEach(([x,y])=>dot(x,y,3.5));add(g,'path',{d:'M-26 -40Q-12 -62 0 -40Q12 -62 26 -40Q10 -30 0 -36Q-10 -30 -26 -40Z',fill:'#34c759',...ink})}
    else if(w==='blue'){for(const [x,y] of [[-24,12],[24,12],[0,-20]]){add(g,'circle',{cx:x,cy:y,r:30,fill:hex,...ink});add(g,'path',{d:`M${x-7} ${y-6}l7 5 7-5`,fill:'none',stroke:'#1c1c1e','stroke-width':3,'stroke-linecap':'round'})}}
    else if(w==='green'){add(g,'path',{d:'M0 -34C30 -52 58 -26 52 6C46 40 22 56 0 46C-22 56 -46 40 -52 6C-58 -26 -30 -52 0 -34Z',fill:hex,...ink});add(g,'path',{d:'M0 -34Q2 -50 8 -58',fill:'none',...ink});add(g,'path',{d:'M8 -48Q26 -62 36 -46Q20 -38 8 -48Z',fill:'#8fd14f',...ink})}
    else if(w==='yellow'){add(g,'path',{d:'M-50 -26C-40 26 18 46 52 14C40 46 -28 60 -56 -10C-60 -22 -54 -30 -50 -26Z',fill:hex,...ink});add(g,'path',{d:'M-54 -26L-60 -38',...ink})}
    else{add(g,'circle',{r:54,fill:hex,...ink});for(const [a,b] of [[-20,-16],[17,-22],[22,14],[-10,21],[2,-1]])add(g,'circle',{cx:a,cy:b,r:5.5,fill:'#1c1c1e',opacity:.5})}};

  /* ---------- 喂它吃：把饼干拖给它；点一下，饼干自己飞过去也行 ---------- */
  const feed=()=>{let toks=[],plate,mouth=[400,250],locked=false;const SLOT={1:[400],2:[280,520],3:[215,400,585]};
    const cookie=(w,hex,x)=>{const g=add(v,'g'),t={w,hex,g,x,y:690,hx:x,hy:492,s:.6,st:1,no:0,r:0};g.dataset.w=w;add(g,'circle',{r:82,fill:'#ffffff00'});food(g,w,hex);
      drag(g,{down:()=>{t.held=true;t.st=1.15;v.append(g);tone(520,.08,700,.1)},move:([x,y])=>{t.x=x;t.y=y},up:([x,y],a,{far,gone,e})=>{t.held=false;t.st=1;const b=K.where();
        if(!gone&&(far<14||y<400&&Math.abs(x-b.x)<b.w/2+90))give(t);else tone(420,.1,300,.07)}});return t};
    /* 松手时离它近就算给它了 */
    const give=t=>{locked=true;t.hx=mouth[0];t.hy=mouth[1];t.st=.8;/* 绿勾放在旁边，别盖住它吃东西 */K.mark([Math.min(690,400+K.where().w/2+50),120]);K.later(330,()=>K.tap({tok:t}))};
    return{locked:()=>locked,toks:()=>toks,
      begin(){under('rect',{width:800,height:600,fill:'#fff8e6'});plate=add(v,'ellipse',{cx:400,cy:532,rx:310,ry:44,fill:'#fff',...ink});plate.style.pointerEvents='none';mouth=K.place(400,410,430,350);[0,.28,.5].forEach(w=>tone(95,.22,60,.2,'sawtooth',w))},
      deal(list){locked=false;toks.forEach(t=>t.st=0);const old=toks;K.later(300,()=>old.forEach(t=>t.g.remove()));toks=list.map((q,i)=>cookie(q.w,q.hex,SLOT[list.length][i]));toks.forEach((t,i)=>K.later(i*110,()=>tone(360+i*80,.1,520+i*80,.09)));return toks},
      to:()=>K.where(),
      async right(t){/* 三口吃掉，肚子圆一圈 */[.62,.4,0].forEach((s,i)=>K.later(i*230,()=>{t.st=s;SFX.munch();K.puff(mouth[0],mouth[1]+14,8,[t.hex,'#fff'],200)}));K.P().fat=(K.P().fat||1)+.07;await wait(820);K.hop()},
      wrong(t){/* 抿嘴摇头，饼干弹回盘子 */K.later(240,()=>{t.hx=t.home;t.hy=492;t.st=1;t.no=.8});K.later(700,()=>locked=false)},
      async end(){toks.forEach(t=>t.st=0);plate.remove();K.place(400,540,560,440);await wait(500);/* 打个嗝，肚子瘪回去 */tone(150,.34,90,.3,'sawtooth');K.P().fat=1;K.puff(400,230,18,['#ffd45e','#ff8fa3','#8fd14f'],320)},
      tick(dt){for(const t of toks){if(t.home==null)t.home=t.hx;if(!t.held){t.x=ease(t.x,t.hx,dt,11);t.y=ease(t.y,t.hy,dt,11)}t.s=ease(t.s,t.st,dt,12);if(t.no>0)t.no-=dt;const s=Math.max(.001,t.s*(t.show?1.1+Math.sin(K.T()*7)*.12:1));t.g.setAttribute('transform',`translate(${f(t.x)} ${f(t.y)}) rotate(${f(t.no>0?Math.sin(t.no*30)*14:0)}) scale(${s.toFixed(3)})`)}}}};

  /* ---------- 捉迷藏：它躲在一块布后面，掀开找；往哪边划都算掀，点一下也行 ---------- */
  const hide=()=>{let toks=[],locked=false;const SLOT={1:[400],2:[270,530],3:[180,400,620]},TOP=96,W=93;
    const cloth=(w,hex,x,id)=>{const g=add(v,'g'),t={w,hex,id,g,x,drop:-520,dropTo:0,up:0,upTo:0,no:0};g.dataset.w=w;t.body=add(g,'path',{fill:hex||'#fff3d6',...ink});t.folds=[-46,0,46].map(()=>add(g,'path',{stroke:'#1c1c1e','stroke-width':4,opacity:.2,fill:'none'}));t.folds.forEach(e=>e.style.pointerEvents='none');if(id)K.pic(g,id,150,0,TOP+120);
      drag(g,{down:()=>tone(300,.1,420,.08,'triangle'),move:([x,y],a)=>{t.held=true;t.up=Math.min(170,Math.hypot(x-a[0],y-a[1]))},up:(b,a,{far,gone,e})=>{t.held=false;if(!gone&&(far<14||far>50)){locked=true;t.upTo=far<14?150:t.up;K.mark([t.x<500?t.x+175:t.x-175,170]);K.later(80,()=>K.tap({tok:t}))}else t.upTo=0}});return t};
    return{locked:()=>locked,toks:()=>toks,
      begin(){under('rect',{width:800,height:600,fill:'#eaf6ff'});under('path',{d:'M-20 452Q200 420 420 450T820 440V620H-20Z',fill:'#cfeeb9'});under('path',{d:'M50 96H750',stroke:'#1c1c1e','stroke-width':15,'stroke-linecap':'round'});K.place(400,535,400,370)},
      deal(list){const old=toks;old.forEach(t=>t.dropTo=-560);K.later(700,()=>old.forEach(t=>t.g.remove()));
        K.place(400,535,400,370);K.later(old.length?450:0,()=>{K.fade(0);[0,.1,.2].forEach(w=>tone(700-w*900,.1,500-w*900,.08,'triangle',w))});
        toks=list.map((q,i)=>cloth(q.w,q.hex,SLOT[list.length][i],q.id));toks.forEach((t,i)=>{t.dropTo=-520;K.later((old.length?750:300)+i*130,()=>{t.dropTo=0;tone(500,.2,260,.08)})});K.later((old.length?750:300)+list.length*130+450,()=>{locked=false;SFX.giggle()});locked=true;return toks},
      to:()=>{const t=toks.find(t=>t.target);const b=t&&t.g.getBoundingClientRect();return b&&{left:b.left,top:b.top-b.height*.42,width:b.width,height:b.height}},dealt:950,
      async right(t){/* 从布后面跳出来，扑到她跟前 */t.upTo=330;K.jump(t.x,520,180,300);K.fade(1);K.hop();K.puff(t.x,300,16,[t.hex||'#ff8fa3','#fff','#ffd45e'],380);await wait(420);K.front();K.place(400,560,470,430);K.hop();SFX.giggle();await wait(650)},
      wrong(t){/* 后面是空的，布自己放下来 */t.upTo=310;K.later(1000,()=>{t.upTo=0;t.no=.5});K.later(1200,()=>locked=false)},
      async end(){toks.forEach(t=>t.dropTo=-560);K.fade(1);K.front();K.place(400,550,600,470);K.puff(400,300,24,['#ffd45e','#ff8fa3','#5ac8fa','#8fd14f'],460);for(let i=0;i<2;i++){K.hop();await wait(650)}},
      tick(dt){for(const t of toks){t.drop=ease(t.drop,t.dropTo,dt,8);if(!t.held)t.up=ease(t.up,t.upTo,dt,9);if(t.no>0)t.no-=dt;const h=392-Math.min(330,t.up),w=W,y=TOP+h,s=w/2;
        t.body.setAttribute('d',`M${-w} ${TOP}H${w}V${f(y)}q${-s/2} 26 ${-s} 0q${-s/2} 26 ${-s} 0q${-s/2} 26 ${-s} 0q${-s/2} 26 ${-s} 0Z`);t.folds.forEach((e,i)=>e.setAttribute('d',`M${(i-1)*46} ${TOP+24}V${f(Math.max(TOP+26,y-22))}`));
        t.g.setAttribute('transform',`translate(${f(t.x+(t.no>0?Math.sin(t.no*30)*8:0)+(t.show?Math.sin(K.T()*16)*7:0))} ${f(t.drop)})`)}}}};
  /* ---------- 戳泡泡：它变小站在下面看，泡泡从四个角冒出来；泡泡是颜色的，或者里面有一张画 ---------- */
  const bubbles=()=>{let toks=[],locked=false;const SPOT=[[150,150],[650,150],[150,420],[650,420]];
    const make=(q,x,y)=>{const g=add(v,'g'),t={...q,g,x0:x,x,y:720,ty:y,p:Math.random()*6,t:0,s:1,st:1,no:0};g.dataset.w=q.w;g.style.cursor='pointer';
      add(g,'circle',{r:68,fill:q.hex||'#ffffff','fill-opacity':q.hex?.85:.92,...ink});if(q.id)K.pic(g,q.id,100);add(g,'path',{d:'M-36 -28A46 46 0 0 1 -10 -46',fill:'none',stroke:'#fff','stroke-width':9,'stroke-linecap':'round'}).style.pointerEvents='none';
      g.addEventListener('pointerdown',e=>{e.stopPropagation();if(locked||K.busy())return;locked=true;K.mark([t.x0,t.ty]);K.tap({tok:t})});return t};
    return{locked:()=>locked,toks:()=>toks,dealt:950,
      begin(){under('rect',{width:800,height:600,fill:'#e8f6ff'});under('path',{d:'M-20 540Q200 515 420 540T820 530V620H-20Z',fill:'#cfeeb9'});K.place(400,560,240,220)},
      deal(list){const old=toks;old.forEach(t=>t.st=0);K.later(300,()=>old.forEach(t=>t.g.remove()));const spots=[...SPOT].sort(()=>Math.random()-.5);toks=list.map((q,i)=>make(q,...spots[i]));tone(300,.5,900,.08);locked=false;return toks},
      async right(t){t.st=0;SFX.plop();tone(900,.08,1500,.12);K.puff(t.x,t.y,14,[t.hex||'#ffd45e','#fff'],260);K.hop();await wait(350);toks.filter(o=>o!==t).forEach((o,i)=>K.later(i*120,()=>{o.st=0;SFX.plop()}))},
      wrong(t){t.no=.8;K.later(650,()=>locked=false)},
      async end(){K.puff(400,300,24,['#ffd45e','#ff8fa3','#5ac8fa','#8fd14f'],460);K.hop();await wait(650)},
      tick(dt){for(const t of toks){t.t+=dt;t.y=ease(t.y,t.ty,dt,1.8);if(t.no>0)t.no-=dt;t.s=ease(t.s,t.st,dt,12);t.x=t.x0+Math.sin(t.t*1.3+t.p)*20;const s=Math.max(.001,t.s*(t.show?1.15+Math.sin(K.T()*7)*.1:1));
        t.g.setAttribute('transform',`translate(${f(t.x)} ${f(t.y+Math.sin(t.t*2+t.p)*8)}) rotate(${f(t.no>0?Math.sin(t.no*30)*14:0)}) scale(${s.toFixed(3)})`)}}}};

  /* ---------- 过河：它站在左岸，每轮河里冒出一列石头，点对的那块，它就跳上去往前一步；四轮跳到对岸 ---------- */
  const river=()=>{let toks=[],locked=false,step=0,kept=[];const COL=[235,355,475,595],ROW=[185,330,475];
    const make=(q,x,y)=>{const g=add(v,'g'),t={...q,g,x,y,s:.01,st:1,no:0,dy:0,dyTo:0};g.dataset.w=q.w;g.style.cursor='pointer';
      add(g,'ellipse',{cx:0,cy:8,rx:58,ry:30,fill:'#00000018'}).style.pointerEvents='none';add(g,'ellipse',{rx:56,ry:28,fill:q.hex||'#e6dfcf',...ink});if(q.id)K.pic(g,q.id,112,0,-40);
      g.addEventListener('pointerdown',e=>{e.stopPropagation();if(t.kept||locked||K.busy())return;locked=true;K.mark([t.x+70,t.y-80]);K.tap({tok:t})});return t};
    return{locked:()=>locked,toks:()=>toks,dealt:800,
      begin(){under('rect',{width:800,height:600,fill:'#eaf6ff'});under('rect',{x:160,y:90,width:480,height:520,fill:'#7cc8f0'});
        for(const y of [150,260,370,480])under('path',{d:`M180 ${y}q20 -10 40 0t40 0M420 ${y+40}q20 -10 40 0t40 0`,fill:'none',stroke:'#fff','stroke-width':4,opacity:.6,'stroke-linecap':'round'});
        under('path',{d:'M-20 90H170Q150 350 175 620H-20Z',fill:'#cfeeb9',...ink});under('path',{d:'M820 90H630Q650 350 625 620H820Z',fill:'#cfeeb9',...ink});step=0;kept=[];K.place(85,360,130,150)},
      deal(list){const old=toks.filter(t=>!kept.includes(t));old.forEach(t=>t.st=0);K.later(300,()=>old.forEach(t=>t.g.remove()));const x=COL[Math.min(step,COL.length-1)],rows=[...ROW].sort(()=>Math.random()-.5);
        toks=list.map((q,i)=>make(q,x,rows[i]));toks.forEach((t,i)=>K.later(i*120,()=>{tone(260+i*60,.2,520+i*60,.1);K.puff(t.x,t.y,5,['#fff','#bfe4f7'],120)}));locked=false;return toks},
      async right(t){/* 跳上这块石头，往前一步；这块留着当路 */kept.push(t);t.kept=true;t.g.style.cursor='';delete t.g.dataset.w;/* 踩过的不能再点 */K.place(t.x,t.y-6,110,130);K.hop();tone(420,.18,840,.12,'triangle');await wait(450);K.puff(t.x,t.y,10,['#fff','#bfe4f7'],200);step++;
        toks.filter(o=>o!==t).forEach(o=>o.st=0)},
      wrong(t){/* 石头往下一沉，冒几个泡，又浮上来 */t.dyTo=16;K.puff(t.x,t.y,6,['#bfe4f7','#fff'],140);tone(260,.3,160,.1,'triangle');K.later(600,()=>{t.dyTo=0;t.no=.5});K.later(800,()=>locked=false)},
      async end(){K.place(715,360,150,170);K.hop();await wait(500);K.puff(715,250,22,['#ffd45e','#ff8fa3','#8fd14f'],420);K.hop();await wait(600)},
      tick(dt){for(const t of [...kept,...toks]){t.s=ease(t.s,t.st,dt,10);t.dy=ease(t.dy,t.dyTo,dt,8);if(t.no>0)t.no-=dt;const s=Math.max(.001,t.s*(t.show?1.1+Math.sin(K.T()*7)*.08:1));
        t.g.setAttribute('transform',`translate(${f(t.x+(t.no>0?Math.sin(t.no*30)*8:0))} ${f(t.y+t.dy)}) scale(${s.toFixed(3)})`)}}}};
  return{feed,hide,bubbles,river}};
