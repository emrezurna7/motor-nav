'use strict';
// 1.9 ekleri: sürüş izi (GPX), bağlantıyla rota, viraj ayarı, hava katmanı, pil tasarrufu, şehir içinden kaçınma, kapalı yol
// ---- yapılan sürüşün izi: parça parça [boylam, enlem, saniye]; GPS boşluğunda yeni parça başlar
function trkAdd(n,p,yeni){const T=n.tk=n.tk||[[]];if(yeni&&T[T.length-1].length)T.push([]);let L=T[T.length-1];L.push([p[0],p[1],Math.round(Date.now()/1000)]);if(L.length>=3000&&L.length%1000===0)T[T.length-1]=slim(L,3)}
function trkPack(n){const S=(n.tk||[]).filter(L=>L.length>1).map(L=>{const Q=slim(L,3);return{s:enc6(Q),t:Q[0][2],d:Q.slice(1).map((p,i)=>(p[2]-Q[i][2]).toString(36)).join(',')}});return S.length?{tk:S}:{}}
const trkOpen=r=>(r.tk||[]).map(x=>{let t=x.t;const D=x.d.split(',');return decode(x.s).map((p,i)=>[p[0],p[1],i?t+=parseInt(D[i-1],36)||0:t])});
function ridesSave(L){L=L.slice(0,100).map((x,i)=>{if(i>24){delete x.T;delete x.tk}return x});for(const k of[25,5,1,0]){save('rides',L);if(load('rides',[])[0]?.t===L[0].t)return;L.forEach((x,i)=>{if(i>=k)delete x.tk})}save('rides',L)} // yer yetmezse önce eski izler gider
const gpxRide=r=>{const n=xml((r.n||'Sürüş')+', '+new Date(r.t).toLocaleDateString('tr-TR'));return'<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="EST Navi" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>'+n+'</name></metadata>\n<trk><name>'+n+'</name>\n'+trkOpen(r).map(L=>'<trkseg>\n'+L.map(p=>'<trkpt lat="'+p[1].toFixed(6)+'" lon="'+p[0].toFixed(6)+'"><time>'+new Date(p[2]*1000).toISOString().replace('.000','')+'</time></trkpt>').join('\n')+'\n</trkseg>').join('\n')+'\n</trk>\n</gpx>\n'};
const dosyaAd=n=>(cleanName(n).replace(/[^\p{L}\p{N} _-]/gu,'').replace(/\s+/g,' ').trim()||'rota')+'.gpx';
function trkUI(B,r){if(!r.tk){B.append(el('h3',0,'Geçtiğin yol'),el('p',0,'Bu sürüşün yolu kayıtlı değil. Yol, 1.9 ile yapılan son 25 sürüşte saklanır.'));return}
 B.append(el('h3',0,'Geçtiğin yol'),btn('GPX dosyası olarak al',()=>saveFile(dosyaAd((r.n||'Sürüş')+' '+new Date(r.t).toLocaleDateString('tr-TR').replace(/\./g,'-')),gpxRide(r)),'main'),btn('Aynı yolu tekrar sür',()=>{if(S.nav){msg('Önce sürüşü bitir.');return}show('rides',false);cizgiAc(trkOpen(r).flat().map(p=>[p[0],p[1]]),r.n||'Eski sürüş')}),el('p',0,'Dosya başladığın yeri de içerir, paylaşırken aklında olsun.'))}
// ---- bağlantıyla rota: hedef, molalar ve seçenekler; çizgisi sabit rotada üzerinden 18 nokta
const linkB64=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),unb64=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)));
const yuv=p=>[+p[0].toFixed(5),+p[1].toFixed(5)],SITE='https://emrezurna7.github.io/motor-nav/';
function linkVeri(){const r=S.nav?S.nav.r:S.routes[S.mode];if(!r)return null;if(S.fixed||r.fixed){const nm=S.fixed?.name||S.destName,h=HR.findIndex(x=>x[0]===nm);if(h>=0)return{h:nm};
  const st=r.man.find(m=>/ başlıyor$/.test(m.instruction))?.at||0,g=walker(r),n=18;return{n:nm,l:Math.round(r.len-st),f:[...Array(n+1)].map((_,i)=>yuv(g(st+(r.len-st)*i/n)))}}
 return{n:S.destName,d:[...S.stops.map(s=>[...yuv(s.c),s.n]),[...yuv(S.dest),S.destName]],m:S.mode==='viraj'?'viraj':undefined}}
