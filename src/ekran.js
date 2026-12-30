'use strict';
// Motorun ekranı (CFMOTO MotoPlay): QR okut, bağlan, dönüş ve harita bilgisini Android'e ver. Resmi Android çizer (DashPaint).
const EK={on:false,st:'',sent:new Set(),route:null,cam:null,loop:0};
const ekOk=()=>!!(N&&N.dash);
__est.ekran=(s,t)=>{const was=EK.st;EK.st=s;EK.on=s!=='hata';if(!EK.on)EK.sent.clear();ekUI(t);if(EK.on)ekPush();if(s==='yayin'&&was!==s)msg('Navigasyon motorunun ekranında.');else if(s==='hata'&&$('ekran').hidden)msg('Motor ekranı: '+t,9000)};
function ekUI(t){if(t!=null)$('ekState').textContent=t;$('ekState').dataset.s=EK.st;show('ekState',!!$('ekState').textContent);show('ekStop',EK.on);show('ekHata',EK.st==='hata'&&!!N?.copyLog);show('ekScan',!EK.on);show('ekAgain',!EK.on&&!!store.get('ekQr'));show('ekPick',!EK.on)}
function ekOpen(){show('ekran',true);const a=ekOk();show('ekApp',a);show('ekWeb',!a);$('ekMar').value=store.get('ekMar')||'0';ekUI()}
const qrNe=t=>/downsdk|\/down\b|download/i.test(t)?'Bu, uygulama indirme QR’ı; bağlantı QR’ı değil.':/vin:|engine:/i.test(t)?'Bu, motorun kimlik QR’ı; bağlantı QR’ı değil.':/action=128|[?&]bm=/i.test(t)?'Motor, telefonun kendi internet paylaşımına bağlanmak istiyor. Bu bağlantı QR’ı henüz desteklenmiyor.':'Bu QR bağlantı QR’ı değil.';
function ekGo(raw){ // yalnızca bağlantı bilgisi olan QR
 if(!/[?&]ssid=./i.test(raw)){ekUI(qrNe(raw)+' Motorda MotoPlay sayfasındaki QR’ı okut.');return false}
 store.set('ekQr',raw);EK.sent.clear();EK.route=null;EK.last='';EK.on=true;EK.st='wifi';ekUI('Motorun ağına bağlanılıyor…');N.dashDraw('bosluk','',+(store.get('ekMar')||0),0);N.dash(raw);return true}
function ekStop(){N.dashStop();EK.on=false;EK.st='';EK.sent.clear();ekUI('Bağlantı kesildi.')}
// ---- QR okuma
// Asıl okuyucu ZXing (dalgalı, parlak ve ters renkli ekranı da okur); açılmazsa jsQR
let qrLib;const qrJs=u=>new Promise((r,x)=>{const s=document.createElement('script');s.src=u;s.onload=r;s.onerror=()=>x(new Error(u));document.head.append(s)});
const qrLoad=()=>qrLib||(qrLib=(async()=>{try{if(!window.ZXingWASM)await qrJs('zxing.js');const w=Uint8Array.from(atob(ZXW),c=>c.charCodeAt(0));await ZXingWASM.prepareZXingModule({overrides:{wasmBinary:w.buffer},fireImmediately:true});EK.zx=true}catch(e){console.warn('zxing',e);await qrJs('jsqr.js')}})().catch(e=>{qrLib=null;throw e}));
const zxOku=async(im,o)=>(await ZXingWASM.readBarcodes(im,{formats:['QRCode'],maxNumberOfSymbols:4,...o})).map(x=>x.text).filter(Boolean);
async function qrRead(src,w,h,max,tur=0,zor){const k=Math.min(1,max/Math.max(w,h)),c=EK.cv||(EK.cv=document.createElement('canvas'));c.width=Math.round(w*k);c.height=Math.round(h*k);const g=c.getContext('2d');g.drawImage(src,0,0,c.width,c.height);const im=g.getImageData(0,0,c.width,c.height);
 if(!EK.zx)return window.jsQR(im.data,c.width,c.height,{inversionAttempts:'attemptBoth'})?.data||'';
 const L=await zxOku(im,{tryHarder:true,binarizer:tur%2?'GlobalHistogram':'LocalAverage'}),q=L.find(qrAdres)||L[0]||'';if(q||!zor)return q; // yan yana iki QR varsa bağlantı olanı
 const G=new Uint8Array(c.width*c.height),d=im.data;for(let i=0,j=0;j<G.length;i+=4,j++)G[j]=(d[i]*77+d[i+1]*150+d[i+2]*29)>>8; // parlak ve bulanık ekran: qrzor.js
 for(const a of QZ.adaylar(G,c.width,c.height)){const r=QZ.resim(a),t=(await zxOku(new ImageData(r.data,r.width,r.height),{tryInvert:false}))[0];if(t)return t}return''}
