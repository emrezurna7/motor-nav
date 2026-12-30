'use strict';
// Kayıtlı gruplar: bir kez girilen grup burada kalır, tekrar kod istenmez. Uygulama kapanırken gruptaysan açılınca geri bağlanır.
const odaAll=()=>load('odalar',[]).filter(x=>x&&/^[A-Z0-9]{8}$/.test(x.c)).slice(0,12),odaName=n=>String(n??'').replace(/[\x00-\x1f]/g,'').trim().slice(0,24),odaT=x=>x.n||'Grup '+x.c.slice(0,4);
const odaNow=()=>odaAll().find(x=>x.c===T.code);
function odaPut(c,n){const L=odaAll(),o=L.find(x=>x.c===c)||{c,n:''};if(n!=null)o.n=odaName(n);save('odalar',[o,...L.filter(x=>x.c!==c)])}
const odaAuto=()=>store.get('odaOto')!=='0';
function odaIn(){odaPut(T.code);store.set('odaSon',T.code);if(/#g=/i.test(location.hash))try{history.replaceState(null,'',location.pathname+location.search)}catch{}$('odaAd').value=odaNow()?.n||'';odaUI()}
function odaOut(){store.set('odaSon','');odaUI()}
// ad gruptakilere de gider; yalnızca adı olmayan grup dışarıdan ad alır, değiştirince herkeste değişir
onMsg.ad=(id,d)=>{const n=odaName(d.n);if(!T.on||typeof d.n!=='string'||!n)return;const o=odaNow();if(o?.n===n||o?.n&&!d.y)return;odaPut(T.code,n);if(document.activeElement!==$('odaAd'))$('odaAd').value=n;odaUI()};
const odaHello=c=>{const n=odaNow()?.n;if(n)c.send({f:'ad',n});yoReady.then(()=>{if(c.open)yoSend(c)})};
// ---- yönetici: odayı kuranın telefonundaki gizli anahtar. Sunucu yok; rota bu anahtarla imzalanır, imzası tutmayanı her telefon kendisi reddeder.
// o.y = [{k,n},{k,n,s}…]: ilk kayıt kuran, sonrakiler devirler; her devri bir önceki yönetici imzalar. Sonuncusu yöneticidir.
const YA={name:'ECDSA',namedCurve:'P-256'},YS={name:'ECDSA',hash:'SHA-256'},b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))),un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),okKey=k=>typeof k==='string'&&/^[A-Za-z0-9+/]{87}=$/.test(k);
const YO={k:null,p:null,K:new Map()}; // K: bağlı arkadaş -> açık anahtarı
const yoReady=(async()=>{const c=crypto.subtle;if(!c)return;let j=load('odaKey',null);if(!j){const g=await c.generateKey(YA,true,['sign','verify']);j={p:await c.exportKey('jwk',g.privateKey),k:b64(await c.exportKey('raw',g.publicKey))};save('odaKey',j)}YO.p=await c.importKey('jwk',j.p,YA,false,['sign']);YO.k=j.k})().catch(()=>{}).then(()=>{if(T.on){odaUI();stopsUI()}});
const yoSign=async a=>b64(await crypto.subtle.sign(YS,YO.p,new TextEncoder().encode(JSON.stringify(a))));
async function yoOk(k,s,a){try{return okKey(k)&&await crypto.subtle.verify(YS,await crypto.subtle.importKey('raw',un64(k),YA,false,['verify']),un64(s),new TextEncoder().encode(JSON.stringify(a)))}catch{return false}}
const yoLast=o=>o?.y?.[o.y.length-1],odaYon=()=>!!YO.k&&yoLast(T.on&&odaNow())?.k===YO.k,yoMsg=(c,y,i)=>['yonetici',c,i,y[i-1].k,y[i].k,y[i].n];
async function yoChain(c,y){if(!Array.isArray(y)||!y.length||y.length>30)return null;const L=[];for(let i=0;i<y.length;i++){const e=y[i];if(!e||!okKey(e.k))return null;L.push({k:e.k,n:odaName(e.n)||'Yönetici',...(i?{s:e.s}:{})});if(i&&!await yoOk(L[i-1].k,e.s,yoMsg(c,L,i)))return null}return L}
const odaSet=(c,x)=>{const L=odaAll(),o=L.find(z=>z.c===c);if(!o)return false;Object.assign(o,x);save('odalar',L);return true};
const yoSend=c=>{const o=odaNow(),d={f:'yon',k:YO.k,y:o?.y||null,r:o?.r||null};if(!T.on)return 0;if(c){c.send(d);return 1}return toAll(d)};
let yoQ=Promise.resolve(); // iletiler sırayla işlensin
onMsg.yon=(id,d)=>{const c=T.code;yoQ=yoQ.then(()=>yoIn(id,d,c)).catch(()=>{})};
async function yoIn(id,d,c){const here=()=>T.on&&T.code===c;if(!here())return;if(okKey(d.k))YO.K.set(id,d.k);
 if(d.y){const y=await yoChain(c,d.y),o=here()&&odaNow();if(!o)return;const m=o.y||[];if(y&&y.length>m.length&&m.every((e,i)=>e.k===y[i].k)){odaSet(c,{y});const l=yoLast({y});if(m.length){msg(l.k===YO.k?'Artık bu grubun yöneticisi sensin.':'Grubun yeni yöneticisi: '+l.n+'.',8000)}}}
 if(d.r)await odaRotaIn(d.r,c);if(here()){odaUI();stopsUI();if(d.r)odaDene()}}
