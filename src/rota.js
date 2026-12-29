'use strict';
// Kayıtlı çizgiyi izleyen rotalar (tur, gidiş dönüş, GPX, favori, manzaralı) ve rota ayrıntıları (zorluk, rakım, masraf)
const RT={H:new Map(),busy:false,seed:Math.random()*360};
function enc6(L){let o='',a=0,b=0;const f=v=>{v=v<0?~(v<<1):v<<1;while(v>=32){o+=String.fromCharCode((32|(v&31))+63);v>>=5}o+=String.fromCharCode(v+63)};for(const[x,y]of L){const la=Math.round(y*1e6),lo=Math.round(x*1e6);f(la-a);f(lo-b);a=la;b=lo}return o}
const cumOf=L=>{const c=[0];for(let i=1;i<L.length;i++)c.push(c[i-1]+dist(L[i-1],L[i]));return c};
const fixR=(line,man,time,name,x)=>{const cum=cumOf(line);return{line,cum,len:cum[cum.length-1],time,man,name,stops:[],fixed:true,...x}};
const ends=m=>m.type>=4&&m.type<=6,starts=m=>m.type>=1&&m.type<=3;
function fromTrip(t){const line=[],man=[];let cum=[];for(const leg of t.legs){const o=Math.max(0,line.length-1),P=decode(leg.shape);line.push(...(line.length?P.slice(1):P));cum=cumOf(line);for(const m of leg.maneuvers)man.push({...m,at:cum[Math.min(cum.length-1,m.begin_shape_index+o)]})}
 return{line,cum,len:cum[cum.length-1],time:t.summary.time,toll:t.summary.has_toll,ferry:t.summary.has_ferry,man:man.filter((m,i)=>!(i>0&&starts(m))&&!(i<man.length-1&&ends(m)))}}
const POST=(p,b,ms)=>getJSON(API.trace.replace('trace_attributes',p),{method:'POST',body:JSON.stringify(b)},ms||20000);
async function leg(P,o={}){const j=await POST('route',{locations:P.map((p,i)=>({lon:p[0],lat:p[1],type:i&&i<P.length-1?'through':'break',...(i&&i<P.length-1?{radius:o.near||2000,...(o.near?{}:{search_filter:{min_road_class:'tertiary'}})}:{}),...(!i&&o.heading!=null?{heading:Math.round(o.heading)%360,heading_tolerance:60}:{})})),costing:'motorcycle',costing_options:{motorcycle:{...(o.opt||CURVY.opt),use_tolls:$('toll').checked?0:.5}},language:'tr-TR',units:'kilometers',...(o.excl?{exclude_locations:o.excl.map(p=>({lon:p[0],lat:p[1]}))}:{})});return fromTrip(j.trip)}
function splice(a,b,from,turn){ // a'nın sonuna b'nin "from" metresinden sonrasını ekle
 const g=walker(b)(from),k=b.cum.findIndex(c=>c>from+1),line=[...a.line,g,...(k<0?[]:b.line.slice(k))],sh=dist(a.line[a.line.length-1],g)+a.len-from;
 const man=[...a.man.filter((m,i)=>i===0||!ends(m)),...(turn?[{type:8,instruction:turn,at:a.len}]:[]),...b.man.filter(m=>m.at>=from&&!starts(m)).map(m=>({...m,at:m.at+sh}))];
 return fixR(line,man,a.time+remain(b,from),b.name,{toll:a.toll||b.toll,ferry:a.ferry||b.ferry})}
async function rejoin(r,n,p,heading){ // rotadan çıkınca çizginin ilerisine bağlan
 const q=project(p,r,n.i,r.cum.findIndex(c=>c>n.at+15000)<0?Infinity:r.cum.findIndex(c=>c>n.at+15000)),at=Math.min(r.len,Math.max(n.at+200,q.at+250)),s=S.stops[0];
 let a=await leg([p,...[s?s.c:walker(r)(at)]],{heading});if(s){const len=a.len;a=splice(a,{...await leg([s.c,walker(r)(at)]),jams:[]},0);a.sat=len}const x=splice(a,r,at);x.name=r.name;if(s)x.stops=[{...s,at:a.sat}];return x}
