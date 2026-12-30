'use strict';
// 1.9 sürüş özellikleri: hazır mesajlar, hızlanınca düğme kilidi, gün batımı, yakındaki yerler, hazır motor rotaları
// ---- gruba hazır mesaj: tek dokunuş, karşı tarafta ekranda yazar ve kaskta okunur
const HM={yakit:'Yakıt lazım',mola:'Mola verelim',bekle:'Bekleyin',yavas:'Yavaşlayın',ariza:'Arıza var, durdum',geliyorum:'Geliyorum',tamam:'Tamam, devam',ben:'Beni geçin'};let hmAt=0;const hmIn=new Map();
function hmYolla(k){show('hazir',false);if(Date.now()-hmAt<1500)return;hmAt=Date.now();const n=toAll({f:'hm',k});msg(n?'Gönderildi: '+HM[k]+'.':'Gruba ulaşılamadı.',4000)}
onMsg.hm=(id,d)=>{if(typeof d.k!=='string'||!Object.hasOwn(HM,d.k)||Date.now()-(hmIn.get(id)||0)<1500)return;hmIn.set(id,Date.now());const f=F.get(id),who=T.links.get(id)?.fname||'Arkadaşın',m=f?.p&&S.pos&&!ago(f.t)?dist(S.pos,f.p):0,t=who+': '+HM[d.k]+'.'+(m>=300?' Arada '+fD(m)+' var.':'');msg(t,15000);say(t.replace(/ km/g,' kilometre').replace(/(\d) m /g,'$1 metre '))};
$('hmGrid').replaceChildren(...Object.entries(HM).map(([k,t])=>btn(t,()=>hmYolla(k))));$('hmX').onclick=()=>show('hazir',false);$('hmNav').onclick=$('hmTalk').onclick=()=>show('hazir',true);
// ---- hızlanınca kilit: Menü, bitir ve harita görünümü. SOS, Bildir, Mesaj ve mikrofon hep açık.
const KL={on:false,t:0,ac:0,basT:0},KLB='#navMore,#stop,#katBtn',kilitAyar=()=>store.get('kilit')!=='0';
function kilitUI(){const on=KL.on&&Date.now()>KL.ac;document.body.classList.toggle('kilit',on);return on}
function kilitFix(kmh){KL.t=Date.now();KL.on=kilitAyar()&&!!S.nav&&!S.sim&&(KL.on?kmh>=10:kmh>=20);kilitUI()}
setInterval(()=>{if(KL.on&&(!S.nav||Date.now()-KL.t>8000))KL.on=false;kilitUI()},1000); // GPS kesilirse kilitli kalma
const klBas=e=>e.target.closest?.(KLB);
document.addEventListener('pointerdown',e=>{const b=klBas(e);if(!b||!kilitUI())return;clearTimeout(KL.basT);KL.basT=setTimeout(()=>{KL.ac=Date.now()+15000;kilitUI();msg('Düğmeler 15 saniye açık.',4000)},900)},true);
for(const k of['pointerup','pointercancel'])document.addEventListener(k,()=>clearTimeout(KL.basT),true);
document.addEventListener('click',e=>{if(!klBas(e))return;if(KL.on&&KL.ac-Date.now()>14300||kilitUI()){e.preventDefault();e.stopPropagation();if(kilitUI())msg('Sürerken kilitli. Yavaşlayınca açılır, yolcu basılı tutarak açabilir.',4000)}},true); // açan basışın kendisi düğmeyi çalıştırmaz
$('kilitOn').checked=kilitAyar();$('kilitOn').onchange=e=>{store.set('kilit',e.target.checked?'1':'0');if(!e.target.checked){KL.on=false;kilitUI()}};
// ---- gün batımı: varmadan hava kararacaksa söyle (hesap telefonda yapılır)
function gunBat(c,t){ // [doğuş, batış] ms; kutup gecesinde null
 const J=t/864e5+2440587.5,n=Math.round(J-2451545-.0009+c[0]/360),j=n+.0009-c[0]/360,M=(357.5291+.98560028*j)%360,C=1.9148*Math.sin(M*rad)+.02*Math.sin(2*M*rad)+.0003*Math.sin(3*M*rad),l=(M+C+282.9372)%360,tr=2451545+j+.0053*Math.sin(M*rad)-.0069*Math.sin(2*l*rad),sd=Math.sin(l*rad)*Math.sin(23.4397*rad),cw=(Math.sin(-.833*rad)-Math.sin(c[1]*rad)*sd)/(Math.cos(c[1]*rad)*Math.cos(Math.asin(sd)));if(Math.abs(cw)>1)return null;const w=Math.acos(cw)/rad/360,ms=x=>(x-2440587.5)*864e5;return[ms(tr-w),ms(tr+w)]}