async function odaKur(){await yoReady;if(!YO.k||!T.on||odaNow()?.y)return;odaSet(T.code,{y:[{k:YO.k,n:myName()}]});odaUI();stopsUI();yoSend()}
async function odaDevret(id){const k=YO.K.get(id),n=T.links.get(id)?.fname,c=T.code;if(!odaYon()||!okKey(k)||k===YO.k)return;if(!confirm('Yöneticilik '+n+' kişisine geçsin mi? Rotayı artık yalnızca o değiştirebilir.'))return;
 const y=[...odaNow().y,{k,n:odaName(n)||'Yönetici'}];if(y.length>30){msg('Bu grupta daha fazla devir yapılamaz. Yeni grup kur.');return}y[y.length-1].s=await yoSign(yoMsg(c,y,y.length-1));if(T.code!==c)return;odaSet(c,{y});yoSend();odaUI();stopsUI();msg('Grubun yöneticisi artık '+n+'.',8000)}
// ---- odanın rotası: herkeste aynı çizgi ve molalar. Bağlanan herkes elindekini söyler; sonradan bağlanan da görür. i: hangi yöneticinin imzaladığı
const rMsg=(c,r)=>['rota',c,r.i,r.t,r.by,r.x?1:0,r.f?[r.f.n,r.f.s,r.f.tm,r.f.x,r.f.m,r.f.d]:0];
function odaRota(r){ // başka telefondan gelen: her alanı denetle
 if(!r||typeof r!=='object'||!Number.isFinite(r.t)||r.t<=0||r.t>Date.now()+864e5||!Number.isInteger(r.i)||r.i<0||typeof r.s!=='string'||r.s.length>200)return null;const by=odaName(r.by)||'Yönetici',H={t:r.t,i:r.i,by,s:r.s};if(r.x===1)return{...H,x:1};
 const f=r.f;if(!f||typeof f.s!=='string'||f.s.length>15e4||!Array.isArray(f.m)||!f.m.length||f.m.length>3000||!Number.isFinite(f.tm)||f.tm<=0||f.tm>1e6)return null;
 const L=decode(f.s);if(L.length<2||!L.every(okPos)||cumOf(L).pop()<100)return null;const tx=x=>typeof x==='string'?x.slice(0,300):'';let last=0;const m=[];
 for(const q of f.m){if(!Array.isArray(q)||!Number.isInteger(q[0])||q[0]<0||q[0]>60||!Number.isFinite(q[4])||q[4]<last||q[4]>1.0001)return null;last=q[4];m.push([q[0],tx(q[1]),tx(q[2]),tx(q[3]),Math.min(1,q[4])])}
 const d=[];for(const q of Array.isArray(f.d)?f.d.slice(0,5):[]){if(!Array.isArray(q)||!okPos(q[0])||!Number.isFinite(q[2])||q[2]<0||q[2]>1)return null;d.push([[q[0][0],q[0][1]],cleanName(q[1])||'Mola',q[2]])}
 return{...H,f:{n:cleanName(f.n)||'Rota',s:f.s,l:Math.round(cumOf(L).pop()),tm:Math.round(f.tm),x:f.x&3,m,d}}}
