'use strict';
// Kaza algılama: sürerken sert darbe + hemen ardından durup kalma. İkisi birden yoksa alarm vermez.
const Z={hist:[],hit:null,on:null,timer:null,wa:null};
const crashOn=()=>store.get('crash')==='1',phone=()=>store.get('sosPhone');
function hitG(g){if(!crashOn()||!S.nav||S.sim||Z.on)return;const now=Date.now(),before=Math.max(0,...Z.hist.filter(x=>now-x.t<10000).map(x=>x.v));if(before>=7)Z.hit={t:now,still:0}} // en az 25 km/sa
function sosFix(v){const now=Date.now();Z.hist.push({t:now,v});while(Z.hist.length&&now-Z.hist[0].t>12000)Z.hist.shift();
 const h=Z.hit;if(!h)return;if(v>=1.4){if(h.still||now-h.t>8000)Z.hit=null;return}
 if(!h.still){if(now-h.t>8000){Z.hit=null;return}h.still=now}
 if(now-h.still>=8000){Z.hit=null;sos('crash')}}
const sosText=()=>'EST Navi: '+(store.get('nick')||'Surucu').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i')+(Z.on==='crash'?' kaza yapmis olabilir.':' yardim istiyor.')+(S.pos?' Konum: https://maps.google.com/?q='+S.pos[1].toFixed(5)+','+S.pos[0].toFixed(5):'')+' Ulasamazsan 112yi ara.';
function sos(kind){if(Z.on)return;Z.on=kind;const s=kind==='crash'?30:10;show('sos',true);show('sosEnd',false);show('sosNo',true);
 $('sosT').textContent=kind==='test'?'Deneme':kind==='crash'?'İyi misin?':'Yardım çağrılıyor';
 $('sosP').textContent=kind==='test'?'Bu bir deneme, kimseye haber gitmeyecek.':phone()?'Süre bitince yakınına ve gruba konumun gidecek.':T.on?'Süre bitince gruba konumun gidecek.':'Kayıtlı yakının yok. 112’yi buradan arayabilirsin.';
 if(N)N.sos(s,kind==='test'?'':phone(),kind==='test'?'':sosText());else{Z.end=Date.now()+s*1000;Z.timer=setInterval(()=>sosTick(Math.ceil((Z.end-Date.now())/1000)),500);beep()}sosTick(s)}
function beep(){navigator.vibrate?.([600,300,600]);try{Z.wa=Z.wa||new AudioContext();const o=Z.wa.createOscillator();o.frequency.value=950;o.connect(Z.wa.destination);o.start();o.stop(Z.wa.currentTime+.35)}catch{}}
function sosTick(n){if(!Z.on||Z.on==='done')return;$('sosN').textContent=Math.max(0,n);if(n>0){if(!N)beep();return}
 clearInterval(Z.timer);const test=Z.on==='test',g=test?0:toAll({f:'sos',p:S.pos||null,k:Z.on});const txt=sosText();Z.on='done';Z.told=!test;
 $('sosN').textContent='';$('sosT').textContent=test?'Deneme tamam':'Yardım çağrısı';$('sosP').textContent=test?'Gerçek bir kazada bu anda konumun gönderilir.':(g?'Gruptaki '+g+' kişiye haber verildi. ':'')+(N&&phone()?'SMS gönderiliyor…':phone()?'Yakınına yazmak için aşağıdaki düğmeye bas.':g?'':'Haber verilecek kimse yok, 112’yi ara.');
 show('sosNo',false);show('sosEnd',true);const w=!N&&!test&&phone();show('sosSms',w);if(w)$('sosSms').href='sms:'+phone()+'?body='+encodeURIComponent(txt)}
function sosSent(st){const t={ok:'Yakınına SMS gitti.',perm:'SMS izni yok, mesaj gönderilemedi.',fail:'SMS gönderilemedi. 112’yi ara.'}[st];if(t&&Z.on==='done')$('sosP').textContent=$('sosP').textContent.replace('SMS gönderiliyor…',t)}
function sosStop(){const sent=Z.on==='done';clearInterval(Z.timer);Z.on=null;Z.hit=null;N?.sosCancel();show('sos',false);if(sent&&Z.tell&&Z.told)toAll({f:'ok'});Z.tell=false}
$('sosNo').onclick=()=>sosStop();$('sosClose').onclick=()=>{Z.tell=true;sosStop()};
$('sos112').onclick=()=>{if(N)N.dial('112');else location.href='tel:112'};$('sosBtn').onclick=()=>sos('manual');$('sosTest').onclick=()=>sos('test');
Object.assign(window.__est,{hit:hitG,sosTick,sosSent,sosNo:sosStop});
onMsg.sos=(id,d)=>{const f=friend(id);if(okPos(d.p)){f.p=d.p;f.t=Date.now();f.v=0;mark(f)}
 $('alertT').textContent=f.name+(d.k==='crash'?' kaza yapmış olabilir':' yardım istiyor');$('alertP').textContent=f.p?(S.pos?fD(dist(S.pos,f.p))+' uzakta. ':'')+'Önce onu ara, ulaşamazsan 112’ye konumunu bildir.':'Konumu gelmedi. Onu ara.';
 show('alertGo',!!f.p);$('alertGo').onclick=()=>{show('alert',false);if(S.nav)end();setDest(f.p,f.name)};show('alert',true);navigator.vibrate?.([500,200,500]);say($('alertT').textContent+'.')};
onMsg.ok=id=>{const f=F.get(id);show('alert',false);if(f)msg(f.name+' çağrıyı kapattı.',9000)};
$('alertX').onclick=()=>show('alert',false);$('alert112').onclick=$('sos112').onclick;
// Tarayıcıda darbe ölçümü (Android uygulamasında telefonun kendi sensörü kullanılır)
if(!N)window.addEventListener('devicemotion',e=>{const a=e.accelerationIncludingGravity;if(a&&Math.hypot(a.x,a.y,a.z)>39)hitG()});
async function motionOk(){try{if(!N&&crashOn()&&window.DeviceMotionEvent?.requestPermission)await DeviceMotionEvent.requestPermission()}catch{}}
