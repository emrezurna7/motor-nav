'use strict';
// Ana ekran: kısayollar, hava, günün bilgisi, son gidilenler, sürüş kaydı
const load=(k,d)=>{try{return JSON.parse(store.get(k))||d}catch{return d}},save=(k,v)=>store.set(k,JSON.stringify(v));
// h3 başlıkları arasında kalanları beyaz kutulara toplar
function grp(B){let c=null,h=false;for(const n of[...B.children]){if(n.tagName==='H3'){c=null;h=true;continue}if(n.matches('.seg,.tiles,canvas,.rz,#rideBack')||!h&&n.tagName==='BUTTON'){c=null;h=false;continue}if(!c){c=el('div','box');n.before(c)}c.append(n)}}
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
function placeRow(icon,name,sub,fn){const b=el('button','place'),d=el('span',0,name);b.innerHTML='<svg class="i"><use href="#i-'+icon+'"/></svg>';if(sub)d.append(el('small',0,sub));b.append(d);b.onclick=fn;return b}
function quick(){const P=load('places',{});$('quick').replaceChildren(...[['home','Ev'],['work','İş'],['fuel','Benzinlik']].map(([k,t])=>{const b=el('button');ico(b,k,t);b.id='q-'+k;
 b.onclick=k==='fuel'?fuel:()=>{const p=load('places',{})[k];if(p)setDest(p.c,p.n);else{S.saving=k;msg((k==='home'?'Evini':'İş yerini')+' yukarıdan ara veya haritada dokun, buraya kaydedilsin.',0);$('q').focus()}};return b}),$('freeBtn'))}
async function fuel(){const c=S.pos||map.getCenter().toArray();msg('Yakındaki benzinlikler aranıyor…',0);
 try{const d=.09,j=await getJSON('https://nominatim.openstreetmap.org/search?format=geojson&limit=30&bounded=1&addressdetails=1&accept-language=tr&q=%5Bfuel%5D&viewbox='+[c[0]-d*1.3,c[1]+d,c[0]+d*1.3,c[1]-d].map(x=>x.toFixed(3)));
  const L=j.features.map(f=>({n:f.properties.name||'Benzinlik',s:f.properties.address?.road||'',c:f.geometry.coordinates})).map(x=>({...x,d:dist(c,x.c)})).sort((a,b)=>a.d-b.d).slice(0,6);
  if(!L.length){msg('10 km çevrede kayıtlı benzinlik bulunamadı.');return}msg('');
  listResults(L.map(x=>placeRow('fuel',x.n,fD(x.d)+(x.s?', '+x.s:''),()=>{show('results',false);setDest(x.c,x.n)})))}
 catch{msg('Benzinlikler alınamadı. Biraz sonra tekrar dene.')}}
function listResults(rows){$('results').replaceChildren(...rows.map(r=>{const li=el('li');li.append(r);return li}));show('results',rows.length)}
function remember(c,n){if(!n)return;const L=load('recent',[]).filter(x=>x.n!==n&&dist(x.c,c)>30);L.unshift({c,n});save('recent',L.slice(0,8));recents()}
function recents(){const L=load('recent',[]).slice(0,3);$('recent').replaceChildren(...L.map(x=>placeRow('clock',x.n,'',()=>setDest(x.c,x.n))));show('recent',L.length);sheet()}
// ---- günün bilgisi
const dayNo=()=>{const d=new Date();return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5)};
let tipOff=0;function tip(){const t=TIPS[(dayNo()+tipOff)%TIPS.length];$('tipCat').textContent=(tipOff?'':'Günün bilgisi: ')+t[0];$('tipT').textContent=t[1];$('tipP').textContent=t[2];sheet()}
$('tipNext').onclick=()=>{tipOff++;tip()};
// ---- hava
const wxT={t:0};
// Hava: Alman meteorolojisinin ICON modeli (Türkiye'de ICON-EU, Windy'deki ile aynı). ICON görüş mesafesi vermediği için görüş ve sis best_match'ten gelir.
const WXM='&models=icon_seamless,best_match',sis=k=>k===45||k===48;
function wxBir(j){const H=j.hourly||{},h={};for(const k in H){const v=k.replace(/_(icon_seamless|best_match)$/,'');if(h[v])continue;const a=H[v+'_icon_seamless'],b=H[v+'_best_match'];
  h[v]=a||b?(a||b).map((x,i)=>v==='weather_code'&&sis(b?.[i])&&(x==null||x<=3)?b[i]:x??b?.[i]??null):H[k]}
 const c=j.current;if(c){if(c.visibility==null)c.visibility=h.visibility?.[0]??undefined;const k=h.weather_code?.[0];if(sis(k)&&c.weather_code<=3)c.weather_code=k}return{...j,hourly:h}}