async function linkYolla(){const v=linkVeri();if(!v)return;const url=SITE+'#r='+linkB64(JSON.stringify(v)),text=(v.h||v.n)+' rotası (EST Navi):';try{if(N)N.share(text+' '+url);else if(navigator.share)await navigator.share({text,url});else{await navigator.clipboard.writeText(text+' '+url);msg('Rota bağlantısı kopyalandı.')}}catch{}}
function linkOku(s){try{if(!/^[\w-]{4,6000}$/.test(s))return null;const v=JSON.parse(unb64(s)),ok=p=>okPos(p.slice(0,2));if(typeof v.h==='string'){const h=HR.find(x=>x[0]===v.h);return h?{h}:null}
  const n=cleanName(v.n)||'Gönderilen rota';if(Array.isArray(v.f)&&v.f.length>1&&v.f.length<=20&&v.f.every(p=>Array.isArray(p)&&ok(p)))return{n,l:+v.l||0,f:v.f.map(p=>p.slice(0,2))};
  if(Array.isArray(v.d)&&v.d.length&&v.d.length<=6&&v.d.every(p=>Array.isArray(p)&&ok(p)))return{n,m:v.m==='viraj'?'viraj':null,d:v.d.map(p=>({c:p.slice(0,2),n:cleanName(p[2])||'Seçilen nokta'}))}}catch{}return null}
async function linkAc(s){const v=linkOku(s);if(!v){msg('Bu rota bağlantısı okunamadı.');return}if(S.nav){msg('Sana bir rota geldi. Sürüşü bitirince bağlantıya tekrar dokun.',9000);return}closePages();
 if(v.h){hrAc(v.h);return}if(v.d){const L=v.d.slice(),z=L.pop();S.adding=false;S.saving=null;S.manual=null;setDest(z.c,z.n,{stops:L,mode:v.m});return}
 const id=S.req;msg('Rota hazırlanıyor…',0);try{const r=await legs(v.f,{opt:HROPT,near:60});if(id!==S.req)return;await openFixed({...r,fixed:true},v.n);if(v.l&&Math.abs(r.len/v.l-1)>.1)msg('Rota açıldı ama gönderilenden biraz farklı çıktı.',8000)}catch{if(id===S.req)msg('Rota alınamadı. İnternetini kontrol edip bağlantıya tekrar dokun.')}}
window.__est.link=linkAc;
function linkBas(){const m=/^#r=([\w-]+)/.exec(location.hash);if(!m)return;history.replaceState(null,'',location.pathname+location.search);linkAc(m[1]);
 if(!N&&/Android/i.test(navigator.userAgent)){const b=$('uygAc');b.onclick=()=>{location.href='intent://rota?d='+m[1]+'#Intent;scheme=estnavi;package=com.estnavi.app;S.browser_fallback_url='+encodeURIComponent(SITE+'indir/')+';end'};show('uygAc',true)}}
