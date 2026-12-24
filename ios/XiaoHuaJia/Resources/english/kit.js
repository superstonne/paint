/* ================= 基本工具 ================= */
const $=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg',TAU=Math.PI*2,ASKED=new URLSearchParams(location.search),SPEED=+ASKED.get('speed')||1;/* 检查时可以快放：?speed=4，快放没有配音 */
const add=(parent,tag,a={})=>{const e=document.createElementNS(NS,tag);for(const k in a)e.setAttribute(k,a[k]);parent&&parent.append(e);return e};
const set=(e,a)=>{for(const k in a)e.setAttribute(k,a[k])},f=n=>(+n).toFixed(1),rnd=(a,b)=>a+Math.random()*(b-a),mix=a=>[...a].sort(()=>Math.random()-.5);
/* 在小画家里打开时，存档、返回和静音都由 App 管；在浏览器里打开就存在本地 */
const APP=window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.english,MUTE=window.MUTE||{};
let CAST={paint:{},words:{}};try{CAST={...CAST,...JSON.parse((APP?window.SAVED:localStorage.getItem('english'))||'{}')}}catch(e){}
const save=()=>{if(APP){APP.postMessage({save:JSON.stringify({words:CAST.words,said:CAST.said,party:CAST.party,moves:CAST.moves,plays:CAST.plays,last:CAST.last,now:window.NOW?NOW():[],note:window.NOTE?NOTE():''})});return}try{localStorage.setItem('english',JSON.stringify(CAST))}catch(e){}};

/* ================= 声音 ================= */
let audio;const wake=()=>{try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();audio.resume()}catch(e){}};
function tone(a,len=.14,b=a,vol=.1,type='sine',wait=0){if(!audio||MUTE.sound)return;const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+wait;o.type=type;o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(b,t+len);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0007,t+len);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+len+.03)}
/* 对和不对的声音差得远一点：对是往上的一串铃，不对是低低的两下 */
const SFX={yes:()=>[784,1047,1319,1568].forEach((n,i)=>tone(n,.32,n,.13,'triangle',i*.085)),nope:()=>{tone(300,.2,250,.16,'triangle');tone(225,.3,180,.16,'triangle',.2)},roar:()=>{tone(150,.9,60,.22,'sawtooth');tone(95,.9,48,.2,'square')},munch:()=>[0,.11].forEach(w=>tone(230,.08,120,.16,'square',w)),plop:()=>tone(rnd(300,520),.13,rnd(900,1300)),giggle:()=>[0,.1,.2,.3].forEach((w,i)=>tone(i%2?620:500,.12,i%2?480:700,.08,'triangle',w)),page:()=>{tone(900,.22,240,.05,'triangle')},
  splash:()=>{tone(520,.5,90,.14,'triangle');[.1,.2,.32,.45].forEach(w=>tone(rnd(400,700),.14,rnd(1000,1500),.06,'sine',w))},knock:()=>{tone(190,.12,120,.25,'triangle');tone(380,.06,240,.12,'square')},
  snap:()=>[0,.16,.32].forEach(w=>{tone(1300,.05,700,.08,'square',w)}),sob:()=>tone(520,.5,330,.07,'triangle'),shine:()=>[784,988,1175,1568,1976].forEach((n,i)=>tone(n,.5,n,.07,'sine',i*.09)),
  party:()=>[523,659,784,1047,784,1047,1319].forEach((n,i)=>tone(n,.28,n,.09,'triangle',i*.15)),night:()=>[659,587,523,440,392].forEach((n,i)=>tone(n,1.1,n,.06,'sine',i*.34))};

/* ================= 说话：全是提前配好的。alive 变了，说明已经离开这一步 ================= */
const PACK=window.VOICE||{},meter={on:false,v:0,node:null};let alive=0,turnNo=0;
const wait=ms=>new Promise(r=>setTimeout(r,ms/SPEED)),check=my=>{if(my!==alive)throw'stop'};
const later=(ms,fn)=>{const my=alive;setTimeout(()=>my===alive&&fn(),ms/SPEED)};
async function voice(key,text,lang,who,onlen){
  hush();const turn=turnNo;/* 一次只有一个声音 */
  if(MUTE.speech||SPEED>1)return false;
  const had=window.VOICE||PACK,id=key.slice(3);
  /* 还没配音的句子：先用系统的声音念原话，比借一句意思不一样的录音好，也比干张嘴好 */
  if(!had[key]&&(APP?window.NATIVE>=2:window.speechSynthesis)){/* 旧版 App 不会念，还是借一句录音 */await talk(text,lang,lang==='zh'?'narr':LINES[id]?.[0]);return true}
  const b64=had[key]||lang==='en'&&had['en:'+LINES[id]?.[3]];
  if(b64&&audio){const raw=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),buf=await audio.decodeAudioData(raw.buffer);if(turn!==turnNo)return true;const src=audio.createBufferSource(),an=audio.createAnalyser();an.fftSize=512;src.buffer=buf;src.connect(an).connect(audio.destination);meter.node=an;meter.on=true;onlen(buf.duration*1000);await new Promise(r=>{src.onended=r;src.start();const late=()=>setTimeout(()=>resting?late():r(),buf.duration*1000+1500);late();voice.stop=()=>{try{src.stop()}catch(e){}r()}});meter.on=false;return true}
  return false}
