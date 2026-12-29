'use strict';
// Virajlı rota: farklı ara noktalardan geçen yolları dener, viraj miktarını ölçer, en virajlısını seçer.
const CURVY={id:'viraj',name:'Virajlı',costing:'motorcycle',opt:{use_highways:0,use_trails:0,use_ferry:0}};
function sample(r,step){const o=[];let i=0;for(let d=0;d<=r.len;d+=step){while(i<r.cum.length-2&&r.cum[i+1]<d)i++;const a=r.line[i],b=r.line[i+1],t=(d-r.cum[i])/((r.cum[i+1]-r.cum[i])||1);o.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])}return o}
function curviness(r){ // km başına viraj derecesi ve git-gel oranı
 const P=sample(r,25),cos=Math.cos(P[0][1]*rad),seen=new Map(),turns=r.man.map(m=>m.at);let deg=0,back=0,k=0;
 for(let i=2;i<P.length;i++){const at=i*25,h1=bearing(P[i-2],P[i-1]),h2=bearing(P[i-1],P[i]),d=Math.abs((h2-h1+540)%360-180);
  while(k<turns.length-1&&turns[k+1]<=at)k++;
  const nearTurn=Math.min(Math.abs(at-turns[k]),Math.abs(at-(turns[k+1]??1e9)))<70; // kavşak dönüşü viraj değildir
  if(!nearTurn&&d>=4&&d<=60)deg+=d;
  const key=Math.round(P[i][0]*cos*2500)+','+Math.round(P[i][1]*2500),s=seen.get(key);if(s!=null&&i-s>20)back++;else if(s==null)seen.set(key,i)}
 return{deg:deg/(r.len/1000),back:back/P.length}}
async function findCurvy(from,to,on){
 const d=dist(from,to);if(d<8000)throw new Error('kısa');
 const cos=Math.cos((from[1]+to[1])/2*rad),dx=(to[0]-from[0])*cos,dy=to[1]-from[1],L=[];
 const tries=[null,[.5,.2],[.5,-.2],[.4,.36],[.6,-.36]];
 for(let i=0;i<tries.length;i++){on?.(i+1,tries.length);const t=tries[i],via=t&&[from[0]+(dx*t[0]-dy*t[1])/cos,from[1]+dy*t[0]+dx*t[1]];
  try{const r=await fetchRoute(CURVY,from,to,null,via);const c=curviness(r);r.curvy=c.deg;r.back=c.back;r.via=via;if(!r.ferry||!via)L.push(r)}catch{}}
 if(!L.length)throw new Error('yok');
 const fast=Math.min(...L.map(r=>r.time)),ok=L.filter(r=>r.time<=fast*1.8&&r.back<.06);
 return (ok.length?ok:L.filter(r=>r.time===fast)).sort((a,b)=>score(b)-score(a))[0]}
const score=r=>r.curvy/Math.sqrt(r.time); // biraz daha viraj için yolu çok uzatma
$('curvy').onclick=async()=>{const from=origin(),id=S.req;if(!from||!S.dest)return;$('curvy').disabled=true;
 try{const r=await findCurvy(from,S.dest,(i,n)=>msg('Virajlı yol aranıyor, '+i+' / '+n,0));if(id!==S.req)return;
  const o=S.routes.otoyolsuz;if(o&&Math.abs(o.len-r.len)<200){o.curvy=r.curvy;S.mode=S.userMode='otoyolsuz';cards();draw();fit();msg('En virajlı yol zaten Otoyolsuz seçeneği.');return}
  r.name='Virajlı';S.routes.viraj=r;S.mode=S.userMode='viraj';cards();draw();fit();msg('')}
 catch(e){if(id===S.req)msg(e.message==='kısa'?'Virajlı rota için varış en az 8 km uzakta olmalı.':'Virajlı yol bulunamadı. Biraz sonra tekrar dene.')}finally{$('curvy').disabled=false}};
