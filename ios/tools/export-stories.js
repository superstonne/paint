// 把故事书打成内容包，放进 App，也给 iPad 同步。
// 用法：node ios/tools/export-stories.js   先用 voice.py 配好音
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const from=path.join(__dirname,'..','..','原型','听故事'),out=path.join(__dirname,'..','XiaoHuaJia','Resources','stories');
const read=n=>Buffer.from(fs.readFileSync(path.join(from,n),'utf8').replace(/\r\n/g,'\n'));
// 还没做好的书，网页里那一行先去掉
const html=String(read('index.html')).replace(/<script src="([a-z0-9-]+\.js)"[^>]*><\/script>\n/g,(line,n)=>fs.existsSync(path.join(from,n))?line:(console.log('没有',n,'，不放进去'),''));
const files={'index.html':Buffer.from(html)};
for(const [,n] of html.matchAll(/<script src="([a-z0-9-]+)\.js"/g)){files[n+'.js']=read(n+'.js');if(!['engine','base-voice','shelf'].includes(n)){const v=n+'-voice.js';if(!fs.existsSync(path.join(from,v)))throw new Error(n+' 还没配音');files[v]=read(v)}}
if(!files['base-voice.js'])throw new Error('公用的话还没配音');
for(const n in files)if(n.endsWith('-voice.js')&&!String(files[n].subarray(0,8)).startsWith('VOICES['))throw new Error(n+' 是旧格式，重新运行 voice.py 故事');
const list=Object.entries(files).map(([name,data])=>({name,size:data.length,sha256:crypto.createHash('sha256').update(data).digest('hex')}));
fs.mkdirSync(out,{recursive:true});
const index=path.join(out,'stories.json');let old={};try{old=JSON.parse(fs.readFileSync(index,'utf8'))}catch(e){}
const same=JSON.stringify(old.files)===JSON.stringify(list),version=same?old.version:Math.floor(Date.now()/1000);
for(const name of fs.readdirSync(out))if(name!=='stories.json'&&!files[name])fs.unlinkSync(path.join(out,name));
for(const [name,data] of Object.entries(files))fs.writeFileSync(path.join(out,name),data);
fs.writeFileSync(index,JSON.stringify({version,files:list},null,1)+'\n');
console.log(same?'内容没变，':'有更新，','版本',version,list.map(f=>`${f.name} ${Math.round(f.size/1024)}KB`).join('，'));