/* 系统的声音：App 里叫 iPad 念（和录好的声音走同一条路，静音键一样管用），浏览器里用网页自带的。每个角色音高不同，和配音时一样 */
const PITCH={narr:1,fish:1.3,car:.9,cat:1.15,flower:1.22},talked={};let talkNo=0;
window.talked=n=>talked[n]&&talked[n]();
function talk(text,lang,who){
  text=text.replace(/[“”]/g,'');const no=++talkNo,pitch=PITCH[who]||1,lg=lang==='zh'?'zh-CN':'en-US';
  return new Promise(r=>{let over=false;const end=()=>{if(over)return;over=true;delete talked[no];r()};
    const late=()=>setTimeout(()=>resting?late():end(),2500+text.length*150);late();/* 万一一直不回话，也不卡住 */
    voice.stop=()=>{APP?APP.postMessage({hushTalk:true}):window.speechSynthesis?.cancel();end()};
    if(APP){talked[no]=end;APP.postMessage({talk:text,lang:lg,pitch,no});return}
    const S=window.speechSynthesis,u=new SpeechSynthesisUtterance(text);u.lang=lg;const v=S.getVoices().find(v=>v.lang.replace('_','-')===lg);if(v)u.voice=v;u.rate=.85;u.pitch=pitch;u.onend=u.onerror=end;S.cancel();S.speak(u)})}
let resting=false;
/* 休息提醒弹出来、切到后台时停住，回来接着玩 */
window.nap=on=>{resting=on;if(audio)on?audio.suspend():audio.resume();if(!APP&&window.speechSynthesis)on?speechSynthesis.pause():speechSynthesis.resume()};/* App 里系统的声音由 App 停 */
document.addEventListener('visibilitychange',()=>nap(document.hidden));addEventListener('pointerdown',()=>{if(audio&&!resting&&audio.state!=='running')audio.resume()},true);
function hush(){turnNo++;voice.stop&&voice.stop();meter.on=false}
let talking=0;
async function say(id){
  const my=alive,text=LINES[id][2],P=$('text');talking++;P.innerHTML='';
  const bits=text.match(/\S+\s*/g).map(c=>{const b=document.createElement('b');b.textContent=c;P.append(b);return b});let timers=[];
  const light=ms=>{timers.forEach(clearTimeout);timers=bits.map((b,i)=>setTimeout(()=>b.classList.add('on'),i/bits.length*ms*.96/SPEED))},est=bits.length*420+300;light(est);
  try{const spoke=await voice('en:'+id,text,'en','narr',light);if(!spoke)await wait(est);if(my===alive){timers.forEach(clearTimeout);bits.forEach(b=>b.classList.add('on'))}check(my);await wait(350);check(my)}finally{talking--}}