addEventListener('hashchange',linkBas);
// ---- viraj ayarı
const VS=[['Az',1,1.3],['Orta',.5,1.8],['Çok',.2,2.6]],virS=()=>{const v=store.get('virajS');return v===''||!VS[v]?1:+v};
$('virajS').value=virS();const virUI=()=>{$('virajT').textContent=VS[virS()][0];show('virajL',S.mode==='viraj'&&!S.fixed&&!!S.dest&&!S.stops.length)};
$('virajS').oninput=()=>{store.set('virajS',$('virajS').value);$('virajT').textContent=VS[virS()][0]};$('virajS').onchange=async()=>{if(!S.dest||S.fixed)return;S.userMode='viraj';S.via=null;const d=S.dest;await plan();if(S.dest===d&&S.mode==='viraj'&&!S.nav)curvyMore()};
// ---- hava katmanı: ekrana yayılmış noktalarda ICON tahmini
const HV={h:0,M:[],C:new Map(),id:0},HVS=[[0,'Şimdi'],[3,'3 saat'],[6,'6 saat'],[12,'12 saat'],[24,'Yarın']];
const wxAd=k=>k>=95?'Fırtına':k===85||k===86||k>=71&&k<=77?'Kar':[56,57,66,67].includes(k)?'Buzlu yağmur':k>=80?'Sağanak':k>=61?'Yağmur':k>=51?'Çisenti':sis(k)?'Sis':k===3?'Kapalı':k===2?'Parçalı bulut':'Açık';
function havaSil(){HV.id++;HV.M.forEach(m=>m.remove());HV.M=[]}
function havaKare(){const b=map.getBounds(),w=b.getEast()-b.getWest(),h=b.getNorth()-b.getSouth(),s=[.05,.1,.2,.3,.5,.7,1,1.5,2,3,5,7,10].find(x=>x>=w/3&&x>=h/5)||20,P=[];for(let y=Math.ceil(b.getSouth()/s);y*s<b.getNorth();y++)for(let x=Math.ceil(b.getWest()/s);x*s<b.getEast();x++)if(Math.abs(y*s)<85)P.push([+(x*s).toFixed(3),+(y*s).toFixed(3)]);if(!P.length){const c=map.getCenter();P.push([+c.lng.toFixed(2),+c.lat.toFixed(2)])}return P.slice(0,24)}
async function havaYukle(){if(S.nav||Y.on!=='hava')return;const id=++HV.id,P=havaKare(),t=Date.now(),eksik=P.filter(p=>!(t-HV.C.get(p+'')?.t<18e5));
 try{if(eksik.length){const j=await getJSON('https://api.open-meteo.com/v1/forecast?latitude='+eksik.map(p=>p[1])+'&longitude='+eksik.map(p=>p[0])+'&hourly=temperature_2m,precipitation,weather_code,wind_gusts_10m&forecast_hours=25&timeformat=unixtime&models=icon_seamless');(Array.isArray(j)?j:[j]).forEach((x,i)=>HV.C.set(eksik[i]+'',{t,h:x.hourly}));if(HV.C.size>300)HV.C=new Map([...HV.C].slice(-150))}
  if(id!==HV.id||Y.on!=='hava'||S.nav)return;HV.M.forEach(m=>m.remove());HV.M=P.map(p=>{const H=HV.C.get(p+'')?.h,q=H?Math.max(0,H.time.findIndex(x=>x*1000>t+HV.h*36e5-18e5)):0,T=H?.temperature_2m[q];if(T==null)return null;const k=H.weather_code[q],g=H.wind_gusts_10m[q],y=H.precipitation[q],e=el('div','hvM'+(k>=51||g>=60||T<=3?' kotu':''));e.append(el('b',0,Math.round(T)+'°'),el('span',0,wxAd(k)+(y>=.5?' '+y.toFixed(1).replace('.',',')+' mm':'')));if(g>=40)e.append(el('span',0,'Rüzgâr '+Math.round(g)));return new maplibregl.Marker({element:e}).setLngLat(p).addTo(map)}).filter(Boolean)
 }catch{if(id===HV.id)msg('Hava haritası alınamadı. Biraz sonra tekrar dene.')}}