function rideWx(c,rain){ // en ciddi durum öne çıkar
 const k=c.weather_code,g=c.wind_gusts_10m,t=c.temperature_2m;
 if(k>=95)return['Fırtına var, bekle',1];if(k>=71&&k<=77||k===85||k===86)return['Kar var, sürme',1];if(k===56||k===57||k===66||k===67)return['Buzlu yağmur, sürme',1];
 if(g>=60)return['Çok sert rüzgâr',1];if(t<=3)return['Gizli buza dikkat',1];
 if(c.precipitation>=2||c.visibility<1000)return['Görüş düşük, yavaş sür',1];if(c.precipitation>0||k>=51&&k<=82)return['Yol ıslak, mesafeni artır',1];if(k===45||k===48)return['Sis var, yavaş sür',1];
 if(g>=40)return['Yan rüzgâra dikkat',1];if(rain>=50)return['3 saat içinde yağmur olabilir',1];
 if(t<10)return['Soğuk, kalın giyin',0];if(t>=33)return['Çok sıcak, sık su iç',0];return['Sürüş için uygun',0]}
async function weather(){const c=S.pos;if(!c||Date.now()-wxT.t<9e5)return;wxT.t=Date.now();
 try{const j=wxBir(await getJSON('https://api.open-meteo.com/v1/forecast?latitude='+c[1].toFixed(2)+'&longitude='+c[0].toFixed(2)+'&current=visibility,temperature_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,is_day&hourly=precipitation_probability,visibility,weather_code&forecast_hours=3&timezone=auto'+WXM));
  const w=j.current,rain=Math.max(0,...j.hourly.precipitation_probability),[t,bad]=rideWx(w,rain);S.isDay=!!w.is_day;S.wet=w.precipitation>0||w.weather_code>=51;theme();
  const b=el('b',0,Math.round(w.temperature_2m)+'°'),d=el('div'),s=el('strong',bad?'bad':'',t);d.append(s,el('span',0,'Rüzgâr '+Math.round(w.wind_speed_10m)+' km/sa, yağmur %'+rain));$('wx').replaceChildren(b,d);show('wx',true);sheet()}
 catch{wxT.t=Date.now()-8e5}}
// ---- tema
function theme(){const f=store.get('theme'),h=new Date().getHours(),day=S.isDay??(h>=7&&h<19),t=f==='gunes'?(day?f:'dark'):f||(day?'light':'dark');$('gunBtn').setAttribute('aria-pressed',f==='gunes');S.isik?.();if(document.documentElement.dataset.theme===t&&S.theme===t)return;
 document.documentElement.dataset.theme=t;if(S.theme!==t){S.theme=t;map.setStyle(API[t==='dark'?'dark':'style'],{diff:false})}}
$('gunBtn').onclick=()=>{const on=store.get('theme')!=='gunes';store.set('theme',on?'gunes':'');theme();msg(on?S.theme==='gunes'?'Güneş modu açık. Yazılar koyu ve kalın, sürerken ekran en parlak.':'Güneş modu gündüz açılacak.':'Güneş modu kapandı.',4000)};theme();
setInterval(()=>{if(document.hidden)return;theme();if(!S.nav){weather();gezSync()}},6e4);
// ---- sürüş kaydı
function logFix(p,speed){const n=S.log;if(!n)return;if(n.p){const d=dist(n.p,p);if(d>300){n.p=p;trkAdd(n,p,true)}else if(d>8){if(!n.tk)trkAdd(n,n.p);n.m+=d;n.p=p;trkAdd(n,p)}}else n.p=p;if(speed*3.6<250)n.max=Math.max(n.max,speed*3.6);streak(n,speed)}
function endLog(){const n=S.log;S.log=null;if(!n||n.m<300)return'';const r={t:n.t,m:Math.round(n.m),s:Math.round((Date.now()-n.t)/1000),max:Math.round(n.max),n:n.name,mv:Math.round((n.mv||0)/1000),str:Math.round((n.str||0)/1000),...ridePack(n),...trkPack(n)};
 const L=load('rides',[]);L.unshift(r);ridesSave(L);store.set('odo',(+store.get('odo')||0)+r.m);rideBtn();remindSync();return fD(r.m)+' yol, '+fT(r.s)+'. '+statRide(r).trim()}
