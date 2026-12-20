// 云端内容服务的自动测试，只在本机跑，不碰线上、不读密钥。
// 用法：node cloud/test.js [名字里的几个字]   端口被占就设 PORT；加 --keep 留下临时目录
const fs=require('fs'),os=require('os'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict'),{spawn,spawnSync}=require('child_process');
const PORT=+process.env.PORT||18805,HOST=`http://localhost:${PORT}`,KEY='testkey123',PASS='testadmin',tool=process.env.WRANGLER||'E:/small-business/ai-rap-video/node_modules/wrangler/bin/wrangler.js';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xhj-test-')),wait=ms=>new Promise(r=>setTimeout(r,ms)),sha=t=>crypto.createHash('sha256').update(t).digest('hex');
const put=(n,d)=>{const p=path.join(dir,n);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,typeof d==='string'?d:JSON.stringify(d))};

// ---------- 最小的一份内容 ----------
const T0=1800000000; // 测试里的“现在”，时钟由测试拨
const page=(id,cat='dino')=>({id,name:id,cat,regions:['M0 0'],lines:'',ink:''}),CATS=['all','mine','dino','space'].map(id=>({id,name:id,color:'#ffffff',sticker:'s'}));
// 英语包：清单故意带缩进，原样给出来一个字节都不能差
const lesson={'index.html':'<script>1</script>','play.js':'1;','play-voice.js':'"你好";'},guide=(version,files=lesson)=>JSON.stringify({version,files:Object.entries(files).map(([name,d])=>({name,size:Buffer.byteLength(d),sha256:sha(d)}))},null,1)+'\n';
const pack=({pages=['blank','a','b','moon'],at=T0-1000,own=at-10,english=T0-5000,play=''}={})=>{const files={...lesson,'play.js':lesson['play.js']+play};return{
  '/content.json':{version:own,categories:CATS,pages:pages.map(id=>page(id)),stickers:[{id:'s'}]},
  '/catalog.json':{at},'/english.json':guide(english,files),...Object.fromEntries(Object.entries(files).map(([n,d])=>['/english/'+n,d]))}};

// 套在 worker.js 外面：能拨时钟、换内容、弄坏数据库、在存之前插一脚。worker.js 本身一个字不改
const entry=`import worker from './worker.js';
let clock=null,files={},down='',sneak=null;const real=Date.now.bind(Date);Date.now=()=>clock===null?real():clock*1000;
const bad=()=>Promise.reject(new Error('测试里弄坏的')),broken={bind(){return this},first:bad,run:bad,all:bad};
const stmt=(DB,q,s)=>({raw:s,bind:(...a)=>stmt(DB,q,s.bind(...a)),first:()=>s.first(),all:()=>s.all(),
  run:async()=>{if(sneak&&q.startsWith(sneak.before)){const x=sneak.sql;sneak=null;await DB.prepare(x).run()}return s.run()}});
export default{async fetch(request,env,ctx){const url=new URL(request.url);
  if(url.pathname==='/__test'){const b=await request.json();if('clock'in b)clock=b.clock;if('files'in b)files=b.files;if('down'in b)down=b.down;if('sneak'in b)sneak=b.sneak;
    const out=[];for(const q of b.sql||[])out.push((await env.DB.prepare(q).all()).results);return Response.json(out)}
  const DB=down==='没绑定'?undefined:down?{prepare:()=>broken,batch:bad}:{prepare:q=>stmt(env.DB,q,env.DB.prepare(q)),batch:l=>env.DB.batch(l.map(s=>s.raw))};
  const ASSETS={fetch:r=>{const p=new URL(r.url).pathname;const f=files[p];return p in files?Promise.resolve(f===null?new Response('',{status:404}):typeof f==='string'?new Response(f):Response.json(f)):env.ASSETS.fetch(r)}};
  return worker.fetch(request,{...env,DB,ASSETS},ctx)}};`;
const hook=async b=>{const r=await fetch(HOST+'/__test',{method:'POST',body:JSON.stringify(b)});if(!r.ok)throw new Error('测试钩子出错：'+(await r.text()).slice(0,300));return r.json()};
const sql=async(...q)=>(await hook({sql:q})).at(-1),schema=()=>fs.readFileSync(path.join(__dirname,'schema.sql'),'utf8').replace(/^--.*$/gm,'').split(';').map(s=>s.trim()).filter(Boolean);
let now,up,cookie='';
const clock=async t=>{now=t;await hook({clock:t})},later=s=>clock(now+s);
const upload=async(o={})=>{up={pages:up.pages,english:up.english,play:up.play,at:now,...o};await hook({files:pack(up)})};
const reset=async()=>{up={pages:['blank','a','b','moon'],english:T0-5000,play:'',at:T0-1000};now=T0;
  await hook({clock:T0,down:'',sneak:null,files:pack(up),sql:['releases','plans','visits','marks','sqlite_sequence'].map(t=>'DELETE FROM '+t)})};