// QR'daki yazı: motorun adresi veya düz Wi-Fi kodu (WIFI:S:ad;P:şifre;;)
function qrAdres(t){t=String(t||'').trim();if(/^WIFI:/i.test(t)){const m={};for(const x of t.slice(5).match(/(?:\\.|[^;\\])+/g)||[]){const i=x.indexOf(':');if(i>0)m[x.slice(0,i).toUpperCase()]=x.slice(i+1).replace(/\\(.)/g,'$1')}return m.S?'http://wifi/?ssid='+encodeURIComponent(m.S)+'&pwd='+encodeURIComponent(m.P||''):''}return/[?&]ssid=[^&]/i.test(t)?t:''}
function camStop(){clearTimeout(EK.loop);EK.cam?.getTracks().forEach(t=>t.stop());EK.cam=null;$('ekVid').srcObject=null;show('tara',false)}
// Ayarlar birlikte gönderilir; tek tek gönderilince önceki ayar düşebiliyor
const netle=(t,o)=>t.applyConstraints({advanced:[{...Object.assign(EK.ay||(EK.ay={}),o)}]}).catch(()=>{});
const isikAy=(C,i)=>{const e=C.exposureCompensation;return e&&e.min<0?{exposureCompensation:Math.max(e.min,[-1,-2,0][i%3])}:null}; // ekran karanlıkta parlayıp taşıyor: biraz kıs
function camAyar(m){ // yakınlaştırma, ışık, parlaklık ve netleme: telefon destekliyorsa
 const t=m.getVideoTracks()[0],C=t?.getCapabilities?.()||{},z=$('taraZ'),f=$('taraF'),ilk={};EK.ay={};EK.kab=C;if(C.focusMode?.includes('continuous'))ilk.focusMode='continuous';
 show('taraZ',!!(C.zoom&&C.zoom.max>C.zoom.min));if(C.zoom){z.min=C.zoom.min;z.max=Math.min(C.zoom.max,C.zoom.min*6);z.step=C.zoom.step||.1;ilk.zoom=Math.min(+z.max,Math.max(C.zoom.min,2));z.value=ilk.zoom;z.oninput=()=>netle(t,{zoom:+z.value})}
 Object.assign(ilk,isikAy(C,0));if(Object.keys(ilk).length)netle(t,ilk);
 show('taraF',!!C.torch);f.setAttribute('aria-pressed',false);f.onclick=()=>{const on=f.getAttribute('aria-pressed')!=='true';f.setAttribute('aria-pressed',on);netle(t,{torch:on})};
 $('ekVid').onclick=e=>{const r=e.target.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;if(C.focusMode?.includes('single-shot'))netle(t,{focusMode:'single-shot',...(C.pointsOfInterest!==undefined?{pointsOfInterest:[{x,y}]}:{})}).then(()=>setTimeout(()=>{if(EK.cam===m&&C.focusMode.includes('continuous'))netle(t,{focusMode:'continuous'})},2500))}}
