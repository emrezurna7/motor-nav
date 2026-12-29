'use strict';
// Ana ekran: kısayollar, hava, günün bilgisi, son gidilenler, sürüş kaydı
const load=(k,d)=>{try{return JSON.parse(store.get(k))||d}catch{return d}},save=(k,v)=>store.set(k,JSON.stringify(v));
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
function placeRow(icon,name,sub,fn){const b=el('button','place'),d=el('span',0,name);b.innerHTML='<svg class="i"><use href="#i-'+icon+'"/></svg>';if(sub)d.append(el('small',0,sub));b.append(d);b.onclick=fn;return b}
function quick(){const P=load('places',{});$('quick').replaceChildren(...[['home','Ev'],['work','İş'],['fuel','Benzinlik']].map(([k,t])=>{const b=el('button');ico(b,k,t);b.id='q-'+k;
 b.onclick=k==='fuel'?fuel:()=>{const p=load('places',{})[k];if(p)setDest(p.c,p.n);else{S.saving=k;msg((k==='home'?'Evini':'İş yerini')+' yukarıdan ara veya haritada dokun, buraya kaydedilsin.',0);$('q').focus()}};return b}))}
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
function rideWx(c,rain){ // en ciddi durum öne çıkar
 const k=c.weather_code,g=c.wind_gusts_10m,t=c.temperature_2m;
 if(k>=95)return['Fırtına var, bekle',1];if(k>=71&&k<=77||k===85||k===86)return['Kar var, sürme',1];if(k===56||k===57||k===66||k===67)return['Buzlu yağmur, sürme',1];
 if(g>=60)return['Çok sert rüzgâr',1];if(t<=3)return['Gizli buza dikkat',1];
 if(c.precipitation>0||k>=51&&k<=82)return['Yol ıslak, mesafeni artır',1];if(k===45||k===48)return['Sis var, yavaş sür',1];
 if(g>=40)return['Yan rüzgâra dikkat',1];if(rain>=50)return['3 saat içinde yağmur olabilir',1];
 if(t<10)return['Soğuk, kalın giyin',0];if(t>=33)return['Çok sıcak, sık su iç',0];return['Sürüş için uygun',0]}
async function weather(){const c=S.pos;if(!c||Date.now()-wxT.t<9e5)return;wxT.t=Date.now();
 try{const j=await getJSON('https://api.open-meteo.com/v1/forecast?latitude='+c[1].toFixed(2)+'&longitude='+c[0].toFixed(2)+'&current=temperature_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,is_day&hourly=precipitation_probability&forecast_hours=3&timezone=auto');
  const w=j.current,rain=Math.max(0,...j.hourly.precipitation_probability),[t,bad]=rideWx(w,rain);S.isDay=!!w.is_day;theme();
  const b=el('b',0,Math.round(w.temperature_2m)+'°'),d=el('div'),s=el('strong',bad?'bad':'',t);d.append(s,el('span',0,'Rüzgâr '+Math.round(w.wind_speed_10m)+' km/sa, yağmur ihtimali %'+rain));$('wx').replaceChildren(b,d);show('wx',true);sheet()}
 catch{wxT.t=Date.now()-8e5}}
// ---- tema
function theme(){const f=store.get('theme'),h=new Date().getHours(),day=S.isDay??(h>=7&&h<19),t=f||(day?'light':'dark');if(document.documentElement.dataset.theme===t&&S.theme===t)return;
 document.documentElement.dataset.theme=t;if(S.theme!==t){S.theme=t;map.setStyle(API[t==='dark'?'dark':'style'],{diff:false})}}
setInterval(()=>{if(document.hidden)return;theme();if(!S.nav)weather()},6e4);
// ---- sürüş kaydı
function logFix(p,speed){const n=S.log;if(!n)return;if(n.p){const d=dist(n.p,p);if(d>300)n.p=p;else if(d>8){n.m+=d;n.p=p}}else n.p=p;if(speed*3.6<250)n.max=Math.max(n.max,speed*3.6)}
function endLog(){const n=S.log;S.log=null;if(!n||n.m<300)return'';const r={t:n.t,m:Math.round(n.m),s:Math.round((Date.now()-n.t)/1000),max:Math.round(n.max),n:n.name};
 const L=load('rides',[]);L.unshift(r);save('rides',L.slice(0,100));store.set('odo',(+store.get('odo')||0)+r.m);rideBtn();return fD(r.m)+' yol, '+fT(r.s)+'. '}
