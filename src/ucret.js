'use strict';
// Motosiklet (6. sınıf) köprü, tünel ve otoyol ücretleri. Tablo ucret.json dosyasındadır: uygulamaya gömülür,
// günde bir kez internetten yenilenir. Otoyol tutarı [km, TL] noktaları arasında oranlanarak tahmin edilir; elle yazılan tutar önceliklidir.
const UCRET=/*UCRET*/null,UCRETURL='https://emrezurna7.github.io/motor-nav/ucret.json';
const KOP={t15:['15 Temmuz Köprüsü',[29.0344,41.0455]],fsm:['Fatih Sultan Mehmet Köprüsü',[29.0615,41.0912]],yss:['Yavuz Sultan Selim Köprüsü',[29.1116,41.2029]],avr:['Avrasya Tüneli',[28.997,41.0035]],osg:['Osmangazi Köprüsü',[29.5157,40.7552]],c15:['1915 Çanakkale Köprüsü',[26.6365,40.34]]};
const KADI={t15:KOP.t15[0],fsm:KOP.fsm[0],yss:KOP.yss[0],avr:'Avrasya Tüneli (gündüz)',avrG:'Avrasya Tüneli (gece, 00.00-05.00)',osg:KOP.osg[0],c15:KOP.c15[0]};
const YOL={o3:'Avrupa Otoyolu',o4:'Anadolu Otoyolu',o5:'İstanbul İzmir Otoyolu',o6:'Malkara Çanakkale Otoyolu',kma:'Kuzey Marmara, Avrupa kesimi',kmy:'Kuzey Çevre Otoyolu',kmd:'Kuzey Marmara, Anadolu kesimi',ankn:'Ankara Niğde Otoyolu',nma:'Niğde Mersin Adana Otoyolu',agu:'Adana Gaziantep Şanlıurfa Otoyolu',ia:'İzmir Aydın Otoyolu',ad:'Aydın Denizli Otoyolu',ic:'İzmir Çeşme Otoyolu',mc:'Menemen Çandarlı Otoyolu'};
const ucOk=t=>{const p=x=>Number.isFinite(x)&&x>=0&&x<1e5;return!!t&&/^\d{4}-\d\d-\d\d$/.test(t.d)&&!!t.kop&&!!t.yol&&Object.keys(KADI).every(k=>p(t.kop[k]))&&Object.keys(YOL).every(k=>Array.isArray(t.yol[k])&&t.yol[k].length>1&&t.yol[k].every((q,i,a)=>Array.isArray(q)&&p(q[0])&&p(q[1])&&(!i||q[0]>a[i-1][0])))};
const ucTab=()=>{const c=load('ucret',null);return ucOk(c?.t)&&c.t.d>UCRET.d?c.t:UCRET};
const gunOf=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
async function ucLoad(){const c=load('ucret',{})||{};if(Date.now()-(c.at||0)<864e5&&c.at<=Date.now())return;try{const t=await getJSON(UCRETURL,{cache:'no-cache'},8000);if(ucOk(t))save('ucret',{at:Date.now(),t})}catch{}}
const ucDate=()=>new Date(ucTab().d+'T12:00').toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'});
const ucOld=()=>{const n=new Date(),z=n.getFullYear()+(n.getMonth()>5?'-07-01':'-01-01');return ucTab().d<z}; // zamlar 1 Ocak ve 1 Temmuz'da gelir
// ---- elle düzeltmeler. Tarifeden önce yazılmışsa yeni tarife geçerli olur.
const elAll=()=>{const e=load('ucretEl',null);if(e)return e;const o={k:{},y:[]},m=load('masraf',{}),d=gunOf(Date.now());for(const k in KOP)if(m[k]>=0)o.k[k]={v:m[k],d};return o};
const elLive=x=>x&&x.d>=ucTab().d;
const elNear=(x,g)=>x.k===g.k&&(dist(x.a,g.a)<3000&&dist(x.b,g.b)<3000||dist(x.a,g.b)<3000&&dist(x.b,g.a)<3000);
function elGet(it){const e=elAll(),x=it.g?e.y.find(x=>elNear(x,it.g)):e.k[it.k];return elLive(x)?x.v:null}
function elSet(it,v){const e=elAll(),d=gunOf(Date.now());if(it.g){e.y=e.y.filter(x=>!elNear(x,it.g));if(v!=null)e.y=[...e.y,{k:it.g.k,a:it.g.a,b:it.g.b,v,d}].slice(-60)}else if(v!=null)e.k[it.k]={v,d};else delete e.k[it.k];save('ucretEl',e)}
// ---- rotadaki geçişler
function crossings(r){const O=[];for(const k in KOP){let n=0,inn=false,at=0;const c=KOP[k][1],cos=Math.cos(c[1]*rad);for(let i=0;i<r.line.length-1;i++){const a=r.line[i],b=r.line[i+1],m=.004;if(Math.min(a[1],b[1])>c[1]+m||Math.max(a[1],b[1])<c[1]-m||Math.min(a[0],b[0])*cos>c[0]*cos+m||Math.max(a[0],b[0])*cos<c[0]*cos-m){inn=false;continue}const near=project(c,{line:[a,b],cum:[0,1]},0,1).d<320;if(near&&!inn){n++;at=r.cum[i]}if(near)inn=true}if(n)O.push([k,n,at])}return O}
function yolKey(ref,[x,y]){switch(ref){case'O-3':return'o3';case'O-4':return'o4';case'O-5':return y>40.735?null:'o5';case'O-6':return x>27.5?'kma':'o6';case'O-7':return x<28.79||x<28.845&&y>41.215?'kma':x<29.34?'kmy':'kmd';case'O-21':return y>38?'ankn':'nma';case'O-50':case'O-51':return'nma';case'O-52':case'O-53':case'O-54':return'agu';case'O-31':return x<27.83?'ia':'ad';case'O-32':return'ic';case'O-33':return'mc'}return ref==='O-1'||ref==='O-2'?null:'diger'}
// Yol parçalarını (E: names, toll, length, p) aynı otoyolda kesintisiz gidilen bölümlere ayırır
function yolGroups(E){const O=[];let c=null,gap=0;const same=(e,k)=>{const f=(e.names||[]).find(n=>/^O-\d+$/.test(n));return!!f&&yolKey(f,e.p)===k};
 for(const e of E){const f=(e.names||[]).find(n=>/^O-\d+$/.test(n)),kp=(e.names||[]).some(n=>/Köprüsü|Avrasya/.test(n));if(kp)continue;
  if(!e.toll){if(c&&!same(e,c.k)){gap+=e.length;if(gap>2.5)c=null}continue}
  const k=f?yolKey(f,e.p):c?c.k:'diger';if(!k)continue;gap=0;
  if(c&&c.k==='diger'&&k!=='diger')c.k=k;
  if(!c||c.k!==k){c={k,km:0,a:e.p};O.push(c)}c.km+=e.length;c.b=e.p}
 return O.filter(g=>g.km>=(g.k==='diger'?3:.7))}