// ---------- App 和后台各怎么说话 ----------
const get=(p,headers={})=>fetch(`${HOST}/${KEY}${p}`,{headers});
const text=async p=>{const r=await get(p);assert.equal(r.status,200,p);return r.text()},read=async p=>JSON.parse(await text(p));
// 照 App 的取法：版本大才换，英语包核对不过就整份不要
class App{
  constructor(){this.c=null;this.e=null;this.files={}}
  async sync(between){
    const c=await read('/content.json'),pages=c.version>(this.c?.version||0);
    assert.equal(c.pages[0].id,'blank','空白画纸要在第一个');assert.equal(new Set(c.pages.map(p=>p.id)).size,c.pages.length);assert(['all','mine'].every(id=>c.categories.some(x=>x.id===id)));
    if(pages)this.c=c;
    const m=await read('/english.json'),english=m.version>(this.e?.version||0);if(between)await between();
    if(english){const got={};
      for(const f of m.files){
        if(this.e?.files.some(o=>o.name===f.name&&o.sha256===f.sha256)){got[f.name]=this.files[f.name];continue}
        const t=await text('/english/'+f.name);if(Buffer.byteLength(t)!==f.size||sha(t)!==f.sha256)throw new Error('英语没有传完整');got[f.name]=t}
      this.e=m;this.files=got}
    return{pages,english}}
  get shown(){const h=new Set(this.c.hidden);return this.c.pages.filter(p=>!h.has(p.id)&&!h.has(p.cat)&&p.id!=='blank').map(p=>p.id)}
  // 取过以后，手上的必须和云端现在的一模一样
  async fresh(){await this.sync();assert.deepEqual(this.c,await read('/content.json'),'画纸没更新到');assert.deepEqual(this.e,await read('/english.json'),'英语没更新到');return this}}
const api=async(p,body,headers={})=>{const post=body!==undefined,r=await fetch(HOST+'/admin/api/'+p,{method:post?'POST':'GET',headers:{Cookie:cookie,...(post?{Origin:HOST}:{}),...headers},body:post?JSON.stringify(body):undefined});return{status:r.status,...await r.json()}};
const EMPTY={hidden:[],categoryOrder:[]},NONE={pages:false,english:false},PAGES={pages:true,english:false};
const ok=r=>(assert.equal(r.status,200,r.error),r),no=(r,status,why)=>{assert.equal(r.status,status,r.error);if(why)assert.match(r.error,why);return r};
const release=async(config={},more={})=>{const s=await api('state');return ok(await api('release',{config:{...EMPTY,...config},from:s.releases[0]?.id||0,...more}))};
// 像后台那样：在现在这版上改几处再发布
const change=async f=>{const s=await api('state'),c=structuredClone(s.live);f(c);return ok(await api('release',{config:c,from:s.releases[0]?.id||0}))};
const back=async i=>{const s=await api('state');return ok(await api('release',{config:s.releases[i].config,from:s.releases[0].id}))};
const until=async(f,why)=>{for(let i=0;i<60;i++){const v=await f();if(v)return v;await wait(50)}throw new Error(why)};
const visits=n=>until(async()=>{const v=(await api('state')).visits;return v.length>=n&&v},'没记上同步记录');
const agree=async app=>{
  await app.fresh();const s=await api('state');assert.deepEqual([...s.live.hidden].sort(),[...app.c.hidden].sort(),'后台显示的下架和 App 取到的不一样');
  assert.equal(s.english,app.e.version,'后台显示的英语和 App 取到的不一样');return s};

