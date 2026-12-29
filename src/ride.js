'use strict';
// Molalar, rotayı gruba gönderme, yakıt menzili, yol boyunca hava
const cleanName=n=>String(n||'').replace(/\s+/g,' ').trim().slice(0,60);
function stopsUI(){$('stops').replaceChildren(...S.stops.map((s,i)=>{const r=el('div','ride'),b=el('button','ic');b.innerHTML='<svg class="i"><use href="#i-x"/></svg>';b.setAttribute('aria-label',s.n+' molasını sil');b.onclick=()=>{S.stops.splice(i,1);plan()};const u=el('button','ic yuk');u.innerHTML='<svg class="i"><use href="#i-back"/></svg>';u.setAttribute('aria-label',s.n+' molasını bir öne al');u.onclick=()=>{S.stops.splice(i-1,2,s,S.stops[i-1]);plan()};r.append(el('div',0,(S.stops.length>1?(i+1)+'. mola: ':'Mola: ')+s.n),...(S.fixed?[]:i?[u,b]:[b]));return r}));
 S.stopM?.forEach(m=>m.remove());S.stopM=S.stops.map(s=>new maplibregl.Marker({color:'#0f766e',scale:.8}).setLngLat(s.c).addTo(map));
 show('sendRide',odaYon());sheet()}
$('addStop').onclick=async()=>{if(S.stops.length>=5){msg('En çok 5 mola eklenebilir.');return}S.adding=true;msg('Mola yerini yukarıdan ara veya haritada dokun.',0);$('q').value='';
 const r=S.routes[S.mode];if(!r)return;const L=await fuelOnRoute(r,0,Math.min(r.len,1e5)).catch(()=>[]);
 if(S.adding&&!$('q').value&&L.length){msg('');listResults(L.slice(0,6).map(x=>placeRow('fuel',x.n,'Rotada, '+fD(x.at)+' sonra',()=>{show('results',false);setDest(x.c,x.n)})))}};
function addStop(c,n){S.adding=false;const r=S.routes[S.mode],s={c,n:cleanName(n)||'Seçilen nokta'};
 if(r){const at=x=>project(x.c,r,0,Infinity).at;const k=S.stops.findIndex(x=>at(x)>at(s));S.stops.splice(k<0?S.stops.length:k,0,s)}else S.stops.push(s);
 $('q').value=S.destName;msg('');plan()}
function stopCheck(p,n){const s=S.stops[0];if(!s||S.sim&&!window.SIM_STOPS)return;const at=n.r.stops?.find(x=>x.c===s.c||dist(x.c,s.c)<5)?.at;
 if(dist(p,s.c)<120||at!=null&&n.at>at+40){S.stops.shift();stopsUI();const t='Mola yerine ulaştın: '+s.n+'.';msg(t,9000);say(t)}}
// ---- rotayı gruba gönder
$('navSend').onclick=()=>{const r=S.nav?S.nav.r:S.routes[S.mode];show('navMenu',false);if(!S.dest)return;
 const n=toAll({f:'ride',c:S.dest,n:S.destName,s:S.stops.map(x=>({c:x.c,n:x.n})),m:S.mode,v:r?.via||null});msg(n?'Rota gruptaki '+n+' kişiye gönderildi.':'Gruba ulaşılamadı.')};
onMsg.ride=(id,d)=>{if(!okPos(d.c))return;const who=T.links.get(id)?.fname||'Arkadaşın',name=cleanName(d.n)||'Seçilen nokta',st=(Array.isArray(d.s)?d.s:[]).slice(0,5).filter(x=>x&&okPos(x.c)).map(x=>({c:x.c,n:cleanName(x.n)||'Mola'}));
 $('offerT').textContent=who+' rota gönderdi';$('offerP').textContent=name+(st.length?', '+st.length+' mola':'')+(S.nav?'. Katılırsan şu anki sürüşün biter.':'');
 show('offerB',false);$('offerGo').textContent='Katıl';$('offerGo').onclick=()=>{show('offer',false);show('talk',false);if(S.nav)end();S.adding=false;setDest(d.c,name,{stops:st,via:okPos(d.v)?d.v:null,mode:['ara','hizli','viraj'].includes(d.m)?d.m:null})};show('offer',true);say(who+' rota gönderdi.')};