const onKam=(t,d)=>/front|user|ön kamera/i.test(d?.label||t?.label||'')||!d&&t?.getSettings?.().facingMode==='user';
async function camAc(id){ // arka kamera; bazı telefonlar istesek de önü açıyor
 const v=x=>navigator.mediaDevices.getUserMedia({video:{...x,width:{ideal:1920},height:{ideal:1080}}});let m;
 if(id)return v({deviceId:{exact:id}});const eski=store.get('ekCam');if(eski)try{m=await v({deviceId:{exact:eski}});if(!onKam(m.getVideoTracks()[0]))return m;m.getTracks().forEach(t=>t.stop())}catch(e){if(e.name==='NotAllowedError')throw e}
 m=await v({facingMode:'environment'});if(!onKam(m.getVideoTracks()[0]))return m;
 const d=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput'&&!onKam(null,d)),a=d.find(d=>/back|rear|environment|arka/i.test(d.label));if(!a)return m;
 m.getTracks().forEach(t=>t.stop());return v({deviceId:{exact:a.deviceId}})}
async function ekScan(id){id=typeof id==='string'?id:'';show('tara',true);$('taraP').textContent='Kamera açılıyor…';for(const k of['taraZ','taraF','taraK'])show(k,false);
 try{await qrLoad();const m=await camAc(id);
  if($('tara').hidden){m.getTracks().forEach(t=>t.stop());return}
  EK.cam=m;const v=$('ekVid');v.srcObject=m;await v.play();camAyar(m);const tr=m.getVideoTracks()[0],kim=tr.getSettings?.().deviceId||'',kl=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput'&&d.deviceId);if(EK.cam!==m)return;
  show('taraK',kl.length>1);$('taraK').onclick=()=>{const i=kl.findIndex(d=>d.deviceId===kim);camStop();ekScan(kl[(i+1)%kl.length].deviceId)};
  const t0=Date.now();let n=0,yan=0,is=0;const bas=onKam(tr)?'Ön kamera açık. “Kamera değiştir”e bas.':'QR’ı kareye getir. Telefonu 20-30 cm uzakta, düz ve sabit tut.';$('taraP').textContent=bas;
  const step=async()=>{if(EK.cam!==m)return;let q='';try{if(v.videoWidth){q=await qrRead(v,v.videoWidth,v.videoHeight,1920,n,n%2===1);n++}}catch(e){console.warn('qr',e)}if(EK.cam!==m)return;const s=(Date.now()-t0)/1000;EK.say=v.videoWidth+'×'+v.videoHeight+', '+n+' kare'+(onKam(tr)?', ön kamera':'');
   if(q){const u=qrAdres(q);if(u){if(kim)store.set('ekCam',kim);camStop();ekGo(u);return}yan=Date.now();$('taraP').textContent=qrNe(q)+' Motorda MotoPlay sayfasındaki QR’ı göster.'}
   else if(Date.now()-yan>4000)$('taraP').textContent=onKam(tr)||s<7?bas:s%16<8?'Biraz uzaklaş veya yaklaş. Netlemek için ekrandaki QR’a dokun.':kl.length>1?'Olmuyorsa “Kamera değiştir”e bas veya motorun ekran parlaklığını kıs.':'Motorun ekran parlaklığını kıs, güneşi gölgele.';
   const i=Math.floor(s/3);if(i!==is){is=i;const p=isikAy(EK.kab,i);if(p)netle(tr,p)}
   EK.loop=setTimeout(step,100)};step()}
 catch(e){camStop();ekUI(e.name==='NotAllowedError'?'Kamera izni yok. Telefon ayarlarından kamera iznini aç veya QR’ın fotoğrafını seç.':'Kamera açılamadı. QR’ın fotoğrafını çekip “Fotoğraftan oku” düğmesini kullan.')}}