const tests={
  '没发布过：全部上架，原样':async()=>{
    const a=await new App().fresh();assert.equal(a.c.version,T0-1000);assert.deepEqual(a.shown,['a','b','moon']);assert.equal(a.e.version,T0-5000);assert.deepEqual(await a.sync(),NONE);await agree(a);
    const s=await api('state');assert(!JSON.stringify([s.live,s.fresh,Object.keys(s)]).includes('stor'),'后台不该再有故事')},

  '没有密钥、没登录、来源不对都进不来':async()=>{
    for(const p of['/content.json','/english.json','/english/index.html','/wrong/content.json',`/${KEY}/catalog.json`,'/stories.json',`/${KEY}/stories/shelf.js`])assert.equal((await fetch(HOST+p)).status,404);
    assert.deepEqual(await(await fetch(`${HOST}/${KEY}/stories.json`)).json(),{version:0,files:[]},'旧版 App 还要能更新画纸');
    for(const p of['api/state','files/english/index.html'])assert.equal((await fetch(HOST+'/admin/'+p)).status,401);for(const p of['release','unplan'])no(await api(p,{config:EMPTY,from:0},{Origin:'http://evil.test'}),403)},

  '线上的旧表、旧记录：重复建表不丢数据，照常能用、能退回':async()=>{
    await sql('DROP TABLE releases','DROP TABLE plans','DROP TABLE visits','DROP TABLE marks',"CREATE TABLE releases(id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '', config TEXT NOT NULL)",
      'CREATE TABLE marks(name TEXT PRIMARY KEY, at INTEGER NOT NULL, count INTEGER NOT NULL)',"INSERT INTO marks VALUES('app',5,9)",
      `INSERT INTO releases(at,note,config) VALUES(${T0-500},'旧的','{"hidden":["a"],"storiesOff":["pigs"],"storyOrder":["race"],"categoryOrder":["space"]}')`);
    const before=await sql('SELECT * FROM releases');await sql(...schema());await sql(...schema());assert.deepEqual(await sql('SELECT * FROM releases'),before);
    const a=await new App().fresh();assert.equal(a.c.version,T0-500);assert.deepEqual(a.shown,['b','moon']);assert.deepEqual(a.c.categories.map(c=>c.id),['all','mine','space','dino']);
    const s=await agree(a);assert.deepEqual([s.live.pinned,s.live.review,s.fresh],[[],false,{pages:[]}]);
    await upload({pages:['blank','a','b','moon','new']});await a.fresh();assert(a.shown.includes('new'),'旧记录没有 review，新的照样上架');
    await change(c=>{c.hidden=[]});await a.fresh();assert(a.shown.includes('a'));await later(5);await back(1);await agree(a);assert.deepEqual(a.shown,['b','moon','new'])},

  '还有故事时的发布记录：照常生效、照常退回，见过的画纸照旧认得':async()=>{
    // 和线上一样的写法：带故事的几项，known 里画纸和故事分开记
    const old=more=>JSON.stringify({hidden:['a'],pinned:['moon'],review:true,known:{pages:['blank','a','b','moon'],stories:['turnip','moon']},storiesOff:['turnip'],storyOrder:['moon','turnip'],categoryOrder:['space'],up:T0-1000,...more});
    await sql(`INSERT INTO releases(at,note,config) VALUES(${T0-500},'旧的','${old()}')`,`INSERT INTO plans VALUES(1,${T0+100},'旧的定时','${old({hidden:['b']})}')`);
    const a=await new App().fresh();let s=await agree(a);assert.equal(a.c.version,T0-500);assert.deepEqual(a.shown,['moon','b']);assert.deepEqual(a.c.categories.map(c=>c.id),['all','mine','space','dino']);
    assert.deepEqual(s.live,{hidden:['a'],pinned:['moon'],categoryOrder:['space'],review:true,known:{pages:up.pages}});assert.deepEqual(s.fresh,{pages:[]});assert.deepEqual(s.plan.config.hidden,['b']);
    await later(50);await upload({pages:[...up.pages,'turnip','c']});s=await agree(a);assert.deepEqual(s.fresh,{pages:['turnip','c']},'和旧故事同名的新画纸也算新的');assert.deepEqual(a.shown,['moon','b']);
    await clock(T0+100);assert.deepEqual(await a.sync(),PAGES);s=await agree(a);assert.deepEqual(a.shown,['moon','a']);assert.deepEqual([s.releases.length,s.releases[0].note],[2,'旧的定时']);
    await later(5);await back(1);s=await agree(a);assert.deepEqual(a.shown,['moon','b'],'退回旧的，没点过头的不跟着上架');
    // 后台还开着旧的网页：带着故事的几项来发布也收，多的不存
    await later(5);ok(await api('release',{config:JSON.parse(old({known:{pages:['blank','a','b','moon','c'],stories:['turnip']}})),from:3}));assert.deepEqual((await agree(a)).fresh,{pages:['turnip']});
    assert.deepEqual(Object.keys(JSON.parse((await sql('SELECT config FROM releases ORDER BY id DESC'))[0].config)).sort(),['categoryOrder','hidden','known','pinned','review','up'])},

  '英语：清单和文件原样能取，发布、退回、定时、重新上传都不改它的版本':async()=>{
    const a=await new App().fresh();await hook({files:{}});// 直接取 public 里的
    for(const [p,d] of[['/english.json',guide(T0-5000)],...Object.entries(lesson).map(([n,d])=>['/english/'+n,d])])for(const at of[`/${KEY}`,'/admin/files']){
      const r=await fetch(HOST+at+p,{headers:{Cookie:cookie}});assert.equal(r.status,200,p);assert.equal(Buffer.compare(Buffer.from(await r.arrayBuffer()),Buffer.from(d)),0,at+p+' 变样了');
      assert.equal(r.headers.get('Content-Security-Policy'),null,'网页里有内联脚本，不能拦');assert.match(r.headers.get('Content-Type'),p.endsWith('.html')?/^text\/html/:p.endsWith('.js')?/javascript/:/json/)}
    for(const p of['Play.js','play.css','play','.js','a/play.js','play_1.js','english.json','%70lay.js'])assert.equal((await get('/english/'+p)).status,404,p);
    await hook({files:pack(up)});const same=async why=>{assert.deepEqual(await a.sync(),PAGES,why);assert.equal(await text('/english.json'),guide(T0-5000),why);await agree(a);await later(60)};
    await release({hidden:['a']});await same('发布');await release();await same('再发布');await back(1);await same('退回');await release({},{when:now+50});await later(60);await same('定时');await upload({pages:['blank','a']});await same('只换了画纸');
    await upload({english:now,play:'2;'});assert.deepEqual(await a.sync(),{pages:true,english:true});await agree(a);assert.equal(a.files['play.js'],'1;2;');
    // 还没传过英语：后台说没有，画纸照常
    await hook({files:{...pack(up),'/english.json':null}});assert.equal((await api('state')).english,0);assert.equal((await get('/english.json')).status,404);await get('/content.json',{'X-App':'1'});assert.equal((await visits(1))[0].got_english,0)},

  '发布、退回、重新上传，版本都变大；没变就不变大':async()=>{
    const a=await new App().fresh();
    const step=async(name,f)=>{const v=a.c.version;await f();assert.deepEqual(await a.sync(),PAGES,name+' 以后没更新');assert(a.c.version>v);await a.fresh();await later(700);assert.deepEqual(await a.sync(),NONE,name+' 以后没变化又变大了')};
    await step('发布',()=>release({hidden:['a']}));await step('上传',()=>upload({pages:['blank','a','b','moon','c']}));await step('接着发布',()=>release({hidden:['b']}));
    await step('退回',()=>back(1));assert.deepEqual(a.shown,['b','moon','c']);
    await step('电脑时钟快十分钟时上传',()=>upload({at:now+600}));await step('接着发布',()=>release({hidden:['moon']}));
    await step('导出时间比什么都新',()=>upload({at:now+650,own:now+900}));await step('接着发布',()=>release());
    for(let i=0;i<3;i++){await release({hidden:['a','b'].slice(i%2)});assert.deepEqual(await a.sync(),PAGES,'同一秒连着发布');await a.fresh()}},

  '传到一半有人发布：传完以后版本也要变大':async()=>{
    await release();const a=new App(),begin=now+10;await later(40);await release({hidden:['a']});await a.fresh(); // 上传在 begin 就开始了，现在还没传完
    await later(20);await upload({at:begin,pages:['blank','a','b','moon','c']});assert.deepEqual(await a.sync(),PAGES,'没更新到');await agree(a);assert(a.shown.includes('c'));
    await release({hidden:['b']});await agree(a);assert.deepEqual(a.shown,['a','moon','c'])},

  '置顶：空白画纸仍在第一个，删掉和下架的不碍事':async()=>{
    const a=new App(),ids=()=>a.c.pages.map(p=>p.id);await release({pinned:['moon','b','blank','没有的','b',7]});await a.fresh();assert.deepEqual(ids(),['blank','moon','b','a']);assert.deepEqual((await api('state')).live.pinned,['moon','b']);
    await later(9);await release({pinned:['moon','b'],hidden:['moon']});await agree(a);assert.deepEqual(a.shown,['b','a']);assert.equal(ids()[0],'blank');
    await later(9);await upload({pages:['blank','a','c','moon']});await agree(a);assert.deepEqual(ids(),['blank','moon','a','c']);
    await later(9);await upload({pages:['a','moon','blank']});await a.fresh();assert.deepEqual(ids(),['blank','moon','a'])},

  '先不上架：新画纸等点头':async()=>{
    const a=new App();await release({review:true});await agree(a);await later(60);await upload({pages:['blank','a','b','moon','race','c']});
    let s=await agree(a);assert.deepEqual(a.shown,['a','b','moon']);assert.deepEqual(s.fresh,{pages:['race','c']});assert.deepEqual(s.live.hidden,['race','c']);
    await later(60);await change(c=>{c.hidden=c.hidden.filter(x=>x!=='c')});s=await agree(a);assert.deepEqual(a.shown,['a','b','moon','c'],'只点头了一张');assert.deepEqual(s.fresh,{pages:[]});
    await later(60);await upload({pages:[...up.pages,'d']});await agree(a);assert(!a.shown.includes('d'),'点过头以后再来的还要等');
    await later(60);await change(c=>{c.review=false});await agree(a);assert.deepEqual(a.shown,['a','b','moon','c'],'只关开关，已经下架的不会自己上架');
    await later(60);await release({review:false});await agree(a);assert.deepEqual(a.shown,['a','b','moon','race','c','d']);
    await later(60);await upload({pages:[...up.pages,'e']});s=await agree(a);assert(a.shown.includes('e'),'关掉以后新的直接上架');assert.deepEqual(s.fresh,{pages:['e']})},

  '先不上架：后台开着没刷新时又上传，发布也不会放过没见过的':async()=>{
    await release({review:true});const a=await new App().fresh(),old=await api('state');await later(60);await upload({pages:[...up.pages,'c']});await a.fresh();
    await later(5);ok(await api('release',{config:{...old.live,hidden:['a']},from:old.releases[0].id}));const s=await agree(a);assert.deepEqual(a.shown,['b','moon']);assert.deepEqual(s.fresh,{pages:['c']})},

  '先不上架：退回旧版，没点过头的不会跟着上架':async()=>{
    await release({review:true});const a=new App();await later(60);await upload({pages:[...up.pages,'c']});await change(c=>{c.hidden.push('a')});await later(5);
    await back(1);await agree(a);assert.deepEqual(a.shown,['a','b','moon'])},

  '乱写的内容：该拒的拒，不认识的不存':async()=>{
    for(const config of[null,'x',7,[],{},{hidden:'x'},{...EMPTY,hidden:null},{...EMPTY,pinned:'a'},{...EMPTY,categoryOrder:undefined},{...EMPTY,categoryOrder:{}}])no(await api('release',{config,from:0}),400);
    for(const from of[undefined,null,'0',1])no(await api('release',{config:EMPTY,from}),409);
    for(const when of['',0,'x',true,-1,T0,T0-5,T0+91*86400,(T0+60)*1000])no(await api('release',{config:EMPTY,from:0,when}),400,/90 天/);
    ok(await api('release',{config:{hidden:['a','a','blank','all','mine','dino',3,null,{},'__proto__'],pinned:null,storiesOff:'x',storyOrder:7,categoryOrder:['space','space','all','zz'],review:'yes',known:'x',up:99,more:1},from:0,note:'长'.repeat(99)}));
    const [r]=await sql('SELECT * FROM releases');assert.equal(r.note.length,60);
    assert.deepEqual(JSON.parse(r.config),{hidden:['a','dino'],pinned:[],review:false,known:{pages:up.pages},categoryOrder:['space','all'],up:up.at});
    const a=await new App().fresh();assert.deepEqual(a.c.categories.map(x=>x.id),['all','mine','space','dino']);assert.deepEqual(a.shown,[])},

  '定时：到点前不变，到点那一下生效，后台一致':async()=>{
    const a=await new App().fresh();await release({hidden:['a']},{when:T0+100,note:'国庆'});let s=await agree(a);assert.deepEqual(a.shown,['a','b','moon']);assert.deepEqual([s.plan.at,s.plan.note,s.plan.config.hidden,s.releases.length],[T0+100,'国庆',['a'],0]);
    await clock(T0+99);assert.deepEqual(await a.sync(),NONE);await clock(T0+100);assert.deepEqual(await a.sync(),PAGES);s=await agree(a);assert.equal(a.c.version,T0+100);assert.deepEqual(a.shown,['b','moon']);
    assert.deepEqual([s.plan,s.releases.length,s.releases[0].at,s.releases[0].note],[null,1,T0+100,'国庆']);await later(900);assert.deepEqual(await a.sync(),NONE)},

  '定时：几个请求同时来，只算一次，都取到同一版':async()=>{
    await release();await release({hidden:['a']},{when:T0+100});await clock(T0+101);
    const all=await Promise.all(Array.from({length:24},(_,i)=>[()=>read('/content.json'),()=>read('/english.json'),()=>text('/english/play.js'),()=>api('state')][i%4]()));
    assert.equal((await sql('SELECT * FROM releases')).length,2);assert.equal((await sql('SELECT * FROM plans')).length,0);
    for(let i=0;i<24;i+=4){assert.deepEqual(all[i].hidden,['a']);assert.equal(all[i].version,T0+100);assert.equal(all[i+1].files.find(f=>f.name==='play.js').sha256,sha(all[i+2]));assert.equal(all[i+3].releases.length,2)}},

  '定时：到点前后又上传过，过很久才来取':async()=>{
    // 每次上传写成 [几秒时传好, 上传的时间]
    for(const [name,ups,come] of[['到点前上传',[[50,50]],101],['电脑时钟快，上传的时间比到点还晚',[[90,130]],101],['到点以后、没人来取时上传',[[150,150]],160],['前后都上传',[[50,50],[90,120],[150,150],[300,300]],9000],['到点那一秒上传',[[100,100]],100]]){
      await reset();await release();const a=await new App().fresh();await release({hidden:['a']},{when:T0+100});
      for(const [i,[t,at]] of ups.entries()){await clock(T0+t);await upload({at:T0+at,pages:[...up.pages,'n'+i]});if(t<100)await a.fresh()}
      await clock(T0+come);assert.deepEqual(await a.sync(),PAGES,name+'：没更新到');const s=await agree(a);assert(!a.shown.includes('a')&&a.shown.includes('n0'),name);assert.equal(s.releases.length,2);
      await later(30);await upload({pages:[...up.pages,'z']});await agree(a);assert(a.shown.includes('z'),name)}},

  '定时：上传传到一半时到点':async()=>{
    await release({hidden:['a']},{when:T0+100});const a=await new App().fresh();await clock(T0+110);await a.fresh();assert(!a.shown.includes('a'));
    await clock(T0+120);await upload({at:T0+95,pages:[...up.pages,'c']});await agree(a);assert(a.shown.includes('c'))},

  '定时加先不上架：约好以后才来的也要等':async()=>{
    await release({review:true,hidden:['a']},{when:T0+100});await clock(T0+50);await upload({pages:[...up.pages,'c']});const a=new App(),s=await agree(a);assert(a.shown.includes('c'),'还没生效，照旧直接上架');
    assert(s.plan.config.hidden.includes('c'),'后台要看得出到时候不上架');await clock(T0+100);await agree(a);assert.deepEqual(a.shown,['b','moon'])},

  '英语：取清单和取文件之间正好换了一版，这次作废、下次就好':async()=>{
    const a=await new App().fresh();await later(5);await upload({english:now,play:'2;'});await assert.rejects(a.sync(()=>upload({english:now+5,play:'3;'})),/没有传完整/);await agree(a);assert.equal(a.files['play.js'],'1;3;')},

  '定时在等：发布、退回、再定时都不行；取消以后可以':async()=>{
    await release();await later(5);await release({hidden:['a']},{when:T0+100});const one={config:EMPTY,from:1};
    no(await api('release',one),409,/先取消/);no(await api('release',{config:(await api('state')).releases[0].config,from:1,note:'退回'}),409,/先取消/);no(await api('release',{...one,when:T0+200}),409,/先取消/);assert.equal((await api('state')).plan.at,T0+100);
    ok(await api('unplan',{}));no(await api('unplan',{}),409,/已经生效/);await clock(T0+200);const a=await new App().fresh();assert.deepEqual(a.shown,['a','b','moon'],'取消了就不能生效');
    ok(await api('release',{config:{...EMPTY,hidden:['b']},from:1}));await agree(a);assert.deepEqual(a.shown,['a','moon']);
    await release({hidden:['a']},{when:T0+300});await clock(T0+301);no(await api('release',{config:EMPTY,from:2}),409,/刷新/);no(await api('unplan',{}),409,/已经生效/);await release();await agree(a);assert.equal((await api('state')).releases.length,4)},

  '同时按：发布、定时只成一个':async()=>{
    const go=more=>api('release',{config:EMPTY,from:0,...more}),won=r=>assert.deepEqual([r.filter(x=>x.status===200).length,r.filter(x=>x.status===409).length],[1,r.length-1]);
    won(await Promise.all(Array.from({length:8},()=>go())));assert.equal((await sql('SELECT * FROM releases')).length,1);await reset();won(await Promise.all(Array.from({length:8},(_,i)=>go({when:T0+100+i}))));
    for(let i=0;i<5;i++){await reset();won(await Promise.all([go(),go({when:T0+100}),go(),go({when:T0+90})]));assert.equal((await sql('SELECT id FROM releases UNION ALL SELECT id FROM plans')).length,1)}
    // 核对完、存之前正好有人插进来
    await reset();await hook({sneak:{before:'INSERT INTO releases',sql:`INSERT INTO plans VALUES(1,${T0+50},'','{}')`}});no(await go(),409,/先取消/);assert.equal((await sql('SELECT * FROM releases')).length,0);
    await reset();await hook({sneak:{before:'INSERT INTO plans',sql:`INSERT INTO releases(at,note,config) VALUES(${T0},'','${JSON.stringify(EMPTY)}')`}});no(await go({when:T0+100}),409,/刷新/);assert.equal((await sql('SELECT * FROM plans')).length,0)},

  '同步记录：版本、到期、取完，没报版本的不记，只留 200 条':async()=>{
    await release({hidden:['a']});const c=await read('/content.json');await wait(100);assert.equal((await api('state')).visits.length,0);
    await get('/content.json',{'X-App':'1.2','X-Content':'5','X-English':'6','X-Stories':'4','X-Expires':String(T0+600000)});let [v]=await visits(1);assert.deepEqual(v,{at:T0,app:'1.2',expires:T0+600000,had_pages:5,had_english:6,got_pages:c.version,got_english:T0-5000,release:1,done:null});
    await later(3);await get('/done');assert.equal((await visits(1))[0].done,T0+3);await later(3);await get('/done');assert.equal((await visits(1))[0].done,T0+3);
    await get('/content.json',{'X-App':'<b>1.3','X-Content':'1e99','X-English':'-4','X-Expires':'abc'});[v]=await visits(2);assert.deepEqual([v.app,v.had_pages,v.had_english,v.expires],['1.3',0,0,0]);
    await get('/content.json',{'X-App':'1.1','X-Content':'5','X-Stories':'7'});[v]=await visits(3);assert.deepEqual([v.app,v.had_english,v.got_english],['1.1',7,T0-5000],'旧版 App 报的是 X-Stories');
    assert.deepEqual((await sql('SELECT had_stories, got_stories FROM visits ORDER BY id'))[2],{had_stories:7,got_stories:T0-5000});
    await sql("WITH RECURSIVE n(i) AS(SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<300) INSERT INTO visits(at,app,had_pages,had_stories,got_pages,got_stories,release) SELECT i,'1',0,0,0,0,0 FROM n");
    await get('/content.json',{'X-App':'9'});await until(async()=>(await sql('SELECT COUNT(*) n FROM visits'))[0].n===200,'没有只留 200 条');assert.equal((await api('state')).visits[0].app,'9');
    // 到点后第一个来的就是 App，记下的也要是新的那版
    await release({},{when:T0+500});await clock(T0+500);await get('/content.json',{'X-App':'10'});v=await until(async()=>(await api('state')).visits.find(x=>x.app==='10'),'没记上');assert.deepEqual([v.release,v.got_pages],[2,T0+500])},

  '数据库坏了：别的文件照样能取，好了就恢复':async()=>{
    await release({hidden:['a']});const a=await new App().fresh();
    for(const down of['坏了','没绑定']){await hook({down});for(const f of['/english.json','/english/index.html','/english/play.js','/voices.json','/raster-pages.json'])assert.equal((await get(f)).status,200,f);
      assert.equal((await get('/content.json')).status,500);assert.equal((await fetch(HOST+'/admin')).status,200)}
    await hook({down:''});assert.deepEqual(await a.sync(),NONE)},

  '随机乱按 250 步：App 每次取过都和云端、后台一致':async()=>{
    let seed=+process.env.SEED||7,sending=null,n=0;const rnd=k=>(seed=(seed*48271)%2147483647)%k,some=l=>l.filter(()=>rnd(3)===0),a=await new App().fresh(),log=[],seen={};
    try{for(let i=0;i<250;i++){
      await later(rnd(4)?3+rnd(60):700+rnd(5000));const k=rnd(10);let what='等着';
      if(k<2){
        if(sending){await upload(sending);sending=null;what='传完'}
        else{n++;sending={at:now,pages:['blank',...some(['a','b','moon','race','c','d','e']),'n'+n],...(rnd(2)?{english:now,play:n+';'}:{})};what='开始传'}}
      else if(k<6){
        const s=await api('state'),c=structuredClone(rnd(4)||!s.releases.length?s.live:s.releases[rnd(s.releases.length)].config);
        c.hidden=some([...s.pages.map(p=>p.id),'space']);c.pinned=some(s.pages.map(p=>p.id));c.review=rnd(2)===0;
        const when=k===5?now+60+rnd(300):undefined,r=await api('release',{config:c,from:s.releases[0]?.id||0,when});
        assert.equal(r.status,s.plan?409:200);what=(when?'定时 ':'发布 ')+r.status}
      else if(k===6){const s=await api('state'),r=await api('unplan',{});assert.equal(r.status,s.plan?200:409);what='取消定时 '+r.status}
      log.push(what);seen[what]=(seen[what]||0)+1;
      if(rnd(3)){const v=[a.c.version,a.e.version];await agree(a);assert(a.c.version>=v[0]&&a.e.version>=v[1]);assert.deepEqual(await a.sync(),NONE)}}
    }catch(e){e.message+=`\n最近几步：${log.slice(-8).join('，')}`;throw e}
    for(const x of['传完','发布 200','定时 200','取消定时 200'])assert(seen[x]>0,'没怎么试到：'+x)},

  '真的改 public 里的文件，也认得出是重新上传':async()=>{
    await release({hidden:['a']});await hook({files:{}});const a=await new App().fresh(),p=pack({at:T0+5,pages:['blank','a','b','c']});for(const n in p)put('public'+n,p[n]);
    for(let i=0;i<60;i++){await wait(250);await hook({clock:T0+5,files:{}}).catch(()=>{});const c=await read('/content.json').catch(()=>null);if(c&&c.version>a.c.version)break}
    await agree(a);assert.deepEqual(a.shown,['b','c'])}
};