const saatT=t=>new Date(t).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'});
function gunNe(c,at){const now=Date.now(),g=gunBat(c,now);if(!g||now<g[0]||now>=g[1]||at<=g[1]+6e5)return null;const y=gunBat(c,g[0]+864e5);return y&&at>y[0]?null:{b:g[1],at}} // gece boyu süren çok uzun yolda uyarı anlamsız
function gunTip(){const r=S.routes[S.mode],g=r&&S.dest?gunNe(S.dest,Date.now()+r.time*1000):null;$('gunP').textContent=g?'Varmadan hava kararacak. Gün batımı '+saatT(g.b)+', varış '+saatT(g.at)+'.':'';show('gunP',!!g)}
function gunNav(n){if(S.sim||Date.now()-(S.gunAt||0)<6e4)return;S.gunAt=Date.now();const r=n.r,g=gunNe(S.dest||r.line[r.line.length-1],Date.now()+remain(r,n.at)*1000),k=g&&g.b-Date.now();if(!g||k>18e5||S.gunSaid===new Date().toDateString())return;S.gunSaid=new Date().toDateString();const t='Yaklaşık '+Math.max(1,Math.round(k/6e4))+' dakika sonra güneş batacak. Vardığında hava karanlık olacak.';msg(t,10000);say(t)}
// ---- yakındaki ihtiyaç yerleri: [ad, simge, OpenStreetMap türü, TomTom türü, arama sözleri]
const YK={benzin:['Benzinlik','fuel',['[amenity=fuel]'],'7311','benzinlik benzin benzinci benzinligi benzinlikler benzlik akaryakit petrol yakit|benzin istasyonu|petrol istasyonu|akaryakit istasyonu'],
 eczane:['Eczane','pin',['[amenity=pharmacy]'],'7326','eczane eczanesi eczaneler ezcane|nobetci eczane'],hastane:['Hastane','pin',['[amenity=hospital]'],'7321','hastane hastanesi hastahane hastaneler acil|acil servis|devlet hastanesi'],
 atm:['ATM','pin',['[amenity=atm]'],'7397','atm bankamatik|para cekme'],market:['Market','pin',['[shop=supermarket]','[shop=convenience]'],'7332,9361009,9361023','market marketler supermarket bakkal bufe tekel'],
 yemek:['Yemek','pin',['[amenity=restaurant]','[amenity=fast_food]'],'7315','yemek restoran restaurant lokanta kebapci donerci'],kafe:['Kafe','cup',['[amenity=cafe]'],'9376002,9376006','kafe cafe kahve kahveci'],
 wc:['Tuvalet','pin',['[amenity=toilets]'],'9932005','tuvalet wc lavabo'],polis:['Polis','pin',['[amenity=police]'],'7322','polis karakol jandarma|polis merkezi'],otel:['Otel','home',['[tourism=hotel]'],'7314','otel oteller hotel pansiyon konaklama'],
 servis:['Motor servisi','wrench',['[shop=motorcycle_repair]','[shop=motorcycle]'],'7310008','servis tamirci motorcu|motor servisi|motor tamircisi|motosiklet servisi|motosiklet tamircisi'],lastik:['Lastikçi','tire',['[shop=tyres]'],'7310007','lastikci lastik lastikciler|lastik tamiri'],
 park:['Motor parkı','moto',['[amenity=motorcycle_parking]'],'','motor parki|motosiklet parki']};
const YKM={benzin:'shell opet bp po total totalenergies aytemiz lukoil alpet sunpet kadoil moil tp|petrol ofisi|turkiye petrolleri',market:'migros bim a101 sok carrefour carrefoursa file hakmar tarim|a 101|tarim kredi',kafe:'starbucks'};
const sozler=s=>s.split('|').flatMap((p,i)=>i?[p]:p.split(' '));for(const k in YK)YK[k].w=sozler(YK[k][4]);let ykId=0;
// Yazılan bir ihtiyaç yeri mi? "en yakın benzlik" → {k:'benzin'}, "opet" → {k:'benzin',m:'opet'}. Yer adları (Eceabat gibi) ele geçirilmez.
function turBul(q){const f=katla(q).replace(/^((en|bana|bir) )*(yakin(daki|da|imdaki|lardaki)?|cevredeki) ?/,'').replace(/ (nerede|ara|bul|goster|lazim|var mi)$/,'').trim();if(f.length<2)return null;
 for(const k in YK)if(YK[k].w.includes(f))return{k};for(const k in YKM)if(sozler(YKM[k]).includes(f))return{k,m:f};
 if(f.length<4||yerBul(q).tam.length)return null;for(const k in YK)if(YK[k].w.some(w=>w.startsWith(f)))return{k};
 let b=null;for(const k in YK)for(const w of YK[k].w){const h=w[0]===f[0]&&w.length>4?harfFark(f,w,hataPay(f.length)):9;if(h<=hataPay(f.length)&&(!b||h<b.h))b={k,h}}return b&&{k:b.k}}
