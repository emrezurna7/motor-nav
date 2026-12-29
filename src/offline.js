'use strict';
// İnternetsiz harita: karolar Cache Storage'da durur, harita "off://" üzerinden önce oraya bakar.
const TILES='https://tiles.openfreemap.org/',OFF={job:null,ok:!!window.caches};
const offKey=u=>u.replace(/(\/planet\/)[^/]+(\/\d+\/\d+\/\d+)/,'$1x$2'); // karo sürümü haftada bir değişir
const tileUrl=(z,x,y)=>TILES+'planet/latest/'+z+'/'+x+'/'+y+'.pbf';
async function offGet(u){try{return OFF.ok?await caches.match(offKey(u)):null}catch{return null}}
async function offPut(name,u,r){try{const c=await caches.open(name);await c.put(offKey(u),r);return true}catch{return false}}
function timed(u,ms,outer){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);outer?.signal.addEventListener('abort',()=>c.abort());return fetch(u,{signal:c.signal}).finally(()=>clearTimeout(t))}
const fixed=u=>/\/(fonts|sprites|styles)\/|\/planet$/.test(u);
async function offLoad(u,ctl){ // stil: önce ağ; karo, yazı ve simge: önce telefon
 const fresh=/\/styles\/|\/planet$/.test(u);
 if(!fresh){const h=await offGet(u);if(h)return h}
 try{const r=await timed(u,fresh?5000:20000,ctl);if(!r.ok)throw Object.assign(new Error('HTTP '+r.status),{status:r.status});
  if(OFF.ok&&fixed(u))await offPut('off-temel',u,r.clone());return r}
 catch(e){const h=fresh&&!ctl?.signal.aborted&&await offGet(u);if(h)return h;throw e}}
maplibregl.addProtocol('off',async(q,ctl)=>{const r=await offLoad('https://'+q.url.slice(6),ctl);
 return{data:q.type==='json'?await r.json():await r.arrayBuffer()}});
const offReq=u=>u.startsWith(TILES)?{url:'off://'+u.slice(8)}:{url:u};
// ---- hangi karolar
const tx=(lon,z)=>Math.floor((lon+180)/360*2**z),ty=(lat,z)=>{const s=Math.sin(lat*Math.PI/180);return Math.floor((.5-Math.log((1+s)/(1-s))/(4*Math.PI))*2**z)};
function tilesAround(c,km){const dy=km/111,dx=dy/Math.cos(c[1]*Math.PI/180),L=[];
 for(let z=0;z<=14;z++)for(let x=tx(c[0]-dx,z);x<=tx(c[0]+dx,z);x++)for(let y=ty(c[1]+dy,z);y<=ty(c[1]-dy,z);y++)L.push([z,x,y]);return L}
function tilesAlong(line){const s=new Set();for(let z=0;z<=14;z++){let last='';const pad=z>11?1:0;
  for(let i=0;i<line.length;i++){const a=line[i],b=line[i+1]||a,n=Math.max(1,Math.ceil(dist(a,b)/700));
   for(let k=0;k<n;k++){const x=tx(a[0]+(b[0]-a[0])*k/n,z),y=ty(a[1]+(b[1]-a[1])*k/n,z),id=x+','+y;if(id===last)continue;last=id;
    for(let i=-pad;i<=pad;i++)for(let j=-pad;j<=pad;j++)s.add(z+'/'+(x+i)+'/'+(y+j))}}}
 return[...s].map(t=>t.split('/').map(Number))}
async function saveTiles(name,L,job,on){let done=0,bytes=0,bad=0,k=0;const c=await caches.open(name);
 const work=async()=>{while(k<L.length&&!job.stop){const u=tileUrl(...L[k++]);let ok=false;
  for(let t=0;t<3&&!ok&&!job.stop;t++)try{const have=await c.match(offKey(u))||(name==='off-yol'?await offGet(u):null);let b;
   if(have){if(name==='off-yol'){ok=true;break}b=await have.arrayBuffer()}else{const r=await timed(u,20000);if(!r.ok)throw new Error('HTTP '+r.status);b=await r.arrayBuffer();await c.put(offKey(u),new Response(b))}
   bytes+=b.byteLength;ok=true}catch(e){if(e.name==='QuotaExceededError'){job.stop='dolu';return}await new Promise(r=>setTimeout(r,800*(t+1)))}
  if(!ok){bad++;if(bad>25){job.stop='ag';return}}done++;on?.(done,L.length,bytes)}};
 await Promise.all([work(),work(),work(),work()]);return{done,bytes,bad}}
async function saveBase(){for(const s of[API.style,API.dark]){const j=await(await offLoad(s)).json(),x=devicePixelRatio>1?'@2x':'';
  await offLoad(TILES+'planet');
  const U=[j.sprite+x+'.json',j.sprite+x+'.png'];for(const f of['Noto Sans Regular','Noto Sans Bold','Noto Sans Italic'])for(const r of['0-255','256-511','8192-8447'])U.push(j.glyphs.replace('{fontstack}',encodeURIComponent(f)).replace('{range}',r));
  for(const u of U)await offLoad(u)}}