// ---------- 起服务、跑、关掉 ----------
const envs={...process.env,CI:'1',WRANGLER_SEND_METRICS:'false'};let server;
const kill=p=>{if(!p||p.exitCode!==null)return;process.platform==='win32'?spawnSync('taskkill',['/pid',String(p.pid),'/T','/F'],{stdio:'ignore'}):p.kill('SIGKILL')};
// wrangler 做完事常常不肯退出，看到做完了就关掉它
const tables=()=>new Promise((yes,nope)=>{
  const p=spawn(process.execPath,[tool,'d1','execute','t','--local','--file','schema.sql'],{cwd:dir,env:envs});let said='',over=false;
  const end=e=>{if(over)return;over=true;clearTimeout(late);kill(p);e?nope(new Error(e+'\n'+said)):yes()},late=setTimeout(()=>end('建表等了 25 秒还没好'),25000);
  for(const s of[p.stdout,p.stderr])s.on('data',d=>{said+=d;if(/executed successfully/.test(said))end();else if(/\[ERROR\]/.test(said))end('建表出错')});p.on('exit',c=>end(c?'建表出错':''))});
const stop=()=>{kill(server);server=null;if(process.argv.includes('--keep'))return console.log('留着：',dir);
  for(let i=0;i<15;i++)try{fs.rmSync(dir,{recursive:true,force:true});break}catch(e){Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,200)}};