$('offerX').onclick=()=>show('offer',false);
// ---- yakıt
let nomiAt=0;async function nomiFuel(u){for(let k=0;;k++){const w=nomiAt-Date.now();nomiAt=Math.max(Date.now(),nomiAt)+1100;if(w>0)await new Promise(r=>setTimeout(r,w));try{return await getJSON(u)}catch(e){if(k)throw e;nomiAt=Date.now()+2000}}} // servis saniyede bir istek istiyor
async function fuelOnRoute(r,a,b){const L=[],seen=new Set();for(let s=a;s<b&&L.length<8;s+=25000){const e=Math.min(b,s+25000),P=r.line.filter((_,i)=>r.cum[i]>=s-500&&r.cum[i]<=e+500);if(!P.length)continue;
  const X=P.map(p=>p[0]),Y=P.map(p=>p[1]),j=await nomiFuel('https://nominatim.openstreetmap.org/search?format=geojson&limit=50&bounded=1&accept-language=tr&q=%5Bfuel%5D&viewbox='+[Math.min(...X)-.004,Math.max(...Y)+.004,Math.max(...X)+.004,Math.min(...Y)-.004].map(x=>x.toFixed(4)));
  for(const f of j.features){const c=f.geometry.coordinates,q=project(c,r,0,Infinity),k=c.join();if(q.d<250&&q.at>=a&&q.at<=b&&!seen.has(k)){seen.add(k);L.push({c,n:f.properties.name||'Benzinlik',at:q.at})}}}
 return L.sort((x,y)=>x.at-y.at)}
async function fuelCheck(n){const l=fuelLeft();if(l==null||S.sim)return;const step=l<2e4?2:l<5e4?1:0;if(step<=(S.fuelSaid||0))return;S.fuelSaid=step;
 let t=l>1000?'Deponda yaklaşık '+fD(l)+' yol kaldı.':'Depon bitmek üzere olabilir.';
 try{const L=(await fuelOnRoute(n.r,n.at,Math.min(n.r.len,n.at+Math.max(l,2e4)))).filter(x=>x.at>n.at+200);t+=L.length?' '+fD(L[0].at-n.at)+' sonra '+L[0].n+' var.':' Rotada yakın benzinlik görünmüyor.'}catch{}
 if(S.nav){msg(t,12000);say(t.replace(/ km/g,' kilometre'))}}
$('navFuel').onclick=async()=>{show('navMenu',false);const n=S.nav;if(!n)return;msg('Rotadaki benzinlik aranıyor…',0);
 try{const L=(await fuelOnRoute(n.r,n.at,Math.min(n.r.len,n.at+75000))).filter(x=>x.at>n.at+200);if(!S.nav)return;const x=L[0];if(!x){msg('Rotada benzinlik bulunamadı.');return}
  const at=S.nav.r.stops?.find(s=>S.stops[0]&&dist(s.c,S.stops[0].c)<5)?.at;S.stops.splice(at!=null&&at<x.at?1:0,0,{c:x.c,n:x.n});stopsUI();S.nav.last=0;await reroute(S.nav.p||S.pos,S.nav.hd,'Benzinliğe uğrayan rota hesaplanıyor…');
  if(S.nav?.r.stops?.some(s=>dist(s.c,x.c)<5)){const t=x.n+' mola olarak eklendi.';msg(t);say(t)}}catch{msg('Benzinlikler alınamadı. Biraz sonra tekrar dene.')}};