const MB=b=>Math.max(1,Math.round(b/1e6))+' MB';
async function saveArea(c,km,name){if(OFF.job)return;const job=OFF.job={stop:''},id='off-b'+Date.now(),L=tilesAround(c,km);offUI('Hazırlanıyor…');
 try{navigator.storage?.persist?.();await saveBase();const r=await saveTiles(id,L,job,(d,n,b)=>{if(d%10===0||d===n)offUI('İndiriliyor: %'+Math.floor(d/n*100)+', '+MB(b))});
  if(job.stop||r.bad>L.length*.02){await caches.delete(id);offUI(job.stop==='dur'?'İndirme durduruldu.':job.stop==='dolu'?'Telefonda yer kalmadı. Eski bir bölgeyi sil.':'Bağlantı koptuğu için indirilemedi. Tekrar dene.')}
  else{save('areas',[...load('areas',[]),{id,name,km,b:r.bytes,t:Date.now(),c}]);offUI(name+' indirildi.')}}
 catch{await caches.delete(id);offUI('İndirilemedi. İnterneti kontrol edip tekrar dene.')}finally{OFF.job=null;offUI()}}
async function dropArea(id){await caches.delete(id);save('areas',load('areas',[]).filter(a=>a.id!==id));offUI('Bölge silindi.')}
function offUI(t){if(t!=null)$('offState').textContent=t;ico($('offGo'),OFF.job?'x':'dl',OFF.job?'İndirmeyi durdur':'Bu çevreyi indir (20 km)');
 $('offList').replaceChildren(...load('areas',[]).map(a=>{const r=el('div','ride'),d=el('div',0,a.name),b=el('button',0,'Sil');d.append(el('small',0,MB(a.b)+', '+new Date(a.t).toLocaleDateString('tr-TR',{day:'numeric',month:'long'})));b.onclick=()=>{if(confirm(a.name+' silinsin mi?'))dropArea(a.id)};r.append(d,b);return r}))}
async function placeName(c){try{const j=await getJSON('https://nominatim.openstreetmap.org/reverse?format=json&zoom=10&accept-language=tr&lat='+c[1].toFixed(3)+'&lon='+c[0].toFixed(3),{},6000);const a=j.address||{};return a.town||a.city||a.county||a.province||j.name||'Bölge'}catch{return 'Bölge'}}
// ---- gidilen rota: yol çevresi ve tarif telefonda kalsın
const LAST='https://est-navi/son-rota';
async function keepRoute(r){if(OFF.ok&&!S.sim)await offPut('off-yol',LAST,new Response(JSON.stringify({r:{...r,lim:[],limTo:0,jams:[],curvy:0},dest:S.dest,name:S.destName})))}
async function saveRoute(r,dest,name){if(!OFF.ok||OFF.busy)return;OFF.busy=true;try{await caches.delete('off-yol');
  await offPut('off-yol',LAST,new Response(JSON.stringify({r:{...r,lim:[],limTo:0,jams:[],curvy:0},dest,name})));await saveBase();const L=tilesAlong(r.line);if(L.length<4000)await saveTiles('off-yol',L,{stop:''})}catch{}finally{OFF.busy=false}}
async function savedRoute(from,to){try{const h=await caches.match(LAST);if(!h)return null;const j=await h.json();if(dist(j.dest,to)>60||project(from,j.r,0,Infinity).d>300)return null;return j.r}catch{return null}}
// Android uygulamayı sürüş ortasında kapatırsa, 20 dakika içinde açılınca kaldığı yerden devam et
async function resume(){const t=+store.get('navOn');if(!t||S.nav||S.dest)return;store.set('navOn','');if(Date.now()-t>12e5)return;
 try{const j=await(await caches.match(LAST)).json();if(S.nav||S.dest||project(S.pos,j.r,0,Infinity).d>2000)return;S.dest=j.dest;S.destName=j.name;$('q').value=j.name||'';$('destName').textContent=j.name||'';flag.setLngLat(j.dest).addTo(map);{const at=project(S.pos,j.r,0,Infinity).at;S.stops=(j.r.stops||[]).filter(s=>s.at>at).map(({c,n})=>({c,n}))}S.routes={kayit:j.r};S.mode='kayit';cards();begin(false);msg('Yarım kalan sürüşüne devam ediliyor.')}catch{}}
function offInit(){if(!OFF.ok){$('offGo').disabled=true;$('offState').textContent='Bu tarayıcı harita indirmeyi desteklemiyor.';return}
 offUI();$('offGo').onclick=async()=>{if(OFF.job){OFF.job.stop='dur';return}const c=S.pos||map.getCenter().toArray();if(load('areas',[]).some(a=>dist(a.c,c)<3000)&&!confirm('Bu çevre zaten indirilmiş. Güncel haliyle bir daha indirilsin mi?'))return;$('offGo').disabled=true;const n=await placeName(c);$('offGo').disabled=false;saveArea(c,20,n)};
 const net=()=>show('netOff',!navigator.onLine);addEventListener('online',()=>{net();if(S.dest&&!S.nav&&!$('plan').hidden)plan()});addEventListener('offline',net);net();
 if(!N&&location.protocol==='https:')navigator.serviceWorker?.register('sw.js').catch(()=>{})}
