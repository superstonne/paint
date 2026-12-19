// 小画家的内容服务和后台。
//   /<SYNC_KEY>/…   iPad 来取内容，只能读
//   /admin          后台：登录以后上下架、排序、发布、退回
// public 里是 ios/tools/upload.js 传上来的原样内容；后台的每次发布只存一份“怎么摆”，取的时候再合起来。
import page from './admin.html';

const enc=new TextEncoder(),hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''),now=()=>Math.floor(Date.now()/1000);
const sha=async d=>hex(await crypto.subtle.digest('SHA-256',typeof d==='string'?enc.encode(d):d));
// 先算摘要再比，长短和内容都看不出来
const same=async(a,b)=>{if(!a||!b)return false;const [x,y]=await Promise.all([sha(a),sha(b)]);let d=0;for(let i=0;i<x.length;i++)d|=x.charCodeAt(i)^y.charCodeAt(i);return d===0};
const sign=async(env,text)=>{const k=await crypto.subtle.importKey('raw',enc.encode('session:'+env.ADMIN_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign']);return hex(await crypto.subtle.sign('HMAC',k,enc.encode(text)))};
const SAFE={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const json=(data,status=200,more={})=>new Response(JSON.stringify(data),{status,headers:{...SAFE,'Content-Type':'application/json; charset=utf-8',...more}});
const none=()=>new Response('没有这个文件',{status:404,headers:{...SAFE,'Content-Type':'text/plain; charset=utf-8'}});
const asset=(env,origin,path)=>env.ASSETS.fetch(new Request(new URL(path,origin)));
const base=async(env,origin,path)=>{const r=await asset(env,origin,path);if(r.status!==200)throw new Error('缺少 '+path);return r.json()};

// ---------- 怎么摆 ----------
// hidden 下架的画纸和分类，pinned 置顶的画纸，review 新传上来的先不上架，known 发布的人当时看到的编号（画纸和故事会重名，分开记）。up 不给后台用：发布时手上是哪次上传
const EMPTY={hidden:[],pinned:[],storiesOff:[],storyOrder:[],categoryOrder:[],review:false,known:null};
const all3=(env,origin)=>Promise.all(['/content.json','/stories.json','/catalog.json'].map(p=>base(env,origin,p)));
const newest=env=>env.DB.prepare("SELECT id, at, config, json_extract(config,'$.up') AS up FROM releases ORDER BY id DESC LIMIT 1").first();
async function latest(env,origin){
  // 定时发布到点了就正式算一次；两句一起成功或一起失败，同时来几个也只算一次。约好以后可能又上传过，版本号要比那次也大
  const t=now();if(await env.DB.prepare('SELECT 1 FROM plans WHERE at<=?').bind(t).first()){const [c,s,list]=await all3(env,origin),at=next(c,s,list,await newest(env));
    await env.DB.batch([env.DB.prepare("INSERT INTO releases(at,note,config) SELECT MAX(at,?2),note,json_set(config,'$.up',?3) FROM plans WHERE at<=?1").bind(t,at,list.at||0),env.DB.prepare('DELETE FROM plans WHERE at<=?').bind(t)])}
  return newest(env)}
// 打开了“先不上架”时，发布以后才传上来的都当作下架，等家长点头
function settle(release,pages,list){
  const c={...EMPTY,...(release?JSON.parse(release.config):{})},ids=list.stories.map(s=>s.id),news=(all,seen)=>{const s=new Set(seen);return all.filter(id=>id!=='blank'&&!s.has(id))};
  const p=c.known?news(pages.map(p=>p.id),c.known.pages):[],s=c.known?news(ids,c.known.stories):[],off=c.storiesOff;
  if(c.review){c.hidden=[...new Set([...c.hidden,...p])];c.storiesOff=[...new Set([...off,...s])]}
  // 书架不能空着：留一本，先挑不是家长亲手下架的
  if(ids.length&&ids.every(id=>c.storiesOff.includes(id))){const all=sorted(list.stories,c.storyOrder).map(x=>x.id),keep=all.find(id=>!off.includes(id))||all[0];c.storiesOff=c.storiesOff.filter(id=>id!==keep)}
  return{config:c,fresh:{pages:p,stories:s}}}
// 按给的顺序排，没提到的（新传上来的）跟在后面，默认上架
const sorted=(list,order)=>{const at=new Map(order.map((id,i)=>[id,i]));return list.map((x,i)=>[at.has(x.id)?at.get(x.id):1e6+i,x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1])};
// 版本号只能变大，iPad 才会来取。own 是导出的时间，up 是上传的时间，谁最后动过就以谁为准
// 上传的时间在传之前就记下了，传到一半时有人发布，它会比发布早；所以发布以后换过内容就再加一
const version=(own,up,release)=>Math.max(own,up||0,release?release.at+(release.up!=null&&release.up!==(up||0)?1:0):0);
const next=(c,s,list,release)=>Math.max(version(c.version,list.at,release),version(s.version,list.at,release))+1;
async function content(env,origin,release){
  const [data,list]=await Promise.all([base(env,origin,'/content.json'),base(env,origin,'/catalog.json')]),c=settle(release,data.pages,list).config;
  return JSON.stringify({...data,version:version(data.version,list.at,release),hidden:c.hidden,pages:sorted(data.pages,['blank',...c.pinned]),categories:sorted(data.categories,['all','mine',...c.categoryOrder.filter(id=>id!=='all'&&id!=='mine')])})}
async function shelf(env,origin,release){
  const list=await base(env,origin,'/catalog.json'),c=settle(release,[],list).config;
  const on=sorted(list.stories,c.storyOrder).map(s=>s.id).filter(id=>!c.storiesOff.includes(id));return`window.SHELF=${JSON.stringify(on)};\n`}
async function stories(env,origin,release){
  const [data,list,text]=await Promise.all([base(env,origin,'/stories.json'),base(env,origin,'/catalog.json'),shelf(env,origin,release)]);
  const files=await Promise.all(data.files.map(async f=>f.name==='shelf.js'?{name:f.name,size:enc.encode(text).length,sha256:await sha(text)}:f));
  return JSON.stringify({version:version(data.version,list.at,release),files})}
async function file(env,origin,path){
  // 只有这三个要查数据库；数据库出问题时，别的照样能取
  const release=['/content.json','/stories.json','/stories/shelf.js'].includes(path)?await latest(env,origin):null;
  if(path==='/content.json')return new Response(await content(env,origin,release));
  if(path==='/stories.json')return new Response(await stories(env,origin,release));
  if(path==='/stories/shelf.js')return new Response(await shelf(env,origin,release),{headers:{'Content-Type':'text/javascript; charset=utf-8'}});
  if(path==='/catalog.json')return none();
  return asset(env,origin,path)}

// ---------- 后台 ----------
const LIFE=7*86400;
async function signedIn(request,env){const [until,mark]=(/(?:^|; )s=([^;]+)/.exec(request.headers.get('Cookie')||'')||[,''])[1].split('.');return!!env.ADMIN_KEY&&+until>now()&&await same(mark,await sign(env,until))}
async function login(request,env){
  // 同一个来源十分钟里错十次，就先不让试；按来源分开算，外人锁不住家长。来源只存摘要
  const ip=request.headers.get('CF-Connecting-IP')||'',who='wrong:'+(await sha('ip:'+env.ADMIN_KEY+(ip.includes(':')?ip.split(':').slice(0,4).join(':'):ip))).slice(0,16);
  const turn=await env.DB.prepare("INSERT INTO marks(name,at,count) VALUES(?1,?2,1) ON CONFLICT(name) DO UPDATE SET count=CASE WHEN ?2-at<600 THEN count+1 ELSE 1 END, at=CASE WHEN ?2-at<600 THEN at ELSE ?2 END WHERE ?2-at>=600 OR count<10 RETURNING count").bind(who,now()).first();
  if(!turn)return json({error:'错太多次了，过十分钟再试'},429);
  const {password}=await request.json().catch(()=>null)||{};
  if(!env.ADMIN_KEY||typeof password!=='string'||!await same(password.trim(),env.ADMIN_KEY))return json({error:'密码不对'},403);
  await env.DB.prepare("DELETE FROM marks WHERE name=?1 OR (name LIKE 'wrong:%' AND at<?2)").bind(who,now()-600).run();
  const until=String(now()+LIFE);return json({ok:true},200,{'Set-Cookie':`s=${until}.${await sign(env,until)}; Path=/admin; Max-Age=${LIFE}; HttpOnly; Secure; SameSite=Strict`})}

// 只收认识的编号，别的一律不存
function tidy(c,known){
  const pick=(list,ok)=>{if(!Array.isArray(list))throw new Error('内容不对');return[...new Set(list.filter(id=>typeof id==='string'&&ok.has(id)))]};
  const pages=new Set([...known.pages,...known.categories].filter(id=>!['blank','all','mine'].includes(id)));
  // 打开后台以后才传上来的，家长没见过，不算点过头；没说见过哪些就当都见过
  const seen=k=>c.known&&Array.isArray(c.known[k])?pick(c.known[k],new Set(known[k])):[...known[k]];
  const out={hidden:pick(c.hidden,pages),pinned:pick(c.pinned||[],new Set(known.pages.filter(id=>id!=='blank'))),review:c.review===true,known:{pages:seen('pages'),stories:seen('stories')},storiesOff:pick(c.storiesOff,known.stories),storyOrder:pick(c.storyOrder,known.stories),categoryOrder:pick(c.categoryOrder,known.categories)};
  if(known.stories.size&&![...known.stories].some(id=>!out.storiesOff.includes(id)&&(!out.review||out.known.stories.includes(id))))throw new Error('至少留一本故事');return out}

async function admin(request,env,url){
  const path=url.pathname.slice('/admin'.length),post=request.method==='POST';
  if(post&&request.headers.get('Origin')!==url.origin)return json({error:'来源不对'},403);
  if(path===''||path==='/')return new Response(page,{headers:{...SAFE,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}});
  if(post&&path==='/api/login')return login(request,env);
  if(!await signedIn(request,env))return json({error:'请先登录'},401);
  if(post&&path==='/api/logout')return json({ok:true},200,{'Set-Cookie':'s=; Path=/admin; Max-Age=0; HttpOnly; Secure; SameSite=Strict'});
  if(!post&&path==='/api/state'){
    const last=await latest(env,url.origin),[[c,,list],rows,plan,seen]=await Promise.all([all3(env,url.origin),env.DB.prepare('SELECT id, at, note, config FROM releases ORDER BY id DESC LIMIT 50').all(),env.DB.prepare('SELECT at, note, config FROM plans').first(),env.DB.prepare('SELECT at, app, expires, had_pages, had_stories, got_pages, got_stories, release, done FROM visits ORDER BY id DESC LIMIT 200').all()]);
    // 给后台看的都按现在的内容算好：和 App 取到的一样，退回旧版时没点过头的也不会跟着上架
    const shown=r=>({...settle(r,c.pages,list).config,known:{pages:c.pages.map(p=>p.id),stories:list.stories.map(s=>s.id)}});
    return json({categories:c.categories.filter(x=>!['all','mine'].includes(x.id)).map(({id,name,color})=>({id,name,color})),pages:c.pages.filter(p=>p.id!=='blank').map(({id,name,cat,regions,lines,ink})=>({id,name,cat,regions,lines,ink})),stories:list.stories,uploaded:list.at,live:shown(last),fresh:settle(last,c.pages,list).fresh,plan:plan&&{...plan,config:shown(plan)},releases:rows.results.map(r=>({...r,config:shown(r)})),visits:seen.results})}
  if(post&&path==='/api/release'){
    const body=await request.json().catch(()=>null);if(!body||!body.config)return json({error:'内容不对'},400);
    const [c,s,list]=await all3(env,url.origin);let config;
    try{config=tidy(body.config,{pages:c.pages.map(p=>p.id),categories:new Set(c.categories.map(x=>x.id)),stories:new Set(list.stories.map(s=>s.id))})}catch(e){return json({error:e.message},400)}
    // 有人在别处先发布过，就不盖掉
    const last=await latest(env,url.origin),note=String(body.note||'').slice(0,60),waiting=()=>env.DB.prepare('SELECT 1 FROM plans').first(),busy=()=>json({error:'有一次定时发布还没到时间，先取消它'},409),stale=()=>json({error:'别处刚发布过新的，请刷新再改'},409);
    if(await waiting())return busy();if((last?last.id:0)!==body.from)return stale();
    // 存的时候再核对一次，免得两边同时按
    const at=Math.max(now(),next(c,s,list,last)),free='WHERE COALESCE((SELECT MAX(id) FROM releases),0)=?4 AND NOT EXISTS(SELECT 1 FROM plans)';let put;
    if(body.when!=null){const when=Math.floor(Number(body.when));if(!(when>at&&when<now()+90*86400))return json({error:'时间要在现在以后、90 天以内'},400);
      put=env.DB.prepare('INSERT INTO plans(id,at,note,config) SELECT 1,?1,?2,?3 '+free).bind(when,note,JSON.stringify(config),body.from)}
    else put=env.DB.prepare('INSERT INTO releases(at,note,config) SELECT ?1,?2,?3 '+free).bind(at,note,JSON.stringify({...config,up:list.at||0}),body.from);
    return(await put.run()).meta.changes?json({ok:true}):await waiting()?busy():stale()}
  if(post&&path==='/api/unplan'){const gone=await env.DB.prepare('DELETE FROM plans').run();return gone.meta.changes?json({ok:true}):json({error:'没有在等的定时发布，可能已经生效了'},409)}
  if(!post&&path.startsWith('/files/')){const r=await file(env,url.origin,path.slice('/files'.length));return r.status===200?wrap(r,{'X-Frame-Options':'SAMEORIGIN'}):none()}
  return none()}

// ---------- 同步记录 ----------
async function visit(request,env,origin){
  const num=n=>{const v=Number(request.headers.get(n));return Number.isSafeInteger(v)&&v>0?v:0},app=(request.headers.get('X-App')||'').replace(/[^0-9.]/g,'').slice(0,12);if(!app)return;/* 不是 App 来的不记 */
  const release=await latest(env,origin),[c,s,list]=await all3(env,origin);
  const row=await env.DB.prepare('INSERT INTO visits(at,app,had_pages,had_stories,got_pages,got_stories,release,expires) VALUES(?,?,?,?,?,?,?,?) RETURNING id').bind(now(),app,num('X-Content'),num('X-Stories'),version(c.version,list.at,release),version(s.version,list.at,release),release?release.id:0,num('X-Expires')).first();
  await env.DB.prepare('DELETE FROM visits WHERE id<=?').bind(row.id-200).run()}
const done=env=>env.DB.prepare('UPDATE visits SET done=?1 WHERE id=(SELECT MAX(id) FROM visits) AND done IS NULL AND at>?1-1800').bind(now()).run().catch(e=>console.error(e));

const wrap=(r,more={})=>{const out=new Response(r.body,r);for(const[k,v]of Object.entries({...SAFE,...more}))out.headers.set(k,v);return out};

export default{
  async fetch(request,env,ctx){
    const url=new URL(request.url),[,key,...rest]=url.pathname.split('/');
    try{
      if(key==='admin'&&['GET','POST'].includes(request.method))return await admin(request,env,url);
      if(request.method!=='GET'||!await same(key,env.SYNC_KEY))return none();
      const path='/'+rest.join('/');if(path==='/done'){await done(env);return json({ok:true})}
      const r=await file(env,url.origin,path);if(r.status!==200)return none();
      // 只记版本号和时间，不记是谁、在哪儿
      if(path==='/content.json')ctx.waitUntil(visit(request,env,url.origin).catch(e=>console.error(e)));
      return wrap(r)
    }catch(e){console.error(e);return json({error:'服务出错了'},500)}}
};
