/* 《三只小猪》：英国民间故事，文字自己写。狼不凶，最后好好敲门，一起吃苹果派 */
{
/* 三个场子：镜头中心、房子中心、镜头远近 */
const CAM=[330,1240,2200],HX=[412,1322,2306],ZOOM=[1.2,1.2,1.06],FEET=GY+16,SIZE={pig1:.37,pig2:.38,pig3:.39,wolf:.5};
const DARK='#00000024',f2=n=>(+n).toFixed(2);
Object.assign(DEF,{
  pig1:{skin:'#ffc9d4',ear:'#ff9fb4',snout:'#ffa3b7',hoof:'#b8667c',hat:'#ff6f61',band:'#fff4e2',shirt:'#fff4e2',stripe:'#ff8a7a'},
  pig2:{skin:'#ffd3bd',ear:'#f7a58c',snout:'#f9ab93',hoof:'#a8644c',bow:'#3fae7c',pants:'#57c191'},
  pig3:{skin:'#f9b3c8',ear:'#ea86a4',snout:'#ee8fab',hoof:'#8e4a64',hat:'#ffcf3f',pants:'#4f86d9',pocket:'#8fb8f2'},
  wolf:{fur:'#8f9bb8',ear:'#d7b4c6',tail:'#8f9bb8',muzzle:'#e9edf7',belly:'#dbe1ef',pants:'#8a62b8',patch:'#ffcf5a'},
  pie:{stump:'#b98353',ring:'#f3d3a0',crust:'#f2b35c',dish:'#ff8f7e',top:'#f9cb80',apple:'#ff6b5e'},
  'scene-pigs':{sun:'#ffd45e',cloud:'#ffffff',hill:'#c9ecaa',hill2:'#b1e095',grass:'#8fd06f',road:'#f5dfad',leaf:'#5fb868',trunk:'#a9764a',
    straw:'#ffe292',thatch:'#f6c254',door1:'#e9805f',frame1:'#fff6df',
    log:'#d89a5c',log2:'#e3ab70',cut:'#f8dcae',plank:'#5fb58a',door2:'#a4643a',frame2:'#fff0d2',
    brick:'#e8745f',brick2:'#f39a82',roof:'#5b8bd9',chimney:'#c65b4c',door3:'#ffc84a',frame3:'#ffffff'}});

/* ---------- 小猪：身子是个椭圆，slab 沿着身子的边裁衣服 ---------- */
const slab=(rx,y1,y2,sag=12,cy=456,ry=104)=>{const e=y=>rx*Math.sqrt(Math.max(0,1-((y-cy)/ry)**2)),n=7,R=[],L=[];for(let i=0;i<=n;i++){const y=y1+(y2-y1)*i/n;R.push(f(400+e(y))+' '+f(y));L.unshift(f(400-e(y))+' '+f(y))}return`M${L[n]}Q400 ${y1+sag} ${R[0]}L${R.join('L')}Q400 ${y2+sag*1.6} ${L[0]}L${L.join('L')}Z`};
const armsOf=(a,s,t,i,w=0)=>arms0(a,s,t,i).map(([x,y],n)=>[400+x+(x>0?w:-w)*(n?.8:1),y]);
function pig(g,who,o){
  const p=brushFor(g,who),B=o.bw,tail=p('','skin');
  const ear=m=>{const e=add(g,'g',{transform:`translate(${400+m*o.ex} ${o.ey}) scale(${m} 1) rotate(${o.er})`});p('M-38 34C-40 -10 -22 -52 2 -66C30 -50 44 -14 40 30Z','skin',e);p('M-18 28C-18 0 -10 -22 2 -34C16 -22 22 2 20 26Z','ear',e)};ear(-1);ear(1);
  const feet=[-1,1].map(()=>p('','hoof'));p(el(400,456,B,104),'skin');o.wear(p);const arms=[1,-1].map(()=>p('',o.sleeve||'skin'));
  p(el(400,256,o.hw,o.hh),'skin');o.hat(p);
  const mug=add(g,'g');p(el(400,284,o.sn||48,33),'snout',mug);[-17,17].forEach(x=>add(mug,'ellipse',{cx:400+x,cy:284,rx:6.5,ry:10,fill:INK}).style.pointerEvents='none');
  const face=makeFace(mug,{x:400,y:238,k:.66,gap:o.gap||76,mouth:126,brow:false,cheek:'#ff7f98',cheekGap:148});mug.lastChild.style.pointerEvents='none';
  return{base:566,update(t,a,s){const c=Math.sin(t*6)*(3+s.energy*5),R=400+B;
    tail.setAttribute('d',tube([[R-14,500],[R+20,496],[R+40,470+c],[R+20,452+c],[R+10,474+c],[R+36,492+c],[R+58,478+c]],[10,10,9,8,8,8,6]).d);
    feet.forEach((q,i)=>{const k=a.walking?Math.sin(t*15+i*Math.PI):0;q.setAttribute('d',el(+f(400+(i?1:-1)*o.ft+k*20),+f(550-Math.max(0,k)*20),34,19))});
    arms.forEach((q,i)=>q.setAttribute('d',tube(armsOf(a,s,t,i,B-92),[20,18,16]).d));set(mug,{transform:`translate(${f(s.look[0]*15)} ${f(s.look[1]*7)})`});face(t,s)}}}
RIG.pig1=g=>pig(g,'pig1',{bw:124,hw:142,hh:112,ex:104,ey:176,er:16,ft:56,sn:52,sleeve:'shirt',
  wear:p=>{p(slab(124,366,506),'shirt');p(slab(124,404,430),'stripe');p(slab(124,456,482),'stripe')},
  hat:p=>{p('M300 176C302 96 350 66 400 66C450 66 498 96 500 176Z','hat');p('M290 190C288 162 296 158 310 156Q400 134 490 156C504 158 512 162 510 190Q400 164 290 190Z','band');p(el(400,60,30,28),'band')}});
RIG.pig2=g=>pig(g,'pig2',{bw:84,hw:116,hh:120,ex:72,ey:148,er:-2,ft:38,sn:44,gap:68,
  wear:p=>{p(slab(84,470,552),'pants');p('M400 386L348 360Q338 386 348 414Z','bow');p('M400 386L452 360Q462 386 452 414Z','bow');p(el(400,387,15,15),'bow')},
  hat:p=>{p('M400 142C376 130 366 104 372 84C384 96 392 100 396 108C396 92 404 74 420 66C420 82 422 92 418 104C428 98 436 98 444 100C438 122 422 136 400 142Z','ear')}});
RIG.pig3=g=>pig(g,'pig3',{bw:106,hw:130,hh:114,ex:104,ey:172,er:22,ft:48,
  wear:p=>{p(slab(106,452,552),'pants');p('M350 404H450V476H350Z','pants');p('M352 408L330 372M448 408L470 372');p('M374 436H426V462Q400 476 374 462Z','pocket');[362,438].forEach(x=>p(el(x,418,6),'pocket'))},
  hat:p=>{p('M298 176C298 104 344 78 400 78C456 78 502 104 502 176Z','hat');p('M380 80Q400 72 420 80V172H380Z','hat');p('M276 186Q276 164 300 164H500Q524 164 524 186Q400 170 276 186Z','hat')}});

/* ---------- 大灰狼：高、瘦、裤子打补丁。puff 鼓腮帮子，sit 一屁股坐下，red 憋红脸 ---------- */
RIG.wolf=function(g){
  const p=brushFor(g,'wolf'),tail=p('','tail'),legs=[-1,1].map(()=>({leg:p('','fur'),foot:p('','fur')})),up=add(g,'g');
  p('M336 350Q400 326 464 350C478 400 480 440 470 486H330C320 440 322 400 336 350Z','fur',up);p('M364 356Q400 342 436 356C444 396 444 420 436 452H364C356 420 356 396 364 356Z','belly',up);
  const pants=p('','pants',up);p('M338 440L372 352M462 440L428 352','',up);p('M424 452L454 448L458 478L428 482Z','patch',up);
  const arms=[1,-1].map(()=>p('','fur',up)),head=add(up,'g');
  ['M296 168C276 110 276 60 288 14C330 38 366 74 386 116Z','M504 168C524 110 524 60 512 14C470 38 434 74 414 116Z'].forEach(d=>p(d,'fur',head));['M312 130C302 100 300 74 304 50C326 66 344 86 354 108Z','M488 130C498 100 500 74 496 50C474 66 456 86 446 108Z'].forEach(d=>p(d,'ear',head));
  const skull='M400 88C466 88 512 124 520 184L558 208L524 228L546 266L504 272C484 326 444 346 400 346C356 346 316 326 296 272L254 266L276 228L242 208L280 184C288 124 334 88 400 88Z';p(skull,'fur',head);
  const red=add(head,'path',{d:skull,fill:'#ff4d4d',opacity:0});red.style.pointerEvents='none';p('M382 92Q388 112 380 128M402 90V132M422 92Q416 112 424 128','',head);
  const mug=add(head,'g'),puffs=[-1,1].map(()=>p('','muzzle',mug));p('M400 226C452 226 486 254 486 288C486 324 446 338 400 338C354 338 314 324 314 288C314 254 348 226 400 226Z','muzzle',mug).setAttribute('stroke','none');
  const face=makeFace(mug,{x:400,y:184,k:.68,gap:60,mouth:158,cheek:'#ff8fa3',cheekGap:134});mug.lastChild.style.pointerEvents='none';
  const nose=add(mug,'g',{style:'pointer-events:none'});add(nose,'ellipse',{cx:400,cy:248,rx:33,ry:23,fill:INK});add(nose,'ellipse',{cx:389,cy:240,rx:9,ry:5,fill:'#fff',opacity:.75});const tooth=add(mug,'path',{d:'M418 298L434 296L427 314Z',fill:'#fff',...LINE,'stroke-width':4});tooth.style.pointerEvents='none';let front=false;
  return{base:566,update(t,a,s){
    const k=a.sitNow||0,q=a.puffNow||0,D=k*66,w=Math.sin(t*(3+s.energy*8))*(10+s.energy*14);set(up,{transform:`translate(0 ${f(D)})`});
    tail.setAttribute('d',tube([[344,458+D],[280,476+D*.9],[214,452+D*.6+w*.3],[190,372+D*.5+w],[222,312+D*.5+w]],[15,24,38,32,5]).d);
    if(k>.5!==front){front=k>.5;legs.forEach(l=>front?g.append(l.leg,l.foot):g.insertBefore(l.leg,up)&&g.insertBefore(l.foot,up))}/* 坐下时两只脚伸到前面来 */
    legs.forEach((l,i)=>{const m=i?1:-1,c=a.walking?Math.sin(t*10+i*Math.PI):0,x=400+m*36,foot=[x+c*26+m*k*96,546-Math.max(0,c)*16-k*2];l.leg.setAttribute('d',tube([[x,470+D*.9],[x+c*12+m*k*46,512+k*30],[foot[0],foot[1]-8]],[17,15,14]).d);l.foot.setAttribute('d',k>.5?el(+f(foot[0]+m*8),+f(foot[1]-12),25,34):el(+f(foot[0]+12),+f(foot[1]+6),36,15))});
    pants.setAttribute('d',`M328 436Q400 450 472 436L482 ${f(514-k*14)}L412 ${f(518-k*20)}L400 ${f(496-k*4)}L388 ${f(518-k*20)}L318 ${f(514-k*14)}Z`);
    arms.forEach((e,i)=>{const m=i?1:-1;let A=armsOf(a,s,t,i);if(k>.5)A=[[400+m*52,374],[400+m*112,414],[400+m*(44+Math.sin(t*5)*8),436]];else if(q>.15)A=[[400+m*52,374],[400+m*122,404],[400+m*72,450]];else if(a.knock&&i)A=[[452,374],[520,372],[568,330+Math.sin(t*22)*16]];e.setAttribute('d',tube(A,[18,16,15]).d)});
    puffs.forEach((e,i)=>{const r=58*q;e.setAttribute('d',r>6?el(400+(i?1:-1)*(62+q*22),294,+f(r),+f(r*.86)):'')});
    red.setAttribute('opacity',f2((a.red||0)*.55));const pant=k>.5&&!s.talk?Math.sin(t*9)*3:0;set(head,{transform:`translate(0 ${f(pant)}) rotate(${f((a.sway||0)*Math.sin(t*5)*5)} 400 330)`});
    set(mug,{transform:`translate(${f(s.look[0]*20)} ${f(s.look[1]*8)})`});tooth.setAttribute('visibility',q>.15||s.mood==='wow'||s.mood==='sad'?'hidden':'visible');face(t,q>.15?{...s,mood:'wow',talk:false}:s)}}};
/* 苹果派：放在树墩上，三缕热气 */
RIG.pie=g=>{const p=brushFor(g,'pie'),st=[-40,0,40].map(x=>({x,e:add(g,'path',{fill:'none',stroke:'#fff','stroke-width':9,'stroke-linecap':'round',opacity:.85})}));
  p('M-128 16V88Q-150 104 -156 112Q0 134 156 112Q150 104 128 88V16Z','stump');p(el(0,18,130,24),'ring');p('M-70 60V92M-18 66V100M54 62V96');p('M-116 -34H116L92 14Q0 24 -92 14Z','dish');p('M-112 -38C-100 -92 -50 -110 0 -110C50 -110 100 -92 112 -38Z','apple');
  ['M-92 -64L-54 -98L-34 -106L-84 -44L-104 -44Z','M-42 -44L8 -110L40 -106L-6 -44Z','M36 -44L74 -92L94 -70L74 -44Z'].forEach(d=>p(d,'top'));p('M-126 -40a15 15 0 0 1 28 -8a15 15 0 0 1 28 0a15 15 0 0 1 28 0a15 15 0 0 1 28 0a15 15 0 0 1 28 0a15 15 0 0 1 28 0a15 15 0 0 1 28 0a15 15 0 0 1 28 0a15 15 0 0 1 28 8Q126 -22 108 -22H-108Q-126 -22 -126 -40Z','crust');
  return{base:0,flat:true,update(t){st.forEach(({x,e},i)=>{const w=Math.sin(t*2.4+i*2)*9;e.setAttribute('d',`M${x} -126Q${f(x+w+10)} -144 ${x} -160Q${f(x-w-10)} -178 ${x} -194`)})}}};

/* ---------- 房子：一块一块的，step 是第几下点出来的。吹飞以后每一块自己飞 ---------- */
let cid=0;
const box=(x,y,w,h,r=8)=>{const a=(X,Y)=>`A${r} ${r} 0 0 1 ${f(X)} ${f(Y)}`;return`M${f(x+r)} ${f(y)}H${f(x+w-r)}${a(x+w,y+r)}V${f(y+h-r)}${a(x+w-r,y+h)}H${f(x+r)}${a(x,y+h-r)}V${f(y+r)}${a(x+r,y)}Z`};
const arch=(x,w,h)=>`M${x-w/2} 4V${-h+w*.42}Q${x-w/2} ${-h} ${x} ${-h}Q${x+w/2} ${-h} ${x+w/2} ${-h+w*.42}V4Z`;
/* door:[中心, 宽, 高]；win 的每一个是一扇窗：[中心 x, 中心 y, 宽, 高, 圆角] */
const PLAN=[
  {steps:3,door:[62,84,116],win:[[-56,-84,98,92,46]],shape:'M-126 4V-140H-160L-20 -312H20L160 -140H126V4Z'},
  {steps:4,door:[0,84,126],win:[[-102,-88,92,92,10],[102,-88,92,92,10]],shape:'M-158 4V-166H-190L-40 -300H40L190 -166H158V4Z'},
  {steps:6,door:[0,90,132],win:[[-114,-96,96,94,14],[114,-96,96,94,14],[0,-230,92,92,46]],shape:'M-170 4V-176H-206L0 -380L206 -176H170V4Z'}
];
const place=(H,a)=>set(H.g,{transform:`translate(${H.X} ${H.Y}) scale(${H.k}) skewX(${f2(a)})`});
function house(parent,n,X,Y,k=1){
  const P=PLAN[n],H={n,X,Y,k,pieces:[],open:0,now:0,shake:0,steps:P.steps,g:add(parent,'g')};
  const C=(to,d,key,sw=5)=>{const e=add(to,'path',{d,...LINE,'stroke-width':sw});if(key)tint(e,key);else{set(e,{fill:'none'});e.style.pointerEvents='none'}return e};
  const grain=(to,d,w=4,c=DARK)=>{add(to,'path',{d,fill:'none',stroke:c,'stroke-width':w,'stroke-linecap':'round'}).style.pointerEvents='none'};
  H.shadow=add(H.g,'ellipse',{cx:0,cy:8,rx:P.steps>5?200:170,ry:17,fill:'#00000018',visibility:'hidden'});H.shadow.style.pointerEvents='none';
  H.ghost=add(H.g,'path',{d:P.shape,fill:'#ffffff66',stroke:'#fff','stroke-width':6,'stroke-dasharray':'16 14','stroke-linecap':'round','stroke-linejoin':'round',visibility:'hidden'});
  const holes=P.win.map(([x,y,w,h,r])=>box(x-w/2,y-h/2,w,h,r)),door=arch(...P.door);
  H.room=add(H.g,'g',{visibility:'hidden',style:'pointer-events:none'});[...holes,door].forEach(d=>add(H.room,'path',{d,fill:'#ffe3a3'}));
  H.inside=add(add(H.g,'g'),'g',{transform:`translate(${-X} ${-Y})`});/* 屋里的人还是用外面的坐标 */
  const ground='floor'+(++cid);add(add(H.g,'clipPath',{id:ground}),'path',{d:'M-900 -900H900V0H-900Z'});H.inside.parentNode.setAttribute('clip-path',`url(#${ground})`);/* 脚不从墙底下露出来 */
  const id='hole'+cid,cp=add(H.g,'clipPath',{id});add(cp,'path',{d:'M-900 -900H900V300H-900Z'+holes.join('')+door,'clip-rule':'evenodd'});
  H.wall=add(H.g,'g',{'clip-path':`url(#${id})`});H.front=add(H.g,'g');
  const piece=(to,step,cx,cy,delay=0)=>{const g=add(to,'g',{visibility:'hidden'});H.pieces.push({g,step,cx,cy,delay});return g};
  if(n===0){
    for(let i=0;i<7;i++){const x=-126+i*36,g=piece(H.wall,0,x+18,-70,i*.06);C(g,`M${x+2} -150C${x-4} -100 ${x+2} -50 ${x-4} 2L${x+5} -5L${x+13} 5L${x+21} -4L${x+30} 5L${x+40} 1C${x+34} -50 ${x+40} -100 ${x+34} -150Z`,'straw',4.5);grain(g,`M${x+11} -134V-84M${x+24} -112V-44M${x+10} -60V-20`)}
    grain(piece(H.wall,0,0,-26,.5),'M-128 -30Q0 -18 128 -30',8,'#c8743f');
    const thatch=(a,b,y1,y2,d)=>{const g=piece(H.front,1,0,(y1+y2)/2,d),m=Math.round(b/13);let s=`M${-a} ${y1}Q0 ${y1-10} ${a} ${y1}L${b} ${y2}`;for(let i=1;i<=m*2;i++){const x=b-i*b/m;s+=`L${f(x)} ${f(y2+(i%2?13:0)+8*(1-(x/b)**2))}`}C(g,s+'Z','thatch',5.5);let l='';for(let i=-3;i<=3;i++){const x=i/3.6;l+=`M${f(x*(a*.5+b*.5))} ${f(y1+(y2-y1)*.36)}L${f(x*(a*.2+b*.8))} ${f(y1+(y2-y1)*.76)}`}grain(g,l,4.5)};
    thatch(98,168,-206,-136,0);thatch(56,126,-262,-188,.14);thatch(13,82,-314,-242,.28);
    const t=piece(H.front,1,0,-322,.42);C(t,'M-12 -304L-34 -346L-14 -336L-2 -358L10 -336L32 -348L12 -304Z','thatch');C(t,box(-18,-318,36,16,7),'door1',5)}
  if(n===1){
    for(let j=0;j<5;j++){const y=-34*(j+1),g=piece(H.wall,j<2?0:1,0,y+17,(j<2?j:j-2)*.14);C(g,box(-160,y,320,34,15),j%2?'log2':'log');grain(g,`M-118 ${y+13}H-70M-30 ${y+21}H30M70 ${y+12}H122`);[-160,160].forEach(x=>{C(g,el(x,y+17,18,17),'cut');grain(g,el(x,y+17,7,7),3.5,'#b5793f')})}
    [[190,138,-162,-214],[140,88,-208,-260],[90,34,-254,-308]].forEach(([b,a,y1,y2],i)=>{const g=piece(H.front,2,0,(y1+y2)/2,i*.16);C(g,`M${-b} ${y1}L${-a} ${y2}H${a}L${b} ${y1}Q0 ${y1+7} ${-b} ${y1}Z`,'plank',5.5);grain(g,`M${-a*.7} ${y2+20}H${-a*.1}M${a*.2} ${y1-15}H${a*.9}`)})}
  if(n===2){
    const ch=piece(H.wall,4,112,-320,.3);C(ch,'M88 -230V-344H136V-230Z','chimney');C(ch,box(80,-358,64,20,5),'chimney');
    const hw=y=>y>=-190?170:Math.max(6,170*(1-(-y-190)/158));let c=0;
    for(let r=0;r<9;r++){const y2=-38*r+2,y1=r===8?-348:y2-38,b=hw(y2),a=hw(y1),step=r<2?0:r<4?1:r<6?2:3;let i=0;
      for(let x=-170-(r%2?34:0);x<170;x+=68){const cl=(v,m)=>clamp(v,-m,m),L2=cl(x,b),R2=cl(x+68,b),L1=cl(x,a),R1=cl(x+68,a);if(R2-L2<3)continue;
        const g=piece(H.wall,step,x+34,y1+19,(r<2?r:r<4?r-2:r<6?r-4:r-6)*.2+i*.045);i++;C(g,`M${f(L1)} ${y1}H${f(R1)}L${f(R2)} ${y2}H${f(L2)}Z`,(c++*5)%7<2?'brick2':'brick',5).setAttribute('stroke','#fff0e2');
        if(L2<=-b+.1)C(g,`M${f(-b)} ${y2}L${f(-a)} ${y1}`,'',6);if(R2>=b-.1)C(g,`M${f(b)} ${y2}L${f(a)} ${y1}`,'',6)}}
    const g=piece(H.front,4,0,-290,0);C(g,'M0 -394L216 -190L190 -156L0 -330L-190 -156L-216 -190Z','roof',6);grain(g,[-1,1].map(m=>[44,88,132,176].map(x=>`M${m*x} ${f(-394+x*.944+16)}L${m*(x-12)} ${f(-394+x*.944+44)}`).join('')).join(''),5)}
  const last=P.steps-1,F='frame'+(n+1);
  P.win.forEach(([x,y,w,h,r],i)=>{const g=piece(H.front,last,x,y,.1+i*.1);C(g,box(x-w/2-9,y-h/2-9,w+18,h+18,r+8)+box(x-w/2+2,y-h/2+2,w-4,h-4,Math.max(4,r-2)),F,5).setAttribute('fill-rule','evenodd');if(r<40||n===0)C(g,box(x-w/2-16,y+h/2+2,w+32,15,6),F,5)});
  const [dx,dw,dh]=P.door,D=piece(H.front,last,dx,-dh/2,0);C(D,door,'',12);H.leaf=add(D,'g');H.hinge=dx-dw/2;C(H.leaf,door,'door'+(n+1),5);
  if(n===1)grain(H.leaf,`M${dx-14} -4V${-dh+12}M${dx+14} -4V${-dh+12}`,5);else if(n===0)grain(H.leaf,`M${dx-18} -10V-70M${dx} -26V-92M${dx+18} -10V-66`,5);else{const e=add(H.leaf,'path',{d:'M0 -76C-12 -94 -32 -86 -28 -70C-24 -56 -8 -50 0 -40C8 -50 24 -56 28 -70C32 -86 12 -94 0 -76Z',fill:'#fff',...LINE,'stroke-width':5});e.style.pointerEvents='none'}
  add(H.leaf,'circle',{cx:dx+dw/2-15,cy:n===2?-28:-46,r:6.5,fill:'#fff',...LINE,'stroke-width':4.5}).style.pointerEvents='none';
  place(H,0);return H}
const land=q=>{const n=7.5625,d=2.75;return q<1/d?n*q*q:q<2/d?n*(q-=1.5/d)*q+.75:q<2.5/d?n*(q-=2.25/d)*q+.9375:n*(q-=2.625/d)*q+.984375};
const raise=(H,step,now)=>{H.shadow.setAttribute('visibility','visible');H.pieces.forEach(q=>{if(q.step===step&&q.t==null){q.t=now?9:0;if(now)q.g.setAttribute('visibility','visible')}});if(step===H.steps-1){const lit=()=>H.room.setAttribute('visibility','visible');H.ghost.setAttribute('visibility','hidden');now?lit():later(120,lit)}};
const raiseAll=H=>{for(let i=0;i<H.steps;i++)raise(H,i,true);return H};
/* 吹飞：左边先走，越飞越高；地上剩一小堆 */
function fly(H){
  H.shake=0;H.shadow.setAttribute('visibility','hidden');H.wall.removeAttribute('clip-path');H.room.setAttribute('visibility','hidden');H.pieces.forEach(q=>{q.fly={x:0,y:0,r:0,w:(q.cx+190)/380*.22+rnd(0,.08),vx:rnd(200,520),vy:rnd(-560,-240)-Math.abs(q.cy)*.5,vr:rnd(-240,240),a:0}});
  const str=H.n===0;for(let i=0;i<(str?46:20);i++){const e=add(S.fx,'path',{d:str?`M-${rnd(12,24)|0} 0Q0 ${rnd(-8,8)|0} ${rnd(12,24)|0} 0`:'M-20 -5H20V5H-20Z',fill:str?'none':'#d89a5c',stroke:str?['#f6c254','#ffe292','#e0a53a'][i%3]:INK,'stroke-width':str?6:4,'stroke-linecap':'round','stroke-linejoin':'round',style:'pointer-events:none'});S.bits.push({e,x:H.X+rnd(-130,130),y:H.Y-rnd(10,280),vx:rnd(260,900),vy:rnd(-520,-60),r:rnd(0,360),vr:rnd(-500,500),a:0,w:rnd(0,.25)})}
  const g=add(S.low,'g',{style:'pointer-events:none'});for(let i=0;i<(str?24:9);i++){const x=H.X+rnd(-120,120),y=H.Y+rnd(0,14),a=rnd(-35,35);add(g,'path',str?{d:'M-20 0Q0 -6 20 0',fill:'none',stroke:['#f6c254','#e0a53a','#ffe292'][i%3],'stroke-width':6,'stroke-linecap':'round',transform:`translate(${f(x)} ${f(y)}) rotate(${f(a)})`}:{d:box(-34,-8,68,16,7),fill:['#d89a5c','#e3ab70'][i%2],...LINE,'stroke-width':5,transform:`translate(${f(x)} ${f(y-3)}) rotate(${f(a*.6)})`})}
}
function stepHouse(H,t,dt){
  if(H.shake||H.was){H.was=H.shake;place(H,H.shake*(4+Math.sin(t*34)*3.2)*(H.n===2?.1:1))}
  if(H.bump>0){H.bump=Math.max(0,H.bump-dt*3);const s=1+Math.sin(H.bump*Math.PI)*.035;set(H.g,{transform:`translate(${H.X} ${H.Y}) scale(${(2-s).toFixed(3)} ${s.toFixed(3)})`})}
  if(Math.abs(H.open-H.now)>.004){H.now+=(H.open-H.now)*Math.min(1,dt*9);set(H.leaf,{transform:`translate(${H.hinge} 0) skewY(${f2(-H.now*7)}) scale(${f2(1-H.now*.84)} 1) translate(${-H.hinge} 0)`})}
  H.pieces.forEach(q=>{
    if(q.fly){const b=q.fly;b.a+=dt;if(b.a<b.w||b.dead)return;b.vy+=520*dt;b.vx+=260*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.r+=b.vr*dt;if(b.a>3){b.dead=true;q.g.remove();return}set(q.g,{transform:`translate(${f(b.x)} ${f(b.y)}) rotate(${f(b.r)} ${f(q.cx)} ${f(q.cy)})`})}
    else if(q.t!=null&&q.t<9){q.t+=dt;const u=q.t-q.delay;if(u<0)return;q.g.setAttribute('visibility','visible');if(u>.5){q.t=9;set(q.g,{transform:'translate(0 0)'});return}set(q.g,{transform:`translate(0 ${f(-300*(1-land(u/.5)))})`})}})}

/* ---------- 风 ---------- */
const GUST=[['M0 0C90 -30 190 14 330 -12C392 -26 396 -92 346 -92C314 -92 308 -54 340 -50',0],['M6 18C120 4 230 46 430 16',.22],['M0 -14C80 -70 170 -56 250 -82C300 -98 296 -146 260 -142C238 -138 240 -112 260 -112',.45],['M0 40C90 42 160 70 260 56C312 50 326 98 288 104C266 106 260 84 280 80',.66],['M20 -34C130 -100 260 -100 420 -126',.85]];
function makeWind(v){S.wind=0;S.windTo=0;S.gust=add(v,'g',{style:'pointer-events:none',visibility:'hidden'});S.lines=GUST.map(([d,o])=>[['#7cc6f2',15],['#ffffff',8]].map(([c,w])=>({o,e:add(S.gust,'path',{d,fill:'none',stroke:c,'stroke-width':w,'stroke-linecap':'round','stroke-dasharray':'190 420'})})))}
const whoosh=(k=1)=>{tone(260,.5,620*k,.07,'sine');tone(700*k,1.1,170,.09,'sine',.18);tone(520*k,1.2,120,.07,'triangle',.22);tone(960*k,.8,300,.04,'sine',.3)};

/* ---------- 场面调度 ---------- */
const go=(x,z,v=760)=>{S.pan={x,v};S.to={x:S.to.x,z}};
const here=async(a,my)=>{while(Math.abs(a.x-a.cx)>4){await wait(50);check(my)}};
const put=(a,x)=>{a.x=a.cx=x};
const spot=(H,i,a)=>{const w=PLAN[H.n].win[i];return[H.X+w[0],H.Y+w[1]+308*a.s]};
const seat=(H,a,i)=>{a.s=.33;const [x,y]=spot(H,i,a);a.y=y;put(a,x);H.inside.append(a.g)};
/* 从门进屋，再从窗户里露出脸来 */
async function enter(H,a,i,my){H.open=1;a.speed=420;a.x=H.X+PLAN[H.n].door[0];await here(a,my);H.inside.append(a.g);a.s=.33;a.y=FEET-9;await wait(180);check(my);H.open=0;const [x,y]=spot(H,i,a);a.x=x;await here(a,my);a.y=y;a.speed=260}
const outside=a=>{S.top.append(a.g);a.s=SIZE[a.who];a.y=FEET};
const DO=[392,440,494,523,587,659,784];
async function raiseUp(i,a,ask,my){
  const H=S.H[i];H.ghost.setAttribute('visibility','visible');say(ask).catch(()=>{});point(H.X,GY-120);
  await until(H.steps,n=>{raise(H,n);a.play('hop');a.mood='happy';const k=i===2?8:i===1?3:5;for(let j=0;j<k;j++)tone(i===2?300+n*40:i===1?190:420+j*40,.07,i===2?150+n*20:i===1?110:260,.11,'triangle',.18+j*.07);tone(DO[n],.3,DO[n],.1,'sine',.1);later(330,()=>burst(H.X,GY,5+n,i===0?['#f6c254','#ffe292']:i===1?['#d89a5c','#f8dcae']:['#f39a82','#fff0e2'],170))},ask);
  check(my);SFX.shine();a.pose='cheer';burst(H.X,GY-200,14,['#ffd45e','#ffffff','#ff9fc6'],360);await wait(750);check(my);a.pose=null}
/* 狼憋一口气吹出去 */
async function blow(H,my){const w=S.wolf;w.mood='wow';w.puff=1;w.lean=-7;await wait(420);check(my);w.lean=9;S.windTo=1;whoosh();H.shake=1;await wait(850);check(my)}
const calmDown=()=>{const w=S.wolf;S.windTo=0;w.puff=0;w.lean=0};
/* 点一下，小猪往前跑一大段；镜头跟着跑 */
async function run(list,to,ask,my){
  const head=list[list.length-1],from=head.cx,back=n=>(list.length-1-n)*-96;say(ask).catch(()=>{});list.forEach(a=>{a.mood='wow';a.look=[.9,0];a.pose='cheer';a.lean=7});S.chase=head;point(head.cx,GY-60);
  await until(3,n=>{list.forEach((a,j)=>{a.speed=520;a.x=from+(to-from)*(n+1)/3+back(j);burst(a.cx-20,GY+18,4,['#f5dfad','#e9cf97'],110)});[0,.13,.26,.39].forEach((w,k)=>tone(k%2?430:360,.07,k%2?300:260,.12,'triangle',w))},ask);
  for(const a of list)await here(a,my);S.chase=null;list.forEach(a=>{a.look=null;a.pose=null;a.lean=0})}

BOOKS.push({
id:'pigs',title:['三只小猪','Three Little Pigs'],
lines:{
  s1:['narr','三只小猪长大了，要自己盖房子。','Three little pigs went out to build their homes.'],
  s2:['pig1','“我用草，又轻又快！”','“I will use straw!”'],
  'ask-straw':['narr','帮猪小弟盖草房子吧！','Help build the straw house!'],
  s3:['pig2','“我用木头，香喷喷的！”','“I will use wood!”'],
  'ask-wood':['narr','帮猪二哥盖木头房子吧！','Help build the wood house!'],
  s4:['pig3','“我用砖头，一块一块慢慢垒。”','“I will use bricks, one by one.”'],
  'ask-brick':['narr','帮猪大哥垒砖房子吧！','Help build the brick house!'],
  s5:['narr','有一天，大灰狼来了！','One day, along came the wolf!'],
  'ask-hide':['narr','快让猪小弟躲进屋！','Quick! Hide the little pig!'],
  knock1:['wolf','“小猪小猪，让我进来！”','“Little pig, little pig, let me in!”'],
  no1:['pig1','“不开不开，就不开！”','“No, no, no! I will not!”'],
  huff:['wolf','“我吹，我吹，我呼呼吹！”','“I will huff, and puff, and blow!”'],
  f1:['narr','呼——草房子吹跑啦！','Whoosh! Away went the straw!'],
  'ask-run1':['narr','猪小弟，快跑到二哥家！','Run, little pig, run!'],
  knock2:['wolf','“小猪小猪，让我进来！”','“Little pigs, little pigs, let me in!”'],
  no2:['pig1+pig2','“不开不开，就不开！”','“No, no, no! We will not!”'],
  f2:['narr','呼——木头房子也吹跑啦！','Whoosh! Away went the wood!'],
  'ask-run2':['narr','快跑，快跑到大哥家！','Run to the brick house!'],
  no3:['pig1+pig2+pig3','“不开不开，就不开！”','“No, no, no! We will not!”'],
  'ask-hold':['narr','帮小猪把门顶住！','Help them hold the door!'],
  f3:['narr','吹呀吹，吹呀吹，砖房子一动也不动！','He huffed and he puffed. The brick house did not move!'],
  w1:['wolf','“哎哟，没力气了，肚子好饿呀……”','“Oh dear. No more puff. I am so hungry!”'],
  w2:['wolf','“对不起，我再也不吹了。”','“I am sorry. No more blowing!”'],
  p1:['pig3','“好好敲门，就请你吃苹果派！”','“Knock nicely, and you can have some pie!”'],
  'ask-knock':['narr','咚咚咚，敲敲门吧！','Knock, knock, knock on the door!'],
  end:['narr','苹果派香喷喷，大家一起吃，真开心！','They all ate apple pie together. Yum!']
},
words:{pig1:['猪小弟','little pig'],pig2:['猪二哥','little pig'],pig3:['猪大哥','big pig'],wolf:['大灰狼','wolf'],pie:['苹果派','apple pie']},
voices:{wolf:['grandpa',.88],pig1:['mouse',.95],pig2:['cat',.92],pig3:['dog',1.14]},
/* 在屋里时不跳，一跳脸就跑出窗户了 */
tap:a=>{if(!S.H.some(H=>H.inside===a.g.parentNode))return false;a.tickle=1;SFX.giggle();return true},
cover(v){
  add(v,'rect',{width:600,height:740,fill:'#aee6ff'});add(v,'circle',{cx:84,cy:236,r:44,fill:'#ffd45e'});add(v,'path',{d:'M-20 470Q150 380 330 440T620 420V760H-20Z',fill:'#b9e6a0'});add(v,'path',{d:'M-20 560Q300 520 620 556V760H-20Z',fill:'#8fd06f'});
  pose(v,'wolf',508,546,.61,{mood:'calm',look:[-1,.2]});raiseAll(house(v,2,222,578,.98));
  pose(v,'pig1',128,704,.5,{look:[.3,-.1]});pose(v,'pig2',304,712,.5,{a:{pose:'cheer'}});pose(v,'pig3',478,704,.5,{look:[-.3,-.1]});
},
scene(v){
  Object.assign(S,{bits:[],pan:null,chase:null,stars:0,to:{x:330,z:1.3}});
  SCENE.sky(v);SCENE.sun(v,704,50);SCENE.clouds(v,[[120,40,1],[420,10,.7],[640,90,.55]]);
  const h=S.hills=add(v,'g');tint(add(h,'path',{d:'M-400 420Q-200 250 60 352Q300 230 560 344Q820 220 1060 340Q1300 240 1700 360V640H-400Z'}),'hill');tint(add(h,'path',{d:'M-400 430Q-60 330 220 392Q480 316 780 388Q1060 320 1340 386T1700 380V640H-400Z'}),'hill2');
  const w=S.world=add(v,'g');
  const tree=(x,y,s)=>{const g=add(w,'g',{transform:`translate(${x} ${y}) scale(${s})`});tint(add(g,'path',{d:'M-15 0L-10 -110H10L15 0Z',...LINE}),'trunk');tint(add(g,'path',{d:'M-74 -110A48 48 0 0 1 -60 -198A62 62 0 0 1 56 -204A50 50 0 0 1 74 -112Q0 -84 -74 -110Z',...LINE}),'leaf')};
  tint(add(w,'path',{d:'M-900 408Q330 392 1240 406T3600 400V900H-900Z'}),'grass');
  [[-70,416,1],[800,418,.95],[920,412,.72],[1690,418,1],[1800,412,.7],[2640,416,1]].forEach(a=>tree(...a));
  tint(add(w,'path',{d:'M-900 448Q100 434 900 450T2500 446T3600 450V500Q2900 490 2200 504T700 498T-900 502Z'}),'road');
  S.low=add(w,'g');S.H=HX.map((x,i)=>house(w,i,x,GY+4));
  for(let i=0;i<60;i++){const x=rnd(-200,2900),y=rnd(520,566);add(w,'path',{d:`M${f(x-7)} ${f(y)}L${f(x-9)} ${f(y-13)}M${f(x)} ${f(y)}V${f(y-18)}M${f(x+7)} ${f(y)}L${f(x+10)} ${f(y-12)}`,stroke:'#6fb552','stroke-width':4,'stroke-linecap':'round'}).style.pointerEvents='none'}
  SCENE.flowers(w,[[60,526,'#ff9fc6'],[300,540,'#fff'],[560,524,'#ffd45e'],[760,536,'#ff9fc6'],[1010,526,'#fff'],[1180,540,'#ffd45e'],[1460,526,'#ff9fc6'],[1700,538,'#fff'],[1930,526,'#ffd45e'],[2160,542,'#ff9fc6'],[2480,528,'#fff']]);
  makeWind(w);S.top=add(w,'g');S.fx=add(w,'g');
  S.team=['pig1','pig2','pig3'].map((who,i)=>new Actor(S.top,{who,x:[180,328,480][i],y:FEET,s:SIZE[who],mood:'happy',look:[[.4,0],[0,0],[-.4,0]][i]}));
  S.wolf=new Actor(S.top,{who:'wolf',x:-700,y:FEET,s:SIZE.wolf,look:[.9,.1],speed:170,puff:0,sit:0});S.team.push(S.wolf);
  S.ring=add(w,'g',{visibility:'hidden',style:'pointer-events:none'});for(let i=0;i<4;i++)add(S.ring,'path',{d:starPath(0,0,15),fill:'#ffd45e',...LINE,'stroke-width':4});
},
async story(my){
  const [h1,h2,h3]=S.H,[a,b,c,w]=S.team,all=[a,b,c];
  await wait(400);check(my);all.forEach((q,i)=>later(i*160,()=>q.play('hop')));await say('s1');
  /* 盖房子 */
  b.speed=c.speed=330;b.x=980;c.x=1130;a.pose='cheer';go(CAM[0],ZOOM[0]);a.x=CAM[0]-206;await wait(700);check(my);a.pose=null;a.look=[.7,0];await say('s2');await raiseUp(0,a,'ask-straw',my);
  put(c,CAM[2]-236);put(b,CAM[1]-210);b.look=[.7,0];b.speed=260;go(CAM[1],ZOOM[1]);await wait(1000);check(my);await say('s3');await raiseUp(1,b,'ask-wood',my);
  c.look=[.7,0];c.speed=260;go(CAM[2],ZOOM[2]);await wait(1000);check(my);await say('s4');await raiseUp(2,c,'ask-brick',my);
  /* 镜头一路退回去，另外两只已经在自己家里了 */
  seat(h2,b,1);b.look=[-.6,0];seat(h3,c,2);c.look=[-.5,.3];c.mood=b.mood='happy';put(a,CAM[0]-40);a.mood='happy';a.look=[.3,0];go(CAM[0]-60,ZOOM[0],1500);await wait(1500);check(my);
  put(w,CAM[0]-560);w.x=CAM[0]-290;tone(150,.5,120,.13,'triangle');tone(120,.6,95,.13,'triangle',.5);await say('s5');a.mood='wow';a.look=[-.9,0];a.tickle=1.4;
  say('ask-hide').catch(()=>{});point(a.cx,GY-38);await until(1,()=>{a.look=[.8,0];a.play('hop');SFX.plop()},'ask-hide');await enter(h1,a,0,my);a.look=[-.8,0];
  /* 草房子 */
  w.x=CAM[0]-206;go(CAM[0],ZOOM[0]);await here(w,my);w.knock=true;await say('knock1');w.knock=false;a.mood='calm';a.tickle=1;await say('no1');await say('huff');a.mood='wow';await blow(h1,my);
  fly(h1);tone(200,.5,900,.12,'triangle');await wait(380);check(my);outside(a);const f1=say('f1');await wait(900);calmDown();w.mood='happy';await f1;
  await run([a],HX[1]-230,'ask-run1',my);go(CAM[1],ZOOM[1]);await enter(h2,a,0,my);a.look=b.look=[-.8,0];a.mood=b.mood='calm';
  /* 木头房子 */
  put(w,CAM[1]-560);w.mood='calm';w.x=CAM[1]-220;await here(w,my);w.knock=true;await say('knock2');w.knock=false;a.tickle=b.tickle=1;await say('no2');await say('huff');a.mood=b.mood='wow';await blow(h2,my);
  fly(h2);tone(170,.5,800,.12,'triangle');await wait(380);check(my);outside(a);outside(b);const f2w=say('f2');await wait(900);calmDown();w.mood='happy';await f2w;
  await run([a,b],HX[2]-250,'ask-run2',my);go(CAM[2],ZOOM[2]);await enter(h3,b,1,my);await enter(h3,a,0,my);all.forEach(q=>{q.look=[-.8,0];q.mood='calm'});c.look=[-.6,.4];
  /* 砖房子：她顶门，狼越吹越没劲 */
  put(w,CAM[2]-620);w.mood='calm';w.x=CAM[2]-244;await here(w,my);all.forEach(q=>q.tickle=1);await say('no3');await say('huff');
  say('ask-hold').catch(()=>{});point(h3.X,GY-66);w.mood='wow';w.puff=.6;
  await until(4,n=>{h3.bump=1;SFX.knock();tone(DO[n+1],.35,DO[n+1]*1.5,.1,'triangle',.08);all.forEach(q=>{q.mood='happy';q.tickle=1});burst(h3.X,GY-150,8+n*3,['#ffd45e','#ffffff','#ff9fc6'],300+n*40);w.puff=1;w.red=(n+1)/4;w.sway=n*.4;w.lean=9;S.windTo=1-n*.2;h3.shake=1;whoosh(1-n*.15);later(560,()=>{S.windTo=0;h3.shake=0;if(n<3){w.lean=-4;w.puff=.5}})},'ask-hold');
  check(my);S.windTo=0;h3.shake=0;await spotlight(my);w.puff=0;w.lean=0;w.mood='wow';w.sway=1.4;await wait(500);check(my);w.sit=1;tone(260,.18,70,.28,'triangle');burst(w.cx,GY+10,12,['#f5dfad','#e9cf97'],200);S.stars=1;$('palette').classList.remove('off');
  await say('f3');S.stars=0;w.sway=0;w.red=.15;w.mood='sad';w.look=[.3,.3];await say('w1');all.forEach(q=>q.mood='calm');await say('w2');w.red=0;
  c.mood='happy';c.look=[-.6,.5];await say('p1');w.sit=0;w.mood='happy';w.look=[.9,0];await wait(500);check(my);w.x=h3.X-112;await here(w,my);
  say('ask-knock').catch(()=>{});point(h3.X+6,GY-66);await until(3,n=>{w.knock=true;later(380,()=>w.knock=false);h3.bump=.6;SFX.knock();tone(DO[n]/2,.12,DO[n]/2,.12,'triangle',.05);burst(h3.X-20,GY-80,3+n*3,['#ffd45e','#ffffff'],160);all.forEach(q=>q.tickle=.8);if(n===2)later(260,()=>{h3.open=1;SFX.shine();w.play('hop')})},'ask-knock');
  /* 大家出来吃派 */
  w.x=CAM[2]-262;go(CAM[2]-6,1.02);const X=[CAM[2]+6,CAM[2]+142,CAM[2]+280];for(const [q,i] of[[c,2],[b,1],[a,0]]){h3.inside.append(q.g);q.y=FEET;q.mood='happy';q.look=[-.3,0];put(q,h3.X);await wait(120);check(my);outside(q);q.y=FEET+[10,4,10][i];q.speed=330;q.x=X[i];SFX.plop();await wait(330);check(my)}
  for(const q of[a,b,c,w])await here(q,my);const pie=new Actor(S.top,{who:'pie',x:CAM[2]-124,y:GY+2,s:.1});S.props.push(pie);S.pie=pie;SFX.shine();burst(pie.x,GY+20,14,['#ffd45e','#ffffff'],300);w.mood='happy';w.look=[.7,.5];
  confetti();SFX.party();S.smoke=true;S.team.forEach(q=>q.dance=true);await wait(900);check(my);await say('end')
},
frame(t,dt){
  S.H.forEach(H=>stepHouse(H,t,dt));const w=S.wolf,ez=(a,b,v)=>a+(b-a)*Math.min(1,dt*v);
  w.puffNow=ez(w.puffNow||0,w.puff,9);w.sitNow=ez(w.sitNow||0,w.sit,12);
  if(S.chase){const q=S.chase;S.to.x=Math.max(S.to.x,q.cx+70);if(hint){hint.x=q.cx;hint.y=GY-38}}else if(S.pan){const g=S.pan.x-S.to.x,m=S.pan.v*dt;S.to.x+=Math.abs(g)<m?g:Math.sign(g)*m}
  if(S.pie&&S.pie.s<.5)S.pie.s=Math.min(.5,S.pie.s+dt*1.4);
  S.wind=ez(S.wind,S.windTo,S.windTo?8:5);S.gust.setAttribute('visibility',S.wind>.04?'visible':'hidden');
  if(S.wind>.04){set(S.gust,{transform:`translate(${f(w.cx+40)} ${f(FEET-132)}) scale(${f2(.6+S.wind*.5)})`,opacity:f2(Math.min(1,S.wind*1.4))});S.lines.forEach(q=>q.forEach(l=>l.e.setAttribute('stroke-dashoffset',f(190-((t*1.5+l.o)%1)*610))))}
  S.ring.setAttribute('visibility',S.stars?'visible':'hidden');if(S.stars)[...S.ring.children].forEach((e,i)=>{const a=t*3+i*Math.PI/2;set(e,{transform:`translate(${f(w.cx+Math.cos(a)*76)} ${f(FEET-226+Math.sin(a)*18)}) rotate(${f(t*90)})`})});
  if(S.smoke&&(S.puffT=(S.puffT||0)-dt)<0){S.puffT=.7;const H=S.H[2];S.bits.push({e:add(S.low,'circle',{r:15,fill:'#fff',opacity:.85}),x:H.X+112,y:H.Y-372,vx:rnd(12,30),vy:-60,r:0,vr:0,a:0,w:0,g:0})}
  S.bits=S.bits.filter(b=>{b.a+=dt;if(b.a<b.w){set(b.e,{visibility:'hidden'});return true}if(b.a>2.6){b.e.remove();return false}b.vy+=(b.g??420)*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.r+=b.vr*dt;set(b.e,{visibility:'visible',transform:`translate(${f(b.x)} ${f(b.y)}) rotate(${f(b.r)})`});return true})}
});
}