function odaRotaPut(c,r){return odaSet(c,{r})&&odaAll().find(x=>x.c===c)?.r?.t===r.t}
const odaRotaT=r=>r.f.n+', '+fD(r.f.l)+', '+fT(r.f.tm)+(r.f.d.length?'. Molalar: '+r.f.d.map(x=>x[1]).join(', '):'');
const odaAc=async(r,here)=>{const D=r.f.d.map(x=>({c:x[0],n:x[1]}));show('offer',false);show('talk',false);if(S.nav)end();S.adding=false;if(here){const L=decode(r.f.s);S.manual=null;setDest(L[L.length-1],r.f.n,{stops:D})}else{const q=favRoute(r.f),len=q.len;await openFixed(q,r.f.n);const F=S.fixed;if(!F||F.name!==r.f.n||!D.length)return;F.stops=D.map((x,i)=>({...x,at:F.len-len+r.f.d[i][2]*len}));S.stops=F.stops.map(x=>({c:x.c,n:x.n}));stopsUI()}};
// Odanın rotası kendiliğinden başlar: gruba girince hemen, gruptayken yeni rota gelince 10 saniye sonra. Başka bir yere gidiyorsan dokunmaz.
const OG={t:0,son:0,timer:null},odaBas=()=>store.get('odaBas')!=='0',odaUygun=r=>!!r?.f&&odaBas()&&!odaYon()&&(!S.nav||!!S.nav.oda)&&Date.now()-r.t<432e5;
function odaGir(){OG.t=Date.now();OG.son=0;setTimeout(odaDene,7000)} // 7 sn: gruptan kimse yanıt vermezse telefondaki rota
function odaDene(){const r=T.on&&odaNow()?.r;if(!OG.t||Date.now()-OG.t>9e4||!r?.f||odaYon())return false;OG.t=0;if(odaUygun(r))odaBasla(r);else if(!S.nav)odaTeklif(r);return true}
async function odaBasla(r){if(OG.son===r.t)return;OG.son=r.t;clearInterval(OG.timer);const c=T.code,ayni=()=>T.on&&T.code===c&&OG.son===r.t;show('offer',false);
 if(!S.pos){startWatch();msg('Odanın rotası açılıyor, konumun bekleniyor…',0);for(let i=0;i<40&&!S.pos&&ayni();i++)await new Promise(z=>setTimeout(z,500));if(!ayni()){msg('');return}}
 const L=decode(r.f.s);if(S.pos&&dist(S.pos,L[L.length-1])<400){show('talk',false);msg('Odanın rotası: '+r.f.n+'. Zaten varış yerindesin.',7000);return}
 await odaAc(r);if(!ayni()||S.nav||S.fixed?.name!==r.f.n)return;
 if(!S.pos){msg('Rota açıldı ama konumun yok. Telefonun ayarlarından bu uygulamaya konum izni ver, sonra Başla’ya bas.',12000);return}
 begin(false);if(S.nav)S.nav.oda=r.t}
function odaTeklif(r){clearInterval(OG.timer);const oto=odaUygun(r),bas='Odanın rotası: '+r.f.n,P=fD(r.f.l)+', '+fT(r.f.tm)+'. '+r.by+' belirledi. Herkeste aynı yol çıkar.'+(r.f.d.length?' Molalar: '+r.f.d.map(x=>x[1]).join(', ')+'.':'')+(S.nav?' Açarsan şu anki sürüşün biter.':'');
 $('offerT').textContent=bas;$('offerP').textContent=P;$('offerGo').textContent=oto?'Şimdi başla':'Aynı rotayı aç';$('offerGo').onclick=()=>oto?odaBasla(r):odaAc(r);$('offerB').onclick=()=>odaAc(r,1);show('offerB',true);show('offer',true);
 if(oto){let n=10;const yaz=()=>$('offerP').textContent=P+' '+n+' saniye sonra kendiliğinden başlayacak.';yaz();OG.timer=setInterval(()=>{if($('offer').hidden||$('offerT').textContent!==bas||!T.on||!odaUygun(r)){clearInterval(OG.timer);return}if(--n>0)yaz();else odaBasla(r)},1000)}
 say('Odaya rota geldi. '+r.f.n+'.')}
async function odaRotaIn(x,c){const eski=()=>{const o=T.on&&T.code===c&&odaNow(),L=o?.y?.length;if(!L||!Number.isInteger(x.i)||x.i>=L)return true;return o.r?x.i<o.r.i||x.i===o.r.i&&(x.t<=o.r.t||x.i<L-1):false};
 if(eski())return;let r;try{r=odaRota(x)}catch{}if(!r||!await yoOk(odaNow().y[r.i].k,r.s,rMsg(c,r))||eski())return;if(!odaRotaPut(c,r)){msg('Odanın rotası geldi ama telefonda yer olmadığı için kaydedilemedi.');return}odaUI();
 if(r.x||OG.t&&odaDene())return;odaTeklif(r)}
async function odaRotaSet(f){const o=odaNow(),c=T.code;if(!o)return;if(!odaYon()){msg('Odanın rotasını yalnızca yönetici belirler.');return}const r={i:o.y.length-1,t:Math.max(Date.now(),(o.r?.t||0)+1),by:myName(),...(f?{f}:{x:1})};r.s=await yoSign(rMsg(c,r));if(T.code!==c)return;if(f&&f.s.length>15e4){msg('Bu rota odaya koymak için çok uzun.');return}
 if(!odaRotaPut(T.code,r)){msg('Telefonda yer kalmadığı için odaya konamadı.');return}const n=yoSend();odaUI();msg(f?'Odanın rotası: '+f.n+'. '+(n?n+' kişiye ulaştı. ':'')+'Sonradan bağlanan da görecek.':'Odanın rotası kaldırıldı.',8000)}
