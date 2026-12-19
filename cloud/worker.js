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
const EMPTY={hidden:[],storiesOff:[],storyOrder:[],categoryOrder:[]};
const latest=env=>env.DB.prepare('SELECT id, at, config FROM releases ORDER BY id DESC LIMIT 1').first();
// 按给的顺序排，没提到的（新传上来的）跟在后面，默认上架
const sorted=(list,order)=>{const at=new Map(order.map((id,i)=>[id,i]));return list.map((x,i)=>[at.has(x.id)?at.get(x.id):1e6+i,x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1])};
// 版本号只能变大，iPad 才会来取。own 是导出的时间，up 是上传的时间，谁最后动过就以谁为准
const version=(own,up,release)=>Math.max(own,up||0,release?release.at:0);
async function content(env,origin,release){
  const [data,list]=await Promise.all([base(env,origin,'/content.json'),base(env,origin,'/catalog.json')]),c=release?JSON.parse(release.config):EMPTY;
  return JSON.stringify({...data,version:version(data.version,list.at,release),hidden:c.hidden,categories:sorted(data.categories,['all','mine',...c.categoryOrder.filter(id=>id!=='all'&&id!=='mine')])})}
async function shelf(env,origin,release){
  const c=release?JSON.parse(release.config):EMPTY,list=await base(env,origin,'/catalog.json');
  const all=sorted(list.stories,c.storyOrder).map(s=>s.id),on=all.filter(id=>!c.storiesOff.includes(id));return`window.SHELF=${JSON.stringify(on.length?on:all)};\n`}/* 书架不能空着 */
async function stories(env,origin,release){
  const [data,list,text]=await Promise.all([base(env,origin,'/stories.json'),base(env,origin,'/catalog.json'),shelf(env,origin,release)]);
  const files=await Promise.all(data.files.map(async f=>f.name==='shelf.js'?{name:f.name,size:enc.encode(text).length,sha256:await sha(text)}:f));
  return JSON.stringify({version:version(data.version,list.at,release),files})}
async function file(env,origin,path){
  // 只有这三个要查数据库；数据库出问题时，别的照样能取
  const release=['/content.json','/stories.json','/stories/shelf.js'].includes(path)?await latest(env):null;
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
  const out={hidden:pick(c.hidden,pages),storiesOff:pick(c.storiesOff,known.stories),storyOrder:pick(c.storyOrder,known.stories),categoryOrder:pick(c.categoryOrder,known.categories)};
  if(out.storiesOff.length>=known.stories.size)throw new Error('至少留一本故事');return out}

async function admin(request,env,url){
  const path=url.pathname.slice('/admin'.length),post=request.method==='POST';
  if(post&&request.headers.get('Origin')!==url.origin)return json({error:'来源不对'},403);
  if(path===''||path==='/')return new Response(page,{headers:{...SAFE,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}});
  if(post&&path==='/api/login')return login(request,env);
  if(!await signedIn(request,env))return json({error:'请先登录'},401);
  if(post&&path==='/api/logout')return json({ok:true},200,{'Set-Cookie':'s=; Path=/admin; Max-Age=0; HttpOnly; Secure; SameSite=Strict'});
  const data=async()=>{const [c,list]=await Promise.all([base(env,url.origin,'/content.json'),base(env,url.origin,'/catalog.json')]);return{c,list}};
  if(!post&&path==='/api/state'){
    const [{c,list},rows,seen]=await Promise.all([data(),env.DB.prepare('SELECT id, at, note, config FROM releases ORDER BY id DESC LIMIT 50').all(),env.DB.prepare("SELECT at, count FROM marks WHERE name='app'").first()]);
    return json({categories:c.categories.filter(x=>!['all','mine'].includes(x.id)).map(({id,name,color})=>({id,name,color})),pages:c.pages.filter(p=>p.id!=='blank').map(({id,name,cat,regions,lines,ink})=>({id,name,cat,regions,lines,ink})),stories:list.stories,uploaded:list.at,releases:rows.results.map(r=>({...r,config:JSON.parse(r.config)})),seen})}
  if(post&&path==='/api/release'){
    const body=await request.json().catch(()=>null);if(!body||!body.config)return json({error:'内容不对'},400);
    const {c,list}=await data();let config;
    try{config=tidy(body.config,{pages:c.pages.map(p=>p.id),categories:new Set(c.categories.map(x=>x.id)),stories:new Set(list.stories.map(s=>s.id))})}catch(e){return json({error:e.message},400)}
    // 有人在别处先发布过，就不盖掉
    const last=await latest(env);if((last?last.id:0)!==body.from)return json({error:'别处刚发布过新的，请刷新再改'},409);
    const own=(await base(env,url.origin,'/stories.json')).version,at=Math.max(now(),last?last.at+1:0,c.version+1,own+1,(list.at||0)+1);
    const done=await env.DB.prepare('INSERT INTO releases(at,note,config) SELECT ?1,?2,?3 WHERE COALESCE((SELECT MAX(id) FROM releases),0)=?4').bind(at,String(body.note||'').slice(0,60),JSON.stringify(config),body.from).run();
    return done.meta.changes?json({ok:true}):json({error:'别处刚发布过新的，请刷新再改'},409)}
  if(!post&&path.startsWith('/files/')){const r=await file(env,url.origin,path.slice('/files'.length));return r.status===200?wrap(r,{'X-Frame-Options':'SAMEORIGIN'}):none()}
  return none()}

const wrap=(r,more={})=>{const out=new Response(r.body,r);for(const[k,v]of Object.entries({...SAFE,...more}))out.headers.set(k,v);return out};

export default{
  async fetch(request,env,ctx){
    const url=new URL(request.url),[,key,...rest]=url.pathname.split('/');
    try{
      if(key==='admin'&&['GET','POST'].includes(request.method))return await admin(request,env,url);
      if(request.method!=='GET'||!await same(key,env.SYNC_KEY))return none();
      const path='/'+rest.join('/'),r=await file(env,url.origin,path);if(r.status!==200)return none();
      // 只记“有 App 来看过”，不记是谁、在哪儿
      if(path==='/content.json')ctx.waitUntil(env.DB.prepare("INSERT INTO marks(name,at,count) VALUES('app',?1,1) ON CONFLICT(name) DO UPDATE SET at=?1, count=count+1").bind(now()).run().catch(()=>{}));
      return wrap(r)
    }catch(e){console.error(e);return json({error:'服务出错了'},500)}}
};
