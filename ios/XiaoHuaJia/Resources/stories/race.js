/* 《龟兔赛跑》：伊索寓言里的老故事，文字自己写 */
{
/* 起点乌龟站哪儿、大树（兔子睡觉的地方）、终点红旗。乌龟走前面一条道，兔子走后面一条道 */
const T0=262,HILL=360,SL=1760,FX=2720,LT=508,LB=462;
Object.assign(DEF,{rabbit:{ears:'#fff6ea',inner:'#ffb8cb',head:'#fff6ea',muzzle:'#ffffff',fur:'#fff6ea',belly:'#ffffff',feet:'#fff6ea',tail:'#ffffff',scarf:'#ff5d5d'},
  tortoise:{head:'#8fd6b4',legs:'#8fd6b4',tail:'#8fd6b4',shell:'#c9824a',plate1:'#ffc870',plate2:'#f2a65a',plate3:'#f2a65a',rim:'#ffe2ac',medal:'#ffd45e'},
  'scene-race':{sun:'#ffd45e',cloud:'#ffffff',hill:'#c5ebb0',far:'#a9dd96',bush:'#97d584',grass:'#9bd877',road:'#f6dfb2',trunk:'#b0764a',leaf:'#5fbf6b',mound:'#86cf66',tree:'#7fcf6e',shroom:'#ff7a6b',flag:'#f5433f',snail:'#c9a0ea',wing:'#ffd45e'}});
DEF.girl.raceflag='#4dabf7';

/* ---------- 兔子：站着、跑、仰着睡、撅着屁股睡，四种样子，颜色块同名 ---------- */
const EAR='M-22 6C-50 -50 -50 -158 -2 -176C48 -160 48 -50 24 6Z',EARIN='M-9 -14C-26 -56 -26 -126 -1 -142C26 -126 26 -56 11 -14Z';
function bunnyHead(g,x,y){
  const h=add(g,'g'),p=brushFor(h,'rabbit'),ears=[-1,1].map(()=>{const q=add(h,'g');p(EAR,'ears',q);p(EARIN,'inner',q).setAttribute('stroke','none');return q});
  p('M-132 4C-132 -76 -74 -108 0 -108C74 -108 132 -76 132 4C132 74 74 108 0 108C-74 108 -132 74 -132 4Z','head');p(el(0,56,58,38),'muzzle').setAttribute('stroke','none');
  const face=makeFace(h,{x:0,y:-12,k:.7,mouth:86,brow:false,cheek:'#ff9db0',cheekGap:132});h.lastChild.style.pointerEvents='none';
  const t=add(h,'path',{d:'M-13 58H13V74Q13 80 7 80H-7Q-13 80 -13 74ZM0 60V79',fill:'#fff',stroke:INK,'stroke-width':4,'stroke-linejoin':'round'});t.style.pointerEvents='none';
  add(h,'ellipse',{cx:0,cy:30,rx:17,ry:12,fill:'#ff7f9c'}).style.pointerEvents='none';
  return (t,s,r,e1,e2,dx=0,dy=0)=>{set(h,{transform:`translate(${f(x+dx)} ${f(y+dy)}) rotate(${f(r)})`});set(ears[0],{transform:`translate(-50 -88) rotate(${f(e1)})`});set(ears[1],{transform:`translate(50 -88) rotate(${f(e2)})`});face(t,s)}
}
RIG.rabbit=function(g){
  const all=add(g,'g'),G={};for(const m of['stand','run','nap1','nap2'])G[m]=add(all,'g');
  /* 站着 */
  const a=G.stand,p=brushFor(a,'rabbit');p(el(484,506,34,32),'tail');[1,-1].forEach(m=>p(el(400+m*50,546,50,22),'feet'));
  p('M306 440C306 360 350 330 400 330C450 330 494 360 494 440C494 520 456 556 400 556C344 556 306 520 306 440Z','fur');p('M344 466C344 414 368 394 400 394C432 394 456 414 456 466C456 518 432 544 400 544C368 544 344 518 344 466Z','belly');
  const arms=[1,-1].map(()=>p('','fur')),knot=p('','scarf');p('M316 346Q400 392 484 346L492 376Q400 424 308 376Z','scarf');const hs=bunnyHead(a,400,256);
  /* 跑：身子拉长，耳朵和围巾往后飘 */
  const b=G.run,q=brushFor(b,'rabbit');const far=[0,1].map(()=>q('','feet'));q(el(236,408,34,32),'tail');q('M246 440C244 366 330 344 420 352C500 356 552 396 540 448C528 500 450 510 380 508C300 508 248 502 246 440Z','fur');q('M322 504Q430 520 520 468Q430 452 350 478Z','belly').setAttribute('stroke','none');
  const near=[0,1].map(()=>q('','feet'));q('M256 450C256 400 292 384 324 392C362 402 372 450 352 482C332 506 262 500 256 450Z','fur').setAttribute('stroke','none');q('M352 482C372 450 362 402 324 392');const fly=q('','scarf');q('M452 352Q468 420 548 440L530 470Q436 448 420 366Z','scarf');const hr=bunnyHead(b,548,322);
  /* 仰着睡：脑袋在左，两只大脚丫朝天 */
  const c=G.nap1,n=brushFor(c,'rabbit');n(el(470,556,30,20),'tail');const leg=[n('','feet'),n('','feet')];n('M318 480C322 420 400 392 490 400C590 408 630 460 620 520C614 560 560 566 470 566C370 566 314 560 318 480Z','fur');const tum=n('','belly'),arm=n('','fur');n('M330 408Q378 470 350 562L382 566Q412 470 366 396Z','scarf');
  const soles=[0,1].map(()=>{const s=add(c,'g');n(el(0,0,32,48),'feet',s);const k=n(el(0,14,15,17)+el(-13,-16,6,7)+el(1,-24,6,7)+el(14,-15,6,7),'inner',s);k.setAttribute('stroke','none');return s});const h1=bunnyHead(c,222,456),zz=add(c,'g'),bub=add(c,'g');
  /* 翻过身：脸贴着地，屁股撅得高高的 */
  const d=G.nap2,w=brushFor(d,'rabbit');const puff=w(el(232,276,38,36),'tail');w(el(268,546,56,22),'feet');w(tube([[600,540],[680,552],[722,550]],[18,18,17]).d,'fur');w('M520 562C520 486 470 440 432 372C396 296 318 244 250 276C182 310 178 410 206 490C222 544 250 560 300 560Z','fur');w('M262 548C214 500 220 408 290 394C356 386 386 452 356 548Z','fur').setAttribute('stroke','none');w('M288 394C356 386 388 456 356 544');w(el(352,548,56,21),'feet');w('M470 420Q528 470 514 562L482 563Q488 486 444 440Z','scarf');const h2=bunnyHead(d,566,458),z2=add(d,'g'),bub2=add(d,'g');
  const Z=to=>[0,1,2].map(()=>{const e=add(to,'path',{d:'M-13 -15H13L-13 15H13',fill:'none',stroke:'#fff','stroke-width':17,'stroke-linecap':'round','stroke-linejoin':'round'}),i=add(to,'path',{d:'M-13 -15H13L-13 15H13',fill:'none',stroke:'#5c7be0','stroke-width':8,'stroke-linecap':'round','stroke-linejoin':'round'});return[e,i]}),zs=[Z(zz),Z(z2)];[zz,z2].forEach(x=>x.style.pointerEvents='none');
  const bubble=to=>{to.style.pointerEvents='none';add(to,'circle',{r:30,fill:'#d4f1ff',opacity:.85,stroke:'#58b4e8','stroke-width':5});add(to,'path',{d:'M-15 -8Q-12 -17 -3 -19',fill:'none',stroke:'#fff','stroke-width':6,'stroke-linecap':'round'})};bubble(bub);bubble(bub2);
  const snore=(t,list,x,y,B,bx,by)=>{list.forEach((z,i)=>{const k=(t*.36+i/3)%1;z.forEach(e=>set(e,{transform:`translate(${f(x+k*70+Math.sin(k*7+i)*12)} ${f(y-k*170)}) rotate(${f(Math.sin(k*6)*14)}) scale(${(.7+k*1.05).toFixed(2)})`,opacity:f(k<.12?k*8:k>.75?(1-k)*4:1)}))});const r=.35+.65*(.5+.5*Math.sin(t*2.3));set(B,{transform:`translate(${f(bx+r*26)} ${f(by+r*14)}) scale(${r.toFixed(2)})`})};
  return{base:566,update(t,a,s){
    const m=a.mode||'stand',e=s.energy||0;for(const k in G)G[k].setAttribute('display',k===m?'inline':'none');
    set(all,{transform:a.spin?`rotate(${f(a.spin)} 400 490)`:''});const br=Math.sin(t*2.3);
    if(m==='stand'){const tw=Math.sin(t*2.6)*3+e*Math.sin(t*15)*10,wow=s.mood==='wow';hs(t,s,0,(wow?-2:-13)+tw,(wow?2:15)-tw);
      knot.setAttribute('d',tube([[462,374],[494,410],[500+Math.sin(t*2.4)*5+e*12,452]],[14,20,22]).d);
      arms.forEach((r,i)=>{const k=i?1:-1,pts=a.pose==='hip'?[[k*56,384],[k*128,424],[k*76,482]]:a.pose==='yawn'?[[k*56,382],[k*128,356],[k*(150+br*4),276-br*6]]:arms0(a,s,t,i).map(([x,y])=>[x,y+4]);r.setAttribute('d',tube(pts.map(([x,y])=>[400+x,y]),[20,18,17]).d)})}
    else if(m==='run'){const go=a.rush||0,u=t*19,jog=go?Math.sin(u)*7:0;set(b,{transform:`translate(0 ${f(jog)}) rotate(${f(go?Math.cos(u)*2.4:0)} 400 480)`});
      [[far,1.1],[near,0]].forEach(([L,o],n)=>L.forEach((l,i)=>{const x=i?478:300,k=u+o*.6+(i?2.6:0),X=go?Math.cos(k)*78+(i?34:-6):(i?30:-16)+n*14,Y=go?Math.max(0,Math.sin(k))*44:0;l.setAttribute('d',tube([[x,470],[x+X*.55+(i?4:-16),512-Y*.5],[x+X+(i?0:16),544-Y]],[27,20,17]).d)}));
      const wv=Math.sin(t*13);fly.setAttribute('d',go?tube([[440,384],[376,352+wv*6],[300,336-wv*14],[226,326+wv*18]],[14,18,21,17]).d:tube([[440,384],[404,420],[392,458+wv]],[14,18,19]).d);hr(t,s,go?8:2,go?-74+wv*6:-20,go?-58-wv*7:8)}
    else if(m==='nap1'){tum.setAttribute('d',el(492,462-br*4,86,+f(54+br*7)));arm.setAttribute('d',tube([[392,462],[440,452-br*5],[500,458-br*9]],[18,17,17]).d);
      [[610,452,14],[670,470,30]].forEach(([x,y,r],i)=>{const k=Math.sin(t*2.3+i)*3+(Math.sin(t*1.1+i*2)>.93?Math.sin(t*40)*8:0);leg[i].setAttribute('d',tube([[560,520],[590+i*24,516],[x-6,y+30]],[34,28,20]).d);set(soles[i],{transform:`translate(${x} ${f(y-br*2)}) rotate(${f(r+k)})`})});
      h1(t,{...s,mood:'sleep'},-12+br*2,-74+br*2,-36+br*3,0,-br*3);snore(t,zs[0],232,300,bub,236,478)}
    else{puff.setAttribute('transform',`translate(0 ${f(br*4)}) rotate(${f(Math.sin(t*1.3)>.8?Math.sin(t*36)*9:0)} 250 310)`);h2(t,{...s,mood:'sleep'},10+br*1.5,34+br*3,78+br*3,0,-br*2);snore(t,zs[1],590,300,bub2,574,484)}
  }}
};

/* ---------- 乌龟：侧着身子往右爬。头能伸出来，也能缩进壳里 ---------- */
RIG.tortoise=function(g){
  const p=brushFor(g,'tortoise'),tail=p('','tail'),far=[0,1].map(()=>p('','legs')),neck=p('','head'),hd=add(g,'g'),
    H='M-92 2C-96 -58 -50 -88 4 -86C62 -84 98 -50 96 4C94 56 52 80 2 80C-50 80 -88 54 -92 2Z';p(H,'head',hd);
  const face=makeFace(hd,{x:8,y:-12,k:.66,mouth:56,brow:false,cheek:'#ff9db0',cheekGap:100});hd.lastChild.style.pointerEvents='none';add(hd,'path',{d:'M1 10V11M15 10V11',stroke:INK,'stroke-width':6,'stroke-linecap':'round'}).style.pointerEvents='none';
  const near=[0,1].map(()=>p('','legs')),sh=add(g,'g'),D='M196 486C186 344 272 258 378 258C484 258 566 344 556 486Q376 530 196 486Z',id='rc'+(++gidc);
  p(D,'shell',sh);const c=add(g,'clipPath',{id});add(c,'path',{d:D});const cut=(d,k)=>set(p(d,k,sh),{'clip-path':`url(#${id})`});
  cut('M150 250L306 322L270 398L318 470L300 560H120Z','plate2');cut('M602 250L450 322L486 398L438 470L456 560H640Z','plate3');p('M322 312Q378 296 434 312Q474 350 486 396Q470 440 438 470Q378 486 318 470Q286 440 270 396Q282 350 322 312Z','plate1',sh);
  p(D,null,sh);add(sh,'path',{d:'M318 344Q338 326 366 322',fill:'none',stroke:'#fff','stroke-width':13,'stroke-linecap':'round',opacity:.65}).style.pointerEvents='none';
  p('M186 470Q376 524 566 470Q586 478 580 498Q576 512 560 516Q376 560 192 516Q176 512 172 498Q166 478 186 470Z','rim',sh);
  const md=add(g,'g',{visibility:'hidden'});add(md,'path',{d:'M-30 -78L0 -22L34 -74',...LINE,fill:'none','stroke-width':19});add(md,'path',{d:'M-30 -78L0 -22L34 -74',fill:'none',stroke:'#4dabf7','stroke-width':9,'stroke-linecap':'round','stroke-linejoin':'round'});p(el(0,6,38,38),'medal',md);add(md,'path',{d:starPath(0,7,22,.5),fill:'#fff',stroke:INK,'stroke-width':4,'stroke-linejoin':'round'}).style.pointerEvents='none';
  return{base:566,update(t,a,s){
    const h=a.hide||0,o=1-h,ph=(a.cx||0)*(a.tip?.1:.062),tip=a.tip||0,up=-18+tip*-12+h*52,cheer=a.pose==='cheer'||s.act==='hop',nod=Math.sin(t*2.2)*4;
    const L=(e,x,k,n)=>{const sw=Math.sin(ph+k)*26*o,li=Math.max(0,Math.cos(ph+k))*(tip?34:20)*o;let q=[[x,480+up],[x+sw*.5,514-li*.5+up*.3],[x+sw+8,546-li]];if(n&&cheer)q=[[x,478],[x+62,486],[x+104,440+Math.sin(t*11)*12]];if(h>.5)q=[[x,500+up],[x,520+up*.5],[x,536]];e.setAttribute('d',tube(q,[36,32,h>.5?24:27]).d)};
    L(far[0],286,2,0);L(far[1],494,4.9,0);L(near[0],244,0,0);L(near[1],470,3.2,1);
    tail.setAttribute('d',tube([[214,500+up],[176-30*o,506+up],[150-40*o+nod,492+up+Math.sin(t*5)*5]],[18,12,5]).d);
    const hx=654-h*238+(a.stretch||0)*34,hy=352+up+h*96+nod*o+(tip?10:0);set(hd,{transform:`translate(${f(hx)} ${f(hy)}) rotate(${f((a.stretch||0)*5+nod*.4)}) scale(${(1.14-h*.2).toFixed(3)})`});neck.setAttribute('d',tube([[500,470+up],[566-h*120,452+up],[hx-12,hy+44]],[44,38,38]).d);
    set(sh,{transform:`translate(0 ${f(up)}) rotate(${f(Math.sin(ph)*1.6*o)} 378 500)`});md.setAttribute('visibility',a.medal?'visible':'hidden');if(a.medal)set(md,{transform:`translate(${f(hx-46)} ${f(500+Math.sin(t*3)*2)}) rotate(${f(Math.sin(t*3)*5)})`});face(t,s)}}
};

/* ---------- 景 ---------- */
const CROWN='M-118 62A66 66 0 0 1 -138 -56A72 72 0 0 1 -62 -128A82 82 0 0 1 78 -124A72 72 0 0 1 146 -42A62 62 0 0 1 112 62Q0 92 -118 62Z';
const C=tint,quiet=e=>{e.style.pointerEvents='none';return e};
const softTree=(v,x,y,s,k='tree')=>{const g=add(v,'g',{transform:`translate(${x} ${y}) scale(${s})`});C(add(g,'path',{d:'M-15 0L-11 -110H11L15 0Z'}),'trunk');C(add(g,'path',{d:'M-74 -96C-84 -190 -44 -246 0 -246C44 -246 84 -190 74 -96Q0 -70 -74 -96Z'}),k);quiet(add(g,'path',{d:'M-44 -168Q-38 -202 -14 -216',fill:'none',stroke:'#fff',opacity:.35,'stroke-width':12,'stroke-linecap':'round'}));return g};
/* 路边的小东西：有人从旁边过，就晃一晃 */
const bit=(w,x,y,s=1)=>{const b={g:add(w,'g'),x,y,s,k:0};S.bits.push(b);return b};
const flower=(w,x,y,c,s=1)=>{const b=bit(w,x,y,s);quiet(b.g);add(b.g,'path',{d:'M0 0V-34M0 -10Q12 -12 16 -24',fill:'none',stroke:'#4fae58','stroke-width':6,'stroke-linecap':'round'});for(let i=0;i<5;i++)add(b.g,'circle',{cx:f(11*Math.cos(i*1.257-.3)),cy:f(-44+11*Math.sin(i*1.257-.3)),r:9,fill:c});add(b.g,'circle',{cx:0,cy:-44,r:7,fill:c==='#ffd45e'?'#fff':'#ffb52e'})};
const shroom=(w,x,y,s)=>{const b=bit(w,x,y,s);add(b.g,'path',{d:'M-20 2C-14 -24 -16 -40 -18 -56H18C16 -40 14 -24 20 2Q0 10 -20 2Z',fill:'#fff6e6'});C(add(b.g,'path',{d:'M-62 -50C-60 -104 -30 -124 0 -124C30 -124 60 -104 62 -50Q0 -32 -62 -50Z'}),'shroom');[[-26,-84,11],[10,-100,9],[32,-68,10]].forEach(([a,c,r])=>quiet(add(b.g,'circle',{cx:a,cy:c,r,fill:'#fff'})));return b};
const step=(i,soft)=>{const v=soft?.035:.13,a=soft?620:150+i*26;tone(a,.1,a*.7,v,'triangle');tone(a*1.12,.1,a*.75,v,'triangle',soft?.2:.15)};
/* 彩纸从现在的画面上头飘下来 */
const party=()=>{const K=['#ff6b6b','#ffd45e','#6bcb77','#4dabf7','#f783ac'];for(let i=0;i<60;i++)S.parts.push({x:S.to.x+rnd(-380,380),y:rnd(-420,0),vx:rnd(-20,20),vy:rnd(90,170),r:7,e:quiet(add(S.fx,'rect',{width:11,height:15,rx:3,fill:K[i%5]})),life:6,age:0,paper:true})};
const dust=(x,y,n,up=130)=>{for(let i=0;i<n;i++)S.parts.push({x:x+rnd(-34,20),y:y+rnd(-8,4),vx:rnd(-190,-20),vy:rnd(-up,-20),r:rnd(8,17),e:quiet(add(S.fx,'circle',{fill:['#fff7e2','#ecd09a'][i%2]})),life:rnd(.5,.95),age:0})};
/* 镜头慢慢移过去 */
const pan=(x,z,ms=900)=>{S.follow=null;S.pan={x0:S.to.x,z0:S.to.z,x,z,q:0,len:ms/1000};return wait(ms)};
const near=async(a,my)=>{while(a.gx!=null||Math.abs(a.x-a.cx)>4){await wait(60);check(my)}};
const put=(a,x)=>{a.gx=null;a.x=a.cx=x},walk=(a,d)=>{a.gx=(a.gx!=null?a.gx:a.cx)+d};

BOOKS.push({
id:'race',title:['龟兔赛跑','The Tortoise and the Hare'],
lines:{
  s1:['narr','兔子跑得快，乌龟走得慢。','Rabbit was fast. Tortoise was slow.'],
  s2:['rabbit','“哈哈，你怎么走得这么慢！”','“Ha ha! You are so slow!”'],
  s3:['tortoise','“那我们来比一比吧！”','“Then let us have a race!”'],
  s4:['narr','谁先跑到红旗那儿，谁就赢。','The first one to the red flag wins.'],
  'ask-go':['narr','挥挥小旗，开始比赛吧！','Wave the flag to start the race!'],
  go:['girl','“预备——跑！”','“Ready, steady, go!”'],
  s5:['narr','嗖！兔子一下子跑得没影儿了。','Whoosh! Rabbit was gone!'],
  me:['tortoise','“我慢慢走，我不停。”','“I am slow, but I do not stop.”'],
  'ask-walk':['narr','帮乌龟往前走吧！','Help Tortoise walk!'],
  s6:['rabbit','“乌龟还远着呢，我先睡一觉。”','“He is so far away. I will take a nap.”'],
  s7:['narr','兔子往大树下一躺，呼噜呼噜，睡着了。','Rabbit lay down under a tree and fell asleep.'],
  'ask-hush':['narr','嘘，轻轻地走过去。','Shh! Walk past him, very quietly.'],
  s8:['narr','兔子翻了个身……还在睡呢！','Rabbit rolled over... and slept on!'],
  s9:['narr','乌龟走呀走，看见红旗啦！','Tortoise walked on and on. He saw the red flag!'],
  s10:['rabbit','“哎呀，我睡过头啦！”','“Oh no! I slept too long!”'],
  'ask-run':['narr','就快到啦，加油，加油！','Almost there! Go, go, go!'],
  s11:['narr','乌龟先到啦！','Tortoise got there first!'],
  'ask-medal':['narr','给乌龟戴上奖牌吧！','Give Tortoise the medal!'],
  s12:['rabbit','“乌龟，你真了不起！”','“Well done, Tortoise!”'],
  end:['narr','一步，一步，又一步，就走到啦。','Step by step by step, he made it.']
},
words:{rabbit:['兔子','rabbit'],tortoise:['乌龟','tortoise'],girl:['小姑娘','girl']},
voices:{rabbit:['cat',1.02],tortoise:['grandpa',1.12]},
cover(v){
  add(v,'rect',{width:600,height:740,fill:'#aee6ff'});add(v,'circle',{cx:84,cy:236,r:46,fill:'#ffd45e'});add(v,'path',{d:'M-20 400Q140 330 330 392T620 360V760H-20Z',fill:'#c5ebb0'});add(v,'path',{d:'M-20 452Q240 408 620 440V760H-20Z',fill:'#9bd877'});
  add(v,'path',{d:'M180 500C230 440 300 424 400 424S570 440 640 500V540H180Z',fill:'#86cf66'});
  const g=add(v,'g',{transform:'translate(452 430) scale(1.02)'});add(g,'path',{d:'M-34 8Q-20 -30 -22 -130H22Q20 -30 36 8Q0 18 -34 8Z',fill:'#b0764a'});add(g,'path',{d:CROWN,transform:'translate(0 -138) scale(1.06 .74)',fill:'#5fbf6b'});add(g,'path',{d:'M-98 -166Q-84 -204 -42 -212',fill:'none',stroke:'#fff',opacity:.35,'stroke-width':13,'stroke-linecap':'round'});
  pose(v,'rabbit',372,442,.5,{a:{mode:'nap1'}});
  add(v,'path',{d:'M-20 528Q280 500 620 524V700Q300 730 -20 700Z',fill:'#f6dfb2'});add(v,'path',{d:'M-20 694Q300 722 620 694V760H-20Z',fill:'#9bd877'});
  pose(v,'tortoise',262,686,.78,{look:[.5,-.5],a:{cx:30}});
},
scene(v){
  Object.assign(S,{bits:[],ribbon:0,follow:null,pan:null,snoreAt:0});S.to={x:330,z:1.25};
  SCENE.sky(v);SCENE.sun(v,676,56);SCENE.clouds(v);
  /* 远山和中间一层树丛，跟着镜头慢慢走，路才显得长 */
  const h=S.hills=add(v,'g');C(add(h,'path',{d:'M-400 420Q-180 250 60 366Q250 262 500 372Q740 244 980 368Q1200 262 1420 360T1900 330V640H-400Z'}),'hill');
  [[150,360,.4],[206,368,.3],[620,352,.42],[1000,384,.34],[1060,378,.42],[1330,350,.36]].forEach(([x,y,s])=>softTree(h,x,y,s,'far'));
  S.midL=add(v,'g');[[-160,1],[80,.8],[560,1],[770,.7],[1180,1.05],[1600,.85],[1800,1.1],[2130,.8],[2340,1]].forEach(([x,s])=>C(add(S.midL,'path',{transform:`translate(${x} 440) scale(${s})`,d:'M-96 0C-110 -62 -62 -92 -30 -74C-14 -112 46 -112 52 -72C92 -82 116 -40 100 0Z'}),'bush'));
  const w=S.world=add(v,'g');C(add(w,'path',{d:'M-900 408Q-300 384 200 400T1200 398T2200 398T3200 396T4200 400V900H-900Z'}),'grass');
  C(add(w,'path',{d:'M-900 452Q-300 440 200 450T1200 448T2200 450T3200 446T4200 450V526Q3700 534 3200 526T2200 528T1200 526T200 528T-900 526Z'}),'road');
  for(let x=-200;x<3300;x+=rnd(120,210))quiet(add(w,'ellipse',{cx:f(x),cy:f(rnd(470,514)),rx:f(rnd(7,14)),ry:4,fill:'#e6c88f'}));
  for(let x=-240;x<3400;x+=rnd(70,130)){const y=rnd(0,1)<.5?rnd(418,438):rnd(540,556);quiet(add(w,'path',{d:`M${f(x-7)} ${f(y)}L${f(x-10)} ${f(y-12)}M${f(x)} ${f(y)}V${f(y-17)}M${f(x+7)} ${f(y)}L${f(x+11)} ${f(y-11)}`,stroke:'#74bd58','stroke-width':4.5,'stroke-linecap':'round'}))}
  softTree(w,-190,426,.8);softTree(w,-10,430,.95);softTree(w,1210,426,.9);softTree(w,2352,428,.86);softTree(w,3250,430,1);
  [[552,436,'#ff9fc6',1],[586,428,'#fff',.85],[-96,438,'#ffd45e',1],[1120,440,'#fff',.9],[1300,438,'#ff9fc6',1],[1400,434,'#ffd45e',.9],[2196,438,'#fff',1],[2232,431,'#ff9fc6',1],[2480,438,'#ffd45e',1],[2520,432,'#fff',.8]].forEach(q=>flower(w,...q));
  shroom(w,846,444,.8);shroom(w,902,440,.5);shroom(w,2128,440,.7);shroom(w,2412,440,.55);
  /* 蝴蝶：乌龟走近了就飞起来 */
  S.fly=[[1150,366,0],[1204,340,1],[1184,392,2]].map(([x,y,i])=>{const g=quiet(add(w,'g')),A=[-1,1].map(m=>{const q=add(g,'g');C(add(q,'path',{d:`M0 0C${m*8} -26 ${m*34} -26 ${m*30} -4C${m*28} 4 ${m*16} 4 0 0C${m*18} 4 ${m*24} 22 ${m*8} 18Q${m*2} 14 0 0Z`}),'wing');return q});add(g,'path',{d:'M0 -8V12',stroke:INK,'stroke-width':4.5,'stroke-linecap':'round'});return{g,A,x,y,i,q:0}});
  /* 起点的白线 */
  quiet(add(w,'path',{d:'M566 451L592 451L462 527L430 527Z',fill:'#fff'}));
  /* 大树 */
  C(add(w,'path',{d:`M${SL-330} 446C${SL-230} 440 ${SL-220} ${HILL-8} ${SL-90} ${HILL-14}H${SL+90}C${SL+220} ${HILL-8} ${SL+230} 440 ${SL+330} 446Z`}),'mound');quiet(add(w,'path',{d:`M${SL-196} ${HILL+30}l-8 -12M${SL-188} ${HILL+30}v-16M${SL-180} ${HILL+30}l8 -12M${SL+186} ${HILL+26}l-8 -12M${SL+194} ${HILL+26}v-16M${SL+202} ${HILL+26}l8 -12`,stroke:'#5fb04a','stroke-width':4.5,'stroke-linecap':'round'}));const tr=add(w,'g',{transform:`translate(${SL+34} ${HILL-4})`});C(add(tr,'path',{d:'M-38 8Q-24 -36 -26 -190H26Q24 -36 40 8Q0 20 -38 8Z'}),'trunk');const cr=S.crown=add(tr,'g');C(add(cr,'path',{d:CROWN,transform:'translate(0 -236) scale(1.28 .98)'}),'leaf');quiet(add(cr,'path',{d:'M-116 -272Q-100 -330 -44 -340',fill:'none',stroke:'#fff',opacity:.32,'stroke-width':13,'stroke-linecap':'round'}));
  /* 终点：大红旗，旁边牵一根彩带 */
  const fl=add(w,'g',{transform:`translate(${FX} 448)`});quiet(add(fl,'path',{d:'M0 0V-292',...LINE,'stroke-width':20}));quiet(add(fl,'path',{d:'M0 0V-292',stroke:'#fff3dc','stroke-width':9,'stroke-linecap':'round'}));S.flag=C(add(fl,'path',{...LINE}),'flag');quiet(add(fl,'circle',{cx:0,cy:-300,r:13,fill:'#ffd45e',...LINE}));
  /* 远一点的先画：小裁判、蜗牛、兔子、乌龟 */
  S.top=add(w,'g');const mid=add(w,'g');S.tape=quiet(add(w,'g'));const front=add(w,'g'),post=quiet(add(w,'g'));
  const sn=S.snail=bit(mid,1010,LB+6,.62);sn.snail=1;quiet(add(sn.g,'path',{d:'M-62 0Q-40 -22 10 -20Q36 -20 44 -52Q50 -74 66 -70Q84 -64 76 -34Q66 0 34 0Z',fill:'#ffe9c4',...LINE}));quiet(add(sn.g,'path',{d:'M58 -68L52 -94M70 -68L78 -92',fill:'none',...LINE,'stroke-width':5}));[[52,-97],[79,-95]].forEach(([x,y])=>quiet(add(sn.g,'circle',{cx:x,cy:y,r:7,fill:INK})));C(add(sn.g,'path',{d:el(-8,-48,44,42),...LINE}),'snail');quiet(add(sn.g,'path',{d:'M-8 -46Q4 -58 10 -44Q10 -24 -10 -24Q-34 -28 -32 -52Q-26 -78 2 -76',fill:'none',...LINE,'stroke-width':5}));quiet(add(sn.g,'path',{d:'M58 -40Q64 -34 70 -40',fill:'none',...LINE,'stroke-width':4}));
  S.bun=new Actor(mid,{who:'rabbit',x:498,y:LB-4,s:.43,mood:'happy',look:[-.8,.35]});S.tort=new Actor(front,{who:'tortoise',x:T0-82,y:LT,s:.5,mood:'calm',look:[.7,-.6]});S.team.push(S.bun,S.tort);
  add(S.tape,'path',{...LINE,fill:'none','stroke-width':19});add(S.tape,'path',{fill:'none',stroke:'#ffd45e','stroke-width':9,'stroke-linecap':'round'});
  add(post,'path',{d:`M${FX-66} 536V470`,...LINE,'stroke-width':20});add(post,'path',{d:`M${FX-66} 536V470`,stroke:'#fff3dc','stroke-width':9,'stroke-linecap':'round'});
  S.fx=add(w,'g');
},
async story(my){
  const T=S.tort,B=S.bun,aim=()=>point(T.gx!=null?T.gx:T.cx,LT-70);S.to={x:322,z:1.22};
  await wait(500);check(my);await say('s1');
  B.pose='hip';B.play('wiggle');S.shake=1;await say('s2');S.shake=0;B.mood='calm';T.reachOut=1;await say('s3');T.reachOut=0;B.mood='happy';
  pan(FX+30,1.06,2000);await say('s4');const back=pan(560,.96,1100);put(T,T0);B.pose=null;put(B,T0+246);B.look=[.6,.1];T.look=[.8,-.3];await back;check(my);
  /* 她来当裁判 */
  const G=S.girl=await chooseMe(()=>{const a=new Actor(S.top,{who:'girl',x:704,y:448,s:.44,from:704+480,speed:480,mood:'happy',look:[-.7,.3]});S.team.push(a);const q=S.pole=quiet(add(a.in,'g'));add(q,'path',{d:'M0 26V-118',...LINE,'stroke-width':15});add(q,'path',{d:'M0 26V-118',stroke:'#ffe9c4','stroke-width':6,'stroke-linecap':'round'});S.cloth=brushFor(q,'girl')('','raceflag');return a},{x:592,z:.94,xs:[642,744,846,948],y:452,s:.38});
  await near(G,my);S.to={x:474,z:1.19};B.pose='hip';B.mood='happy';await wait(500);check(my);
  say('ask-go').catch(()=>{});point(G.x+4,352);await until(1,()=>{G.pose='cheer';G.play('hop');[0,.16].forEach(q=>tone(1500,.12,1900,.09,'square',q))},'ask-go');
  B.look=T.look=[.9,0];await say('go');G.pose=null;
  B.pose=null;B.mode='run';B.rush=1;B.gx=1640;B.gv=1150;tone(300,.5,1500,.16,'sawtooth');SFX.splash();dust(T0+170,LB,16,260);T.mood='wow';G.mood='wow';await wait(260);check(my);await say('s5');T.mood=G.mood='happy';
  G.speed=430;G.x=FX+332;S.follow=110;S.to.z=1.24;T.gx=T0+46;await say('me');T.mood='calm';
  /* 一步一步往前爬：先看见花，再是蘑菇，追过蜗牛，惊起蝴蝶 */
  say('ask-walk').catch(()=>{});aim();
  await until(4,i=>{walk(T,[112,150,190,180][i]);step(i);dust(T.cx-90,LT,3+i*3,70+i*30);T.mood=i<2?'calm':'happy';T.kick=1;if(i<3)aim();if(i===2)later(300,()=>{S.snail.k=1;tone(500,.2,900,.08,'triangle')});if(i===3)later(260,()=>{S.flyOn=1;SFX.shine()})},'ask-walk');check(my);
  /* 兔子那边 */
  G.cx=G.x;put(B,SL-56);B.y=HILL;B.rush=0;B.gv=null;B.mode='stand';B.look=[-.9,-.1];B.mood='happy';await pan(SL-20,1.3,1500);check(my);B.pose='yawn';await say('s6');B.pose=null;
  B.act=null;B.mode='nap1';put(B,SL-24);B.y=HILL;tone(200,.22,80,.2,'triangle');S.crownK=1;dust(SL-40,HILL,6,90);S.snore=1;put(T,1170);T.mood='calm';await say('s7');
  await pan(1350,1.22,900);check(my);T.mood='happy';say('me').catch(()=>{});aim();
  await until(3,i=>{walk(T,[80,88,96][i]);step(i+1);later(230,()=>step(i+2));T.kick=1;dust(T.cx-90,LT,4,90);S.to={x:[1400,1450,1510][i],z:1.22};if(i<2)aim()},'me');check(my);
  /* 踮着脚从旁边过去 */
  T.tip=1;T.mood='calm';T.look=[.7,-.9];T.y=LT+14;pan(1664,1.16,900);say('ask-hush').catch(()=>{});aim();
  await until(2,i=>{walk(T,[74,86][i]);step(i,true);T.kick=.6;if(i<1)aim()},'ask-hush');check(my);
  T.hideTo=1;S.snore=0;T.mood='wow';tone(95,.7,210,.22,'sawtooth');B.roll={q:0};await wait(950);check(my);tone(170,.18,80,.16,'triangle');S.snore=1;S.crownK=1;pan(1726,1.16,900);await say('s8');
  T.hideTo=0;T.mood='calm';tone(400,.14,800,.07);await wait(350);check(my);aim();
  await until(3,i=>{walk(T,[112,126,150][i]);step(i+1,true);T.kick=.6;if(i<2)aim();if(i===2)later(500,()=>{T.mood='happy'})},'ask-hush');check(my);
  /* 看见红旗，兔子也醒了 */
  T.tip=0;T.look=[.9,-.3];T.mood='happy';T.y=LT;T.gx=2250;T.gv=130;S.snore=0;pan(2460,1.02,2000);await say('s9');
  put(B,SL-24);await pan(SL+20,1.28,1100);check(my);B.mode='stand';B.y=HILL-70;B.toY=HILL;B.mood='wow';B.look=[.9,0];S.crownK=1;tone(500,.25,1400,.14,'triangle');await say('s10');
  T.gv=null;put(T,2250);B.mode='run';B.toY=LB;B.rush=1;B.gx=T.cx-450;B.gv=900;dust(SL,LB,12,200);tone(300,.5,1300,.12,'sawtooth');await pan(2330,.98,1100);check(my);await spotlight(my);
  B.gv=null;B.slow=.7;say('ask-run').catch(()=>{});aim();
  await until(5,i=>{walk(T,[62,70,76,84,170][i]);B.gx=T.gx-[370,332,298,266,272][i];step(i+3);if(i<4)tone(500+i*120,.16,700+i*160,.08,'triangle',.1);dust(T.cx-90,LT,5+i*3,120+i*30);dust(B.cx-60,LB,4,120);T.kick=1;T.mood=i>2?'happy':'calm';S.to={x:2330+i*62,z:1+i*.035};if(i<4)aim();
    else later(330,()=>{S.ribbon=.001;tone(600,.2,1600,.14,'triangle');SFX.party();party();burst(FX-20,LT-60,16,['#ffd45e','#fff','#ff8fa3'],380)})},'ask-run');check(my);
  /* 到啦 */
  T.gx=FX+84;T.gv=170;T.mood='happy';B.gx=FX-160;B.slow=2.4;S.to={x:FX+98,z:1.03};G.pose='cheer';G.play('hop');await say('s11');put(T,FX+84);T.gv=null;T.play('hop');
  put(B,FX-160);B.rush=0;B.toY=null;B.mode='stand';B.y=LB;B.mood='calm';B.look=[.8,.2];dust(B.cx+40,LB,8,120);tone(700,.2,300,.08,'triangle');G.look=[-.8,.3];T.look=[.5,-.4];
  say('ask-medal').catch(()=>{});point(T.cx+64,LT-76);await until(1,()=>{T.medal=1;SFX.shine();burst(T.cx+90,LT-60,14,['#ffd45e','#fff'],300);T.play('hop');G.pose='cheer'},'ask-medal');check(my);
  B.mood='happy';B.pose='cheer';B.play('hop');await say('s12');B.pose=null;
  T.look=[.1,-.1];B.look=[.5,.1];party();SFX.party();S.team.forEach(q=>{q.dance=true;q.mood='happy'});await wait(700);check(my);await say('end')
},
frame(t,dt){
  const T=S.tort,B=S.bun,ease=k=>Math.min(1,dt*k);
  if(S.pan){const p=S.pan;p.q=Math.min(1,p.q+dt/p.len);const k=p.q*p.q*(3-2*p.q);S.to={x:p.x0+(p.x-p.x0)*k,z:p.z0+(p.z-p.z0)*k};if(p.q>=1)S.pan=null}
  if(S.follow!=null)S.to.x=Math.max(T.cx+S.follow,390);
  for(const a of[T,B])if(a.gx!=null){const d=a.gx-a.cx,v=a.gv?Math.sign(d)*a.gv*dt:d*ease(a.slow||4.2);a.cx=Math.abs(d)<1||Math.abs(v)>=Math.abs(d)?a.gx:a.cx+v;a.x=a.cx;if(a.cx===a.gx)a.gx=null}
  T.kick=Math.max(0,(T.kick||0)-dt*2.2);T.stretch=(T.stretch||0)+(Math.max(T.kick,T.reachOut||0)-(T.stretch||0))*ease(9);T.hide=(T.hide||0)+((T.hideTo||0)-(T.hide||0))*ease(T.hideTo?16:8);if(T.hide<.01)T.hide=0;
  if(B.toY!=null){B.y+=(B.toY-B.y)*ease(7);if(Math.abs(B.toY-B.y)<.5){B.y=B.toY;B.toY=null}}
  B.lean=S.shake?Math.sin(t*16)*4:0;
  if(B.mode==='run'&&B.rush&&(S.dustAt||0)<t){S.dustAt=t+.1;dust(B.cx-70,B.y,1,90)}
  if(B.roll){const r=B.roll;r.q=Math.min(1,r.q+dt/.95);B.spin=(r.q<.5?1:-1)*Math.sin(r.q*Math.PI)*46;B.y=HILL-Math.sin(r.q*Math.PI)*34;if(r.q>=.5)B.mode='nap2';if(r.q>=1){B.roll=null;B.spin=0;B.y=HILL}}
  if(S.snore&&S.snoreAt<t){S.snoreAt=t+2.73;tone(88,.8,150,.05,'sawtooth');tone(760,.7,430,.03,'sine',1.1)}
  set(S.midL,{transform:`translate(${f((330-S.cam.x)*.5)} 0)`});S.crownK=Math.max(0,(S.crownK||0)-dt*.9);set(S.crown,{transform:`rotate(${f(Math.sin(t*1.2)*.8+Math.sin(t*22)*3*S.crownK)})`});
  S.bits.forEach(b=>{if(b.snail)b.x+=dt*3;else for(const a of[T,B])if(a.gx!=null&&Math.abs(a.cx+(a===T?110:40)-b.x)<46)b.k=1;b.k=Math.max(0,b.k-dt*.8);const w=b.snail?Math.sin(t*15)*b.k*6:Math.sin(t*2+b.x)*2+Math.sin(t*15)*b.k*15;set(b.g,{transform:`translate(${f(b.x)} ${f(b.y-(b.snail?Math.abs(Math.sin(t*9))*b.k*16:0))}) rotate(${f(w)}) scale(${(b.s*(1+b.k*.16)).toFixed(3)})`})});
  S.fly.forEach(b=>{if(S.flyOn)b.q+=dt;const fl=Math.abs(Math.sin(t*(S.flyOn?15:4)+b.i)),k=b.q;b.g.setAttribute('visibility',k>4?'hidden':'visible');set(b.g,{transform:`translate(${f(b.x+Math.sin(t*1.5+b.i*2)*10+k*(70+b.i*26))} ${f(b.y+Math.sin(t*2+b.i)*7-k*(86+b.i*20))}) rotate(${f(Math.sin(t*2+b.i)*14)}) scale(1.15)`});b.A.forEach(q=>set(q,{transform:`scale(${(.25+fl*.75).toFixed(2)} 1)`}))});
  /* 大红旗飘着 */
  const wv=(x,o)=>Math.sin(t*4.2-x*.028+o)*(x*.075),top=[],bot=[];for(let i=0;i<=6;i++){const x=i*27;top.push(f(8+x)+' '+f(-282+wv(x,0)+x*.06));bot.unshift(f(8+x-wv(x,.6)*.2)+' '+f(-172+wv(x,.25)-x*.04))}S.flag.setAttribute('d','M'+top.join('L')+'L'+bot.join('L')+'Z');
  /* 彩带：牵着，冲过去就断开 */
  const X=FX-66;let d;if(!S.ribbon)d=`M${FX} 372Q${FX-30} ${f(438+Math.sin(t*2.4)*4)} ${X} 474`;else{S.ribbon=Math.min(1,S.ribbon+dt*1.3);const k=S.ribbon,o=1-(1-k)**3,sw=Math.sin(t*3)*6;d=`M${FX} 372Q${f(FX+50*o*(1-k*.8)+10)} ${f(400+o*10)} ${f(FX+14+60*o*(1-k)+sw)} ${f(400+o*48)}M${X} 474Q${f(X+40*o*(1-k*.7))} ${f(474+o*20)} ${f(X+18+50*o*(1-k))} ${f(440+o*88)}`}
  [...S.tape.children].forEach(e=>e.setAttribute('d',d));
  /* 小裁判手里的旗 */
  if(S.girl&&S.pole){const g=S.girl,up=g.pose==='cheer'||(g.act&&g.act.name==='hop'),hx=up?542:504,hy=up?286+Math.sin(t*12+1)*14:458+Math.sin(t*2.2+1)*5;S.fa=(S.fa||0)+((up?14+Math.sin(t*9)*12:34)-(S.fa||0))*ease(12);S.hx=(S.hx||hx)+(hx-(S.hx||hx))*ease(22);S.hy=(S.hy||hy)+(hy-(S.hy||hy))*ease(22);set(S.pole,{transform:`translate(${f(S.hx)} ${f(S.hy)}) rotate(${f(S.fa)})`});const q=Math.sin(t*7)*6;S.cloth.setAttribute('d',`M4 -116Q38 ${f(-128+q)} 92 ${f(-104+q)}L86 ${f(-48+q)}Q42 ${f(-66-q)} 4 -50Z`)}
}
});
}
