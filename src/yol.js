'use strict';
// Yol analizi: keskin viraj ve eğim (rota şekli + yükseklik), hız kamerası, kasis, bozuk/dar yol, aydınlatma (OpenStreetMap)
const Y={q:Promise.resolve(),at:0,cache:[],said:[],last:0,M:[],on:'',box:null,T:0};
const OVER='https://overpass-api.de/api/interpreter';
const over=q=>{const run=async()=>{for(let k=0;;k++){const w=Y.at+1500-Date.now();if(w>0)await new Promise(r=>setTimeout(r,w));Y.at=Date.now();
  try{const j=await getJSON(OVER,{method:'POST',body:new URLSearchParams({data:q})},25000);if(/error|timed out/i.test(j.remark||''))throw new Error('yarım yanıt');return j.elements}catch(e){Y.at=Date.now()+3000;if(k)throw e}}};const p=Y.q.then(run);Y.q=p.catch(()=>{});return p}; // ortak sunucu: istekler sırayla
const BAD=/^(unpaved|gravel|fine_gravel|compacted|ground|dirt|earth|mud|sand|grass|pebblestone|rock|cobblestone|unhewn_cobblestone|sett)$/,ROUGH=/^(bad|very_bad|horrible|very_horrible|impassable)$/;
const isBad=t=>ROUGH.test(t.smoothness||'')||!t.smoothness&&BAD.test(t.surface||''),isNarrow=t=>t.narrow==='yes'||parseFloat(t.width)<5&&t.oneway!=='yes'||t.lanes==='1'&&t.oneway!=='yes'&&!t.junction;
const isBump=t=>/^(bump|hump|table|cushion|yes|rumble_strip|mini_bumps)$/.test(t.traffic_calming||'');
function slim(L,tol){const keep=new Uint8Array(L.length),st=[[0,L.length-1]];keep[0]=keep[L.length-1]=1;while(st.length){const[a,b]=st.pop(),r={line:[L[a],L[b]],cum:[0,1]};let m=0,k=-1;for(let i=a+1;i<b;i++){const d=project(L[i],r,0,1).d;if(d>m){m=d;k=i}}if(m>tol){keep[k]=1;st.push([a,k],[k,b])}}return L.filter((_,i)=>keep[i])}
function walker(r){let i=0;return s=>{while(i>0&&r.cum[i]>s)i--;while(i<r.line.length-2&&r.cum[i+1]<s)i++;const a=r.line[i],b=r.line[i+1],t=Math.max(0,Math.min(1,(s-r.cum[i])/((r.cum[i+1]-r.cum[i])||1)));return[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]}}
const turnBy=(a,b)=>((b-a+540)%360)-180;
function curves(r,a,b){ // 10 m'de bir, 60 m'lik parçanın yarıçapı
 const g=walker(r),P=[],O=[];for(let s=a-30;s<=b+30;s+=10)P.push(g(Math.max(0,Math.min(r.len,s))));let c=null;
 for(let i=3;i<P.length-3;i++){const s=a-30+i*10;if(s<30||s>r.len-30)continue;const d=turnBy(bearing(P[i-3],P[i]),bearing(P[i],P[i+3])),R=30/Math.max(1e-3,2*Math.sin(Math.min(90,Math.abs(d))/2*Math.PI/180));
  if(R<150&&(!c||Math.sign(d)===c.g)){if(!c)c={at:s,g:Math.sign(d),R,i0:i};c.R=Math.min(c.R,R);c.i1=i}
  else if(c){c.ang=Math.abs(turnBy(bearing(P[c.i0-3],P[c.i0]),bearing(P[c.i1],P[c.i1+3])));if(c.ang>=35||c.R<30&&c.i1-c.i0>6)O.push({k:'viraj',at:c.at,to:s,R:Math.round(c.R),d:c.g>0?'sağa':'sola',p:P[c.i0]});c=null;if(R<150)i--}}
 return O.filter(c=>!r.man.some(m=>m.type>7&&m.at>c.at-40&&m.at<c.to+40)&&!r.man.some(m=>m.type<=7&&Math.abs(m.at-c.at)<40))} // dönüşler zaten söyleniyor
