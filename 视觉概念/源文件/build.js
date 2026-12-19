// 本地工具：把 src/*.dc.html 里的 /*ART*/ 换成线稿代码写入 project/，并把每张画板展开成静态 HTML 供本地预览
const fs=require('fs'),path=require('path');
const art=fs.readFileSync(path.join(__dirname,'_art.js'),'utf8');
for(const f of fs.readdirSync(path.join(__dirname,'src'))){
  if(!f.endsWith('.dc.html'))continue;
  const s=fs.readFileSync(path.join(__dirname,'src',f),'utf8').replace('/*ART*/',()=>art);
  fs.writeFileSync(path.join(__dirname,'project',f),s);
}
function lookup(p,scope){p=p.trim();if(p==='true')return true;if(p==='false')return false;let v=scope;for(const k of p.split('.')){if(v==null)return undefined;v=v[k]}return v}
function findClose(s,tag,from){const open='<'+tag,close='</'+tag+'>';let depth=1,i=from;while(depth){const a=s.indexOf(open,i),b=s.indexOf(close,i);if(b<0)throw new Error('unclosed '+tag);if(a>=0&&a<b){depth++;i=a+open.length}else{depth--;i=b+close.length;if(!depth)return b}}}
function expand(s,scope){
  let out='';
  for(;;){
    const m=/<sc-(for|if)\b([^>]*)>/.exec(s);
    if(!m){out+=holes(s,scope);break}
    out+=holes(s.slice(0,m.index),scope);
    const tag='sc-'+m[1],bodyStart=m.index+m[0].length,end=findClose(s,tag,bodyStart),body=s.slice(bodyStart,end);
    if(m[1]==='for'){
      const list=lookup(/list="\{\{([^}]*)\}\}"/.exec(m[2])[1],scope)||[],as=/as="([^"]*)"/.exec(m[2])[1];
      list.forEach((it,i)=>{out+=expand(body,Object.assign({},scope,{[as]:it,$index:i}))});
    }else if(lookup(/value="\{\{([^}]*)\}\}"/.exec(m[2])[1],scope))out+=expand(body,scope);
    s=s.slice(end+tag.length+3);
  }
  return out;
}
function holes(s,scope){
  s=s.replace(/\son[A-Z]\w*="\{\{[^}]*\}\}"/g,'');
  return s.replace(/\{\{([^}]*)\}\}/g,(_,p)=>{const v=lookup(p,scope);return v==null?'':String(v)});
}
const names=[];
for(const f of fs.readdirSync(path.join(__dirname,'project'))){
  if(!f.endsWith('.dc.html'))continue;
  const s=fs.readFileSync(path.join(__dirname,'project',f),'utf8');
  const helmet=/<helmet>([\s\S]*?)<\/helmet>/.exec(s)[1];
  const body=s.slice(s.indexOf('</helmet>')+9,s.indexOf('</x-dc>'));
  const code=/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/.exec(s)[1];
  const Comp=new Function('DCLogic',code+';return Component')(class{constructor(){this.props={}}setState(){}forceUpdate(){}});
  const c=new Comp();const vals=c.renderVals();
  const html='<!doctype html><html><head><meta charset="utf-8">'+helmet+'</head><body>'+expand(body,vals)+'</body></html>';
  if(/\{\{/.test(html))console.log('UNRESOLVED HOLE in',f);
  fs.writeFileSync(path.join(__dirname,'preview',f.replace('.dc.html','.html')),html);
  names.push(f.replace('.dc.html',''));
}
console.log('built',names.join(', '));