function rideBtn(){const u=bikeUrgent(true);show('bikeNote',!!u);ico($('bikeNote'),'moto',u);$('bikeBtn').classList.toggle('dot',!!u);$('bikeBtn').setAttribute('aria-label',u?'Motorum, '+u:'Motorum');sheet()}
$('ridesBtn').onclick=()=>{const L=load('rides',[]),B=$('ridesBody'),o=+store.get('odo')||0,T=el('div','tot');
 for(const[a,b]of[[fD(o),'toplam'],[L.length,'sürüş'],[Math.max(0,...L.map(r=>r.max)),'en yüksek km/sa']]){const d=el('div');d.append(el('b',0,a),el('span',0,b));T.append(d)}
 {const g=el('div','tiles'),D=load('gun',{}),X=load('stat',{}),G=load('gez',[]).length;for(const[k,i,s]of[['rapor','chart','Bu ay '+kmT(moSum(D,moOf(Date.now())).m)],['rekor','cup',X.uzun?'En uzun '+kmT(X.uzun.v):'Henüz yok'],['rozet','medal',Object.keys(load('rozet',{})).length+' / '+Object.keys(RZ).length],['gez','pin',G?G+' şehir':'Henüz yok'],['yaris','group',raceOn()?'Katılıyorsun':'Kapalı'],['yil','cal',String(new Date().getFullYear())]]){const b=btn('',()=>raporOpen(k));b.innerHTML='<svg class="i"><use href="#i-'+i+'"/></svg>';b.append(el('span',0,TAB[k]),el('small',0,s));g.append(b)}B.replaceChildren(T,g,el('h3',0,'Son sürüşler'))}
 for(const r of L){const x=el('button','ride');x.onclick=()=>rideDetail(r);const d=el('div',0,r.n||'Sürüş');d.append(el('small',0,new Date(r.t).toLocaleDateString('tr-TR',{day:'numeric',month:'long',weekday:'long'})));x.append(d,el('span',0,(r.sc?'Puan '+r.sc.n+', ':'')+fD(r.m)+', '+fT(r.s)));B.append(x)}
 if(!L.length)B.append(el('p',0,'Navigasyonla veya sürüş kaydıyla yaptığın sürüşler burada görünecek.'));grp(B);show('rides',true);$('rides').scrollTop=0};
$('ridesX').onclick=()=>show('rides',false);
// ---- ayarlar
const SECS={acil:1,harita:0,uyari:0,gorunum:1,kayit:0,trafik:1}; // 1: Kaydet düğmesi gerekir
function openSet(sec){for(const d of document.querySelectorAll('#set .sec')){d.hidden=!!sec&&d.dataset.s!==sec;d.querySelector('h3').hidden=!!sec;if(d.dataset.s===sec)$('setH').textContent=d.querySelector('h3').textContent}if(!sec)$('setH').textContent='Ayarlar';show('save',!sec||SECS[sec]);$('key').value=store.get('ttkey');$('style').value=CFG.style;$('theme').value=store.get('theme');$('sosPhone').value=phone();$('crash').checked=crashOn();for(const k in CAPS)$('cap_'+k).value=capOf(k);show('set',true);$('set').scrollTop=0}
$('setT').onclick=()=>openSet('trafik');$('setX').onclick=()=>show('set',false);
$('save').onclick=()=>{const ph=$('sosPhone').value.replace(/[^\d+]/g,'');if($('crash').checked&&ph.length<4&&!confirm('Yakının numarası boş. Kaza algılanırsa yalnızca gruba haber gider. Böyle kaydedilsin mi?'))return;
 store.set('sosPhone',ph.length>=4?ph:'');store.set('crash',$('crash').checked?'1':'0');if(N&&ph.length>=4)N.askSms();
 {const k=$('key').value.trim();store.set('ttkey',k);CFG.key=k||(ORTAK&&'ortak')}CFG.style=$('style').value;store.set('style',CFG.style);store.set('theme',$('theme').value);
 for(const k in CAPS)store.set('cap_'+k,$('cap_'+k).value);show('set',false);theme();rideBtn();if(S.dest&&!S.nav)plan();else msg('Kaydedildi.',2500)};
