// 给每张画纸分出背景、主角和前景，动画时只有主角在动。
// 大部分按形状自动认，认不准的写在下面的表里。
const KIND={ // 动作
  wobble:'cat bear flower tree starhero cathero bunnyhero robot oneeye spiky slime hatch crab pearl',
  fly:'rocket ufo',drive:'car carriage',sail:'boat',swim:'fish mosa ichthyo plesio',flutter:'butterfly pixie ptera archae',
  mill:'windmill'
};
const BY_CAT={dino:'wobble',trace:'wobble',hanzi:'wobble',sea:'swim',fairy:'wobble',space:'planet',count:'count'};
const kindOf=p=>Object.keys(KIND).find(k=>KIND[k].split(' ').includes(p.id))||BY_CAT[p.cat]||'bounce';

// 早期画纸没有图层信息：背景和前景是哪几块，以及前几条线属于背景
const RAW={
  cat:{},bear:{},butterfly:{},cake:{},oneeye:{},spiky:{},
  fish:{back:[0,1,2],front:'last'},car:{back:[0,1,2],lines:1},rocket:{back:[0,1,2,3]},
  boat:{back:[0,1],front:'last',lines:2},flower:{back:[0,1,5],lines:1},rainbow:{back:[0,6],lines:1},tree:{back:[0,1,3],lines:1},
  icecream:{back:[0,1,2]},starhero:{back:[0,1,2]},cathero:{back:[0,1]},bunnyhero:{back:[0,1,2]},robot:{back:[0,1,2]},
  slime:{back:[0,1,2,3]},ufo:{back:[0,1,2,3,4]}
};
// 有图层信息但自动认不准的：back 是前几层，front 是哪几层（负数从后往前数）
const LAYERS={
  moon:{back:6},'t-gift':{plain:true},'zi-shan':{plain:true},'zi-huo':{plain:true},astronaut:{back:4},greatwall:{back:6},tent:{front:[-1]},lighthouse:{front:[-1,-2]},ovi:{back:3},fuji:{back:5},treehouse:{plain:true},
  mosa:{front:[-1,-2]},ichthyo:{front:[-1,-2]}
};
const size=d=>{const n=(d.match(/-?[\d.]+/g)||[]).map(Number),x=n.filter((_,i)=>i%2===0),y=n.filter((_,i)=>i%2);return Math.max(Math.max(...x)-Math.min(...x),Math.max(...y)-Math.min(...y))};
const isGround=l=>typeof l==='string'&&l.startsWith('M-20 ');
const isBloom=l=>typeof l!=='string'&&(l.regions||[]).length===6&&!(l.lines||[]).length;
function isSky(l){
  if(isGround(l))return true;
  if(typeof l!=='string')return (l.regions||[]).length===1&&(l.lines||[]).length===1&&(l.lines[0].match(/M/g)||[]).length===8; // 太阳
  if(/^M[\d.-]+ [\d.-]+(A[^A]+){3}Z$/.test(l))return true; // 云
  if((l.match(/L/g)||[]).length===9&&!/[QCA]/.test(l))return true; // 星星
  const circle=/a([\d.]+) \1 0 1 0/.exec(l);if(circle)return +circle[1]<70; // 月亮
  return /C/.test(l)&&!/[LQ]/.test(l)&&size(l)<40; // 小圆点
}
/** 返回 [{role, regions:[块编号], lines, ink}]，role 为 back body front item blade digit */
module.exports=function parts(p){
  const kind=kindOf(p);
  if(p.id==='blank')return {kind:'bounce',parts:[]};
  if(!p.layers){
    const r=RAW[p.id];if(!r)throw new Error('没有说明怎么分层：'+p.id);
    const all=p.regions.map((_,i)=>i),back=r.back||[],front=r.front==='last'?[all.length-1]:[],n=r.lines||0;
    return {kind,parts:[
      {role:'back',regions:back,lines:p.lines.slice(0,n).join(''),ink:''},
      {role:'body',regions:all.filter(i=>!back.includes(i)&&!front.includes(i)),lines:p.lines.slice(n).join(''),ink:p.ink.join('')},
      {role:'front',regions:front,lines:'',ink:''}].filter(q=>q.regions.length)};
  }
  let at=0;const o=LAYERS[p.id]||{},N=p.layers.length;
  const L=p.layers.map(l=>{const n=typeof l==='string'?1:(l.regions||[]).length,r=Array.from({length:n},(_,i)=>at+i);at+=n;return {l,regions:r,lines:(l.lines||[]).join(''),ink:(l.ink||[]).join('')}});
  if(p.cat==='count')return {kind,parts:L.map((q,i)=>({role:i?'item':'digit',regions:q.regions,lines:q.lines,ink:q.ink}))};
  let back=o.back??L.findIndex(q=>!isSky(q.l));
  const role=(q,i)=>i<back?'back':isGround(q.l)||(isBloom(q.l)&&!o.plain)||(o.front||[]).includes(i-N)?'front':p.id==='windmill'&&typeof q.l==='string'&&/^M392|^M/.test(q.l)&&i>=back+4&&i<=back+8?'blade':'body';
  const out=[];
  for(const r of ['back','body','blade','front']){
    const g=L.filter((q,i)=>role(q,i)===r);if(!g.length)continue;
    out.push({role:r,regions:g.flatMap(q=>q.regions),lines:g.map(q=>q.lines).join(''),ink:g.map(q=>q.ink).join('')});
  }
  return {kind,parts:out};
};
