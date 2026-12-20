// 把网页原型里的线稿和工具图标导出成原生 App 用的 JSON。
// 输出的路径只含绝对坐标的 M L Q C Z，用空格分隔，Swift 端解析起来很简单。
// 用法：node ios/tools/export-pages.js
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..','..'),out=path.join(__dirname,'..','XiaoHuaJia','Resources');
const html=fs.readFileSync(path.join(root,'原型','小画家原型.html'),'utf8');
const a=html.indexOf('const f1='),b=html.indexOf('const CATS=');
const PAGES=new Function(html.slice(a,b)+';return PAGES')();
const ARGC={M:2,L:2,H:1,V:1,Q:4,C:6,A:7,Z:0};
const f=n=>String(+n.toFixed(3));

function arc(x1,y1,rx,ry,rot,large,sweep,x2,y2){ // 椭圆弧转三次贝塞尔（SVG 规范附录 F.6）
  if(!rx||!ry||(x1===x2&&y1===y2))return [['L',x2,y2]];
  const p=rot*Math.PI/180,c=Math.cos(p),s=Math.sin(p),dx=(x1-x2)/2,dy=(y1-y2)/2,x=c*dx+s*dy,y=-s*dx+c*dy;
  rx=Math.abs(rx);ry=Math.abs(ry);const l=x*x/(rx*rx)+y*y/(ry*ry);if(l>1){rx*=Math.sqrt(l);ry*=Math.sqrt(l)}
  const q=Math.sqrt(Math.max(0,(rx*rx*ry*ry-rx*rx*y*y-ry*ry*x*x)/(rx*rx*y*y+ry*ry*x*x)))*(large===sweep?-1:1);
  const cx=q*rx*y/ry,cy=-q*ry*x/rx,ox=c*cx-s*cy+(x1+x2)/2,oy=s*cx+c*cy+(y1+y2)/2;
  const t1=Math.atan2((y-cy)/ry,(x-cx)/rx);let d=Math.atan2((-y-cy)/ry,(-x-cx)/rx)-t1;
  if(sweep&&d<0)d+=2*Math.PI;if(!sweep&&d>0)d-=2*Math.PI;
  const n=Math.ceil(Math.abs(d)/(Math.PI/2)-1e-9),k=4/3*Math.tan(d/n/4),r=[];
  const at=(u,v)=>[c*rx*u-s*ry*v+ox,s*rx*u+c*ry*v+oy];
  for(let i=0;i<n;i++){const t=t1+d*i/n,e=t1+d*(i+1)/n;
    r.push(['C',...at(Math.cos(t)-k*Math.sin(t),Math.sin(t)+k*Math.cos(t)),...at(Math.cos(e)+k*Math.sin(e),Math.sin(e)-k*Math.cos(e)),...at(Math.cos(e),Math.sin(e))])}
  return r;
}
function norm(d,map=(x,y)=>[x,y]){
  const t=d.match(/[a-zA-Z]|-?(?:\d+\.\d+|\.\d+|\d+)/g)||[],o=[];let i=0,x=0,y=0,sx=0,sy=0,cmd='';
  while(i<t.length){
    if(/[a-zA-Z]/.test(t[i]))cmd=t[i++];
    const U=cmd.toUpperCase(),rel=cmd!==U;if(!(U in ARGC))throw new Error('不支持的命令 '+cmd);
    const v=t.slice(i,i+ARGC[U]).map(Number);i+=ARGC[U];if(v.some(isNaN))throw new Error('参数错误 '+d);
    const X=n=>rel?n+x:n,Y=n=>rel?n+y:n;
    if(U==='Z'){o.push(['Z']);x=sx;y=sy;continue}
    if(U==='M'){x=X(v[0]);y=Y(v[1]);[sx,sy]=[x,y];o.push(['M',x,y]);cmd=rel?'l':'L'}
    else if(U==='L'){const p=X(v[0]),q=Y(v[1]);x=p;y=q;o.push(['L',x,y])}
    else if(U==='H'){x=X(v[0]);o.push(['L',x,y])}
    else if(U==='V'){y=Y(v[0]);o.push(['L',x,y])}
    else if(U==='Q'||U==='C'){const w=v.map((n,j)=>j%2?Y(n):X(n));o.push([U,...w]);[x,y]=w.slice(-2)}
    else if(U==='A'){const p=X(v[5]),q=Y(v[6]);o.push(...arc(x,y,v[0],v[1],v[2],v[3],v[4],p,q));x=p;y=q}
  }
  return o.map(([c,...n])=>{const r=[c];for(let j=0;j<n.length;j+=2)r.push(...map(n[j],n[j+1]).map(f));return r.join(' ')}).join(' ');
}
const partsOf=require('./parts.js');
const split=p=>{const {kind,parts}=partsOf(p);const seen=parts.flatMap(q=>q.regions).sort((a,b)=>a-b);
  if(parts.length&&seen.join()!==p.regions.map((_,i)=>i).join())throw new Error('分层漏了或重复了：'+p.name);
  if(parts.length&&!parts.some(q=>q.role==='body'||q.role==='item'))throw new Error('没有主角：'+p.name);
  return {kind,parts:parts.map(q=>({...q,lines:norm(q.lines),ink:norm(q.ink)}))}};
const pages=PAGES.map(p=>({id:p.id,name:p.name,cat:p.cat,regions:p.regions.map(d=>norm(d)),lines:norm(p.lines.join('')),ink:norm(p.ink.join('')),...split(p),...(p.trace?{trace:p.trace.map(d=>norm(d))}:{})}));

