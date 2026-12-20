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

  /* ---------- 喂它吃：把饼干拖给它；点一下，饼干自己飞过去也行 ---------- */
  const feed=()=>{let toks=[],plate,mouth=[400,250],locked=false;const SLOT={1:[400],2:[280,520],3:[215,400,585]};
    const cookie=(w,hex,x)=>{const g=add(v,'g'),t={w,hex,g,x,y:690,hx:x,hy:492,s:.6,st:1,no:0,r:0};add(g,'circle',{r:82,fill:'#ffffff00'});add(g,'circle',{r:54,fill:hex,...ink});for(const [a,b] of [[-20,-16],[17,-22],[22,14],[-10,21],[2,-1]])add(g,'circle',{cx:a,cy:b,r:5.5,fill:'#1c1c1e',opacity:.5});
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
    const cloth=(w,hex,x)=>{const g=add(v,'g'),t={w,hex,g,x,drop:-520,dropTo:0,up:0,upTo:0,no:0};t.body=add(g,'path',{fill:hex,...ink});t.folds=[-46,0,46].map(()=>add(g,'path',{stroke:'#1c1c1e','stroke-width':4,opacity:.2,fill:'none'}));t.folds.forEach(e=>e.style.pointerEvents='none');
      drag(g,{down:()=>tone(300,.1,420,.08,'triangle'),move:([x,y],a)=>{t.held=true;t.up=Math.min(170,Math.hypot(x-a[0],y-a[1]))},up:(b,a,{far,gone,e})=>{t.held=false;if(!gone&&(far<14||far>50)){locked=true;t.upTo=far<14?150:t.up;K.mark([t.x<500?t.x+175:t.x-175,170]);K.later(80,()=>K.tap({tok:t}))}else t.upTo=0}});return t};
    return{locked:()=>locked,toks:()=>toks,
      begin(){under('rect',{width:800,height:600,fill:'#eaf6ff'});under('path',{d:'M-20 452Q200 420 420 450T820 440V620H-20Z',fill:'#cfeeb9'});under('path',{d:'M50 96H750',stroke:'#1c1c1e','stroke-width':15,'stroke-linecap':'round'});K.place(400,535,400,370)},
      deal(list){const old=toks;old.forEach(t=>t.dropTo=-560);K.later(700,()=>old.forEach(t=>t.g.remove()));
        K.place(400,535,400,370);K.later(old.length?450:0,()=>{K.fade(0);[0,.1,.2].forEach(w=>tone(700-w*900,.1,500-w*900,.08,'triangle',w))});
        toks=list.map((q,i)=>cloth(q.w,q.hex,SLOT[list.length][i]));toks.forEach((t,i)=>{t.dropTo=-520;K.later((old.length?750:300)+i*130,()=>{t.dropTo=0;tone(500,.2,260,.08)})});K.later((old.length?750:300)+list.length*130+450,()=>{locked=false;SFX.giggle()});locked=true;return toks},
      to:()=>{const t=toks.find(t=>t.target);const b=t&&t.g.getBoundingClientRect();return b&&{left:b.left,top:b.top-b.height*.42,width:b.width,height:b.height}},dealt:950,
      async right(t){/* 从布后面跳出来，扑到她跟前 */t.upTo=330;K.jump(t.x,520,180,300);K.fade(1);K.hop();K.puff(t.x,300,16,[t.hex,'#fff','#ffd45e'],380);await wait(420);K.front();K.place(400,560,470,430);K.hop();SFX.giggle();await wait(650)},
      wrong(t){/* 后面是空的，布自己放下来 */t.upTo=310;K.later(1000,()=>{t.upTo=0;t.no=.5});K.later(1200,()=>locked=false)},
      async end(){toks.forEach(t=>t.dropTo=-560);K.fade(1);K.front();K.place(400,550,600,470);K.puff(400,300,24,['#ffd45e','#ff8fa3','#5ac8fa','#8fd14f'],460);for(let i=0;i<2;i++){K.hop();await wait(650)}},
      tick(dt){for(const t of toks){t.drop=ease(t.drop,t.dropTo,dt,8);if(!t.held)t.up=ease(t.up,t.upTo,dt,9);if(t.no>0)t.no-=dt;const h=392-Math.min(330,t.up),w=W,y=TOP+h,s=w/2;
        t.body.setAttribute('d',`M${-w} ${TOP}H${w}V${f(y)}q${-s/2} 26 ${-s} 0q${-s/2} 26 ${-s} 0q${-s/2} 26 ${-s} 0q${-s/2} 26 ${-s} 0Z`);t.folds.forEach((e,i)=>e.setAttribute('d',`M${(i-1)*46} ${TOP+24}V${f(Math.max(TOP+26,y-22))}`));
        t.g.setAttribute('transform',`translate(${f(t.x+(t.no>0?Math.sin(t.no*30)*8:0)+(t.show?Math.sin(K.T()*16)*7:0))} ${f(t.drop)})`)}}}};
  return{feed,hide}};