const ucPrice=(k,km)=>{const T=ucTab().yol[k];if(!T)return null;if(km<=T[0][0])return T[0][1];for(let i=1;i<T.length;i++)if(km<=T[i][0]){const[a,p]=T[i-1],[b,q]=T[i];return Math.round(p+(q-p)*(km-a)/(b-a))}return T[T.length-1][1]};
async function yolTrace(r){const f={action:'include',attributes:['edge.names','edge.toll','edge.length','edge.begin_shape_index','shape']},ask=(L,m)=>POST('trace_attributes',{encoded_polyline:enc6(L),costing:'motorcycle',shape_match:m,filters:f},40000),add=(E,t)=>{const P=decode(t.shape);for(const e of t.edges)E.push({names:e.names,toll:!!e.toll,length:e.length,p:P[e.begin_shape_index]||P[0]})};
 if(r.car==null&&!r.fixed)try{const E=[];add(E,await ask(r.line,'edge_walk'));return E}catch{} // Valhalla'nın kendi çizgisi birebir izlenebilir
 const E=[],n=Math.max(1,Math.ceil(r.len/12e4)),g=walker(r);for(let i=0;i<n;i++){const a=r.len*i/n,b=r.len*(i+1)/n,Q=[g(a),...r.line.filter((_,k)=>r.cum[k]>a&&r.cum[k]<b),g(b)],L=[Q[0]];for(const p of Q.slice(1)){const q=L[L.length-1],k=Math.ceil(dist(q,p)/400);for(let j=1;j<=k;j++)L.push([q[0]+(p[0]-q[0])*j/k,q[1]+(p[1]-q[1])*j/k])}add(E,await ask(L,'map_snap'))}return E}