async function ekFile(f){if(!f)return;let u;try{await qrLoad();u=URL.createObjectURL(f);const i=new Image();i.src=u;await i.decode();let q='';for(const m of[1800,1000,3000,600])for(const t of[0,1])if(!q)q=await qrRead(i,i.naturalWidth,i.naturalHeight,m,t,t===1);
  q?ekGo(qrAdres(q)||q):ekUI('Fotoğrafta QR bulunamadı. Daha yakından ve net çek.')}catch{ekUI('Fotoğraf açılamadı.')}finally{if(u)URL.revokeObjectURL(u)}}
// ---- yolları vektör karosundan çıkar: ekranı kapalı telefonda harita çizilmez, bu yüzden veri doğrudan gider
const ROADS={motorway:5,trunk:4,primary:3,secondary:2,tertiary:1,minor:0,service:0,track:0,raceway:0};
function mvt(buf,kinds){const b=new Uint8Array(buf),dec=new TextDecoder(),out=kinds?{sea:[],lake:[],wood:[]}:{r:[[],[],[],[],[],[]],w:[],g:[]};let p=0;
 const v=()=>{let r=0,s=1,c;do{c=b[p++];r+=(c&127)*s;s*=128}while(c>127);return r},skip=t=>{if(t===0)v();else if(t===1)p+=8;else if(t===2){const n=v();p+=n}else p+=4};
 const each=(end,fn)=>{while(p<end){const k=v(),f=k>>>3,t=k&7;if(t===2){const n=v(),e=p+n;fn(f,e);p=e}else fn(f,-1,t)}};
 each(b.length,(f,e)=>{if(f!==3)return;let name='',ext=4096;const keys=[],vals=[],fs=[];
  each(e,(f,e,t)=>{if(e<0){if(f===5)ext=v();else skip(t)}else if(f===1)name=dec.decode(b.subarray(p,e));else if(f===2)fs.push([p,e]);else if(f===3)keys.push(dec.decode(b.subarray(p,e)));else if(f===4){let s=null;each(e,(f,e,t)=>{if(e<0)skip(t);else if(f===1)s=dec.decode(b.subarray(p,e))});vals.push(s)}});
  const road=name==='transportation',water=name==='water',green=name==='landcover'||name==='park';if(!road&&!water&&!green||kinds&&(road||name==='park'))return;const ck=keys.indexOf('class');
  for(const[a,z]of fs){p=a;let type=0,cls='',ga=0,gz=0;each(z,(f,e,t)=>{if(e<0){if(f===3)type=v();else skip(t)}else if(f===2){while(p<e){const k=v(),q=v();if(k===ck)cls=vals[q]}}else if(f===4){ga=p;gz=e}});
   let dst;if(kinds){if(type!==3)continue;dst=water?cls==='ocean'?out.sea:cls==='river'?null:out.lake:cls==='wood'?out.wood:null;if(!dst)continue}else if(road){if(type!==2||ROADS[cls]==null)continue;dst=out.r[ROADS[cls]]}else{if(type!==3||green&&!/wood|grass|park|reserve/.test(cls||'park'))continue;dst=water?out.w:out.g}
   p=ga;let x=0,y=0,L=null;const zz=()=>{const n=v();return n%2?-(n+1)/2:n/2},m=4096/ext;
   while(p<gz){const c=v(),op=c&7,n=c>>>3;if(op===7)continue;for(let i=0;i<n;i++){x+=zz();y+=zz();if(op===1){L=[];dst.push(L)}L.push(Math.round(x*m),Math.round(y*m))}}}});
 return out}
