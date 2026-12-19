// 自动走一本故事并截图，不用开窗口。用法：
//   node ios/tools/try-story.js <书的编号> <截图放哪> [--lang en] [--speed 4] [--idle] [--paint] [--every 4] [--sound]
// 默认 4 倍快放、没有配音、自动点；--idle 完全不碰；--paint 途中随机涂色；--sound 原速带配音，检查叠音。
const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url');
const {chromium}=require(process.env.PLAYWRIGHT||'E:/small-business/resets/node_modules/playwright-core');
const a=process.argv.slice(2),opt=(n,d)=>{const i=a.indexOf('--'+n);return i<0?d:a[i+1]&&!a[i+1].startsWith('--')?a[i+1]:true};
const [id,out]=a,sound=opt('sound',false),speed=sound?1:+opt('speed',4),lang=opt('lang','zh'),every=+opt('every',4),idle=opt('idle',false),paint=opt('paint',false);
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required','--mute-audio']}),page=await browser.newPage({viewport:{width:1024,height:768}}),errors=[];
  page.on('pageerror',e=>errors.push(String(e.stack||e)));page.on('console',m=>m.type()==='error'&&!/ERR_FILE_NOT_FOUND/.test(m.text())&&errors.push(m.text()));
  const url=pathToFileURL(path.join(__dirname,'..','..','原型','听故事','index.html')).href;
  await page.goto(url+`?lang=${lang}`);await page.waitForTimeout(600);await page.screenshot({path:path.join(out,'00-shelf.png')});
  await page.goto(url+`?book=${id}&lang=${lang}&speed=${speed}`);
  if(errors.length||!await page.evaluate(id=>BOOKS.some(b=>b.id===id),id)){console.log('打不开',errors.join('\n')||'没有这本书，index.html 里放进去了吗');process.exit(1)}
  await page.evaluate(([idle,paint,sound])=>{
    wake();window.LOG={plays:[],overlap:0,paints:0};
    const P=AudioBufferSourceNode.prototype,st=P.start,sp=P.stop;P.start=function(...a){const n=performance.now(),d=this.buffer.duration*1000;LOG.plays.forEach(p=>{if(p.end>n+60)LOG.overlap++});const r={end:n+d};this.__r=r;LOG.plays.push(r);return st.apply(this,a)};P.stop=function(...a){if(this.__r)this.__r.end=Math.min(this.__r.end,performance.now());try{return sp.apply(this,a)}catch(e){}};
    const ev=(e,t,x,y)=>e&&e.dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,clientX:x,clientY:y,pointerId:1}));let k=0;
    if(!idle)setInterval(()=>{k++;if(paint&&k%24===0&&S.mode!=='free'){const b=document.querySelectorAll('#swatches button')[Math.floor(Math.random()*14)],q=b.getBoundingClientRect();ev(b,'pointerdown',q.x+9,q.y+9);ev(b,'pointerup',q.x+9,q.y+9);const p=$('paper').getBoundingClientRect();for(let i=0;i<4;i++){const x=p.x+p.width*Math.random(),y=p.y+p.height*Math.random();ev(document.elementFromPoint(x,y),'pointerdown',x,y);ev(document.body,'pointerup',x,y)}LOG.paints++}
      if(pot.on)return;if(S.onPick&&k%5===0)return S.onPick(S.kids[2]);if(S.onTap)S.onTap()},600/SPEED)},[idle,paint,sound]);
  const began=Date.now(),limit=(sound?400:idle?600:300)*1000/speed;let n=0,done=false;
  while(Date.now()-began<limit){await page.waitForTimeout(every*1000/speed);const s=await page.evaluate(()=>({end:$('desk').dataset.dock==='end',text:$('text').textContent,mode:S.mode}));n++;await page.screenshot({path:path.join(out,String(n).padStart(2,'0')+'.png')});console.log(n,s.text);if(errors.length)break;if(s.end){done=true;await page.waitForTimeout(700);await page.screenshot({path:path.join(out,'end.png')});break}}
  console.log(JSON.stringify({讲完了:done,折合秒数:Math.round((Date.now()-began)/1000*speed),报错:errors,...await page.evaluate(()=>({播了几段:LOG.plays.length,叠音:LOG.overlap,涂了几次:LOG.paints}))},null,1));
  await browser.close();process.exit(done&&!errors.length?0:1)})();
