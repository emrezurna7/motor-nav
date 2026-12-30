'use strict';
// Alt sekmeler, Menü sayfası (arama ile her özelliğe ulaşma) ve harita görünümü paneli
const PAGES=['hazir','yakin','surum','gez','ucret','ekran','rapor','detay','set','rotalar','bike','rides','menu','katman','talk','results'],closePages=()=>{for(const k of PAGES)show(k,false);$('q').blur()};
$('tabs').addEventListener('click',e=>{if(e.target.closest('button'))closePages()},true); // önce açık sayfa kapanır, sonra düğmenin kendi işi çalışır
$('tabMap').onclick=()=>rideBtn();
$('qrBtn').onclick=()=>{ekOpen();if(ekOk()&&!EK.on)ekScan()}; // bağlıyken yalnızca durumu gösterir
const tabNow=()=>[['menu','menuBtn'],['rotalar','rotaBtn'],['rides','ridesBtn'],['rapor','ridesBtn'],['bike','bikeBtn'],['set','menuBtn'],['ekran','qrBtn'],['ucret','menuBtn']].find(x=>!$(x[0]).hidden)?.[1]||'tabMap';
const tabUI=()=>{const n=tabNow();for(const b of $('tabs').children)b.id===n?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current')};
{const o=new MutationObserver(tabUI);for(const k of['menu','rotalar','rides','rapor','bike','set','ekran','ucret'])o.observe($(k),{attributes:true,attributeFilter:['hidden']})}tabUI();
$('katBtn').onclick=()=>show('katman',true);$('katmanX').onclick=()=>show('katman',false);
// ---- menü: [bölüm, simge, ad, alt yazı, arama sözcükleri, iş]. Bölümü boş olanlar yalnızca aramada çıkar.
const goBike=id=>()=>{$('bikeBtn').click();const h=[...$('bikeBody').querySelectorAll('h3')].find(h=>h.textContent===id);h?.scrollIntoView()},goLay=id=>()=>{$('tabMap').click();$(id).getAttribute('aria-pressed')==='true'||$(id).click()},goSet=k=>()=>openSet(k),goMap=f=>()=>{$('tabMap').click();f()};
const MN=[
 ['Birlikte','group','Grup ve sesli sohbet',()=>T.on?'Gruba bağlısın':odaAll().length?odaAll().length+' kayıtlı grubun var':'Arkadaşlarınla konuş, haritada görün','oda kalici sabit kod interkom telsiz arkadas mikrofon konum paylas bluetooth',()=>$('talkBtn').click()],
 ['Birlikte','cup','Kilometre yarışması',()=>raceOn()?'Katılıyorsun':'Kapalı','arkadas yaris siralama',()=>raporOpen('yaris')],
 ['Motorun','dash','Motor ekranı',()=>EK.st==='yayin'?'Bağlı':EK.on?'Bağlanıyor':'QR okut, harita motorun ekranına gelsin','qr yansit ayna motoplay cfmoto mirror gosterge ekran bagla easyconnect',()=>ekOpen()],
 ['Motorun','road','Köprü ve otoyol ücretleri','Otomatik gelir, yanlışsa düzelt','gecis ucreti hgs ogs gise tunel avrasya osmangazi para masraf',()=>ucOpen()],
 ['Motorun','wrench','Servis, lastikçi, motor parkı','Yakınındakileri bul','tamirci usta tamir ariza patlak park yeri bayi',()=>yakinAc()],
 ['Güvenlik','sos','Acil durum',()=>crashOn()?'Kaza algılama açık':'Kaza algılama kapalı','sos kaza sms yakin telefon 112',goSet('acil')],
 ['Güvenlik','warn','Yol uyarıları','Viraj, eğim, kasis ve hız kamerası','radar kamera cevirme bozuk dar ses',goSet('uyari')],
 ['Uygulama','sun','Görünüm','Gece modu ve yatış açısı','tema koyu acik karanlik renk gunes parlak karsitlik',goSet('gorunum')],
 ['Uygulama','traffic','Canlı trafik ve hız',()=>CFG.key?'Canlı trafik açık':'Canlı trafik kapalı','tomtom anahtar arac arasi serit hiz siniri tavan sakin gelismis',goSet('trafik')],
 ['Uygulama','dl','İnternetsiz harita','Bir bölgeyi önceden indir','cevrimdisi indir offline',goSet('harita')],
 ...(N?.update?[['Uygulama','dl','Güncelleme',()=>'Sürüm '+SURUM.ad+(suYeni()?', yeni sürüm var: '+suYeni().ad:''),'surum yeni guncelle versiyon indir',()=>suBak(true)]]:[]),
 ['Uygulama','trash','Kayıtlar','Geçmişi veya ev ve işi sil','temizle sil gizlilik',goSet('kayit')],
 ['','rec','Hedefsiz sürüş kaydı','','serbest gezinti kaydet basla',goMap(()=>msg('Alttaki "Kayda al" düğmesine dokununca başlar.'))],['','fuel','Yakındaki benzinlikler','','benzin yakit istasyon',goMap(()=>fuel())],['','warn','Tehlike bildir','','kaza yag cukur cevirme bildir',goMap(()=>$('hzBtn').click())],
 ['','route','Tur öner','Virajlı, deniz veya doğa manzaralı','olustur gidis donus halka gezi sahil orman kiyi',()=>$('rotaBtn').click()],['','loc','Hava haritası','Yağmur, sıcaklık, rüzgâr','ruzgar yagmur kar bulut windy icon tahmin',goMap(()=>{if(Y.on!=='hava')$('havaBtn').click()})],['','dash','Pil tasarrufu','','batarya sarj ekran',goMap(()=>$('pilBtn').click())],['','map','Hazır motor rotaları','','turkiye populer viraj sahil tur kutuphane',()=>{$('rotaBtn').click();const d=document.querySelector('.hr');d.open=true;d.scrollIntoView()}],['','star','Favori rotalar','','kayitli kaydedilen',()=>$('rotaBtn').click()],['','file','GPX dosyası aç','','ice aktar rota dosya',()=>$('rotaBtn').click()],['','curve','Haritada virajlı yollar','','kivrimli kesif',goLay('vkBtn')],['','bump','Haritada yol kalitesi','','bozuk asfalt kasis cukur',goLay('ykBtn')],['','cube','3 boyutlu harita','','3d 2d bina duz',goMap(()=>show('katman',true))],
 ['','fuel','Yakıt ve menzil','','benzin depo tuketim litre masraf',goBike('Yakıt')],['','tire','Lastik basıncı','','psi hava teker',goBike('Lastik basıncı')],['','wrench','Bakım takvimi','','yag filtre zincir balata servis',goBike('Bakım takvimi')],
 ['','chart','Kilometre raporu','','gunluk haftalik aylik istatistik',()=>raporOpen('rapor')],['','flag','Aylık hedef','','hedef kilometre',()=>raporOpen('rapor')],['','cup','Rekorlar','','en uzun surus suresi',()=>raporOpen('rekor')],['','medal','Rozetler','','basari odul',()=>raporOpen('rozet')],['','pin','Gezdiğim şehirler','','ulke il gezdiklerim',()=>raporOpen('gez')],['','cal','Yıl özeti','','resim paylas yil sonu',()=>raporOpen('yil')],['','road','Son sürüşler','','puan viraj yatis fren analiz gecmis surus puani',()=>$('ridesBtn').click()]];
const plain=s=>s.toLocaleLowerCase('tr').replace(/[ıİğüşöçâ’']/g,c=>({'ı':'i','ğ':'g','ü':'u','ş':'s','ö':'o','ç':'c','â':'a'}[c]||''));
function menuRow([,ic,t,s,,fn]){const b=placeRow(ic,t,typeof s==='function'?s():s,fn);b.classList.add('mn');b.insertAdjacentHTML('beforeend','<svg class="i go"><use href="#i-next"/></svg>');return b}
function menuUI(){const q=plain($('mq').value.trim()),B=$('menuBody');B.replaceChildren();if(q){const w=q.split(/\s+/),L=MN.map(m=>[m,plain(m[2]),plain(m[4]+' '+(typeof m[3]==='string'?m[3]:''))]).filter(m=>w.every(x=>(m[1]+' '+m[2]).includes(x))).sort((a,b)=>b[1].includes(q)-a[1].includes(q)),d=el('div','box');d.append(...L.map(m=>menuRow(m[0])));B.append(L.length?d:el('p',0,'Bulunamadı. Başka bir sözcük dene, örneğin yakıt, viraj veya grup.'));return}
 for(const g of new Set(MN.map(m=>m[0]).filter(Boolean))){const d=el('div','box');d.append(...MN.filter(m=>m[0]===g).map(menuRow));B.append(el('h3',0,g),d)}
 B.append(el('p','credit','Harita: OpenFreeMap, OpenStreetMap. Rota: Valhalla, TomTom. Arama: Photon, Nominatim. Hava: Open-Meteo.'))}
$('mq').oninput=menuUI;$('menuForm').onsubmit=e=>{e.preventDefault();$('mq').blur()};$('menuBtn').onclick=()=>{$('mq').value='';menuUI();show('menu',true);$('menu').scrollTop=0};
new MutationObserver(()=>{if(!$('menu').hidden&&$('set').hidden)menuUI()}).observe($('set'),{attributes:true,attributeFilter:['hidden']});new MutationObserver(()=>{if(!$('menu').hidden&&$('ekran').hidden)menuUI()}).observe($('ekran'),{attributes:true,attributeFilter:['hidden']}); // ayar değişince alt yazılar yenilensin