// r.uc: hesaplanan otoyol bölümleri; r.ucP: süren hesap
function ucGroups(r){if(!r.toll)return Promise.resolve(r.uc=[]);if(r.uc)return Promise.resolve(r.uc);return r.ucP=r.ucP||yolTrace(r).then(E=>r.uc=yolGroups(E)).finally(()=>r.ucP=null)}
function ucItems(r){const O=crossings(r).map(([k,n,at])=>{if(k==='avr'){const h=new Date(Date.now()+(r.time||0)*1000*at/r.len).getHours();if(h<5)k='avrG'}return{k,n,t:KADI[k],auto:ucTab().kop[k]}});
 for(const g of r.uc||[])O.push({g,n:1,t:(YOL[g.k]||'Diğer ücretli yol')+', '+Math.round(g.km)+' km',auto:ucPrice(g.k,g.km)});return O}
const ucSum=r=>{let v=0,miss=0;for(const i of ucItems(r)){const x=elGet(i)??i.auto;if(x==null)miss++;else v+=x*i.n}return{v,miss}};
const tlT=x=>Math.round(x).toLocaleString('tr-TR')+'\u00a0TL',pT=v=>v==null?'':String(+(+v).toFixed(2)).replace('.',',');
const ucTag=r=>{if(r.uc||!r.toll){const s=ucSum(r);if(s.v)return', geçiş yaklaşık '+tlT(s.v)}return r.toll?', ücretli':''};
// Plan ekranı: ücretli rotaların tutarı kartlara gelir
async function ucCards(){const id=S.req;for(const r of Object.values(S.routes))if(r.toll&&!r.uc&&!r.ucP&&!r.ucErr){try{await ucGroups(r)}catch{r.ucErr=true}if(id!==S.req||S.nav)return;if(r.uc)cards()}}
// Ücretli yoldan kaçarken: ücretli yol belirgin kısaysa farkı göster, tek dokunuşla geçilsin
async function tollTip(from){show('tollN',false);if(!$('toll').checked||$('otoyol').checked||S.fixed)return;const id=S.req,R=Object.entries(S.routes),live=R.some(([k])=>k[0]==='t');
 const b=R.map(x=>x[1]).filter(r=>!r.curvy&&!r.noLive).sort((a,b)=>a.time-b.time)[0];if(!b||b.len<15e3)return;
 try{const r=live?(await ttFetch(from,S.dest,{...ttOpt(),noToll:false,traffic:true}))[0]:await fetchRoute(MODES[1],from,S.dest,null,null,false);
  const ok=()=>id===S.req&&!S.nav&&$('toll').checked,d=b.time-r.time;if(!ok()||!r.toll||d<Math.max(300,b.time*.05))return;
  const put=()=>{const B=el('button',0,'Ücretli yolu aç');B.onclick=()=>{$('toll').checked=false;$('toll').onchange()};
   $('tollN').replaceChildren(el('span',0,'Ücretli yolla '+fT(r.time)+', '+fT(d)+' daha kısa'+ucTag(r).replace(', ücretli','')+'.'),B);show('tollN',true);sheet()};
  put();fit();await ucGroups(r);if(ok())put()}catch{}}
// ---- düzeltilebilir satır
function ucRow(it,ch){const w=el('div','ucr'),e=elGet(it),f=field(it.t+(it.n>1?' (tek geçiş, rotada '+it.n+' geçiş var)':''),pT(e??it.auto),{placeholder:'Tutarı yaz (TL)'}),h=el('small'),b=btn('Otomatiğe dön',()=>{elSet(it,null);f.i.value=pT(it.auto);ui();ch()}),ok=x=>x>=0&&x<1e5;
 const ui=()=>{const m=elGet(it)!=null;h.textContent=m?'Senin yazdığın tutar.':it.auto==null?'Otomatik tutar yok, elle yaz.':it.g?'Otomatik tahmin.':'Otomatik.';b.hidden=!m||it.auto==null;w.classList.toggle('el',m)};
 f.i.oninput=()=>{const v=num(f.i.value);if(!f.i.value.trim())elSet(it,null);else if(ok(v))elSet(it,v===it.auto?null:v);ui();ch()};f.i.onblur=()=>{if(!ok(num(f.i.value)))f.i.value=pT(elGet(it)??it.auto)};
 const l=el('div');l.append(h,b);w.append(f,l);ui();return w}