// ---- hazır çizgiyi aç
async function openFixed(r,name){goHome();const id=S.req;if(S.pos&&dist(S.pos,r.line[0])>200&&project(S.pos,r,0,Infinity).d>60){msg('Rotanın başlangıcına yol çiziliyor…',0);try{const a=await leg([S.pos,r.line[0]],{opt:MODES[1].opt});if(id!==S.req)return;r=splice(a,r,0,name+' başlıyor')}catch{if(id!==S.req)return;msg('Başlangıca yol çizilemedi. Rotanın başına kendin git.',9000)}}
 r.name=name;r.fixed=true;S.fixed=r;S.manual=null;S.dest=r.line[r.line.length-1];S.destName=name;S.userMode=null;$('q').value='';$('destName').textContent=name;flag.setLngLat(S.dest).addTo(map);S.mode='ozel';showFixed();if(!/kendin git/.test($('msg').textContent))msg('');fit()}
function showFixed(){S.routes={ozel:S.fixed};S.mode='ozel';view('plan');$('fromText').textContent='Kayıtlı çizgiyi izler';cards();draw()}
// ---- tur: başladığın yere dönen halka
const TOUR={use_highways:.3,use_trails:0,use_ferry:0,exclude_unpaved:true};
const HEAD={K:0,D:90,G:180,B:270};
async function tour(km,dir){if(RT.busy)return;const o=S.pos;if(!o){msg('Tur için konumun gerekiyor.');return}RT.busy=true;const id=S.req,want=km*1000;let ro=want/(2*Math.PI*1.7),best=null;RT.seed=(RT.seed+97)%360;
 const T=dir?[0,-30,30,15,-15,0].map(d=>HEAD[dir]+d):[0,90,180,270,45,225].map(d=>RT.seed+d),off=(p,b,d)=>[p[0]+d*Math.sin(b*rad)/(111195*Math.cos(p[1]*rad)),p[1]+d*Math.cos(b*rad)/111195];
 try{for(let i=0;i<T.length;i++){msg('Tur hazırlanıyor, '+(i+1)+' / '+T.length,0);const c=off(o,T[i],ro),sg=i%2?-1:1,V=[270,0,90].map(d=>off(c,T[i]+d*sg,ro));
   try{const r=await leg([o,...V,o],{opt:TOUR});if(id!==S.req)return;if(r.ferry)continue;const q=curviness(r);r.curvy=q.deg;r.back=q.back;const f=r.len/want;r.sc=Math.abs(Math.log(f))*4+q.back*5-Math.min(1,q.deg/400);if(!best||r.sc<best.sc)best=r;ro*=Math.max(.5,Math.min(1.8,1/f));if(i>1&&Math.abs(best.len/want-1)<.15&&best.back<.05)break}catch{}}
  if(id!==S.req)return;if(!best||best.len>want*1.8||best.len<want*.4){msg('Bu yönde uygun tur bulunamadı. Başka yön veya uzunluk dene.');return}
  show('rotalar',false);best.back0=best.back;await openFixed(best,fD(best.len)+' tur')}finally{RT.busy=false;if(/^Tur hazırlanıyor/.test($('msg').textContent))msg('')}}
// ---- gidiş dönüş: dönüşte gidilen yolu kapat
const overlap=(a,b)=>{const g=walker(b);let n=0,k=0;for(let s=0;s<b.len;s+=100){n++;if(project(g(s),a,0,Infinity).d<25)k++}return k/n};
async function roundTrip(){const r=S.routes[S.mode],id=S.req,name=S.destName;if(!r||RT.busy)return;RT.busy=true;msg('Farklı bir dönüş yolu aranıyor…',0);show('detay',false);
 try{const g=walker(r),a=r.line[0],z=r.line[r.line.length-1],m=Math.min(1500,r.len*.15),n=Math.max(3,Math.min(45,Math.round(r.len/700))),X=[...Array(n)].map((_,i)=>g(m+(r.len-2*m)*i/(n-1)));let b=null;
  for(const e of[X,X.filter((_,i)=>i%3===1)])try{b=await leg([z,a],{excl:e});if(!b.ferry&&b.time<r.time*3+1200)break;b=null}catch{}
  if(id!==S.req)return;if(!b){msg('Farklı bir dönüş yolu bulunamadı. Buraya tek yol gidiyor olabilir.');return}
  const same=overlap(r,b),x=splice({...r,jams:[]},b,0,name+', dönüş noktası');await openFixed(x,name+' gidiş dönüş');msg('Dönüş yolunun %'+Math.round((1-same)*100)+' kadarı gidişten farklı.',9000)}finally{RT.busy=false;if(/aranıyor…$/.test($('msg').textContent))msg('')}}
