// 小画家的内容服务：iPad 从这里取新画纸、新故事。只能读，地址里没有对的密钥就当什么都没有。
const same=(a,b)=>{if(!a||!b||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0};
export default{
  async fetch(request,env){
    const none=()=>new Response('没有这个文件',{status:404,headers:{'Content-Type':'text/plain; charset=utf-8'}}),url=new URL(request.url),[,key,...rest]=url.pathname.split('/');
    if(request.method!=='GET'||!same(key,env.SYNC_KEY))return none();
    const found=await env.ASSETS.fetch(new Request(new URL('/'+rest.join('/'),url.origin)));
    if(found.status!==200)return none();
    const reply=new Response(found.body,found);reply.headers.set('Cache-Control','private, no-store');reply.headers.set('X-Robots-Tag','noindex');return reply}
};