const havaSaat=()=>HVS.map(([h,t])=>{const b=btn(t,()=>{HV.h=h;ykUI();havaYukle()});b.setAttribute('aria-pressed',HV.h===h);return b});
// ---- pil tasarrufu: akıcı kaydırma, 3 boyut ve ince çizim kapanır; uzun düzlükte ekran kısılır (yalnız uygulama)
const PL={on:store.get('pil')==='1',oto:false,dok:Date.now(),seviye:null},pilVar=()=>PL.on||PL.oto;
function pilSet(on,oto){if(oto)PL.oto=on;else{PL.on=on;if(!on)PL.oto=false;store.set('pil',on?'1':'')}const v=pilVar();S.d3=!v&&(store.get('d3')?store.get('d3')==='1':!(navigator.deviceMemory<=3));d3UI();d3Look();map.setPixelRatio?.(v?1:devicePixelRatio);if(!S.nav)map.jumpTo({pitch:tilt()});$('pilOn').checked=v;$('pilBtn').setAttribute('aria-pressed',v);isik()}
function isik(d){const n=S.nav&&!S.sim,uzak=n&&pilVar()&&d>1500&&Date.now()-PL.dok>2e4&&!speaking()&&$('msg').hidden,v=uzak?.06:n&&S.theme==='gunes'&&!pilVar()?1:-1;if(v!==PL.seviye){PL.seviye=v;N?.level?.(v)}}
S.isik=isik;document.addEventListener('pointerdown',()=>{PL.dok=Date.now();isik()},true);
$('pilOn').onchange=e=>pilSet(e.target.checked);$('pilBtn').onclick=()=>{const on=!pilVar();pilSet(on);msg(on?'Pil tasarrufu açık. Harita saniyede bir yenilenir'+(N?', uzun düzlükte ekran kısılır.':'.'):'Pil tasarrufu kapandı.',5000)};
navigator.getBattery?.().then(b=>{const bak=()=>{if(b.charging){if(PL.oto)pilSet(false,true);PL.sor=false}else if(b.level<=.2&&!pilVar()&&!PL.sor){PL.sor=true;pilSet(true,true);msg('Pil %'+Math.round(b.level*100)+'. Pil tasarrufu açıldı, Harita görünümünden kapatabilirsin.',9000)}};b.onlevelchange=b.onchargingchange=bak;bak()}).catch(()=>{});
if(PL.on)pilSet(true);else $('pilBtn').setAttribute('aria-pressed',false);
// ---- şehir içinden kaçınma: il ve ilçe merkezlerinden geçmeyen, çok uzatmayan yol
const MRK=ILLER.flatMap(([n,x,y,D])=>[{n,c:[x,y],il:1},...D.map(([d,a,b])=>({n:d,c:[a,b]}))]);
function gecilen(r,uc){const B=r.line.reduce((b,p)=>[Math.min(b[0],p[0]),Math.min(b[1],p[1]),Math.max(b[2],p[0]),Math.max(b[3],p[1])],[180,90,-180,-90]);return MRK.filter(m=>m.c[0]>B[0]-.01&&m.c[1]>B[1]-.01&&m.c[0]<B[2]+.01&&m.c[1]<B[3]+.01&&uc.every(u=>dist(u,m.c)>12000)&&project(m.c,r,0,Infinity).d<500)}
const kutu=(c,r)=>{const y=r/111195,x=y/Math.cos(c[1]*rad);return[c[0]-x,c[1]-y,c[0]+x,c[1]+y]};
async function cevreYol(from,to,M){const x=CFG.key?(await ttFetch(from,to,{...ttOpt(),traffic:true,areas:M.slice(0,10).map(m=>kutu(m.c,500))}))[0]:await fetchRoute(MODES[1],from,to,null,null,undefined,{exclude_polygons:M.slice(0,3).map(m=>{const[a,b,c,d]=kutu(m.c,400);return[[a,b],[c,b],[c,d],[a,d],[a,b]]})});return x}
async function sehirDis(from){const id=S.req,to=S.dest;if(!$('sehir').checked||S.fixed||!to||S.nav)return;if(S.stops.length){msg('Şehir içinden kaçınma molalı rotada çalışmaz.');return}
 const b=S.routes.t0||S.routes.hizli;if(!b)return;const uc=[from,to],P=gecilen(b,uc);if(!P.length){msg('En hızlı yol zaten şehir merkezlerinden geçmiyor.',5000);return}
 msg('Şehir dışından yol aranıyor…',0);const sinir=b.time*1.25+600;let iyi=null,hata=0;P.sort((a,c)=>(c.il||0)-(a.il||0));const D=[P,...(P.length>1?[P.slice(0,Math.ceil(P.length/3))]:[])];
 for(const M of D){try{const r=await cevreYol(from,to,M);if(id!==S.req)return;const k=gecilen(r,uc);if(r.time<=sinir&&k.length<P.length&&(!iyi||k.length<iyi.k.length))iyi={r,k}}catch{hata++}if(id!==S.req)return;if(iyi&&!iyi.k.length)break}
 if(!iyi){msg(hata===D.length?'Şehir dışından yol alınamadı. Biraz sonra tekrar dene.':'Şehir merkezlerini ('+P.slice(0,2).map(p=>p.n).join(', ')+') dolaşan makul bir yol yok.',9000);return}
 const kal=new Set(iyi.k.map(m=>m.n)),gitti=P.filter(m=>!kal.has(m.n)).map(m=>m.n),dk=Math.round((iyi.r.time-b.time)/60);S.routes.cevre={...iyi.r,name:'Şehir dışından',fixed:true,yol:null,stops:[]};S.mode=S.userMode='cevre';cards();draw();fit();
 msg((gitti.slice(0,3).join(', ')||'Şehir')+' merkezine girmeyen yol: '+(dk>0?dk+' dakika daha uzun.':'süre aynı.'),10000)}