// ---- manzaralı yol: deniz, göl kıyısı ve seyir noktalarına yakınlık + viraj
async function scenic(){const from=origin(),to=S.dest,id=S.req,base=Object.values(S.routes);if(!from||S.fixed||RT.busy)return;const D=dist(from,to);if(D<5000||D>15e4){msg('Manzaralı yol 5 ile 150 km arası mesafelerde aranır.');return}if(S.stops.length){msg('Manzaralı yol molasız rotada aranır.');return}
 RT.busy=true;show('detay',false);try{msg('Manzaralı yerler aranıyor…',0);const pad=Math.max(.04,Math.min(.2,D/111195*.3)),B=[Math.min(from[1],to[1])-pad,Math.min(from[0],to[0])-pad*1.3,Math.max(from[1],to[1])+pad,Math.max(from[0],to[0])+pad*1.3].map(x=>x.toFixed(3)).join();
  const E=await over('[out:json][timeout:20][bbox:'+B+'];(way[natural=coastline];way[natural=water][water~"^(lake|reservoir|lagoon)$"];);node(w)('+B+');out skel qt 15000;node[tourism=viewpoint];out qt 400;');if(id!==S.req)return;
  const cell=(p,k=100)=>Math.floor(p[0]*k)+'/'+Math.floor(p[1]*k),W=new Map(),V=[],C=new Map();for(const e of E){const p=[e.lon,e.lat],v=e.tags?.tourism==='viewpoint';if(v)V.push(p);else{const k=cell(p);W.has(k)?W.get(k).push(p):W.set(k,[p])}
   const a=dist(from,p),b=dist(p,to);if(a+b>D*1.35+4000||Math.min(a,b)<Math.max(1500,D*.12))continue;const k=cell(p,40),c=C.get(k)||{n:0,p,v:0};if(v){c.v++;c.p=p}else c.n++;C.set(k,c)}
  const water=p=>{const x=Math.floor(p[0]*100),y=Math.floor(p[1]*100);for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const q of W.get((x+i)+'/'+(y+j))||[])if(dist(p,q)<500)return true;return false};
  const rate=r=>{const g=walker(r);let w=0;for(let s=0;s<r.len;s+=200)if(water(g(s)))w+=200;const v=V.filter(p=>project(p,r,0,Infinity).d<500).length;r.wat=w;r.vp=v;r.curvy=curviness(r).deg;r.sn=3*w/r.len+Math.min(1.5,v*2e4/r.len*.5)+Math.min(1,r.curvy/300);return r};
  const P=[];for(const c of[...C.values()].sort((a,b)=>b.v*8+Math.min(15,b.n)-a.v*8-Math.min(15,a.n)))if(P.length<5&&P.every(q=>dist(q,c.p)>Math.max(3000,D*.15)))P.push(c.p);
  const L=[];for(let i=0;i<P.length;i++){msg('Manzaralı yol deneniyor, '+(i+1)+' / '+P.length,0);try{const r=await leg([from,P[i],to],{opt:TOUR,near:400});if(id!==S.req)return;if(!r.ferry&&curviness(r).back<.06)L.push(rate(r))}catch{}}
  if(S.routes.viraj&&!S.routes.viraj.ferry)L.push(rate({...S.routes.viraj}));const fast=Math.min(...base.map(r=>r.car||r.time)),b=L.filter(r=>r.time<=fast*1.9+600).sort((x,y)=>y.sn/Math.sqrt(y.time)-x.sn/Math.sqrt(x.time))[0];
  if(!b||b.wat<Math.max(2000,b.len*.08)&&!b.vp){msg('Bu yolda deniz, göl veya seyir noktasına yakın bir seçenek bulunamadı. Virajlı rotayı deneyebilirsin.',9000);return}
  let x=b;if(CFG.key){x=await curvyLive({...b,via:null},from,to);if(id!==S.req)return;x.wat=b.wat;x.vp=b.vp}x={...x,name:'Manzaralı',fixed:true,yol:null,stops:[]};S.routes.manzara=x;S.mode=S.userMode='manzara';cards();draw();fit();
  msg('Manzaralı yol: '+[x.wat>=1000?fD(x.wat)+' su kıyısına yakın':'',x.vp?x.vp+' seyir noktası':''].filter(Boolean).join(', ')+'.',10000)
 }catch{if(id===S.req)msg('Manzaralı yerler alınamadı. Biraz sonra tekrar dene.')}finally{RT.busy=false}}