const ucNote=()=>[el('p',0,'Motosiklet (6. sınıf) ücretleri, '+ucDate()+' tarifesi. Yanlış görürsen kutuya doğrusunu yaz, bir dahaki sefere hatırlanır.'),...(ucOld()?[el('p','bad','Bu tarifeden sonra zam gelmiş olabilir. Tutarları kontrol et.')]:[])];
// ---- Rota ayrıntılarındaki masraf bölümü
function cost(r,box){const Q=load('masraf',{}),km=r.len/1000,avg=fuelAvg(),out=el('div','sum'),z=el('div'),fy=field('Yakıtın litre fiyatı (TL)',pT(Q.y),{placeholder:'TL'}),fl=field('100 km’de tüketim (litre)',avg?dec(avg):pT(Q.l),{placeholder:'Örneğin 4,5'}),ok=x=>x>=0&&x<1e5;let wait=false,err=false;
 function calc(){const m=load('masraf',{});for(const[k,f]of[['y',fy],['l',fl]]){const v=num(f.i.value);if(ok(v))m[k]=v;else if(!f.i.value.trim())delete m[k]}save('masraf',m);
  const y=num(fy.i.value),l=num(fl.i.value),f=ok(y)&&ok(l)?km*l/100*y:null,s=ucSum(r),miss=[f==null?'yakıt':'',err?'otoyol':s.miss?'tutarı yazılmamış geçiş':'',r.ferry?'vapur':''].filter(Boolean);
  out.replaceChildren(el('b',0,f==null&&!s.v?'Tutarları gir':tlT((f||0)+s.v)),el('span',0,[f!=null?'Yakıt '+tlT(f)+' ('+dec(km*l/100)+' L)':'',s.v?'geçişler '+tlT(s.v):'',wait?'otoyol hesaplanıyor…':''].filter(Boolean).join(', ')),...(miss.length&&(f!=null||s.v)?[el('span','bad','Toplama katılmayan: '+miss.join(', '))]:[]))}
 function rows(){const I=ucItems(r);z.replaceChildren();if(I.length||wait||err)z.append(el('h4',0,'Köprü ve otoyol'));z.append(...I.map(i=>ucRow(i,()=>{calc();if(!S.nav)cards()})));if(wait)z.append(el('p',0,'Otoyol ücreti hesaplanıyor…'));if(err)z.append(el('p','bad','Otoyol ücreti hesaplanamadı.'),btn('Tekrar dene',go));if(I.length)z.append(...ucNote());else if(!wait&&!err)z.append(el('p',0,'Bu rotada ücretli geçiş yok.'))}
 function go(){err=false;wait=!!r.toll&&!r.uc;rows();calc();if(wait)ucGroups(r).catch(()=>{err=true}).then(()=>{wait=false;rows();calc();if(!S.nav&&!err)cards()})}
 fy.i.oninput=fl.i.oninput=calc;box.append(out,fy,fl,z);go();ucLoad().then(()=>{if(!z.contains(document.activeElement)){rows();calc()}})}
// ---- Menü > Köprü ve otoyol ücretleri
function ucPage(){const B=$('ucretBody'),e=elAll().y.filter(elLive),n=()=>{};B.replaceChildren(el('h3',0,'Köprü ve tünel'),...Object.keys(KADI).map(k=>ucRow({k,n:1,t:KADI[k],auto:ucTab().kop[k]},n)),el('h3',0,'Otoyollar'),el('p',0,'Otoyol ücreti gittiğin mesafeye göre rotada hesaplanır. Rota ayrıntıları ekranında düzeltebilirsin.'));
 for(const x of e){const w=el('div','ride'),d=el('div',0,YOL[x.k]||'Diğer ücretli yol');d.append(el('small',0,'Senin yazdığın: '+pT(x.v)+' TL, '+fD(dist(x.a,x.b))+' arayla iki nokta'));w.append(d,btn('Sil',()=>{elSet({g:x},null);ucPage()}));B.append(w)}
 B.append(el('h3',0,'Tarife'),...ucNote(),el('p',0,'Resmî tutarlar KGM’nin ve işletmecilerin sayfasındadır. Otoyol tutarları tahmindir.'));grp(B)}
const ucOpen=()=>{ucPage();show('ucret',true);$('ucret').scrollTop=0;ucLoad().then(()=>{if(!$('ucret').hidden&&!$('ucretBody').contains(document.activeElement))ucPage()})};$('ucretX').onclick=()=>show('ucret',false);
setTimeout(ucLoad,8000);
