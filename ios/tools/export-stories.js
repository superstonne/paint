// 把故事书打成内容包，放进 App，也给 iPad 同步。
// 用法：node ios/tools/export-stories.js   先用 voice.py 配好音
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.join(__dirname,'..','..'),out=path.join(__dirname,'..','XiaoHuaJia','Resources','stories');
const html=fs.readFileSync(path.join(root,'原型','拔萝卜.html'),'utf8').replace(/\r\n/g,'\n'),voice=path.join(root,'原型','拔萝卜配音.js');
if(html.split('src="拔萝卜配音.js"').length!==2)throw new Error('网页里找不到配音文件那一行');
const files={'index.html':Buffer.from(html.replace('src="拔萝卜配音.js"','src="voice.js"')),
  // 配音里的原文和得分只在检查时用，不进包
  'voice.js':Buffer.from(fs.readFileSync(voice,'utf8').split(/\r?\n/)[0]+'\n')};
const list=Object.entries(files).map(([name,data])=>({name,size:data.length,sha256:crypto.createHash('sha256').update(data).digest('hex')}));
fs.mkdirSync(out,{recursive:true});
const index=path.join(out,'stories.json');let old={};try{old=JSON.parse(fs.readFileSync(index,'utf8'))}catch(e){}
const same=JSON.stringify(old.files)===JSON.stringify(list),version=same?old.version:Math.floor(Date.now()/1000);
for(const name of fs.readdirSync(out))if(name!=='stories.json'&&!files[name])fs.unlinkSync(path.join(out,name));
for(const [name,data] of Object.entries(files))fs.writeFileSync(path.join(out,name),data);
fs.writeFileSync(index,JSON.stringify({version,files:list},null,1)+'\n');
console.log(same?'内容没变，':'有更新，','版本',version,list.map(f=>`${f.name} ${Math.round(f.size/1024)}KB`).join('，'));