const advise=(R,wet)=>Math.round(Math.sqrt((wet?2:3.2)*R)*3.6/5)*5;
function grades(H,a,step,min){ // H: step metrede bir yükseklik; 300 m boyunca eğim
 const S3=H.map((_,i)=>{const w=H.slice(Math.max(0,i-1),i+2);return w.reduce((t,x)=>t+x,0)/w.length}),n=Math.round(300/step),g=S3.map((h,i)=>i+n<S3.length?(S3[i+n]-h)/(n*step)*100:0),O=[];let c=null;
 g.forEach((x,i)=>{const k=x<=-min?'inis':x>=min?'cikis':'';if(c&&c.k!==k){O.push(c);c=null}if(k){c=c||{k,at:a+i*step,g:0};c.to=a+(i+n)*step;c.g=Math.max(c.g,Math.abs(x))}});if(c)O.push(c);return{O,g}}
function match(r,a,b,E){ // rotanın her 40 m'si hangi yolda?
 const G=new Map(),key=(x,y)=>Math.floor(x*500)+'/'+Math.floor(y*500);for(const w of E){if(w.type!=='way'||!w.geometry)continue;for(let i=0;i<w.geometry.length-1;i++){const p=[w.geometry[i].lon,w.geometry[i].lat],q=[w.geometry[i+1].lon,w.geometry[i+1].lat],s={p,q,t:w.tags||{},h:bearing(p,q)},n=Math.ceil(dist(p,q)/100)+1,K=new Set();for(let k=0;k<=n;k++)K.add(key(p[0]+(q[0]-p[0])*k/n,p[1]+(q[1]-p[1])*k/n));for(const k of K)G.has(k)?G.get(k).push(s):G.set(k,[s])}}
 const g=walker(r),O=[];for(let s=a;s<b;s+=40){const p=g(s),h=bearing(g(Math.max(0,s-8)),g(Math.min(r.len,s+8)));let best=null,m=18;const cx=Math.floor(p[0]*500),cy=Math.floor(p[1]*500);
  for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const x of G.get((cx+i)+'/'+(cy+j))||[]){const e=Math.abs(turnBy(h,x.h));if(e>30&&e<150)continue;const d=project(p,{line:[x.p,x.q],cum:[0,1]},0,1).d+(e>90&&x.t.oneway==='yes'?6:0);if(d<m){m=d;best=x.t}}O.push({at:s,t:best})}return O}
function runs(M,f,min,k){const O=[];let c=null;for(const m of M){if(m.t&&f(m.t)){if(c&&m.at-c.to<=90)c.to=m.at+40;else{if(c)O.push(c);c={k,at:m.at,to:m.at+40}}}}if(c)O.push(c);return O.filter(x=>x.to-x.at>=min)}
function yolCalc(r,a,b,E,H){ // E: OSM ögeleri veya null, H: 100 m'de bir yükseklik veya null
 const ev=curves(r,a,b),g=walker(r),st={lit:0,dark:0,bil:0,bad:0,dar:0};let M=[];
 if(E){M=match(r,a,b,E);for(const m of M){const l=m.t?.lit;st[l==='no'?'dark':l&&l!=='disused'||m.t?.tunnel==='yes'?'lit':'bil']+=40}
  const bad=runs(M,isBad,80,'bozuk'),dar=runs(M,isNarrow,200,'dar');for(const x of bad)st.bad+=x.to-x.at;for(const x of dar)st.dar+=x.to-x.at;ev.push(...bad,...dar);
  for(const e of E){if(e.type!=='node')continue;const t=e.tags||{},cam=t.highway==='speed_camera';if(!cam&&!isBump(t))continue;const p=[e.lon,e.lat],q=project(p,r,0,Infinity);if(q.d>(cam?30:10)||q.at<a||q.at>=b)continue;ev.push({k:cam?'kamera':'kasis',at:q.at,p})}}
 if(H){const h=H.slice();for(const m of M)if(m.t&&(m.t.tunnel||m.t.bridge)){const i=Math.round((m.at-a)/100);for(const k of[i-1,i,i+1])if(k>0&&k<h.length-1)h[k]=null} // köprü ve tünelde zemin yüksekliği yanıltır
  for(let i=0;i<h.length;i++)if(h[i]==null){let j=i;while(h[j]==null)j++;for(let k=i;k<j;k++)h[k]=h[i-1]+(h[j]-h[i-1])*(k-i+1)/(j-i+1)}
  const{O,g:sl}=grades(h,a,100,E?8:10);ev.push(...O);for(const c of ev)if(c.k==='viraj'){const i=Math.round((c.at-a)/100);if((sl[Math.max(0,i-4)]||0)>4&&(sl[Math.min(sl.length-1,i+1)]||0)<-3)c.tepe=1}}
 ev.sort((x,y)=>x.at-y.at);const L=[];for(const e of ev){e.p=e.p||g(e.at);const o=L.filter(x=>x.k===e.k).pop();if(o&&(e.k==='kamera'&&e.at-o.at<150||e.k==='kasis'&&e.at-(o.to||o.at)<80)){o.to=e.at;if(e.k==='kasis')o.n=(o.n||1)+1;continue}L.push(e)}
 return{from:a,to:b,ev:L,st,osm:!!E,hts:!!H}}
