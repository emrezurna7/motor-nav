'use strict';
// Virajlı rota: farklı ara noktalardan geçen yolları dener, viraj miktarını ölçer, en virajlısını seçer.
const CURVY=MODES[2];
function sample(r,step){const o=[];let i=0;for(let d=0;d<=r.len;d+=step){while(i<r.cum.length-2&&r.cum[i+1]<d)i++;const a=r.line[i],b=r.line[i+1],t=(d-r.cum[i])/((r.cum[i+1]-r.cum[i])||1);o.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])}return o}
function curviness(r){ // km başına viraj derecesi ve git-gel oranı
 const P=sample(r,25);if(P.length<3)return{deg:0,back:0};
 const cos=Math.cos(P[0][1]*rad),seen=new Map(),turns=r.man.map(m=>m.at);let deg=0,back=0,k=0;
 for(let i=2;i<P.length;i++){const at=i*25,h1=bearing(P[i-2],P[i-1]),h2=bearing(P[i-1],P[i]),d=Math.abs((h2-h1+540)%360-180);
  while(k<turns.length-1&&turns[k+1]<=at)k++;
  const nearTurn=Math.min(Math.abs(at-turns[k]),Math.abs(at-(turns[k+1]??1e9)))<70; // kavşak dönüşü viraj değildir
  if(!nearTurn&&d>=4&&d<=60)deg+=d;
  const key=Math.round(P[i][0]*cos*2500)+','+Math.round(P[i][1]*2500),s=seen.get(key);if(s!=null&&i-s>20)back++;else if(s==null)seen.set(key,i)}
 return{deg:deg/(r.len/1000),back:back/P.length}}
const score=r=>r.curvy/r.time**VS[virS()][1]; // biraz daha viraj için yolu çok uzatma
async function findCurvy(from,to,base,on){
 const cos=Math.cos((from[1]+to[1])/2*rad),dx=(to[0]-from[0])*cos,dy=to[1]-from[1],L=[base];Object.assign(base,{curvy:curviness(base).deg,back:0});
 const tries=[[.5,.2],[.5,-.2],...(virS()?[[.4,.36],[.6,-.36]]:[]),...(virS()>1?[[.5,.5],[.5,-.5]]:[])];
 for(let i=0;i<tries.length;i++){if(on(i+1,tries.length)===false)return base;const t=tries[i],via=[from[0]+(dx*t[0]-dy*t[1])/cos,from[1]+dy*t[0]+dx*t[1]];
  try{const r=await fetchRoute(CURVY,from,to,null,via);const c=curviness(r);r.curvy=c.deg;r.back=c.back;r.via=via;if(!r.ferry)L.push(r)}catch{}}
 const fast=Math.min(...L.map(r=>r.time));return L.filter(r=>r===base||r.time<=fast*VS[virS()][2]&&r.back<.06).sort((a,b)=>score(b)-score(a))[0]}
// "Virajlı" seçilince daha virajlı yolu ara; molalı ve kısa rotada ilk yol kalır
async function curvyMore(){const r=S.routes.viraj,from=origin(),id=S.req;if(!r||r.tried||!from||S.stops.length||S.via||dist(from,S.dest)<8000)return;r.tried=true;
 let b=await findCurvy(from,S.dest,r,(i,n)=>{if(id!==S.req)return false;msg('Daha virajlı yol aranıyor, '+i+' / '+n,0)});const same=b===r;
 if(id===S.req&&CFG.key&&S.routes.t0&&!same){b.tried=true;b=await curvyLive(b,from,S.dest)}
 if(id!==S.req)return;b.tried=true;b.name='Virajlı';S.routes.viraj=b;cards();draw();fit();msg(same?'':'Daha virajlı bir yol bulundu.');kapaliPlan(from)}