const marka=(n,m)=>!m||(' '+katla(n)+' ').includes(' '+({po:'petrol ofisi',tp:'turkiye petrolleri',a101:'a101'}[m]||m).trim()+(m.length>3?'':' '));
async function yakinOsm(k,c,m,dur,ara){let L=[];for(const d of[.008,.032,.128,.4]){L=[];const seen=new Set();for(const q of YK[k][2]){const j=await nomiFuel('https://nominatim.openstreetmap.org/search?format=geojson&limit=40&bounded=1&addressdetails=1&extratags=1&accept-language=tr&q='+encodeURIComponent(q)+'&viewbox='+[c[0]-d*1.3,c[1]+d,c[0]+d*1.3,c[1]-d].map(x=>x.toFixed(3)));if(dur())return L;
   for(const f of j.features){const p=f.properties,g=f.geometry.coordinates,h=p.osm_type+p.osm_id;if(seen.has(h)||!marka(p.name,m))continue;seen.add(h);const e=p.extratags||{},a=p.address||{};L.push({c:g,d:dist(c,g),n:p.name||YK[k][0],s:[a.road,a.town||a.city_district||a.suburb].filter(Boolean).join(', '),tel:String(e.phone||e['contact:phone']||e['contact:mobile']||'').split(';')[0].replace(/[^\d+]/g,''),ac:e.opening_hours==='24/7'?true:null,mag:q==='[shop=motorcycle]'})}}
   ara.L=L;if(L.filter(x=>x.d<d*1.05e5).length>=4)break} // kutunun dışında daha yakını kalmış olamaz
 return L}
async function yakinTom(k,c,m){if(!tomVar()||!YK[k][3])return[];const j=await getJSON('https://api.tomtom.com/search/2/nearbySearch/.json?key='+CFG.key+'&lat='+c[1].toFixed(4)+'&lon='+c[0].toFixed(4)+'&radius=50000&limit='+(m?60:20)+'&categorySet='+YK[k][3]+'&language=tr-TR&openingHours=nextSevenDays',{},6000),now=new Date(),t=x=>+new Date(x.date+'T00:00')+x.hour*36e5+x.minute*6e4;
 return(j.results||[]).flatMap(r=>{const a=r.address||{},p=r.poi||{},e=r.entryPoints?.find(x=>x.type==='main')?.position||r.position,T=p.openingHours?.timeRanges;if(!e||!Number.isFinite(e.lat)||!Number.isFinite(e.lon)||!marka(p.name,m))return[];const g=[e.lon,e.lat];
  return[{c:g,d:dist(c,g),n:p.name||YK[k][0],s:[a.streetName,a.municipalitySubdivision||a.municipality].filter(Boolean).join(', '),tel:String(p.phone||'').replace(/[^\d+]/g,''),ac:T?.length?T.some(x=>t(x.startTime)<=now&&now<t(x.endTime)):null}]})}
// Kuş uçuşu yakın olan, bölünmüş yol veya deniz yüzünden uzak kalabilir: sıra gerçek yol uzunluğuna göre
async function yakinYol(L,c){try{const n=S.nav,o={lon:c[0],lat:c[1]};if(n&&n.hd!=null){o.heading=Math.round(n.hd+360)%360;o.heading_tolerance=60}
  const j=await getJSON(API.route.replace('route','sources_to_targets'),{method:'POST',body:JSON.stringify({sources:[o],targets:L.map(x=>({lon:x.c[0],lat:x.c[1]})),costing:'motorcycle'})},5000);j.sources_to_targets[0].forEach((r,i)=>{if(r&&r.distance>0){L[i].y=r.distance*1000;L[i].t=r.time}})}catch{}
 return L.sort((a,b)=>(a.y??a.d*1.4)-(b.y??b.d*1.4))}