async function yolLoad(r,a,span){const b=Math.min(r.len,a+span);
 for(const c of Y.cache){if(!c.y.osm)continue;const g=walker(r);let ok=true;for(let s=a;s<b&&ok;s+=250){const q=project(g(s),c.r,0,Infinity);ok=q.d<20&&q.at>=c.y.from-50&&q.at<=c.y.to+50}if(!ok)continue; // aynı yol daha önce okundu
  const ev=[];for(const e of c.y.ev){const q=project(e.p,r,0,Infinity);if(q.d<30&&q.at>=a-5&&q.at<=b)ev.push({...e,at:q.at,to:e.to?q.at+e.to-e.at:undefined})}return{...c.y,from:a,to:b,ev:ev.sort((x,y)=>x.at-y.at)}}
 const L=[walker(r)(a),...r.line.filter((_,i)=>r.cum[i]>a&&r.cum[i]<b),walker(r)(b)],P=slim(L,6).map(p=>p[1].toFixed(5)+','+p[0].toFixed(5)).join(),g=walker(r),hp=[];for(let s=a;s<=b;s+=100){const p=g(s);hp.push({lat:+p[1].toFixed(5),lon:+p[0].toFixed(5)})}
 const[E,H]=await Promise.all([over('[out:json][timeout:20];(node(around:35,'+P+')[highway=speed_camera];node(around:15,'+P+')[traffic_calming];way(around:20,'+P+')[highway~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|road|track)(_link)?$"];);out tags geom qt;').catch(()=>null),
  hp.length>3?getJSON(API.trace.replace('trace_attributes','height'),{method:'POST',body:JSON.stringify({shape:hp})}).then(j=>j.height?.length===hp.length&&j.height.every(Number.isFinite)?j.height:null).catch(()=>null):null]);
 const y=yolCalc(r,a,b,E,H);if(E){Y.cache.unshift({r,y});Y.cache.length=Math.min(Y.cache.length,8)}return y}
// ---- plan ekranı
const night=()=>S.isDay!=null?!S.isDay:(h=>h<7||h>=19)(new Date().getHours());
const count=(y,k,f)=>y.ev.filter(e=>e.k===k&&(!f||f(e))).length,sharp=e=>e.R<70;
function yolText(r){const y=r.yol,z=hard(r),n=(k,t,f)=>{const c=count(y,k,f);return c?c+' '+t:''},A=[n('kamera','hız kamerası'),n('viraj','keskin viraj',sharp),n('inis','dik iniş'),n('cikis','dik çıkış'),n('kasis','yerde kasis'),y.st.bad>=80?fD(y.st.bad)+' bozuk yol':'',y.st.dar>=200?fD(y.st.dar)+' dar yol':''].filter(Boolean);
 return'Zorluk: '+z.t.toLowerCase()+'. '+(y.to<r.len-50?'İlk '+fD(y.to)+': ':'Yolda: ')+(A.length?A.join(', ')+'.':'kayıtlı bir uyarı yok.')+(y.osm?'':' Kamera ve yol durumu bilgisi alınamadı.')}
