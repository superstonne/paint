// 电脑端的同步程序：把最新的画纸给家里的 iPad。
// 用法：双击项目文件夹里的“开始同步.bat”，或运行 node ios/tools/serve.js
// 只给一个文件 content.json，而且只理会家里网络来的请求，别的一概不给。
const http=require('http'),fs=require('fs'),path=require('path'),{spawn}=require('child_process');
const FILE=path.join(__dirname,'..','XiaoHuaJia','Resources','content.json');
const PORT=Number(process.env.PORT)||8765,TYPE='_xiaohuajia._tcp';
const now=()=>new Date().toLocaleTimeString('zh-CN',{hour12:false});
const isHome=ip=>/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(ip)||/^(::1$|fe80:|f[cd][0-9a-f]{2}:)/i.test(ip);

const server=http.createServer((req,res)=>{
  const ip=(req.socket.remoteAddress||'').replace(/^::ffff:/,'');
  const no=(code,text)=>{res.writeHead(code,{'Content-Type':'text/plain; charset=utf-8','Connection':'close'});res.end(text)};
  if(!isHome(ip))return no(403,'只给家里的设备用');
  if(req.method!=='GET'||req.url!=='/content.json')return no(404,'没有这个文件');
  fs.readFile(FILE,(error,data)=>{
    if(error)return no(500,'读不到画纸');
    res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Content-Length':data.length,'Connection':'close'});
    res.end(data);
    const c=JSON.parse(data);
    console.log(`${now()}  ${ip} 取走了画纸：${c.pages.length-1} 张`);
  });
});
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'同步程序已经开着了，不用再开一次。':e.message);process.exit(1)});
server.listen(PORT,'0.0.0.0',()=>{
  // Bonjour 让 iPad 自己找到这台电脑，不用填地址。装 iTunes 时已经带了
  const ad=spawn('dns-sd',['-R','小画家画纸',TYPE,'local',String(PORT)],{stdio:'ignore',windowsHide:true});
  ad.on('error',()=>console.error('没有 Bonjour，iPad 找不到这台电脑。请先装 iTunes。'));
  const stop=()=>{ad.kill();process.exit(0)};
  process.on('SIGINT',stop);process.on('SIGTERM',stop);process.on('exit',()=>ad.kill());
  const c=JSON.parse(fs.readFileSync(FILE));
  console.log(`同步程序开着了，现在有 ${c.pages.length-1} 张画纸。\n在 iPad 上：长按小锁进家长区，点“同步新画纸”。\n不用了就关掉这个窗口。\n`);
});