let ykSon=null;
async function yakinGetir(k,m,c,dur=()=>false){if(ykSon&&ykSon.k===k&&ykSon.m===m&&Date.now()-ykSon.t<12e4&&dist(c,ykSon.c)<150)return ykSon.L;
 const T=yakinTom(k,c,m).catch(()=>null),ara={L:null},O=yakinOsm(k,c,m,dur,ara).catch(()=>ara.L),t=await T;let o=await(t?.length>=4?Promise.race([O,new Promise(r=>setTimeout(()=>r(ara.L),3500))]):O);if(!t&&!o||!o&&!t.length)throw 0;
 const L=(t||[]).slice();for(const x of o||[]){const W=katla(x.n).split(' ').filter(w=>w.length>1);const e=L.find(y=>{const d=dist(x.c,y.c);return d<25||d<150&&(x.n===YK[k][0]||W.some(w=>katla(y.n).split(' ').includes(w)&&!YK[k].w.includes(w)))});if(!e)L.push(x);else{if(e.ac==null)e.ac=x.ac;if(e.tel.length<7)e.tel=x.tel}}
 const R=(await yakinYol(L.filter(x=>x.d<5e4).sort((a,b)=>a.d-b.d).slice(0,15),c)).slice(0,12);if(!dur())ykSon={k,m,c,t:Date.now(),L:R};return R}
const ykUzak=x=>x.y!=null?fD(x.y)+', '+fT(x.t):'Kuş uçuşu '+fD(x.d),ykAc=x=>x.ac==null?'':x.ac?'Şu an açık':'Kayda göre şu an kapalı',ykYer=()=>S.nav?.p||S.pos||map.getCenter().toArray();
// Arama kutusunda: yazarken en yakın beş yer. Boş kutuya dokununca hazır düğmeler.
let ykO=0;
async function yakinOner(t,q){const id=++ykO,dur=()=>id!==ykO||$('q').value.trim()!==q,A=YK[t.k],ad=(t.m?q:A[0]),hep=placeRow(A[1],'En yakın '+(t.m?ad:ad==='ATM'?ad:ad.toLocaleLowerCase('tr'))+' listesi','Aranıyor…',()=>yakinAc(t.k,t.m));listResults([hep]);
 await new Promise(r=>setTimeout(r,450));if(dur())return;let L;try{L=await yakinGetir(t.k,t.m,ykYer(),dur)}catch{if(!dur())hep.querySelector('small').textContent='Liste alınamadı. Yeniden denemek için dokun.';return}
 if(dur()||$('results').hidden)return;hep.querySelector('small').textContent=L.length?'Telefon ve açık bilgisi için dokun':'50 km çevrede kayıtlı yer yok';listResults([...L.slice(0,5).map(x=>placeRow(A[1],x.n,[ykUzak(x),ykAc(x),x.s].filter(Boolean).join(', '),()=>{show('results',false);$('q').blur();setDest(x.c,x.n)})),hep])}
function yakinDugme(){if($('q').value||S.saving||S.adding||S.nav)return;const w=el('div','ykd'),s=el('div','seg');s.append(...['benzin','eczane','hastane','atm','market','yemek','kafe','wc','lastik','servis'].map(k=>btn(YK[k][0],()=>{$('q').blur();show('results',false);yakinAc(k)})));w.append(el('small',0,'En yakın'),s);listResults([w])}
$('q').addEventListener('focus',yakinDugme);
async function yakinAra(k,m){const id=++ykId,c=ykYer(),B=$('yakinB'),W=(...x)=>{if(id===ykId)B.replaceChildren(...x)};if(!m)store.set('yakin',k);for(const b of $('yakinS').children)b.setAttribute('aria-pressed',b.dataset.k===k);W(el('p',0,'Aranıyor…'));
 try{const L=await yakinGetir(k,m,c,()=>id!==ykId),ad=m?m.toLocaleUpperCase('tr'):YK[k][0]==='ATM'?'ATM':YK[k][0].toLocaleLowerCase('tr');if(!L.length){W(el('p',0,'50 km çevrede haritaya kayıtlı '+ad+' yok.'));return}
  W(...(S.pos?[]:[el('p',0,'Konumun alınamadı, haritanın ortasına en yakın yerler gösteriliyor.')]),...(k==='eczane'?[el('p',0,'Hangi eczanenin nöbetçi olduğu haritada yazmaz. Gece ve pazar günü gitmeden ara.')]:[]),
   ...L.map(x=>{const w=el('article','box gz'),r=el('div','gzb');w.append(el('h3',0,x.n),el('small',0,ykUzak(x)+(x.s?', '+x.s:'')));if(x.ac!=null)w.append(el('small',0,ykAc(x)));if(x.mag)w.append(el('small',0,'Motosiklet mağazası, serviste bakıp bakmadığını sor'));if(x.tel.length>=7)r.append(btn('Ara',()=>{if(N?.dial)N.dial(x.tel);else location.href='tel:'+x.tel}));r.append(btn('Git',()=>yakinGit(x),'main'));w.append(r);return w}),el('p','gzs','Liste harita kayıtlarından gelir, eksik veya eski olabilir. Uzaksa gitmeden ara.'))
 }catch{W(el('p',0,'Liste alınamadı. İnternetini kontrol et.'),btn('Tekrar dene',()=>yakinAra(k,m)))}}