const nightRisk=y=>(y.st.bil+2*y.st.dark+2*y.st.bad+y.st.dar)/1000+.5*count(y,'viraj',sharp)+.5*count(y,'inis');
let yolT;function yolPlan(ok){clearTimeout(yolT);const id=S.req,r=ok?S.routes[S.mode]:null,cur=()=>id===S.req&&!S.nav&&S.routes[S.mode]===r;show('yolN',false);if(!r){show('yolP',false);return}
 const put=()=>{$('yolP').textContent=yolText(r);show('yolP',true);sheet();draw();yolPins()};if(r.yol?.osm)put();else show('yolP',false);
 yolT=setTimeout(async()=>{try{if(!r.yol?.osm){const y=await yolLoad(r,0,6e4);if(S.nav?.r===r)return;r.yol=y}if(!cur())return;put();if(!night()||S.mode==='kayit'||S.fixed||!r.yol.osm)return;
   for(const o of Object.values(S.routes)){if(!o.yol?.osm){const y=await yolLoad(o,0,6e4);if(!cur())return;o.yol=y}}nightUI(r)}catch{}},900)}
function nightUI(r){const A=Object.entries(S.routes).filter(([,o])=>o!==r&&o.yol?.osm&&!o.ferry&&o.len<=6e4&&r.len<=6e4&&(!o.toll||r.toll||!$('toll').checked)&&o.time<=Math.max(r.time*1.25,r.time+300)&&nightRisk(o.yol)<=nightRisk(r.yol)*.75&&nightRisk(r.yol)-nightRisk(o.yol)>=2).sort((a,b)=>nightRisk(a[1].yol)-nightRisk(b[1].yol))[0],B=$('yolN');
 const y=r.yol,all=y.st.lit+y.st.dark+y.st.bil,pct=x=>Math.round(x/all*100);B.replaceChildren(el('div',0,'Gece: yolun %'+pct(y.st.lit)+' kadarı aydınlatılmış, %'+pct(y.st.dark)+' karanlık, %'+pct(y.st.bil)+' için bilgi yok.'));
 if(A){const[k,o]=A,W=[],l=o.yol.st.lit-y.st.lit,c=count(y,'viraj',sharp)-count(o.yol,'viraj',sharp),bd=y.st.bad+y.st.dar-o.yol.st.bad-o.yol.st.dar;if(l>=500)W.push(fD(l)+' daha fazla aydınlatılmış yol');if(c>0)W.push(c+' keskin viraj daha az');if(bd>=300)W.push(fD(bd)+' daha az bozuk veya dar yol');
  if(W.length){const dt=o.time-r.time,b=el('button',0,'Gece için bunu seç');b.onclick=()=>{S.mode=S.userMode=k;cards();draw()};B.prepend(el('strong',0,(o.name||MODES.find(m=>m.id===k)?.name||'Başka rota')+' gece daha uygun: '+W.join(', ')+(dt>60?', '+fT(dt)+' daha uzun.':'.')),b)}}
 show('yolN',true);sheet()}