$('sehir').checked=store.get('sehir')==='1';$('sehir').onchange=()=>{store.set('sehir',$('sehir').checked?'1':'');if(S.dest)plan()};
// ---- kapalı yol: TomTom kapanışları rotayla eşleştirilir. TomTom'un kendi canlı rotaları zaten kapalı yola girmez.
const canliR=r=>r.car!=null&&!r.noLive&&!r.fixed;
async function kapaliBul(r,from,to){if(!CFG.key||CFG.key==='ortak')return[];const g=walker(r),out=[],end=Math.min(r.len,to);
 for(let a=from;a<end;a+=6e4){const L=[];for(let s=a;s<=Math.min(end,a+6e4);s+=200)L.push(g(s));L.push(g(Math.min(end,a+6e4)));const X=L.map(p=>p[0]),Z=L.map(p=>p[1]),B=[Math.min(...X)-.003,Math.min(...Z)-.003,Math.max(...X)+.003,Math.max(...Z)+.003],K=new Set();for(const p of L)for(const i of[-1,0,1])for(const j of[-1,0,1])K.add(Math.round(p[0]*250+i)+','+Math.round(p[1]*250+j));
  const j=await getJSON('https://api.tomtom.com/traffic/services/5/incidentDetails?key='+CFG.key+'&bbox='+B.map(x=>x.toFixed(4))+'&categoryFilter=8&timeValidityFilter=present&language=tr-TR&fields='+encodeURIComponent('{incidents{geometry{type,coordinates},properties{from,to,length}}}'));
  for(const x of j.incidents||[]){const G=x.geometry?.type==='LineString'?x.geometry.coordinates:[];if(G.length<2||!G.some(p=>K.has(Math.round(p[0]*250)+','+Math.round(p[1]*250))))continue;
   const q=walker({line:G,cum:cumOf(G),len:0}),len=cumOf(G).pop(),n=Math.max(2,Math.min(20,Math.ceil(len/15))),A=[...Array(n+1)].map((_,i)=>{const p=q(len*i/n),z=project(p,r,0,Infinity);return{p,at:z.at,d:z.d}}),U=A.filter(z=>z.d<12);if(U.length<Math.max(2,Math.ceil(A.length*.5))||U[U.length-1].at-U[0].at<Math.min(15,len*.4)||U[0].at<from)continue; // yan yol, kesişen yol veya ters yön değil
   if(!out.some(o=>Math.abs(o.at-U[0].at)<50))out.push({at:U[0].at,c:U[U.length>>1].p,n:cleanName(x.properties?.from)})}}
 return out.sort((a,b)=>a.at-b.at)}
const kapT=k=>fD(k.at)+' sonra'+(k.n?', '+k.n+' yakınında':'')+' yol kapalı görünüyor.';
async function kapaliPlan(from){const id=S.req,r=S.routes[S.mode],m=S.mode;if(!r||r.kap||!CFG.key||canliR(r)||S.nav)return;r.kap=[];try{let K=await kapaliBul(r,0,18e4);if(id!==S.req||!K.length)return;r.kap=K;const M=MODES.find(x=>x.id===m);
  if(M&&!r.fixed&&from){S.kapali=[...(S.kapali||[]),...K.map(k=>k.c)].slice(-20);const y=await fetchRoute(M,from,S.dest,null,r.via);if(id!==S.req)return;const Q=await kapaliBul(y,0,18e4);if(id!==S.req)return;if(!Q.length){Object.assign(y,{via:r.via,kap:[],tried:r.tried},m==='viraj'?{curvy:curviness(y).deg,name:'Virajlı',noLive:true}:{});S.routes[m]=y;cards();draw();msg('Rotada kapalı yol vardı, etrafından geçen yol çizildi.',8000);return}K=r.kap=Q}
  kapUI()}catch{r.kap=null}}
function kapUI(){const r=S.routes[S.mode],k=r?.kap?.[0];$('kapP').textContent=k?'Dikkat: '+kapT(k):'';show('kapP',!!k&&!S.nav)}
async function kapaliNav(n){const r=n.r;if(!CFG.key||S.sim||canliR(r)||n.kapB||Date.now()-(n.kapAt||0)<3e5)return;n.kapAt=Date.now();n.kapB=true;try{const K=(await kapaliBul(r,n.at+100,n.at+4e4)).filter(k=>k.at>n.at+50&&!(n.kapS||[]).some(c=>dist(c,k.c)<80));if(S.nav!==n||!K.length)return;const k=K[0],t='Dikkat, '+kapT({...k,at:k.at-n.at});n.kapS=[...(n.kapS||[]),k.c];msg(t,12000);say(t.replace(/(\d) km/g,'$1 kilometre').replace(/(\d) m\b/g,'$1 metre'));
  if(!r.fixed&&MODES.some(m=>m.id===S.mode)){S.kapali=[...(S.kapali||[]),...K.map(x=>x.c)].slice(-20);n.last=0;await reroute(n.p,n.hd,'Kapalı yolun etrafından yeni yol çiziliyor…')}}catch{}finally{n.kapB=false}}
// rota hesaplanınca sırayla: şehir dışı yol, kapalı yol
async function planEk(from){await sehirDis(from);await kapaliPlan(from)}
setTimeout(linkBas);