async function yakinGit(x){show('yakin',false);closePages();const n=S.nav;if(!n){S.adding=false;setDest(x.c,x.n);return}if(n.r.fixed||S.stops.length>=5){end();setDest(x.c,x.n);return}
 S.stops.unshift({c:x.c,n:x.n});stopsUI();n.last=0;await reroute(n.p||S.pos,n.hd,x.n+' için yol hesaplanıyor…')}
function yakinAc(k,m){msg('');ykO++;show('results',false);show('navMenu',false);show('yakin',true);$('yakin').scrollTop=0;yakinAra(YK[k]?k:YK[store.get('yakin')]?store.get('yakin'):'benzin',YK[k]?m:'')}
$('yakinS').replaceChildren(...Object.entries(YK).map(([k,v])=>{const b=btn(v[0],()=>yakinAra(k));b.dataset.k=k;return b}));$('yakinX').onclick=()=>{ykId++;show('yakin',false)};$('navYakin').onclick=()=>yakinAc();
// ---- hazır motor rotaları: [ad, il, noktalar "enlem,boylam", km, neden, kış uyarısı]. Hepsi yol servisiyle denendi.
const HR=[
 ['Sakar Geçidi ve Datça','Muğla','37.20,28.36 37.05,28.33 36.86,28.27 36.73,27.69 36.685,27.375',163,'Sakar virajlarından Gökova\'ya iniş, sonra yarımadanın ucundaki Knidos'],
 ['Likya sahili','Muğla, Antalya','36.62,29.12 36.265,29.41 36.20,29.64 36.245,29.985 36.37,30.29',197,'Fethiye, Kalkan, Kaş, Demre ve Finike. Uzun bölümü denizin hemen üstünde'],
 ['Silifke Gazipaşa sahili','Mersin, Antalya','36.37,33.93 36.14,33.33 36.08,32.84 36.27,32.32',227,'Anamur çevresinde bitmeyen virajlar ve muz bahçeleri'],
 ['Köprülü Kanyon','Antalya','36.94,31.17 37.19,31.18',40,'Nehir boyunca çam ormanı, sonunda Roma köprüsü'],
 ['Karaburun yarımadası','İzmir','38.32,26.64 38.52,26.60 38.64,26.51 38.66,26.36 38.32,26.31',145,'Az trafik, bol viraj, sürekli deniz'],
 ['Bozdağ geçişi','Manisa, İzmir','38.48,28.14 38.34,28.10 38.25,28.06 38.23,27.97',56,'Salihli\'den dağa tırmanış, inişte Birgi konakları',1],
 ['Assos sahili','Çanakkale','39.55,26.62 39.49,26.34 39.48,26.07',61,'Zeytinliklerin arasında dar sahil yolu, sonunda Babakale'],
 ['Gelibolu yarımadası','Çanakkale','40.41,26.67 40.18,26.36 40.05,26.18',90,'Boğaz kıyısı ve şehitlikler, sakin ve düzgün yol'],
 ['Kapıdağ turu','Balıkesir','40.40,27.79 40.46,27.73 40.52,27.85 40.49,27.98 40.38,27.88',83,'Yarımadayı dolaşır, çok virajlı ve deniz manzaralı'],
 ['Uçmakdere','Tekirdağ','40.97,27.51 40.80,27.37 40.61,27.11',67,'Kumbağ\'dan sonra uçurum kenarı virajlar, bağlar ve deniz'],
 ['Şile ve Ağva','İstanbul','41.02,29.23 41.17,29.61 41.14,29.86',84,'Şehre en yakın orman ve Karadeniz yolu'],
 ['Abant, Göynük, Taraklı','Bolu, Sakarya','40.735,31.61 40.61,31.28 40.46,31.21 40.40,30.79 40.40,30.49',140,'Göl, orman ve üç eski Osmanlı kasabası',1],
 ['Yedigöller','Bolu, Zonguldak','40.735,31.61 40.94,31.75 41.16,31.93',99,'Orman içinde çok virajlı, dar yol. Sonbaharda en güzel hali',1],
 ['Ilgaz geçidi','Kastamonu, Çankırı','41.38,33.78 41.05,33.73 40.92,33.63',66,'Geniş virajlı dağ yolu, yazın serin',1],
 ['Amasra İnebolu sahili','Bartın, Kastamonu','41.75,32.39 41.86,32.72 41.89,33.00 41.97,33.76',178,'Karadeniz\'in en virajlı sahil yolu, küçük koylar. Yakıtını doldur'],
 ['İnebolu Sinop sahili','Kastamonu, Sinop','41.97,33.76 41.95,34.01 41.94,34.59 42.02,35.15',172,'Yeşil yamaçlar ve deniz, trafik çok az'],
 ['Zigana eski yolu','Trabzon, Gümüşhane','41.00,39.72 40.81,39.61 40.64,39.40 40.46,39.48',107,'Eski İpek Yolu geçidi, iki yanda bambaşka iklim',1],
 ['Tortum vadisi','Erzurum','39.91,41.27 40.30,41.55 40.62,41.63 40.66,41.67',106,'Göl kıyısı, kanyon ve Türkiye\'nin en ünlü şelalelerinden biri',1],
 ['Eğirdir ve Kovada','Isparta','37.76,30.55 37.87,30.85 37.63,30.87 37.49,30.93',103,'İki göl, elma bahçeleri ve kanyon'],
 ['Kapadokya','Nevşehir','38.63,34.72 38.63,34.81 38.64,34.83 38.72,34.85 38.63,34.91 38.37,34.73',76,'Peribacaları arasından Avanos, Ürgüp ve Derinkuyu'],
 ['Ihlara vadisi','Aksaray, Nevşehir','38.37,34.03 38.25,34.30 38.30,34.26 38.37,34.73',103,'Hasan Dağı manzarası ve kanyon'],
 ['Munzur vadisi','Tunceli','39.11,39.55 39.36,39.21',60,'Berrak nehir boyunca kıvrılan vadi yolu',1],
 ['Van Gölü güneyi','Bitlis, Van','38.50,42.28 38.30,43.11 38.50,43.38',143,'Dağlarla göl arasında geniş yol, karşıda Akdamar',1]];