// ---- harita işaretleri
const PIN={kamera:['Hız kamerası','M4 8h10v7H4zM14 11l5-3v7l-5-3M8 15v5'],kasis:['Kasis','M3 17h4c2-8 8-8 10 0h4']};
function yolPins(){Y.M.forEach(m=>m.remove());Y.M=[];const r=S.nav?S.nav.r:S.routes[S.mode];for(const e of(r?.yol?.ev||[]).filter(e=>PIN[e.k]&&e.at>(S.nav?.at||0)-100).slice(0,60)){const x=el('div','hz '+e.k);x.setAttribute('role','img');x.setAttribute('aria-label',PIN[e.k][0]);x.innerHTML='<svg viewBox="0 0 24 24"><path d="'+PIN[e.k][1]+'"/></svg>';Y.M.push(new maplibregl.Marker({element:x}).setLngLat(e.p).addTo(map))}}
const badLines=r=>(r?.yol?.ev||[]).filter(e=>e.k==='bozuk').map(e=>({line:[e.p,...r.line.filter((_,i)=>r.cum[i]>e.at&&r.cum[i]<e.to),walker(r)(Math.min(r.len,e.to))]}));
// ---- sürerken
function yolNav(n){const r=n.r;if(r.ferry||Y.busy||Date.now()-Y.T<3e4)return;const y=r.yol,miss=!y||!y.osm&&Date.now()-Y.T>9e4,next=y&&y.to<r.len-50&&n.at>y.to-6000;if(!miss&&!next)return;
 Y.busy=true;Y.T=Date.now();const a=next&&!miss?y.to:n.at;yolLoad(r,a,4e4).then(z=>{if(next&&!miss)r.yol={...z,from:y.from,ev:[...y.ev.filter(e=>e.at>n.at-500),...z.ev],st:z.st};else r.yol=z;if(S.nav?.r===r){draw();yolPins()}}).catch(()=>{}).finally(()=>{Y.busy=false})}
function yolSay(e,d,kmh){const t=fD(d)+' sonra ';if(e.k==='kamera')return t+'hız kamerası.'+(S.limV&&kmh>S.limV?' Sınır '+S.limV+', yavaşla.':'');if(e.k==='kasis')return t+(e.n>1?'art arda kasis var.':'kasis var.');
 if(e.k==='bozuk')return t+'bozuk yol var, '+fD(e.to-e.at)+' sürüyor.';if(e.k==='dar')return t+'yol daralıyor.';if(e.k==='inis')return t+'dik iniş, yüzde '+Math.round(e.g)+'. Motor freni kullan.';if(e.k==='cikis')return t+'dik çıkış, yüzde '+Math.round(e.g)+'.';
 return t+'keskin '+e.d+' viraj.'+(e.tepe?' Tepe üstünde, önünü göremeyebilirsin.':'')+' '+advise(e.R,S.wet)+' civarına düş.'}
function yolWarn(n,v,free){const y=n.r.yol;if(!y||n.off)return;const kmh=v*3.6,road=store.get('warnYol')!=='0',cam=store.get('warnKam')!=='0';
 for(const e of y.ev){const d=e.at-n.at;if(d<15)continue;if(d>1500)break;if(e.said||!(e.k==='kamera'?cam:road))continue;let on;
  if(e.k==='kamera')on=d<Math.max(400,v*20);else if(e.k==='kasis')on=kmh>25&&d<Math.max(100,v*8);
  else if(e.k==='viraj'){const a=advise(e.R,S.wet)/3.6;on=e.R<110&&kmh>a*3.6+8&&d<v*4+(v*v-a*a)/4}else on=kmh>20&&d<Math.max(200,v*14);
  if(!on)continue;if(Y.said.some(s=>s.k===e.k&&Date.now()-s.t<6e5&&dist(s.p,e.p)<80)){e.said=1;continue}
  if(!free&&e.k!=='viraj'||speaking()||Date.now()-Y.last<5000)return;
  e.said=1;Y.last=Date.now();Y.said=[...Y.said.slice(-60),{k:e.k,p:e.p,t:Y.last}];const t=yolSay(e,d,kmh);msg(t,7000);say(t.replace(/(\d) km/g,'$1 kilometre').replace(/(\d) m\b/g,'$1 metre'));return}}