$('clrPlaces').onclick=()=>{store.set('places','');msg('Ev ve iş adresi silindi.')};
$('clrHist').onclick=()=>{if(!confirm('Son aramalar ve tüm sürüş kayıtları silinsin mi?'))return;{const b=bike(),k=kmNow(),f=appM()-(+store.get('tankAt')||0);save('bike',{...b,km:b.km==null?undefined:k,at:b.km==null?-k*1000:0});store.set('tankAt',-f)}for(const k of['recent','rides','odo','gun','stat','gez','gezP','gezC','rozet','board'])store.set(k,'');statInit();recents();rideBtn();msg('Geçmiş silindi.')};
// Panel parmağı izler: çizgiden ya da ev/iş sırasından yukarı çek açılır, aşağı çek kapanır. Dokunmak açmaz (klavye ve ekran okuyucu hariç).
function gripSet(o){show('more',o);$('grip').setAttribute('aria-expanded',o);sheet()}
{const H=$('home'),M=$('more'),G=$('grip');let d=null,yut=0,bitT;
 const son=o=>{clearTimeout(bitT);M.style.cssText='';H.classList.remove('cek');gripSet(o)};
 const basla=e=>{if(!e.isPrimary||e.button||!e.target.closest('#grip,#quick'))return;d={id:e.pointerId,y0:e.clientY,ys:[[e.timeStamp,e.clientY]],on:false}};
 const oynat=e=>{if(!d||e.pointerId!==d.id)return;let dy=d.y0-e.clientY;
  if(!d.on){if(Math.abs(dy)<6)return;clearTimeout(bitT);const h0=M.hidden?0:M.getBoundingClientRect().height;M.hidden=false;M.style.cssText='';d.tam=M.scrollHeight;d.h0=h0;d.y0-=Math.sign(dy)*6;d.on=true;H.classList.add('cek');try{H.setPointerCapture(d.id)}catch{}M.style.overflow='hidden'}
  d.ys.push([e.timeStamp,e.clientY]);if(d.ys.length>6)d.ys.shift();dy=d.y0-e.clientY;d.h=Math.max(0,Math.min(d.tam,d.h0+dy));M.style.height=d.h+'px';M.style.opacity=Math.min(1,.25+d.h/d.tam)};
 const birak=e=>{if(!d||e.pointerId!==d.id)return;const x=d;d=null;if(!x.on)return;yut=Date.now();
  const L=x.ys.filter(p=>e.timeStamp-p[0]<120),a=L.length>1?L[0]:x.ys[Math.max(0,x.ys.length-2)],v=(a[1]-e.clientY)/Math.max(16,e.timeStamp-a[0]),h=x.h??x.h0, // v: px/ms, yukarı artı
  esik=Math.min(56,x.tam*.3),o=v>.3?true:v<-.3?false:x.h0>0?x.h0-h<esik:h>esik; // yavaş çekişte bir parmak boyu yeter
  M.style.transition='height .2s ease-out,opacity .2s';M.style.height=(o?x.tam:0)+'px';M.style.opacity=o?1:.25;bitT=setTimeout(()=>son(o),210)};
 H.addEventListener('pointerdown',basla);addEventListener('pointermove',oynat);addEventListener('pointerup',birak);addEventListener('pointercancel',birak);
 H.addEventListener('click',e=>{if(Date.now()-yut<350){e.preventDefault();e.stopPropagation()}},true); // çekerken ev/iş açılmasın
 G.onclick=e=>{if(e.detail===0)gripSet(M.hidden)}}
$('planX').onclick=()=>goHome();
// ---- yazarken öneri
let sugT;$('q').oninput=()=>{clearTimeout(sugT);const q=$('q').value.trim();if(q.length<3){show('results',false);return}showPlaces(aramaSira(q,origin()||map.getCenter().toArray()));
 sugT=setTimeout(async()=>{const c=origin()||map.getCenter().toArray();const r=await oneriAra(q,c);if($('q').value.trim()===q&&document.activeElement===$('q'))showPlaces(r,r.servis||r.tam?null:ilceSatir(q,c))},450)};
// Android geri tuşu: önce açık paneli kapat
window.__est.back=()=>{if(!$('sos').hidden)return true;if(!$('alert').hidden){show('alert',false);return true}if(!$('tara').hidden){camStop();return true}for(const id of['hazir','yakin','surum','gez','ucret','ekran','rapor','detay','rotalar','bike','offer','navMenu','hzNew','hzInfo','rides','set','talk','katman','menu','results'])if(!$(id).hidden){show(id,false);return true}if(S.nav)return false;if(!$('plan').hidden){if(S.adding){S.adding=false;show('results',false);$('q').value=S.destName;msg('');return true}goHome();return true}return false};
talkUI();quick();recents();tip();rideBtn();theme();offInit();