const hrP=h=>h[2].split(' ').map(x=>x.split(',').map(Number).reverse());
const HROPT={use_highways:.1,use_trails:0,use_ferry:0,exclude_unpaved:true};
async function hrAc(h,ters){if(RT.busy)return;RT.busy=true;const id=S.req,P=hrP(h);if(ters)P.reverse();msg('Rota hazırlanıyor…',0);try{const r=await leg(P,{opt:HROPT,rad:1500});if(id!==S.req)return;show('rotalar',false);await openFixed({...r,fixed:true},h[0]);if(S.fixed?.name===h[0]&&h[5]&&kisMi())msg('Kışın bu yol karlı veya kapalı olabilir. Çıkmadan yol durumunu öğren.',10000)}catch{if(id===S.req)msg('Rota alınamadı. İnternetini kontrol edip tekrar dene.')}finally{RT.busy=false;if(/hazırlanıyor…$/.test($('msg').textContent))msg('')}}
function hrBox(){const D=el('details','hr'),s=el('summary',0,HR.length+' hazır rotayı göster'),z=el('div');D.append(s,z);const o=S.pos,L=HR.map(h=>{const P=hrP(h),a=o?dist(o,P[0]):0,b=o?dist(o,P[P.length-1]):0;return{h,ters:b<a,d:Math.min(a,b)}}).sort((x,y)=>x.d-y.d);
 for(const{h,ters,d}of L){const w=el('div','ride'),t=el('div',0,h[0]);t.append(el('small',0,h[1]+', yaklaşık '+h[3]+' km'+(o&&d>2000?', başlangıcı '+fD(d)+' uzakta':'')),el('small',0,h[4]+'.'));if(h[5]&&kisMi())t.append(el('small','bad','Kışın kapalı olabilir'));w.append(t,btn('Aç',()=>hrAc(h,ters),'main'));z.append(w)}return D}