async function ekTiles(c){const n=16384,x=(c[0]+180)/360*n,s=Math.sin(c[1]*rad),y=(.5-Math.log((1+s)/(1-s))/(4*Math.PI))*n;
 for(const dx of[0,-.45,.45])for(const dy of[0,-.45,.45]){const a=Math.floor(x+dx),b=Math.floor(y+dy),k=a+'/'+b;if(EK.sent.has(k))continue;EK.sent.add(k);if(EK.sent.size>30)EK.sent=new Set([...EK.sent].slice(-12));
  offLoad(tileUrl(14,a,b)).then(r=>r.arrayBuffer()).then(q=>{if(EK.on)N.dashDraw('karo',JSON.stringify(mvt(q)),a,b)}).catch(()=>setTimeout(()=>EK.sent.delete(k),10000))}}
// ---- sürüş bilgisi: telefonda ne yazıyorsa motorda da o yazar
function ekState(){const n=S.nav,p=n||S.pos?me.getLngLat():null,o={dk:S.theme==='dark'?1:0,s:n?$('speed').firstChild.textContent:String(Math.round((S.spd||0)*3.6)),w:$('msg').hidden?'':$('msg').firstChild?.data||''};
 const q=n?p&&[p.lng,p.lat]:S.pos;if(q){o.x=+q[0].toFixed(6);o.y=+q[1].toFixed(6)}o.h=Math.round((n?n.hd:S.hd)||0);
 if(n){o.nav=1;const m=n.r.man,k=m.findIndex((m,i)=>i>0&&m.at>n.at+3),a=m[k]||m[m.length-1];o.t=a.type;o.d=$('dist').textContent;o.r=$('road').textContent;if(!$('then').hidden&&m[k+1]){o.nt=m[k+1].type;o.n=fD(m[k+1].at-a.at)+' sonra'}
  if(!$('limit').hidden)o.l=$('limit').textContent.trim();if($('speed').classList.contains('over'))o.o=1;const e=$('eta');o.e=e.firstChild?.textContent||'';o.k=e.querySelector('small')?.textContent||''}
 else o.e=new Date().toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'});
 return o}
function ekPush(){if(!EK.on)return;const r=S.nav?.r||null;if(r!==EK.route){EK.route=r;N.dashDraw('rota',JSON.stringify(r?{l:r.line.flatMap(p=>[+p[0].toFixed(6),+p[1].toFixed(6)]),j:(r.jams||[]).filter(s=>s.car-s.moto>1).map(s=>[s.i,s.j])}:{l:[]}),0,0)}
 const o=ekState(),t=JSON.stringify(o);if(t!==EK.last){EK.last=t;N.dashDraw('durum',t,0,0)}if(o.x)ekTiles([o.x,o.y])}
setInterval(ekPush,1000);new MutationObserver(ekPush).observe($('msg'),{attributes:true,childList:true});
$('ekX').onclick=()=>show('ekran',false);$('ekScan').onclick=ekScan;$('ekStop').onclick=ekStop;$('ekAgain').onclick=()=>ekGo(store.get('ekQr'));$('taraX').onclick=()=>{const s=EK.cam&&EK.say;camStop();if(s)ekUI('QR okunamadı ('+s+'). Aşağıdaki “QR okunmuyorsa” bölümünü dene.')};$('ekMetinB').onclick=()=>{const u=qrAdres($('ekMetin').value);if(!u){ekUI('Bu yazıda motorun ağ bilgisi yok. QR’dan çıkan yazının tamamını yapıştır.');$('ekState').scrollIntoView({block:'center'});return}$('ekMetin').value='';ekGo(u);$('ekState').scrollIntoView({block:'center'})};$('ekPick').onclick=()=>$('ekFile').click();$('ekFile').onchange=e=>{ekFile(e.target.files[0]);e.target.value=''};
$('ekMar').onchange=e=>{store.set('ekMar',e.target.value);if(ekOk())N.dashDraw('bosluk','',+e.target.value,0)};$('ekLog').onclick=()=>N.shareLog();$('ekKop').onclick=()=>{N.copyLog();msg('Kayıt kopyalandı. Mesaja yapıştırabilirsin.')};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&EK.cam)camStop()});