$('sendRide').onclick=()=>{const r=S.routes[S.mode];if(!r||!T.on)return;const o=odaNow();if(o?.r?.f&&!confirm('Odanın rotası "'+o.r.f.n+'" yerine "'+S.destName+'" olsun mu? Herkeste değişir.'))return;const L=S.stops.map(s=>r.stops?.find(x=>dist(x.c,s.c)<5)).filter(Boolean);odaRotaSet({...favPack(r,S.destName),d:L.map(x=>[x.c.map(v=>+v.toFixed(6)),cleanName(x.n)||'Mola',+Math.min(1,x.at/r.len).toFixed(6)])})};
function odaUI(){for(const id of YO.K.keys())if(!T.links.has(id))YO.K.delete(id);const L=odaAll(),z=$('odaList');z.replaceChildren(...(L.length?[el('h3',0,'Gruplarım')]:[]),...L.map(x=>{const r=el('div','ride'),d=el('div',0,odaT(x)),g=el('button','main','Gir'),s=el('button',0,'Sil');d.append(el('small',0,'Kod: '+x.c));g.type=s.type='button';g.onclick=()=>joinGroup(x.c);s.onclick=()=>{if(confirm('"'+odaT(x)+'" listeden silinsin mi? Tekrar girmek için kodu gerekir.')){save('odalar',odaAll().filter(y=>y.c!==x.c));odaUI()}};r.append(d,g,s);return r}));
 {const yo=T.on&&yoLast(odaNow()),me=odaYon(),r=T.on&&odaNow()?.r,b=(t,f,c)=>{const e=el('button',c,t);e.onclick=f;return e};$('odaR').replaceChildren(...(r?.f?(()=>{const w=el('div','row');w.append(b('Aç',()=>odaAc(r),'main'),b('Buradan git',()=>odaAc(r,1)),...(me?[b('Kaldır',()=>{if(confirm('Odanın rotası herkes için kaldırılsın mı?'))odaRotaSet()})]:[]));return[el('h3',0,'Odanın rotası'),el('p',0,odaRotaT(r)+'.'),w]})():[el('p',0,me?'Odaya rota koymak için bir rota aç, istersen mola ekle, sonra “Odanın rotası yap” düğmesine dokun.':'Yönetici henüz rota belirlemedi.')]));
 const G=me?[...T.links].filter(([id,c])=>c.open&&YO.K.has(id)&&YO.K.get(id)!==YO.k):[];$('odaY').replaceChildren(el('p',0,!T.on?'':me?'Yönetici sensin. Rotayı ve molaları sen belirlersin.':yo?'Yönetici: '+yo.n:'Yönetici henüz bağlanmadı.'),...(G.length?[(()=>{const d=el('details'),s=el('summary',0,'Yöneticiliği devret'),w=el('div','row');w.append(...G.map(([id,c])=>b(c.fname,()=>odaDevret(id))));d.append(s,w);return d})()]:[]))}
 $('talkH').textContent=T.on&&odaNow()?.n?odaNow().n:'Grup sohbeti';$('mk').textContent=L.length?'Yeni grup kur':'Grup kur';$('mk').classList.toggle('main',!L.length)}
$('odaAd').onchange=()=>{if(!T.on)return;const n=odaName($('odaAd').value);odaPut(T.code,n);if(n)toAll({f:'ad',n,y:1});odaUI()};
$('odaBas').checked=odaBas();$('odaBas').onchange=e=>store.set('odaBas',e.target.checked?'1':'0');
$('odaOto').checked=odaAuto();$('odaOto').onchange=e=>store.set('odaOto',e.target.checked?'1':'0');
// Açılışta geri bağlan: mikrofon kapalı başlar, haberi olmadan kimse duyulmaz
async function odaBack(){const c=store.get('odaSon');if(!c||!odaAuto()||T.on||/#g=/i.test(location.hash)||!odaAll().some(x=>x.c===c))return;
 if(!N)try{if((await navigator.permissions.query({name:'microphone'})).state!=='granted')return}catch{return}
 if(T.on)return;T.muted=true;await joinGroup(c,true);if(T.on)msg('"'+odaT(odaNow())+'" grubuna bağlanıyorsun. Mikrofonun kapalı.',7000)}
odaUI();setTimeout(odaBack,1500);
// ---- plan paneli: harita büyük kalsın diye kısa açılır, "Seçenekler" ile uzar
function planOpen(on){$('plan').classList.toggle('open',on);const b=$('planMore');b.setAttribute('aria-expanded',on);b.textContent=on?'Daha az':'Seçenekler';$('plan').scrollTop=0;sheet()}
$('planMore').onclick=()=>{planOpen(!$('plan').classList.contains('open'));if(!S.adding)fit()};