/* ================= 涂色：只有浏览器里试玩时用，App 里用的是她在小画家画好的 ================= */
const pot={on:false,color:null},colorOf=(who,k)=>(CAST.paint[who]||{})[k]||'#ffffff';let dragFrom=false,pressing=false,lastBlock=null;
function palette(){const W=$('swatches');W.innerHTML='';HUES.forEach((h,i)=>{const b=document.createElement('button'),q=document.createElement('i');b.ariaLabel=h.en;b.dataset.c=h.hex;q.style.background=h.hex;if(h.hex==='#ffffff')q.style.setProperty('--line','#c7c7cc');b.append(q);b.onpointerdown=e=>{e.preventDefault();wake();take(h.hex,i);dragFrom=true};W.append(b)})}
function take(c,i){pot.on=true;pot.color=c;document.body.classList.add('painting');document.body.style.setProperty('--pot',c==='#ffffff'?'#c7c7cc':c);tone(400+i*45,.09,undefined,.12);$('swatches').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.c===c));if(!talking)voice('en:c-'+HUES[i].id,HUES[i].en,'en','narr',()=>{})}
function putDown(){pot.on=false;pot.color=null;document.body.classList.remove('painting');$('swatches').querySelectorAll('button').forEach(b=>b.classList.remove('on'))}
/* 手指点不准，就找旁边最近的一块 */
function blockAt(x,y){const u=$('paper').clientWidth/768;let sky=null;/* 点在天上、旁边又有东西，就算点那个东西 */for(const q of[0,13,26])for(let i=0;i<(q?8:1);i++){const e=document.elementFromPoint(x+q*u*Math.cos(i*TAU/8),y+q*u*Math.sin(i*TAU/8)),k=e&&e.closest&&e.closest('#paper [data-k]');if(k&&!k.closest('[data-guest]')){if(k.dataset.k!=='sky')return k;sky=sky||k;if(q>13)return sky}}return sky}
function paintAt(x,y,moving){
  const e=blockAt(x,y);if(!e)return;const owner=e.closest('[data-who]'),who=owner.dataset.who,k=e.dataset.k;if(moving&&lastBlock===who+k)return;lastBlock=who+k;
  if(colorOf(who,k)===pot.color){tone(300,.06,undefined,.08);return}
  (CAST.paint[who]=CAST.paint[who]||{})[k]=pot.color;save();$('paper').querySelectorAll(`[data-who="${who}"]`).forEach(g=>g.querySelectorAll(`[data-k="${k}"]`).forEach(q=>{if(q.closest('[data-who]')===g)q.setAttribute('fill',pot.color)}));tone(520,.16,900,.16);
  const svg=e.ownerSVGElement,m=svg.getScreenCTM().inverse(),c=add(svg,'circle',{cx:f(x*m.a+m.e),cy:f(y*m.d+m.f),r:8,fill:'none',stroke:pot.color==='#ffffff'?'#c7c7cc':pot.color,'stroke-width':9});c.style.pointerEvents='none';const a0=performance.now(),grow=()=>{const q=(performance.now()-a0)/420;if(q>=1)return c.remove();set(c,{r:f(8+q*62),opacity:f(1-q),'stroke-width':f(9*(1-q)+1)});requestAnimationFrame(grow)};grow()}
{const P=$('paper');P.addEventListener('pointerdown',e=>{pressing=true;lastBlock=null;if(pot.on){e.stopPropagation();e.preventDefault();paintAt(e.clientX,e.clientY)}},true);P.addEventListener('pointermove',e=>{if(pot.on&&pressing)paintAt(e.clientX,e.clientY,true)});
  addEventListener('pointerup',e=>{if(dragFrom&&pot.on){const b=P.getBoundingClientRect();if(e.clientX>b.left&&e.clientX<b.right&&e.clientY>b.top&&e.clientY<b.bottom){lastBlock=null;paintAt(e.clientX,e.clientY)}}pressing=dragFrom=false});addEventListener('pointercancel',()=>{pressing=dragFrom=false})}
document.addEventListener('contextmenu',e=>e.preventDefault());

/* ================= 小手：指着现在要点的地方 ================= */
{const v=$('finger');add(v,'circle',{r:40,fill:'#fff',opacity:.6});add(v,'path',{d:'M-12 44C-30 34 -44 12 -36 4C-30 -2 -22 4 -16 12V-34C-16 -46 2 -46 2 -34V-4C4 -14 20 -12 20 0C24 -8 36 -4 36 6V22C36 38 26 46 18 50Z',fill:'#fff',stroke:'#1c1c1e','stroke-width':5,'stroke-linejoin':'round'})}
let aim=null;/* 一个返回元素的函数；带 to 的，小手从它滑到 to，教她拖 */
function finger(t){const v=$('finger'),e=aim&&aim(t);if(!e){v.style.display='none';return}const a=$('app').getBoundingClientRect(),b=e.getBoundingClientRect(),w=v.clientWidth||100;const to=aim.to&&aim.to();if(to){const q=t*.55%1,m=Math.max(0,Math.min(1,(q-.2)/.5)),go=m*m*(3-2*m),cx=b.left+b.width/2,cy=b.top+b.height/2;v.style.display='block';v.style.opacity=q>.9?(1-q)*10:1;v.style.transform=`translate(${cx+(to.left+to.width/2-cx)*go-a.left-w*.42}px,${cy+(to.top+to.height/2-cy)*go-a.top-w*.1}px)`;return}v.style.opacity=1;v.style.display='block';v.style.transform=`translate(${b.left-a.left+b.width*(e.closest('#tools')?.88:.5)/* 别挡住按钮上的画 */-w*.42}px,${b.top-a.top+b.height*(b.height>w*.9?.7:.56)-w*.1-Math.abs(Math.sin(t*5))*w*.12}px)`}
const dock=k=>$('desk').dataset.dock=k,desk=name=>{$('title').textContent=name;palette()};
function frame(ms){if(meter.on&&meter.node){const d=new Uint8Array(256);meter.node.getByteTimeDomainData(d);let m=0;for(const x of d)m+=((x-128)/128)**2;meter.v=Math.max(.01,Math.min(1,Math.sqrt(m/256)*5))}finger(ms/1000*SPEED);requestAnimationFrame(frame)}
