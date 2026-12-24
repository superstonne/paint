// 把英语游戏打成内容包，放进 App，也给 iPad 同步。
// 用法：node ios/tools/export-english.js   先用 voice.py 英语 配好音
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.join(__dirname,'..','..'),from=path.join(root,'原型','英语'),res=path.join(root,'ios','XiaoHuaJia','Resources'),out=path.join(res,'english');
const read=n=>fs.readFileSync(path.join(from,n),'utf8').replace(/\r\n/g,'\n');
const {WORD,HUES,LINES,HELP,UNVOICED}=new Function(read('lines.js')+';return{WORD,HUES,LINES,HELP,UNVOICED}')();
// 画纸照 App 里的来，改了画纸再运行一次就跟上了
const drawn=JSON.parse(fs.readFileSync(path.join(res,'content.json'),'utf8')).pages,pages={};
for(const id in WORD){const p=drawn.find(p=>p.id===id);if(!p)throw new Error('lines.js 里的 '+id+' 不是画纸');pages[id]={regions:p.regions,parts:p.parts}}
fs.writeFileSync(path.join(from,'pages.js'),'/* 从 App 的 content.json 取出来的画纸，由 export-english.js 更新 */\nconst PAGES='+JSON.stringify(pages)+';\n');
const voice=new Function('window',read('voice.js')+';return window.VOICE')({}),missing=Object.keys(LINES).filter(k=>!UNVOICED.includes(k)).flatMap(k=>['en:'+k,...(HELP.test(k)?['zh:'+k]:[])]).filter(k=>!voice[k]);
if(missing.length)throw new Error('还没配音：'+missing.slice(0,8).join(' ')+'，先运行 voice.py 英语');
if(UNVOICED.length)console.log(`有 ${UNVOICED.length} 句还在 lines.js 的 UNVOICED 里，先用系统的声音念`);
const files={};for(const n of ['index.html',...[...read('index.html').matchAll(/<script src="([a-z0-9-]+\.js)"/g)].map(m=>m[1])])files[n]=Buffer.from(read(n));
const list=Object.entries(files).map(([name,data])=>({name,size:data.length,sha256:crypto.createHash('sha256').update(data).digest('hex')}));
// words：哪张画能玩、叫什么；hues：颜色的英文名。App 用它决定要不要放“玩”的按钮，选颜色时念什么
const body={files:list,words:WORD,hues:Object.fromEntries(HUES.map(h=>[h.hex,h.en]))};
fs.mkdirSync(out,{recursive:true});
const index=path.join(out,'english.json');let old={};try{old=JSON.parse(fs.readFileSync(index,'utf8'))}catch(e){}
const {version:was,...rest}=old,same=JSON.stringify(rest)===JSON.stringify(body),version=same?was:Math.floor(Date.now()/1000);
for(const name of fs.readdirSync(out))if(name!=='english.json'&&!files[name])fs.unlinkSync(path.join(out,name));
for(const [name,data] of Object.entries(files))fs.writeFileSync(path.join(out,name),data);
fs.writeFileSync(index,JSON.stringify({version,...body},null,1)+'\n');
console.log(same?'内容没变，':'有更新，','版本',version,'能玩',Object.keys(WORD).length,'张，',list.map(f=>`${f.name} ${Math.round(f.size/1024)}KB`).join('，'));