// ---- harita katmanları: yol kalitesi veya virajlı yollar, görünen bölge
const LAY={yol:['ykBtn',.6,'Yol durumu'],viraj:['vkBtn',.4,'Virajlı yollar'],hava:['havaBtn',999,'Hava']};
function ykUI(){for(const k in LAY)$(LAY[k][0]).setAttribute('aria-pressed',Y.on===k);const G=$('legend');show('legend',!!Y.on);if(Y.on!=='hava')havaSil();G.classList.toggle('hv',Y.on==='hava');if(Y.on==='hava'){G.replaceChildren(...havaSaat());return}G.replaceChildren(...(Y.on==='viraj'?[['v1','Az virajlı'],['v2','Virajlı'],['v3','Çok virajlı']]:Y.on?[['b','Bozuk yol'],['k','Kasis']]:[]).map(([c,t])=>{const x=el('span',0,t);x.prepend(el('i',c));return x}))}
function ykDraw(){map.getSource('yk')?.setData({type:'FeatureCollection',features:Y.on&&Y.F||[]})}
const ftr=(p,t,c)=>({type:'Feature',properties:p,geometry:{type:t,coordinates:c}});
async function ykLoad(){const on=Y.on;if(!on||S.nav)return;if(on==='hava'){havaYukle();return}const[,mx,nm]=LAY[on],b=map.getBounds(),B=[b.getSouth(),b.getWest(),b.getNorth(),b.getEast()],o=Y.box;if(B[2]-B[0]>mx||B[3]-B[1]>mx){msg('Yolları görmek için haritayı yaklaştır.');return}if(o&&B[0]>=o[0]&&B[1]>=o[1]&&B[2]<=o[2]&&B[3]<=o[3])return;
 const h=Math.max(.02,(B[2]-B[0])*.3),w=Math.max(.02,(B[3]-B[1])*.3),X=[B[0]-h,B[1]-w,B[2]+h,B[3]+w].map(x=>+x.toFixed(4)),id=Y.id=(Y.id||0)+1,H='[highway~"^(trunk|primary|secondary|tertiary|unclassified|residential|living_street)(_link)?$"]';msg(nm+' yükleniyor…',0);
 try{const E=await over('[out:json][timeout:20][bbox:'+X+'];'+(on==='viraj'?'way[highway~"^(primary|secondary|tertiary|unclassified)$"];out geom qt 6000;':'(way'+H+'[smoothness~"^(bad|very_bad|horrible|very_horrible|impassable)$"];way'+H+'[surface~"'+BAD.source+'"];node[traffic_calming];);out tags geom qt 4000;'));if(id!==Y.id||Y.on!==on)return;Y.box=X;
  if(on==='viraj'){Y.F=E.filter(e=>e.geometry).flatMap(e=>bends(e.geometry)).map(x=>ftr({c:x.c},'LineString',x.L));ykDraw();msg(Y.F.length?'':'Bu bölgede virajlı yol bulunamadı.');return}
  const L=E.filter(e=>e.type==='way'?e.geometry&&isBad(e.tags||{}):isBump(e.tags||{}));Y.F=L.map(e=>e.type==='way'?ftr({c:0},'LineString',e.geometry.map(p=>[p.lon,p.lat])):ftr({},'Point',[e.lon,e.lat]));ykDraw();
  const w=L.filter(e=>e.type==='way').length,k=L.length-w;msg(L.length?'Bozuk veya asfaltsız yol: '+w+', kasis: '+k+'.':'Bu bölgede kayıtlı bozuk yol veya kasis yok. Kayıt olmaması yolun iyi olduğunu göstermez.',9000)}catch{if(id===Y.id)msg(nm+' alınamadı. Biraz sonra tekrar dene.')}}
for(const k in LAY)$(LAY[k][0]).onclick=()=>{Y.on=Y.on===k?'':k;Y.F=[];Y.box=null;Y.id=(Y.id||0)+1;ykUI();ykDraw();if(Y.on){show('katman',false);if(!$('more').hidden)$('grip').click();if(k==='hava'&&!S.dest&&map.getZoom()>9)map.easeTo({zoom:8,pitch:0,bearing:0,duration:500});else ykLoad()}else msg('')};setTimeout(ykUI);let ykT;map.on('moveend',()=>{clearTimeout(ykT);if(Y.on&&!S.nav&&(!S.dest||Y.on==='hava'))ykT=setTimeout(ykLoad,900)});
for(const[i,k]of[['wYol','warnYol'],['wKam','warnKam']]){$(i).checked=store.get(k)!=='0';$(i).onchange=e=>store.set(k,e.target.checked?'1':'0')}