// ---- favoriler
function favAdd(r,name){const F=load('favs',[]);if(F.length>=40){msg('En çok 40 favori tutulabilir. Birini silip tekrar dene.');return false}const id=Date.now();
 save('favs',[...F,{id,n:cleanName(name)||'Rota',s:enc6(slim(r.line,3)),l:Math.round(r.len),tm:Math.round(r.car||r.time),x:(r.toll?1:0)+(r.ferry?2:0),m:r.man.map(m=>[m.type,m.instruction,m.verbal_pre_transition_instruction===m.instruction?'':m.verbal_pre_transition_instruction||'',m.verbal_transition_alert_instruction||'',+(m.at/r.len).toFixed(6)])}]);
 if(!load('favs',[]).some(f=>f.id===id)){msg('Telefonda yer kalmadığı için kaydedilemedi.');return false}return true}
function favRoute(f){const line=decode(f.s),r=fixR(line,[],f.tm,f.n,{toll:!!(f.x&1),ferry:!!(f.x&2)});r.man=f.m.map(([type,instruction,a,b,at])=>({type,instruction,...(a?{verbal_pre_transition_instruction:a}:{}),...(b?{verbal_transition_alert_instruction:b}:{}),at:at*r.len}));return r}
// ---- GPX
const xml=s=>String(s).replace(/[<>&"']/g,c=>'&#'+c.charCodeAt(0)+';').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'');
const gpxOut=(r,name)=>'<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="EST Navi" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>'+xml(name)+'</name></metadata>\n<trk><name>'+xml(name)+'</name><trkseg>\n'+slim(r.line,2).map(p=>'<trkpt lat="'+p[1].toFixed(6)+'" lon="'+p[0].toFixed(6)+'"/>').join('\n')+'\n</trkseg></trk>\n</gpx>\n';
function saveFile(name,text){if(N?.saveFile){N.saveFile(name,text);return}const a=el('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/gpx+xml'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);msg('GPX dosyası indirildi.')}
function gpxIn(text){const d=new DOMParser().parseFromString(text,'application/xml');if(d.querySelector('parsererror'))throw new Error('bozuk');const all=t=>[...d.getElementsByTagNameNS('*',t)].map(e=>[parseFloat(e.getAttribute('lon')),parseFloat(e.getAttribute('lat'))]).filter(okPos);
 const trk=all('trkpt'),rte=all('rtept'),P=trk.length>1?trk:rte,L=P.filter((p,i)=>!i||dist(p,P[i-1])>1);if(L.length<2)throw new Error('bos');const nm=[...d.getElementsByTagNameNS('*','name')].map(e=>e.textContent.trim()).find(Boolean);return{L,sparse:trk.length<2,name:cleanName(nm)}}
async function snap(L,on){ // çizgiyi yola oturt, sesli tarif çıkar; 40 km'lik parçalar
 const r={line:L,cum:cumOf(L)};r.len=r.cum[r.cum.length-1];const g=walker(r),n=Math.max(1,Math.ceil(r.len/4e4));let out=null;for(let i=0;i<n;i++){on?.(i+1,n);const a=r.len*i/n,b=r.len*(i+1)/n,P=[g(a),...L.filter((_,k)=>r.cum[k]>a&&r.cum[k]<b),g(b)],T=slim(P,2),Q=[T[0]];for(const p of T.slice(1)){const q=Q[Q.length-1],d=dist(q,p),k=Math.ceil(d/120);for(let j=1;j<=k;j++)Q.push([q[0]+(p[0]-q[0])*j/k,q[1]+(p[1]-q[1])*j/k])} // sunucu uzun boşluk sevmiyor
   const j=await POST('trace_route',{shape:Q.map(p=>({lon:+p[0].toFixed(6),lat:+p[1].toFixed(6)})),costing:'motorcycle',costing_options:{motorcycle:{use_trails:.5}},shape_match:'map_snap',language:'tr-TR',units:'kilometers'},30000),x=fromTrip(j.trip);out=out?splice(out,x,0):x}
 const off=[.1,.3,.5,.7,.9].filter(f=>project(g(r.len*f),out,0,Infinity).d>60).length;if(Math.abs(out.len/r.len-1)>.12||off>1||dist(out.line[out.line.length-1],L[L.length-1])>150)throw new Error('eşleşmedi');return out}
async function gpxOpen(file){if(!file)return;if(file.size>15e6){msg('Dosya çok büyük (en çok 15 MB).');return}const id=S.req;let G;try{G=gpxIn(await file.text())}catch{msg('Bu dosyada okunabilir bir GPX rotası yok.');return}
 const name=G.name||cleanName(file.name.replace(/\.gpx$/i,''))||'GPX rotası';let r,raw=false;msg('GPX yola oturtuluyor…',0);const len=cumOf(G.L).pop();if(len<200||len>15e5){msg('GPX rotası çok kısa veya çok uzun.');return}
 try{r=G.sparse&&G.L.length<=20&&len/G.L.length>500?await leg(G.L):await snap(G.L,(i,n)=>{if(n>1)msg('GPX yola oturtuluyor, '+i+' / '+n,0)})}catch{raw=true;const l=slim(G.L,3);r=fixR(l,[],len/13,name);r.man=[{type:1,instruction:'Haritadaki çizgiyi izle',at:0},{type:4,instruction:'Rotanın sonu',at:r.len}]}
 if(id!==S.req)return;show('rotalar',false);await openFixed({...r,fixed:true},name);if(raw)msg('Çizgi yollarla eşleşmedi. Dönüşler söylenmez, haritadaki çizgiyi izle.',10000)}
// ---- Rotalarım ekranı
function rotalar(){const B=$('rotalarBody'),F=load('favs',[]),k=el('select'),d=el('select');for(const x of[30,60,100,150,200])k.append(new Option(x+' km',x));k.value=store.get('turKm')||'60';for(const[a,b]of[['','Yön fark etmez'],['K','Kuzey'],['D','Doğu'],['G','Güney'],['B','Batı']])d.append(new Option(b,a));k.setAttribute('aria-label','Tur uzunluğu');d.setAttribute('aria-label','Yön');
 const r=el('div','row'),f=el('input');r.append(k,d);f.type='file';f.id='gpxFile';f.hidden=true;f.onchange=()=>{gpxOpen(f.files[0]);f.value=''};
 B.replaceChildren(el('h3',0,'Tur oluştur'),el('p',0,'Bulunduğun yerden çıkar, virajlı yollardan geçip aynı yere döner.'),r,btn('Tur öner',()=>{store.set('turKm',k.value);tour(+k.value,d.value)},'main'),el('h3',0,'Favorilerim'));
 if(!F.length)B.append(el('p',0,'Bir rota açıp Rota ayrıntıları ekranından favorilere ekleyebilirsin.'));
 for(const x of F.slice().reverse()){const w=el('div','ride'),o=el('div',0,x.n);o.append(el('small',0,fD(x.l)+', '+fT(x.tm)));w.append(o,btn('Aç',()=>{show('rotalar',false);openFixed(favRoute(x),x.n)},'main'),btn('Sil',()=>{if(confirm('"'+x.n+'" favorilerden silinsin mi?')){save('favs',load('favs',[]).filter(y=>y.id!==x.id));rotalar()}}));B.append(w)}
 B.append(el('h3',0,'Dosyadan rota (GPX)'),el('p',0,'Başka uygulamalardan aldığın GPX rotasını aç. Açtığın rotayı favorilere ekleyebilirsin.'),btn('GPX dosyası aç',()=>f.click()),f);grp(B)}
$('rotaBtn').onclick=()=>{rotalar();show('rotalar',true);$('rotalar').scrollTop=0};$('rotalarX').onclick=()=>show('rotalar',false);
// ---- zorluk
function hard(r){const y=r.yol;if(!y)return null;const km=Math.max(1,(y.to-y.from)/1000),V=y.ev.filter(e=>e.k==='viraj').reduce((t,e)=>t+(e.R<40?2:e.R<70?1:.4),0)/km,st=y.ev.filter(e=>e.k==='inis'||e.k==='cikis').reduce((t,e)=>t+e.to-e.at,0)/1000/km,bad=y.st.bad/1000/km,dar=y.st.dar/1000/km,jm=(r.jams||[]).reduce((t,j)=>t+j.to-j.from,0)/r.len;
 const P=[['virajlar',Math.min(4,V*1.2)],['dik eğimler',Math.min(2.5,st*12)],['bozuk yol',Math.min(3,bad*12)],['dar yol',Math.min(1,dar*3)],['sıkışık trafik',Math.min(1.5,jm*5)],['uzun mesafe',r.len>2e5?1:0]],s=P.reduce((t,p)=>t+p[1],0);
 return{s,t:s<1.2?'Kolay':s<3.8?'Orta':'Zor',why:P.filter(p=>p[1]>=.4).sort((a,b)=>b[1]-a[1]).map(p=>p[0]),part:y.to<r.len-50,osm:y.osm,live:r.jams!=null&&!!CFG.key&&!r.noLive&&(r.car!=null)}}
// ---- rakım
async function heights(r){if(r.ele)return r.ele;const n=Math.max(10,Math.min(400,Math.round(r.len/80))),g=walker(r),P=[...Array(n+1)].map((_,i)=>g(r.len*i/n)),j=await POST('height',{shape:P.map(p=>({lat:+p[1].toFixed(5),lon:+p[0].toFixed(5)}))}),H=j.height;if(H?.length!==n+1||!H.every(Number.isFinite))throw 0;
 const h=H.map((_,i)=>{const w=H.slice(Math.max(0,i-1),i+2);return w.reduce((a,b)=>a+b,0)/w.length});let up=0,dn=0,ref=h[0];for(const x of h){if(x-ref>5){up+=x-ref;ref=x}else if(ref-x>5){dn+=ref-x;ref=x}}return r.ele={h,step:r.len/n,up:Math.round(up),dn:Math.round(dn),min:Math.min(...h),max:Math.max(...h)}}
function eleChart(e,len){const W=340,T=120,lo=e.min,sp=Math.max(40,e.max-lo),x=i=>i/(e.h.length-1)*W,y=h=>T-4-(h-lo)/sp*(T-14),pts=e.h.map((h,i)=>x(i).toFixed(1)+' '+y(h).toFixed(1)),w=el('div','ele'),lab=el('div','eleT','Çizgiye dokun: o noktanın rakımını gör.');
 w.innerHTML='<div class="eleY"></div><svg viewBox="0 0 '+W+' '+T+'" preserveAspectRatio="none" role="img"><path class="f" d="M'+pts.join('L')+'L'+W+' '+T+'L0 '+T+'Z"/><path class="l" d="M'+pts.join('L')+'" vector-effect="non-scaling-stroke"/><path class="c" d="" vector-effect="non-scaling-stroke"/></svg><div class="eleX"><span>0</span><span></span></div>';
 const s=w.querySelector('svg'),a=w.querySelector('.eleY');a.textContent=Math.round(lo+sp)+' m';w.querySelector('.eleX span:last-child').textContent=fD(len);s.setAttribute('aria-label','Rakım grafiği: en alçak '+Math.round(e.min)+', en yüksek '+Math.round(e.max)+' metre');
 const at=ev=>{const q=s.getBoundingClientRect(),i=Math.max(0,Math.min(e.h.length-1,Math.round((ev.clientX-q.left)/q.width*(e.h.length-1))));s.querySelector('.c').setAttribute('d','M'+x(i)+' 0V'+T);const k=Math.max(1,Math.round(150/e.step)),i0=Math.max(0,i-k),i1=Math.min(e.h.length-1,i+k),g=(e.h[i1]-e.h[i0])/((i1-i0)*e.step)*100;lab.textContent=(i*e.step/1000).toFixed(1).replace('.',',')+' km: '+Math.round(e.h[i])+' m, eğim %'+Math.abs(Math.round(g))+(g>=1?' çıkış':g<=-1?' iniş':'')};
 s.onpointerdown=ev=>{try{s.setPointerCapture(ev.pointerId)}catch{}at(ev)};s.onpointermove=at;w.append(lab);return w}
// ---- Rota ayrıntıları ekranı
function detay(){const r=S.nav?S.nav.r:S.routes[S.mode],B=$('detayBody');if(!r)return;const z=el('div'),e=el('div'),m=el('div'),name=S.fixed?r.name:S.destName;B.replaceChildren(z,el('h3',0,'Rakım'),e,el('h3',0,'Tahmini masraf'),m,el('h3',0,'Bu rota'));
 const D=()=>{const h=hard(r);z.replaceChildren();if(!h){z.append(el('p',0,'Zorluk hesaplanıyor…'));return false}const s=el('div','score z'+h.t);s.append(el('b',0,h.t),el('span',0,h.why.length?'Etkileyen: '+h.why.join(', '):'Belirgin bir zorluk yok'));z.append(s,el('p',0,[h.part?'İlk '+fD(r.yol.to)+' incelendi.':'',h.osm?'':'Yol kalitesi bilgisi alınamadı.',h.live?'':'Trafik hesaba katılmadı.','Bozuk yolların çoğu haritada kayıtlı değildir.'].filter(Boolean).join(' ')));return true};
 if(!D()){let k=0;const t=setInterval(()=>{if($('detay').hidden||D()||++k>40)clearInterval(t)},1000);if(k>40)z.replaceChildren(el('p',0,'Zorluk hesaplanamadı.'))}
 e.append(el('p',0,'Rakım alınıyor…'));heights(r).then(h=>e.replaceChildren(el('p',0,'Toplam '+h.up+' m tırmanış, '+h.dn+' m iniş. En alçak '+Math.round(h.min)+' m, en yüksek '+Math.round(h.max)+' m.'),eleChart(h,r.len))).catch(()=>e.replaceChildren(el('p',0,'Rakım bilgisi alınamadı.')));cost(r,m);
 const L=el('div','list'),nm=field('Rota adı',name,{inputMode:'text',maxLength:60});L.append(nm,btn('Favorilere ekle',()=>{if(favAdd(r,nm.i.value||name))msg('Favorilere eklendi. Rotalarım ekranından açabilirsin.')},'main'),btn('GPX olarak kaydet',()=>saveFile((cleanName(nm.i.value||name).replace(/[^\p{L}\p{N} _-]/gu,'').replace(/\s+/g,' ').trim()||'rota')+'.gpx',gpxOut(r,nm.i.value||name))));
 if(!S.fixed&&!S.nav)L.append(btn('Manzaralı yol ara',scenic),btn('Gidiş dönüş yap, farklı yoldan dön',roundTrip));B.append(L)}
$('detayBtn').onclick=()=>{detay();show('detay',true);$('detay').scrollTop=0};$('detayX').onclick=()=>show('detay',false);
// ---- virajlı yollar haritası
function bends(P){ // yolun 1 km'lik parçalarında km başına viraj derecesi
 const L=P.map(p=>[p.lon,p.lat]),r={line:L,cum:cumOf(L)};r.len=r.cum[r.cum.length-1];if(r.len<300)return[];const g=walker(r),n=Math.max(1,Math.round(r.len/1000)),O=[];for(let k=0;k<n;k++){const a=r.len*k/n,b=r.len*(k+1)/n,Q=[];for(let s=a;s<=b;s+=25)Q.push(g(s));let d=0;for(let i=2;i<Q.length;i++){const t=Math.abs(turnBy(bearing(Q[i-2],Q[i-1]),bearing(Q[i-1],Q[i])));if(t>=4&&t<=70)d+=t}const v=d/((b-a)/1000);if(v>=150)O.push({c:v>=500?3:v>=300?2:1,L:[g(a),...L.filter((_,i)=>r.cum[i]>a&&r.cum[i]<b),g(b)]})}return O}
