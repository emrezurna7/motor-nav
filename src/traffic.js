'use strict';
// Motor süresi modeli. Arabanın takıldığı kesimde motor, akan hızın biraz üstünde
// ilerler. Tahmindir; katsayılar gerçek sürüş kayıtlarıyla ayarlanmalı.
const STYLE={sakin:{extra:8,cap:25},normal:{extra:15,cap:35}};
function motoTime(len,carSec,cat,style){ // metre, saniye
 if(cat==='ROAD_WORK'||cat==='ROAD_CLOSURE'||!(len>0)||!(carSec>0))return carSec;
 const s=STYLE[style]||STYLE.normal,v=len/carSec*3.6;
 return v>=s.cap?carSec:Math.min(carSec,len/(Math.min(s.cap,v+s.extra)/3.6))}
const TT='https://api.tomtom.com/routing/1/calculateRoute/',ORTAK=''; // ORTAK: sunucu/worker.js adresi, örn. https://est-trafik.ornek.workers.dev/r/ ; boşsa herkes kendi anahtarını girer
const TTYPE={TURN_RIGHT:10,SHARP_RIGHT:11,BEAR_RIGHT:9,KEEP_RIGHT:23,TURN_LEFT:15,SHARP_LEFT:14,BEAR_LEFT:16,KEEP_LEFT:24,MAKE_UTURN:13,TRY_MAKE_UTURN:13,TAKE_EXIT:20,MOTORWAY_EXIT_RIGHT:20,MOTORWAY_EXIT_LEFT:21,ARRIVE:4,ARRIVE_LEFT:6,ARRIVE_RIGHT:5};
async function ttFetch(from,to,o){
 const q=new URLSearchParams({...(o.key==='ortak'?{}:{key:o.key}),traffic:o.traffic,travelMode:'car',routeType:'fastest',instructionsType:'text',language:'tr-TR',computeTravelTimeFor:'all'});
 for(const s of['traffic','ferry','tollRoad'])q.append('sectionType',s);
 q.append('avoid','ferries');
 if(o.noToll)q.append('avoid','tollRoads');
 if(o.noOto)q.append('avoid','motorways');
 if(o.alts)q.set('maxAlternatives',o.alts);
 if(o.heading!=null)q.set('vehicleHeading',Math.round(o.heading)%360);
 const B={...(o.points?{supportingPoints:o.points.map(p=>({latitude:p[1],longitude:p[0]}))}:{}),...(o.areas?{avoidAreas:{rectangles:o.areas.map(a=>({southWestCorner:{latitude:a[1],longitude:a[0]},northEastCorner:{latitude:a[3],longitude:a[2]}}))}}:{})},opt=Object.keys(B).length?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(B)}:{};
 const j=await getJSON((o.key==='ortak'?ORTAK:TT)+[from,...(o.stops||[]).map(s=>s.c),to].map(p=>p[1]+','+p[0]).join(':')+'/json?'+q,opt);
 return j.routes.map(x=>{const r=ttRoute(x,o.style);let k=0;r.stops=(o.stops||[]).map((s,i)=>{k+=x.legs[i].points.length;return{...s,at:r.cum[Math.min(k,r.cum.length)-1]}});return r})}
function ttRoute(x,style){
 const line=x.legs.flatMap(l=>l.points.map(p=>[p.longitude,p.latitude])),cum=[0];
 for(let i=1;i<line.length;i++)cum[i]=cum[i-1]+dist(line[i-1],line[i]);
 const len=cum[cum.length-1],car=x.summary.travelTimeInSeconds;
 let jams=(x.sections||[]).filter(s=>s.sectionType==='TRAFFIC'&&s.endPointIndex>s.startPointIndex).sort((a,b)=>a.startPointIndex-b.startPointIndex);
 let end=0;jams=jams.filter(s=>s.startPointIndex>=end&&(end=s.endPointIndex,true)).map(s=>{
  const a=cum[s.startPointIndex],b=cum[s.endPointIndex],L=b-a,v=s.effectiveSpeedInKmh;
  const c=v>0?L/(v/3.6):L/(50/3.6)+(s.delayInSeconds||0);
  return{from:a,to:b,i:s.startPointIndex,j:s.endPointIndex,car:c,moto:motoTime(L,c,s.simpleCategory,style)}});
 const gain=Math.min(jams.reduce((t,s)=>t+s.car-s.moto,0),car*.8);
 const has=t=>(x.sections||[]).some(s=>s.sectionType===t);
 return{line,cum,len,ferry:has('FERRY')||has('FERRY_ROUTE'),toll:has('TOLL_ROAD')||has('TOLL'),car,time:car-gain,jams,man:(x.guidance?.instructions||[]).map(m=>({type:/^ROUNDABOUT/.test(m.maneuver)?26:TTYPE[m.maneuver]||8,instruction:m.message,begin_shape_index:m.pointIndex,at:cum[Math.min(m.pointIndex,cum.length-1)]}))}}
