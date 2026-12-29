'use strict';
// Yasal motosiklet tavanları (km/sa). Ayarlardan değiştirilebilir.
const CAPS={city:50,two:80,div:90,mway:100};
function capOf(k){const v=+store.get('cap_'+k);return v>=20&&v<=140?v:CAPS[k]}
function motoLimit(e){ // tabela ile motosiklet tavanından düşük olan; bilinmiyorsa null
 const post=e.speed_limit>0&&e.speed_limit<200?e.speed_limit:null,c=e.road_class;
 if(e.use==='ferry'||e.use==='rail_ferry')return null;
 if(c==='motorway')return Math.min(post||999,capOf('mway'));
 if(c==='residential'||e.use==='living_street')return Math.min(post||999,capOf('city'));
 if(!post)return null;
 return post<=50?Math.min(post,capOf('city')):Math.min(post,capOf(e.traversability==='both'?'two':'div'))}
async function loadLimits(r,i){ // rotanın önündeki ~25 km'nin sınırları
 let j=i;while(j<r.line.length-1&&r.cum[j]-r.cum[i]<25000&&j-i<8000)j++;
 if(j<=i)return;
 const x=await getJSON(API.trace,{method:'POST',body:JSON.stringify({shape:r.line.slice(i,j+1).map(p=>({lon:p[0],lat:p[1]})),shape_match:'walk_or_snap',costing:'auto',
  filters:{action:'include',attributes:['edge.speed_limit','edge.road_class','edge.length','edge.use','edge.traversability']}})});
 const L=x.edges.reduce((t,e)=>t+e.length*1000,0),k=(r.cum[j]-r.cum[i])/L;
 if(!(k>.9&&k<1.1))throw new Error('eşleşmedi');
 let at=r.cum[i];const seg=[];for(const e of x.edges){const to=at+e.length*1000*k;seg.push({from:at,to,v:motoLimit(e)});at=to}
 r.lim=seg;r.limTo=r.cum[j]}
function speedLimit(n,kmh){const r=n.r;
 if(!n.limBusy&&Date.now()-(n.limT||0)>20000&&(!r.lim||(r.limTo<r.len-1&&n.at>r.limTo-4000))){n.limBusy=true;n.limT=Date.now();
  loadLimits(r,n.i).catch(()=>{}).finally(()=>{n.limBusy=false})}
 const s=(r.lim||[]).find(x=>n.at>=x.from&&n.at<x.to),v=n.off?null:s?.v??null,el=$('limit');
 el.hidden=!v;el.textContent=v||'';
 const over=!!v&&kmh>v+(+store.get('tol')||5);$('speed').classList.toggle('over',over);
 if(!over){n.over=0;if(v&&kmh<=v)n.warned=null;return}
 n.over=(n.over||0)+1; // tek hatalı GPS ölçümünde uyarma
 if(n.over>=2&&(n.warned?.v!==v||Date.now()-n.warned.t>30000)&&!window.speechSynthesis?.speaking){n.warned={v,t:Date.now()};navigator.vibrate?.([200,100,200]);say('Hız sınırı '+v+'. Yavaşla.')}}
