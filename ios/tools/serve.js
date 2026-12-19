// 电脑端的同步程序：把最新的画纸给家里的 iPad。
// 用法：双击项目文件夹里的“开始同步.bat”，或运行 node ios/tools/serve.js
// 只给画纸和故事：content.json，图片画纸的 labels.bin、lines.png，stories 里清单上的文件。只理会家里网络来的请求，别的一概不给。
const http=require('http'),fs=require('fs'),path=require('path'),{spawn}=require('child_process');
const ROOT=path.join(__dirname,'..','XiaoHuaJia','Resources'),FILE=path.join(ROOT,'content.json');
// 图片画纸的清单。还没用 trace-raster.py 处理过的不给
const pictures=()=>JSON.parse(fs.readFileSync(path.join(ROOT,'raster-pages.json'),'utf8'))
  .filter(p=>/^[a-z0-9-]+$/.test(p.id)&&['labels.bin','lines.png'].every(f=>fs.existsSync(path.join(ROOT,'raster',p.id,f))));
// 8765 一带会被 Windows 自己占用，所以用高一点的。换端口时，防火墙规则要一起换
const PORT=Number(process.env.PORT)||18765,TYPE='_xiaohuajia._tcp';
const now=()=>new Date().toLocaleTimeString('zh-CN',{hour12:false});
const isHome=ip=>/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(ip)||/^(::1$|fe80:|f[cd][0-9a-f]{2}:)/i.test(ip);

const server=http.createServer((req,res)=>{
  const ip=(req.socket.remoteAddress||'').replace(/^::ffff:/,'');
  const no=(code,text)=>{res.writeHead(code,{'Content-Type':'text/plain; charset=utf-8','Connection':'close'});res.end(text)};
  if(!isHome(ip))return no(403,'只给家里的设备用');
  if(req.method!=='GET')return no(404,'没有这个文件');
  const send=data=>{res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':data.length,'Connection':'close'});res.end(data)};
  try{
    if(req.url==='/content.json'){const data=fs.readFileSync(FILE);send(data);console.log(`${now()}  ${ip} 来取画纸，共 ${JSON.parse(data).pages.length-1} 张`);return}
    if(req.url==='/raster-pages.json')return send(Buffer.from(JSON.stringify(pictures())));
    if(req.url==='/stories.json')return send(fs.readFileSync(path.join(ROOT,'stories','stories.json')));
    const b=/^\/stories\/([a-z0-9-]+\.(?:html|js))$/.exec(req.url);
    if(b&&JSON.parse(fs.readFileSync(path.join(ROOT,'stories','stories.json'))).files.some(f=>f.name===b[1])){send(fs.readFileSync(path.join(ROOT,'stories',b[1])));if(b[1]==='index.html')console.log(`${now()}  ${ip} 取走了故事`);return}
    if(req.url==='/voices.json')return send(fs.readFileSync(path.join(ROOT,'voices','voices.json')));
    const v=/^\/voices\/([0-9a-f]{16}\.mp3)$/.exec(req.url);
    if(v&&fs.existsSync(path.join(ROOT,'voices',v[1])))return send(fs.readFileSync(path.join(ROOT,'voices',v[1])));
    const m=/^\/raster\/([a-z0-9-]+)\/(labels\.bin|lines\.png)$/.exec(req.url);
    if(m&&pictures().some(p=>p.id===m[1])){send(fs.readFileSync(path.join(ROOT,'raster',m[1],m[2])));if(m[2]==='lines.png')console.log(`${now()}  ${ip} 取走了图片画纸 ${m[1]}`);return}
    no(404,'没有这个文件');
  }catch(e){no(500,'读不到画纸')}
});
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'同步程序已经开着了，不用再开一次。':e.code==='EACCES'?`端口 ${PORT} 被 Windows 占用了，重启电脑再试。`:e.message);process.exit(1)});
server.listen(PORT,'0.0.0.0',()=>{
  // Bonjour 让 iPad 自己找到这台电脑，不用填地址。装 iTunes 时已经带了
  const ad=spawn('dns-sd',['-R','小画家画纸',TYPE,'local',String(PORT)],{stdio:'ignore',windowsHide:true});
  ad.on('error',()=>console.error('没有 Bonjour，iPad 找不到这台电脑。请先装 iTunes。'));
  const stop=()=>{ad.kill();process.exit(0)};
  process.on('SIGINT',stop);process.on('SIGTERM',stop);process.on('exit',()=>ad.kill());
  const c=JSON.parse(fs.readFileSync(FILE));
  console.log(`同步程序开着了，现在有 ${c.pages.length-1} 张画纸。\n在 iPad 上：长按小锁进家长区，点“同步新画纸”。\n不用了就关掉这个窗口。\n`);
});