const chainLeft=()=>{const k=+store.get('chain');return k>0?k*1000-((+store.get('odo')||0)-(+store.get('chainAt')||0)):null};
function rideBtn(){const o=+store.get('odo')||0,c=chainLeft();const fl=fuelLeft();show('ridesBtn',o||c!=null||fl!=null);$('ridesBtn').replaceChildren(el('span',0,'Sürüşlerim'),el('span',0,fl!=null&&fl<5e4?'Yakıt azaldı':c!=null&&c<=0?'Zinciri yağla':fD(o)));sheet()}
$('ridesBtn').onclick=()=>{const L=load('rides',[]),B=$('ridesBody'),o=+store.get('odo')||0,c=chainLeft(),T=el('div','tot');
 for(const[a,b]of[[fD(o),'toplam'],[L.length,'sürüş'],[Math.max(0,...L.map(r=>r.max)),'en yüksek km/sa']]){const d=el('div');d.append(el('b',0,a),el('span',0,b));T.append(d)}
 B.replaceChildren(T);
 const fl=fuelLeft();if(fl!=null){const r=el('div','ride'),d=el('div',0,'Depoyla yaklaşık '+fD(Math.max(0,fl))+' yol'),b=el('button',0,'Doldurdum');d.append(el('small',0,'Yalnızca navigasyonla giden yol sayılır'));b.onclick=()=>{filled();$('ridesBtn').click()};r.append(d,b);B.append(r)}
 if(c!=null){const r=el('div','ride'),d=el('div',0,c>0?'Zincir yağına '+fD(c)+' kaldı':'Zincir yağlama zamanı geldi'),b=el('button',0,'Yağladım');b.onclick=()=>{store.set('chainAt',+store.get('odo')||0);rideBtn();$('ridesBtn').click()};r.append(d,b);B.append(r)}
 for(const r of L){const x=el('div','ride'),d=el('div',0,r.n||'Sürüş');d.append(el('small',0,new Date(r.t).toLocaleDateString('tr-TR',{day:'numeric',month:'long',weekday:'long'})));x.append(d,el('span',0,fD(r.m)+', '+fT(r.s)));B.append(x)}
 if(!L.length)B.append(el('p',0,'Navigasyonla yaptığın sürüşler burada görünecek.'));show('rides',true)};
$('ridesX').onclick=()=>show('rides',false);
// ---- ayarlar
function openSet(){$('key').value=store.get('ttkey');$('style').value=CFG.style;$('theme').value=store.get('theme');$('chain').value=store.get('chain');$('range').value=store.get('range');$('sosPhone').value=phone();$('crash').checked=crashOn();for(const k in CAPS)$('cap_'+k).value=capOf(k);show('set',true);$('set').scrollTop=0}
$('gear').onclick=()=>{openSet();$('adv').open=false};$('setT').onclick=()=>{openSet();$('adv').open=true;$('adv').scrollIntoView()};$('setX').onclick=()=>show('set',false);
$('save').onclick=()=>{const ph=$('sosPhone').value.replace(/[^\d+]/g,'');if($('crash').checked&&ph.length<4&&!confirm('Yakının numarası boş. Kaza algılanırsa yalnızca gruba haber gider. Böyle kaydedilsin mi?'))return;
 store.set('sosPhone',ph.length>=4?ph:'');store.set('crash',$('crash').checked?'1':'0');if(N&&ph.length>=4)N.askSms();
 {const k=$('key').value.trim();store.set('ttkey',k);CFG.key=k||(ORTAK&&'ortak')}CFG.style=$('style').value;store.set('style',CFG.style);store.set('theme',$('theme').value);
 const ch=+$('chain').value;if(ch>0&&!(+store.get('chain')>0))store.set('chainAt',+store.get('odo')||0);store.set('chain',ch>0?ch:'');const rg=+$('range').value;if(rg>0&&!(+store.get('range')>0))store.set('tankAt',+store.get('odo')||0);store.set('range',rg>0?rg:'');S.fuelSaid=0;
 for(const k in CAPS)store.set('cap_'+k,$('cap_'+k).value);show('set',false);theme();rideBtn();if(S.dest&&!S.nav)plan();else msg('Kaydedildi.',2500)};
$('clrPlaces').onclick=()=>{store.set('places','');msg('Ev ve iş adresi silindi.')};
$('clrHist').onclick=()=>{if(!confirm('Son aramalar ve tüm sürüş kayıtları silinsin mi?'))return;for(const k of['recent','rides','odo','chainAt','tankAt'])store.set(k,'');recents();rideBtn();msg('Geçmiş silindi.')};
$('grip').onclick=()=>{const o=$('more').hidden;show('more',o);$('grip').setAttribute('aria-expanded',o);sheet()};
$('planX').onclick=()=>goHome();
// ---- yazarken öneri
let sugT;$('q').oninput=()=>{clearTimeout(sugT);const q=$('q').value.trim();if(q.length<3){show('results',false);return}
 sugT=setTimeout(async()=>{const c=origin()||map.getCenter().toArray();try{const j=await photon(q,c,4000);if($('q').value.trim()===q&&document.activeElement===$('q'))showPlaces(j)}catch{}},450)};
// Android geri tuşu: önce açık paneli kapat
window.__est.back=()=>{if(!$('sos').hidden)return true;if(!$('alert').hidden){show('alert',false);return true}for(const id of['offer','navMenu','hzNew','hzInfo','rides','set','talk','results'])if(!$(id).hidden){show(id,false);return true}if(S.nav)return false;if(!$('plan').hidden){if(S.adding){S.adding=false;show('results',false);$('q').value=S.destName;msg('');return true}goHome();return true}return false};
talkUI();quick();recents();tip();rideBtn();theme();offInit();
