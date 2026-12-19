// 把最新的画纸、故事、声音传到 Cloudflare，iPad 打开小画家时自己来取。
// 用法：双击“上传到云端.bat”，或运行 node ios/tools/upload.js   加 --dry 只准备、不上传
const fs=require('fs'),path=require('path'),crypto=require('crypto'),{spawn}=require('child_process');
const cloud=path.join(__dirname,'..','..','cloud'),from=path.join(__dirname,'..','XiaoHuaJia','Resources'),code=process.env.CLOUD_CODE||cloud,out=path.join(code,'public');/* CLOUD_CODE：内容要传、代码还在改时，用另一份代码 */
const json=n=>JSON.parse(fs.readFileSync(path.join(from,n),'utf8')),put=(n,data)=>{const p=path.join(out,n);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,data)},copy=(n,to=n)=>put(to,fs.readFileSync(path.join(from,n)));
fs.rmSync(out,{recursive:true,force:true});
copy('content.json');
// 图片画纸默认不传：奥特曼这类有版权的只装在 App 里。自己的图要在 raster-pages.json 写上 "web": true 才会传
const pictures=json('raster-pages.json').filter(p=>p.web===true&&['labels.bin','lines.png'].every(f=>fs.existsSync(path.join(from,'raster',p.id,f))));
put('raster-pages.json',JSON.stringify(pictures));for(const p of pictures)for(const f of['labels.bin','lines.png'])copy(`raster/${p.id}/${f}`);
// 故事逐个核对，免得传上去一份对不上的
copy('stories/stories.json','stories.json');for(const f of json('stories/stories.json').files){const data=fs.readFileSync(path.join(from,'stories',f.name));if(crypto.createHash('sha256').update(data).digest('hex')!==f.sha256)throw new Error(`${f.name} 和清单对不上，先运行 export-stories.js`);put('stories/'+f.name,data)}
copy('voices/voices.json','voices.json');for(const f of new Set(Object.values(json('voices/voices.json')).map(v=>v.file)))copy('voices/'+f);
// 后台要用的故事目录：编号和书名，顺序和 index.html 里一样
const page=fs.readFileSync(path.join(from,'stories','index.html'),'utf8'),stories=[...page.matchAll(/<script src="([a-z0-9-]+)\.js"/g)].map(m=>m[1]).filter(n=>!['engine','base-voice','shelf','voice'].includes(n)).map(n=>{const m=/\bid:\s*'([a-z0-9-]+)',\s*title:\s*\['([^']+)',\s*'([^']+)'\]/.exec(fs.readFileSync(path.join(from,'stories',n+'.js'),'utf8'));if(!m||m[1]!==n)throw new Error(n+'.js 里找不到书名');return{id:n,title:[m[2],m[3]]}});
put('catalog.json',JSON.stringify({at:Math.floor(Date.now()/1000),stories}));
console.log(`准备好了：${json('content.json').pages.length-1} 张画纸，${pictures.length} 张图片画纸，${json('stories/stories.json').files.length} 个故事文件`);
if(process.argv.includes('--dry'))process.exit(0);
// 密钥第一次自动生成，只留在这台电脑（cloud/key.txt）、Cloudflare 和 GitHub 的密钥库里
const keyFile=path.join(cloud,'key.txt');if(!fs.existsSync(keyFile))fs.writeFileSync(keyFile,crypto.randomBytes(24).toString('hex'));
const key=fs.readFileSync(keyFile,'utf8').trim(),tool=process.env.WRANGLER||'E:/small-business/ai-rap-video/node_modules/wrangler/bin/wrangler.js';
// wrangler 做完事常常不肯退出，所以看到它说做完了就往下走
const run=(args,ready,input='')=>new Promise((ok,no)=>{
  const p=spawn(process.execPath,[tool,...args],{cwd:code,env:{...process.env,CI:'1',WRANGLER_SEND_METRICS:'false'}});let said='',over=false;
  const end=(fine,why='')=>{if(over)return;over=true;clearTimeout(late);p.kill();fine?ok(said):no(new Error(why+'\n'+said.replaceAll(key,'***')))},late=setTimeout(()=>end(false,'等了 90 秒还没好'),90000);
  for(const s of[p.stdout,p.stderr])s.on('data',d=>{said+=d;if(ready.test(said))setTimeout(()=>end(true),300);else if(/\[ERROR\]/.test(said))setTimeout(()=>end(false,'出错了'),500)});
  p.on('exit',c=>end(c===0||ready.test(said),'出错了'));p.stdin.end(input)});
(async()=>{
  await run(['d1','execute','xiaohuajia','--remote','--yes','--file','schema.sql'],/"success": true|Executed \d+ quer/);
  const said=await run(['deploy'],/Current Version ID: \S+/),host='https://'+/"pattern": "([a-z0-9.-]+)"/.exec(fs.readFileSync(path.join(code,'wrangler.jsonc'),'utf8'))[1];
  const have=await run(['secret','list'],/^\s*\[[\s\S]*\]\s*$/m);
  if(!/SYNC_KEY/.test(have))await run(['secret','put','SYNC_KEY'],/Success/,key);
  // 后台密码：第一次自动生成。想换，改 cloud/admin-password.txt 再加 --password 运行一次
  const pass=path.join(cloud,'admin-password.txt');if(!fs.existsSync(pass))fs.writeFileSync(pass,crypto.randomBytes(9).toString('base64url'));
  if(fs.readFileSync(pass,'utf8').trim().length<12)throw new Error('后台密码至少 12 位');
  if(!/ADMIN_KEY/.test(have)||process.argv.includes('--password'))await run(['secret','put','ADMIN_KEY'],/Success/,fs.readFileSync(pass,'utf8').trim());
  // 真的取一次，核对和刚传的一样；没有密钥的取不到
  let got;for(let i=0;i<12;i++){got=await fetch(`${host}/${key}/stories/index.html`).then(r=>r.ok?r.text():null).catch(()=>null);if(got===fs.readFileSync(path.join(out,'stories/index.html'),'utf8'))break;got=null;await new Promise(r=>setTimeout(r,2500))}
  const alive=await fetch(`${host}/${key}/content.json`).then(r=>r.ok).catch(()=>false);if(!alive)got=null;/* 这个要查数据库，顺便看数据库好不好 */
  const open=await fetch(`${host}/stories.json`).then(r=>r.status).catch(()=>0);
  console.log('后台：',host+'/admin');console.log('传好了：',host,got?'，取回来核对过，一致':'，但取回来不对，过一分钟再试',open===404?'；没有密钥看不到':`；注意：没有密钥也返回了 ${open}`);process.exit(got&&open===404?0:1);
})().catch(e=>{console.error(e.message);process.exit(1)});
