'use strict';
// Arkadaşlar haritada: konum yalnızca gruptaki telefonlara, doğrudan gider; sunucuda saklanmaz.
const F=new Map(),FCOL=['#c2410c','#7e22ce','#0f766e','#be185d','#4d7c0f','#a16207','#4338ca'];let fSent=0;
const okPos=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=85;
const shares=()=>store.get('sharePos')!=='0';
const onMsg={ // gelen ileti türleri
 pos(id,d){if(!okPos(d.p))return;const f=friend(id);f.p=d.p;f.h=Number.isFinite(d.h)?d.h:null;f.v=Number.isFinite(d.v)?d.v:0;f.t=Date.now();mark(f);left(f);izGel(f);fList()},
 off(id){IZ.delete(F.get(id)?.name);forget(id);fList()},
 bye(id){IZ.delete(T.links.get(id)?.fname)}};
function link(c,name){const id=c.peer;T.links.get(id)?.close();T.links.set(id,c);c.fname=String(name||'Sürücü').slice(0,20);
 c.on('data',d=>{if(d&&typeof d==='object'&&T.links.get(id)===c&&Object.hasOwn(onMsg,d.f))onMsg[d.f](id,d)});
 const gone=()=>{if(T.links.get(id)===c){T.links.delete(id);forget(id);fList()}};c.on('close',gone);c.on('error',gone);
 const hi=()=>{fSent=0;sendPos();hzHello(c);raceHello(c);odaHello(c)};c.open?hi():c.on('open',hi)}
function toAll(d){let n=0;for(const c of T.links.values())if(c.open){c.send(d);n++}return n}
function sendPos(){if(!T.on||!S.pos||!shares()||Date.now()-fSent<2500)return;fSent=Date.now();toAll({f:'pos',p:S.pos.map(x=>+x.toFixed(5)),h:S.hd??null,v:Math.round((S.spd||0)*3.6)})}
setInterval(sendPos,5000);
function friend(id){let f=F.get(id);if(!f){const used=[...F.values()].map(x=>x.col);f={id,col:FCOL.find(c=>!used.includes(c))||FCOL[0],name:T.links.get(id)?.fname||'Sürücü'};F.set(id,f)}return f}
function forget(id){F.get(id)?.m?.remove();F.delete(id)}
function mark(f){if(!f.m){const e=el('div','fr');e.style.background=f.col;e.append(el('b',0,f.name.slice(0,1).toLocaleUpperCase('tr')),el('span',0,f.name));f.m=new maplibregl.Marker({element:e})}f.m.setLngLat(f.p).addTo(map)}
const ago=t=>Date.now()-t>60000;
function left(f){ // geride kalan: 1,5 km'den uzak, arkada ve 20 saniyedir öyle
 const n=S.nav;if(!n||!S.pos||S.sim)return;const d=dist(S.pos,f.p),turn=Math.abs(((bearing(S.pos,f.p)-(n.hd??0)+540)%360)-180);
 if(d<900){f.far=0;f.told=false;return}
 if(d<1500||turn<100){f.far=0;return}
 f.far=f.far||Date.now();if(!f.told&&Date.now()-f.far>20000){f.told=true;const t=f.name+' geride kaldı, arada '+fD(d)+' var.';msg(t,9000);say(t.replace(' km',' kilometre'))}}
function fList(){stopsUI();const L=[...F.values()];$('fList').replaceChildren(...L.map(f=>{const r=el('div','ride'),d=el('div',0,f.name),b=el('button',0,'Yanına git'),lost=ago(f.t);
  d.append(el('small',0,(S.pos?fD(dist(S.pos,f.p))+' uzakta':'')+(lost?', konumu eski':', '+f.v+' km/sa')));f.m?.getElement().classList.toggle('lost',lost);b.onclick=()=>{show('talk',false);if(S.nav)end();setDest(f.p,f.name)};r.append(d,b);return r}))}
setInterval(()=>{if(F.size)fList()},10000);
$('sharePos').checked=shares();$('sharePos').onchange=e=>{store.set('sharePos',e.target.checked?'1':'0');if(e.target.checked){fSent=0;sendPos()}else toAll({f:'off'})};
// Durdu / yola çıktı / haber yok. Kayıt ada göre tutulur: bağlantı kopup gelince kimlik değişir.
const IZ=new Map(),DUR=12e4,YOK=18e4;let bagT=0;
const izAktif=()=>(S.nav||S.free)&&!S.sim&&!!S.pos,yazO=t=>say(t.replace(/ km/g,' kilometre').replace(/(\d) m /g,'$1 metre '));
function izNe(p){const d=dist(S.pos,p),h=S.nav?.hd??S.hd,a=h==null?90:Math.abs(((bearing(S.pos,p)-h+540)%360)-180);return fD(d)+(a>110?' arkanda':a<70?' ileride':' uzakta')}
const izGit=(p,n)=>()=>{if(S.nav)end();setDest(p,n)};
function izGel(f){const now=Date.now();let z=IZ.get(f.name);if(!z)IZ.set(f.name,z={p:f.p,st:now});
 if(z.yok){z.yok=false;if(izAktif()){const t=f.name+' yeniden bağlandı.';msg(t,6000);yazO(t)}}
 z.t=now;z.v=f.v;if(f.v>=20)z.surdu=true;
 if(f.v>=8||dist(z.p,f.p)>60){z.p=f.p;z.st=now;if(z.dur&&f.v>=15){z.dur=false;if(izAktif()&&dist(S.pos,f.p)>300){const t=f.name+' yola çıktı.';msg(t,6000);yazO(t)}}return}
 // durdu: sürüyordu, 2 dakikadır yerinde, yanımda değil ve varış yerinde değil
 if(z.dur||!z.surdu||now-z.st<DUR||now-(z.de||0)<3e5||!izAktif()||izSus(f.p))return;
 z.dur=true;z.de=now;const t=f.name+' durdu, '+izNe(f.p)+'.';msg(t,20000,'Yanına git',izGit(f.p,f.name));yazO(t)}
const izSus=p=>dist(S.pos,p)<300||!!S.dest&&dist(S.dest,p)<400;
function izBak(){const now=Date.now(),net=T.on&&navigator.onLine&&T.peer?.open&&!T.peer.disconnected;if(!T.on){IZ.clear();bagT=0;return}
 if(!net){bagT=0;return}bagT=bagT||now;if(now-bagT<6e4||!izAktif())return; // kendi internetim yeni geldiyse herkesi kayıp sanma
 for(const[n,z]of IZ){if(z.yok||!z.surdu||now-z.t<YOK||izSus(z.p))continue;z.yok=true;z.dur=false;const t=n+' için '+Math.round((now-z.t)/6e4)+' dakikadır haber yok, telefonu çekmiyor olabilir. Son yeri '+izNe(z.p)+'.';msg(t,20000,'Son yerine git',izGit(z.p,n));yazO(t)}}
setInterval(izBak,10000);