function remain(r,at){ // kalan motor süresi: sıkışık ve açık kesimler ayrı
 const J=r.jams||[],jl=J.reduce((t,s)=>t+s.to-s.from,0),jt=J.reduce((t,s)=>t+s.moto,0);
 if(!jl||jl>=r.len||jt>=r.time)return r.time*(1-at/r.len);
 let l=0,t=0;for(const s of J){const k=Math.max(0,s.to-Math.max(at,s.from));l+=k;t+=s.moto*k/(s.to-s.from)}
 return t+(r.time-jt)*Math.max(0,r.len-at-l)/(r.len-jl)}
const thin=l=>{const n=Math.ceil(l.length/400);return l.filter((_,i)=>i%n===0||i===l.length-1)};
// Virajlı yolun şeklini koruyup süresini canlı trafikle ölç; olmazsa trafiksiz olduğunu yaz
async function curvyLive(v,from,to){const keep={name:'Virajlı',via:v.via,curvy:v.curvy,tried:v.tried};
 try{if(S.stops.length)throw 0;const [r]=await ttFetch(from,to,{...ttOpt(),traffic:true,points:thin(v.line)});if(Math.abs(r.len-v.len)>v.len*.1)throw 0;return Object.assign(r,keep)}catch{return Object.assign(v,keep,{noLive:true})}}
// Araba navigasyonu sıkışık kısa yolu eler. Bu yüzden trafiği yok sayan rotayı ve
// ara sokak rotasını da aday yapıp hepsini aynı canlı trafikle yeniden ölçüyoruz.
async function trafficRoutes(from,to,o){
 if(o.stops?.length)return ttFetch(from,to,{...o,traffic:true}); // molalı rotada TomTom başka seçenek vermez
 const main=ttFetch(from,to,{...o,traffic:true,alts:2});
 const measured=async(line,ref)=>{const [r]=await ttFetch(from,to,{...o,heading:null,traffic:true,points:thin(line)});
  if(Math.abs(r.len-ref)>ref*.15)throw new Error('eşleşmedi');return r};
 const free=ttFetch(from,to,{...o,traffic:false}).then(([r])=>measured(r.line,r.len));
 const side=fetchRoute(MODES[0],from,to,o.heading).then(r=>measured(r.line,r.len));
 const cur=o.current?measured(o.current.line,o.current.len).then(r=>(r.current=true,r)):Promise.reject();
 const res=await Promise.allSettled([main,free,side,cur]);
 if(res[0].status==='rejected')throw res[0].reason;
 let all=res.flatMap(x=>x.status==='fulfilled'?x.value:[]).sort((a,b)=>a.time-b.time);const out=[];
 if(all.some(r=>!r.ferry))all=all.filter(r=>!r.ferry||r.current); // iskelede bekleme süreye katılmıyor
 {const best=Math.min(...all.map(r=>r.time));all=all.filter(r=>r.current||r.time<=best*1.6)} // çok dolanan seçenekler
 for(const r of all){const same=out.find(z=>Math.abs(z.len-r.len)<Math.max(40,r.len*.01)&&project(r.line[r.line.length>>1],z,0,Infinity).d<40);
  if(same){same.current=same.current||r.current}else out.push(r)}
 return out}
