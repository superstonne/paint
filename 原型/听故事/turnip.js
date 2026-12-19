/* 《拔萝卜》：民间故事，文字自己写 */
{
const TX=190,SPOT=[322,440,548,648,734,802],SIZE=[.43,.42,.37,.37,.33,.24],LINEUP=['grandpa','grandma','girl','dog','cat','mouse'];
const view=n=>{const r=SPOT[n-1]+(n===1?150:62),z=Math.min(1.3,800/(r-30));return{z,x:30+400/z}};
function join(i,instant){const who=LINEUP[i],a=new Actor(S.top,{who,x:SPOT[i],y:GY+16,s:SIZE[i],from:instant?null:SPOT[i]+620,reach:i?170:232});if(instant)a.cx=a.x;S.team.push(a);S.to=view(i+1);return a}
Object.assign(DEF,{turnip:{root:'#fffaf4',top:'#d98ad0',leaf1:'#58b868',leaf2:'#58b868',leaf3:'#58b868'},
  'scene-turnip':{sun:'#ffd45e',cloud:'#ffffff',hill:'#b9e6a0',grass:'#8fd06f',wall:'#fff3dc',roof:'#ff8a6b',door:'#b87840',chimney:'#e2614f',soil:'#a9713f',hole:'#7c4d28',can:'#6fb7f0',tip:'#4b98dc'}});
RIG.turnip=function(g){
    const p=brushFor(g,'turnip'),lv=[[-46,-150,-34],[48,-150,34],[0,-196,0]].map((q,i)=>({q,e:p('','leaf'+(i+1))})),B='M-128 40C-128 -34 -70 -70 0 -70C70 -70 128 -34 128 40C128 128 60 184 16 214Q6 262 -6 262Q-4 236 -16 214C-60 184 -128 128 -128 40Z',id='tc'+(++gidc);p(B,'root');const c=add(g,'clipPath',{id});add(c,'path',{d:B});
    const top=p('M-140 -80H140V26Q70 50 0 26Q-70 2 -140 30Z','top');set(top,{'clip-path':`url(#${id})`});add(g,'ellipse',{cx:-62,cy:-26,rx:30,ry:14,fill:'#fff',opacity:.5,transform:'rotate(-28 -62 -26)'}).style.pointerEvents='none';p(B);p('M-84 120Q-60 128 -44 122M60 150Q44 158 30 152');
    const face=makeFace(g,{x:0,y:-12,k:.62,mouth:62,brow:false,cheek:'#ff8fa3'});g.lastChild.style.pointerEvents='none';
    return{base:0,flat:true,update(t,a,s){const tl=(a.tilt||0)*70;lv.forEach(({q:[x,y,b],e},i)=>{const w=Math.sin(t*1.7+i)*7;e.setAttribute('d',tube([[x*.2,-58],[x*.7+tl*.35,-58+y*.42],[x+b+tl+w,y]],[9,i===2?30:26,6]).d)});face(t,s)}}
};
BOOKS.push({
id:'turnip',title:['拔萝卜','The Big Turnip'],
/* 编号:[谁说的, 中文, 英文]。几个人一起说就用 + 连起来 */
lines:{
  s1:['narr','爷爷种下了一颗小小的萝卜。','Grandpa planted a little turnip.'],
  s2:['grandpa','“快快长，快快长，长得大大的！”','“Grow, grow, grow big!”'],
  s3:['narr','萝卜越长越大，越长越大，长得比爷爷还胖！','It grew and grew. It was enormous!'],
  s4:['grandpa','“该拔萝卜啦！”','“Time to pull it up!”'],
  go1:['grandpa','“嘿哟，嘿哟！”','“Pull! Pull!”'],
  go2:['grandpa+grandma','“嘿哟，嘿哟！”','“Pull! Pull!”'],
  go3:['grandpa+grandma+girl','“嘿哟，嘿哟！”','“Pull! Pull!”'],
  go4:['grandpa+grandma+girl+dog','“嘿哟，嘿哟！”','“Pull! Pull!”'],
  go5:['grandpa+grandma+girl+dog+cat','“嘿哟，嘿哟！”','“Pull! Pull!”'],
  go6:['grandpa+grandma+girl+dog+cat+mouse','“嘿哟，嘿哟！”','“Pull! Pull!”'],
  no:['narr','拔呀拔，拔呀拔，拔不动！','They pulled and pulled. It would not come out!'],
  no1:['narr','爷爷拔呀拔，拔呀拔，拔不动！','He pulled and pulled. It would not come out!'],
  c1:['grandpa','“老奶奶，老奶奶，快来帮忙！”','“Grandma, Grandma! Come and help!”'],
  c2:['grandma','“小朋友，小朋友，快来帮忙！”','“Little one! Come and help!”'],
  c3:['girl','“小狗，小狗，快来帮忙！”','“Dog, Dog! Come and help!”'],
  c4:['dog','“汪汪！小猫，小猫，快来帮忙！”','“Woof! Cat, Cat! Come and help!”'],
  c5:['cat','“喵喵！小老鼠，小老鼠，快来帮忙！”','“Meow! Mouse, Mouse! Come and help!”'],
  m1:['mouse','“我虽然小小的，也有力气！”','“I am little, but I can help!”'],
  out:['narr','“嘭！”大萝卜，拔出来啦！','Pop! Out came the turnip!'],
  end:['narr','一个人拔不动，大家一起，就拔动啦。','One could not do it. Together, they did!'],
  'ask-water':['grandpa','给萝卜浇浇水吧！','Water the turnip!']
},
words:{turnip:['萝卜','turnip'],grandpa:['爷爷','grandpa'],grandma:['奶奶','grandma'],girl:['小姑娘','girl'],dog:['小狗','dog'],cat:['小猫','cat'],mouse:['小老鼠','mouse']},
cover(v){
  add(v,'rect',{width:600,height:740,fill:'#aee6ff'});add(v,'circle',{cx:490,cy:230,r:52,fill:'#ffd45e'});add(v,'path',{d:'M-20 500Q200 420 620 480V760H-20Z',fill:'#8fd06f'});
  pose(v,'turnip',230,480,1.35,{look:[.6,0]});pose(v,'girl',460,650,.56,{look:[-.6,.2],a:{pose:'cheer'}});
},
scene(v){
  Object.assign(S,{pull:0,rise:0,grow:.12,out:null});SCENE.sky(v);SCENE.sun(v);SCENE.clouds(v);const hills=SCENE.hills(v),C=tint;
  const h=add(hills,'g',{transform:'translate(650 318) scale(.8)'});C(add(h,'path',{d:'M30 -42V-72H48V-26Z'}),'chimney');C(add(h,'path',{d:'M-62 0H62V92H-62Z'}),'wall');C(add(h,'path',{d:'M-84 6L0 -62L84 6Z'}),'roof');C(add(h,'path',{d:'M-16 92V40H16V92Z'}),'door');add(h,'rect',{x:30,y:24,width:22,height:22,rx:4,fill:'#9fe0ff'});
  const w=S.world=add(v,'g');SCENE.ground(w);C(add(w,'ellipse',{cx:TX,cy:GY,rx:168,ry:32}),'soil');C(add(w,'ellipse',{cx:TX,cy:GY-1,rx:132,ry:20}),'hole');
  S.turnip=new Actor(add(w,'g'),{who:'turnip',x:TX,y:GY,s:.1,mood:'sleep',look:[0,0]});S.props.push(S.turnip);
  add(w,'path',{d:`M-900 ${GY+8}H${TX-132}A132 20 0 0 0 ${TX+132} ${GY+8}H2000V900H-900Z`,'data-k':'grass',fill:colorOf('scene-turnip','grass')});C(add(w,'path',{stroke:'none',d:`M${TX-168} ${GY}A168 32 0 0 0 ${TX+168} ${GY}H${TX+132}A132 20 0 0 1 ${TX-132} ${GY}Z`}),'soil');if(!INKED)add(w,'path',{d:`M${TX-168} ${GY}A168 32 0 0 0 ${TX+168} ${GY}M${TX-132} ${GY}A132 20 0 0 0 ${TX+132} ${GY}`,fill:'none',stroke:'#b9b9c4','stroke-width':4}).style.pointerEvents='none';
  SCENE.tufts(w,(x,y)=>Math.abs(x-TX)>190||y>490);SCENE.flowers(w);
  S.top=add(w,'g');S.fx=add(w,'g');
  S.can=add(w,'g',{style:'cursor:pointer',visibility:'hidden'});const cn=(d,k)=>C(add(S.can,'path',{d,...LINE}),k);cn('M-34 -30H34L40 40H-40Z','can');cn('M-38 24L-92 -22L-80 -34L-34 -4Z','can');cn('M-104 -20L-76 -48L-66 -38L-94 -10Z','tip');add(S.can,'path',{d:'M34 -20Q84 -30 72 14Q64 36 40 30',fill:'none',stroke:INK,'stroke-width':15,'stroke-linecap':'round'});add(S.can,'path',{d:'M34 -20Q84 -30 72 14Q64 36 40 30',fill:'none',stroke:'#4b98dc','stroke-width':6,'stroke-linecap':'round'});S.can.addEventListener('pointerdown',e=>{e.stopPropagation();S.onTap&&S.onTap()});
},
tap:a=>S.mode==='busy'&&a.who==='turnip',
async story(my){
    const gp=join(0,true);gp.look=[-.8,.3];gp.x=gp.cx=450;gp.mood='happy';await wait(500);check(my);await say('s1');
    S.can.setAttribute('visibility','visible');S.canPos=[292,262];S.canTilt=0;gp.pose='call';await say('s2');gp.pose=null;const a1=say('ask-water');a1.catch(()=>{});
    point(300,262);await until(3,i=>{S.canTilt=1;later(620,()=>S.canTilt=0);[0,.12,.24].forEach(w=>tone(900,.1,500,.05,'sine',w));for(let k=0;k<14;k++)later(k*36,()=>S.parts.push({x:196+rnd(-14,14),y:262,vx:rnd(-20,10),vy:rnd(40,120),r:rnd(4,7),e:add(S.fx,'circle',{fill:'#8fd6ff',stroke:'#4bb4e6','stroke-width':2}),life:.75,age:0}));later(430,()=>{S.grow=[.4,.7,1][i];tone(300+i*130,.35,620+i*180,.1,'triangle');S.turnip.play('wiggle')})},'ask-water');
    S.can.setAttribute('visibility','hidden');S.turnip.mood='calm';gp.mood='wow';await say('s3');gp.mood='happy';await say('s4');gp.x=SPOT[0];await wait(400);
    for(let n=1;n<=6;n++){
      if(n>1){const caller=S.team[n-2],a=LINEUP[n-1];S.team.forEach(q=>{q.hold=false;q.lean=0});caller.pose='call';caller.look=[.9,0];await say('c'+(n-1));caller.pose=null;caller.look=null;await calm();let b;if(a==='girl'&&!CAST.me)b=await chooseMe(()=>join(2));else{b=join(n-1);b.g.dataset.guest=1;b.y+=6;b.cx=S.to.x+400/S.to.z+60;b.x=S.to.x+400/S.to.z-58;b.pose='cheer';b.mood='happy';SFX.plop();await wait(700);check(my);point(b.x,GY-40);await until(1,()=>{SFX.shine();b.play('hop')},'c'+(n-1))}b.pose=null;b.x=SPOT[n-1];b.y=GY+16;while(Math.abs(b.x-b.cx)>4){await wait(60);check(my)}delete b.g.dataset.guest;b.play('hop');await word(a,true);await calm();if(a==='mouse')await say('m1')}
      S.mode='busy';S.team.forEach(q=>{q.hold=true;q.mood='calm'});S.turnip.mood='calm';await wait(250);check(my);say('go'+n).catch(()=>{});/* 场上有几个人，就几个人喊 */
      point(TX+34,232,1);await until(3,i=>{S.pull=1;S.rise=n===6?[14,30,52][i]:[8,15,20][i];S.turnip.mood='wow';S.team.forEach(q=>q.mood='wow');tone(190+i*40+n*14,.3,300+i*60+n*14,.13,'triangle');burst(TX+rnd(-60,60),GY,4,['#a9713f','#7c4d28'],200)},'go'+n);check(my);
      if(n<6){S.rise=0;S.team.forEach(q=>{q.lean=0;q.mood='sad'});S.turnip.mood='happy';tone(320,.4,140,.13,'triangle');S.team.forEach(q=>q.hold=false);await say(n===1?'no1':'no');S.team.forEach(q=>q.mood='calm')}
    }
    await spotlight(my);
    S.out={t:0};S.top.append(S.turnip.g);S.turnip.mood='happy';tone(150,.18,900,.3,'triangle');SFX.splash();burst(TX,GY,34,['#a9713f','#7c4d28','#c98f5a'],520);S.team.forEach((q,i)=>{q.hold=false;q.lean=0;later(90+i*90,()=>{q.fall=true;tone(240-i*16,.14,110,.14,'triangle')})});
    await wait(900);check(my);const o=say('out');await wait(500);S.team.forEach((q,i)=>later(i*110,()=>{q.fall=false;q.mood='happy';q.pose='cheer';q.play('hop')}));await o;S.team.forEach(q=>q.x+=62);S.to={z:800/980,x:475};confetti();SFX.party();S.team.forEach(q=>q.dance=true);await wait(1500);check(my);await say('end')
},
frame(t,dt){
    S.pull*=1-dt*2.6;const k=S.turnip;k.s+=(S.grow*.94-k.s)*Math.min(1,dt*6);S.up=(S.up||0)+((S.rise||0)+S.pull*16-(S.up||0))*Math.min(1,dt*9);k.tilt=S.team.some(q=>q.hold)?1:0;S.team.forEach((q,i)=>{if(q.hold)q.lean=5+S.pull*(13+i)});
    if(S.out){S.out.t+=dt;const a=Math.min(1,S.out.t/.95);k.y=GY-52-Math.sin(a*Math.PI)*210+(a>=1?-96:-a*96);k.lean=a<1?a*360-0:360;k.rot=k.lean;if(a>=1&&!S.out.done){S.out.done=true;tone(120,.25,60,.3,'triangle');burst(TX,GY,12,['#a9713f'],180)}}else{k.y=GY-S.up+(S.grow<1?4:0)}
    if(S.canPos){S.tiltNow=(S.tiltNow||0)+((S.canTilt||0)*-34-(S.tiltNow||0))*Math.min(1,dt*9);set(S.can,{transform:`translate(${S.canPos[0]} ${f(S.canPos[1]+Math.sin(t*2)*5)}) rotate(${f(S.tiltNow)})`})}
}
});
}