// ---- yol boyunca hava
// rüzgârın yola dik bileşeni; w: rüzgârın geldiği yön, b: gidiş yönü
const yanRuz=(g,w,b)=>{const a=(w-b+540)%360-180;return{v:Math.abs(g*Math.sin(a*rad)),sag:a>0}};
function wayWarn(L){ // her nokta: {at, t, h}; her durumun ilk görüldüğü yer, en ciddi ikisi
 const F={};for(const x of L){const h=x.h,c=h.weather_code,v=h.visibility??1e5,w=c>=95?[0,'fırtına']:c>=71&&c<=77||c===85||c===86?[1,'kar']:[56,57,66,67].includes(c)?[2,'buzlu yağmur']:v<300?[3,'yoğun sis',1]:c===45||c===48||v<1000?[4,'sis',1]:h.precipitation>=4?[5,'yoğun yağmur',1]:h.precipitation_probability>=50||h.precipitation>=.3?[7,'yağmur']:x.yan?.v>=40?[5.5,(x.yan.sag?'sağdan':'soldan')+' sert yan rüzgâr',0,'yan']:h.wind_gusts_10m>=60?[6,'çok sert rüzgâr']:h.temperature_2m<=2?[8,'buzlanma riski']:null;const k=w&&(w[3]||w[1]);if(w&&!F[k])F[k]={x,w}}
 const T=Object.values(F).sort((a,b)=>a.w[0]-b.w[0]).slice(0,2).sort((a,b)=>a.x.at-b.x.at);if(!T.length)return'';
 return T.map(({x,w})=>(x.at<3000?S.nav?'Yakında':'Yola çıkınca':fD(x.at)+' sonra, saat '+new Date(x.t).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})+' civarı')+' '+w[1]+(w[1]==='yağmur'?' (%'+Math.round(x.h.precipitation_probability)+')':w[3]?' (saatte '+Math.round(x.yan.v)+' km)':'')+(w[0]===8?' var.':' bekleniyor.')).join(' ')+(T.some(t=>t.w[2])?' Görüş düşer, yavaşla ve mesafeni artır.':'')}
async function wayWx(r,at0=0){const n=Math.min(10,Math.max(2,Math.ceil((r.len-at0)/15000)+1)),P=[];for(let i=0;i<n;i++)P.push(at0+(r.len-at0)*i/(n-1));
 const k=P.map(a=>{const i=Math.max(0,r.cum.findIndex(c=>c>=a-1));return r.line[i]}),V=['temperature_2m','precipitation_probability','precipitation','weather_code','wind_gusts_10m','wind_direction_10m','visibility'];
 let j=await getJSON('https://api.open-meteo.com/v1/forecast?latitude='+k.map(p=>p[1].toFixed(2))+'&longitude='+k.map(p=>p[0].toFixed(2))+'&hourly='+V+'&forecast_days=3&timeformat=unixtime&timezone=UTC'+WXM);j=(Array.isArray(j)?j:[j]).map(wxBir);
 const now=Date.now();return P.map((a,i)=>{const t=now+Math.max(0,remain(r,at0)-remain(r,a))*1000,H=j[i].hourly,q=Math.max(0,H.time.findIndex(x=>x*1000+36e5>t));const h=Object.fromEntries(V.map(v=>[v,H[v]?.[q]??(v==='visibility'?1e5:0)])),g=walker(r);return{at:a-at0,t,h,yan:yanRuz(h.wind_gusts_10m,h.wind_direction_10m,bearing(g(Math.max(0,a-1000)),g(Math.min(r.len,a+1000))))}})}
let wayT;function wayUI(){clearTimeout(wayT);const r=S.routes[S.mode],id=S.req;if(!r){show('way',false);return}
 const put=t=>{$('way').textContent=t||'Yol boyunca yağmur beklenmiyor.';$('way').classList.toggle('bad',!!t);show('way',true);sheet()};
 if(r.wx!=null){put(r.wx);return}show('way',false);
 wayT=setTimeout(async()=>{try{r.wx=wayWarn(await wayWx(r));if(id===S.req&&S.routes[S.mode]===r)put(r.wx)}catch{if(id===S.req&&S.routes[S.mode]===r){put('');$('way').textContent='Yol boyunca hava bilgisi alınamadı.'}}},700)}
async function wayRide(n){if(S.sim||Date.now()-(S.wayAt||0)<12e5)return;S.wayAt=Date.now();try{const t=wayWarn(await wayWx(n.r,n.at)),k=(t.match(/fırtına|kar |buzlu yağmur|yoğun sis|sis|yoğun yağmur|yağmur|rüzgâr|buzlanma/g)||[]).join();if(t&&S.nav&&S.waySaid!==k){S.waySaid=k;msg(t,9000);say(t.replace(/ km/g,' kilometre').replace(/ \([^)]*\)/g,''))}}catch{}}
// ---- sürüş menüsü
$('navMore').onclick=()=>{show('navSend',T.on&&T.links.size>0&&!S.nav?.r.fixed);$('navGroup').textContent=T.on?'Grup ekranı':'Grup kur veya katıl';show('navMenu',true)};
$('navMenuX').onclick=()=>show('navMenu',false);$('navGroup').onclick=()=>{show('navMenu',false);show('talk',true)};$('hzNav').onclick=()=>show('hzNew',true);