process.on('SIGINT',()=>{stop();process.exit(1)});
(async()=>{
  const began=Date.now();if(await fetch(HOST).then(()=>true,()=>false))throw new Error(`端口 ${PORT} 有人在用，设 PORT 换一个`);
  const p=pack();for(const n in p)put('public'+n,p[n]);put('public/voices.json','{}');put('public/raster-pages.json','[]');
  for(const n of['worker.js','admin.html','schema.sql'])fs.copyFileSync(path.join(__dirname,n),path.join(dir,n));put('entry.js',entry);
  put('wrangler.jsonc',{name:'t',main:'entry.js',compatibility_date:'2026-06-01',assets:{directory:'public',binding:'ASSETS',run_worker_first:true,html_handling:'none',not_found_handling:'none'},d1_databases:[{binding:'DB',database_name:'t',database_id:'00000000-0000-0000-0000-000000000001'}],vars:{SYNC_KEY:KEY,ADMIN_KEY:PASS}});
  await tables();let said='';server=spawn(process.execPath,[tool,'dev','--port',String(PORT)],{cwd:dir,env:envs});for(const s of[server.stdout,server.stderr])s.on('data',d=>said+=d);
  for(let i=0;;i++){if(await hook({}).then(()=>true,()=>false))break;if(i>80||server.exitCode!==null)throw new Error('本机服务没起来\n'+said);await wait(250)}
  await hook({clock:T0});const login=await fetch(HOST+'/admin/api/login',{method:'POST',headers:{Origin:HOST},body:JSON.stringify({password:PASS})});assert.equal(login.status,200);cookie=login.headers.get('set-cookie').split(';')[0];
  const only=process.argv.slice(2).find(x=>!x.startsWith('--'));let bad=0;
  for(const [name,f] of Object.entries(tests)){if(only&&!name.includes(only))continue;
    try{await reset();await f();console.log('✓',name)}catch(e){bad++;console.log('✗',name,'\n   ',String(e.stack||e).split('\n').slice(0,14).join('\n    '))}}
  console.log(bad?`${bad} 项没过`:'全部通过',`用了 ${Math.round((Date.now()-began)/1000)} 秒`);stop();process.exit(bad?1:0)
})().catch(e=>{console.error(e);stop();process.exit(1)});