// 图标：24×24，fill 为 "cur" 表示填当前颜色；stroke 缺省时用文字颜色
const rr=(x,y,w,h,r)=>`M${x+r} ${y}h${w-2*r}a${r} ${r} 0 0 1 ${r} ${r}v${h-2*r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w-2*r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h-2*r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
const turn=deg=>(x,y)=>{const t=deg*Math.PI/180,u=x-12,v=y-12;return [12+u*Math.cos(t)-v*Math.sin(t),12+u*Math.sin(t)+v*Math.cos(t)]};
const pen='M5 19l1.2-4.6L16.5 4.1a1.5 1.5 0 0 1 2.1 0l1.3 1.3a1.5 1.5 0 0 1 0 2.1L9.6 17.8Z';
const I={
  fill:[{d:'M12 3C12 3 5.5 10.5 5.5 15a6.5 6.5 0 0 0 13 0C18.5 10.5 12 3 12 3Z',fill:'cur'}],
  pen:[{d:pen+'M14.5 6.1l3.4 3.4'},{d:'M5 19l1.2-4.6 3.4 3.4Z',fill:'cur'}],
  crayon:[{d:'M8.5 2.5h7v13L12 21.5l-3.5-6Z',fill:'cur',turn:35},{d:'M8.5 7h7M8.5 10.5h7',turn:35}],
  rainbow:[{d:'M3 18a9 9 0 0 1 18 0',stroke:'#ff3b30',w:2.8},{d:'M6.6 18a5.4 5.4 0 0 1 10.8 0',stroke:'#ff9f0a',w:2.8},{d:'M10.1 18a1.9 1.9 0 0 1 3.8 0',stroke:'#34c759',w:2.8}],
  star:[{d:'M12 2.5l2.8 6.4 6.9.7-5.2 4.6L18 21l-6-3.5L6 21l1.5-6.8-5.2-4.6 6.9-.7Z',fill:'cur'}],
  eraser:[{d:'M4 15.5 13 6.5a2 2 0 0 1 2.8 0l3.7 3.7a2 2 0 0 1 0 2.8L13 19.5H8ZM9.5 10l6 6M4 19.5h16'}],
  back:[{d:'M15 5l-7 7 7 7',w:2.4}],undo:[{d:'M9 6 4.5 10.5 9 15M5 10.5h9.5a4.5 4.5 0 0 1 0 9H11',w:2.2}],
  hand:[{d:'M10.1 20.4C6.5 18.4 3.6 13.9 5.2 12.2C6.5 11.0 8.1 12.2 9.3 13.9V4.4C9.3 2.0 13.0 2.0 13.0 4.4V10.6C13.4 8.5 16.7 8.9 16.7 11.4C17.5 9.8 20.0 10.6 20.0 12.6V15.9C20.0 19.2 17.9 20.8 16.3 21.6Z',fill:'cur'}],
  play:[{d:'M7.5 5L19 12L7.5 19Z',fill:'cur'}],stop:[{d:'M7 7H17V17H7Z',fill:'cur'}],
  check:[{d:'M4.5 12.5 10 18 19.5 7',w:3}],plus:[{d:'M12 5v14M5 12h14',w:2.7}],
  album:[{d:rr(3.5,5,17,14,3)+'M4 16l4-4 3.5 3.5 3-3 5.5 5'}],lock:[{d:rr(5,10.5,14,10,2.5)+'M8 10.5V8a4 4 0 0 1 8 0v2.5'}]
};
const icons=Object.fromEntries(Object.entries(I).map(([k,v])=>[k,v.map(({d,turn:t,...r})=>({d:norm(d,t?turn(t):undefined),...r}))]));
const stickers=require('./stickers.js').map(k=>({...k,parts:k.parts.map(q=>({...q,d:norm(q.d)}))}));
// 画纸、贴纸、分类合成一份，App 自带，也给 iPad 同步。内容变了才换版本号（导出时间，单位秒）
const categories=require('./categories.js'),file=path.join(out,'content.json');
for(const p of pages)if(p.cat!=='all'&&!categories.some(c=>c.id===p.cat))throw new Error(`“${p.name}”的分类 ${p.cat} 不在 categories.js 里`);
if(new Set(pages.map(p=>p.id)).size!==pages.length)throw new Error('画纸编号重复');
let old={version:0};try{old=JSON.parse(fs.readFileSync(file,'utf8'))}catch(e){}
for(const o of old.pages||[]){ // 孩子画过的画按块编号存颜色，已有画纸的块不能增减，也不能删
  const n=pages.find(p=>p.id===o.id);
  if(!n||n.regions.length!==o.regions.length){
    const why=n?`“${o.name}”的色块从 ${o.regions.length} 变成 ${n.regions.length}`:`“${o.name}”不见了`;
    if(!process.argv.includes('--force'))throw new Error(why+'，孩子以前画的会乱。确定要改就加 --force');
  }
}
const same=JSON.stringify([old.categories,old.pages,old.stickers])===JSON.stringify([categories,pages,stickers]);
const version=same?old.version:Math.floor(Date.now()/1000);
fs.writeFileSync(file,JSON.stringify({version,categories,pages,stickers}));
fs.writeFileSync(path.join(out,'icons.json'),JSON.stringify(icons,null,1));
module.exports={PAGES,pages,icons,I,norm};
if(require.main===module)console.log(same?'内容没变，':'有更新，','版本',version,'；贴纸',stickers.length,'种');
if(require.main===module)console.log('画纸',pages.length,'张；可填色块',pages.map(p=>p.name+p.regions.length).join(' '));
