'use strict';
const API={style:'https://tiles.openfreemap.org/styles/liberty',dark:'https://tiles.openfreemap.org/styles/dark',route:'https://valhalla1.openstreetmap.de/route',trace:'https://valhalla1.openstreetmap.de/trace_attributes',peer:undefined,geo:'https://photon.komoot.io/api/'};
// Rota tipleri. use_* değerleri 0 (kaçın) ile 1 (tercih et) arasında.
const MODES=[
 {id:'ara',name:'Ara sokak',costing:'motor_scooter',opt:{use_primary:0,use_living_streets:1,service_penalty:0,service_factor:1,use_ferry:0,top_speed:90}},
 {id:'hizli',name:'En hızlı',costing:'motorcycle',opt:{use_highways:1,use_trails:0,use_ferry:.1}},
 {id:'viraj',name:'Virajlı',costing:'motorcycle',opt:{use_highways:0,use_trails:0,use_ferry:0}}];
const store={get(k){try{return localStorage.getItem(k)||''}catch{return ''}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
const CFG={key:store.get('ttkey')||(ORTAK&&'ortak'),style:store.get('style')||'normal'};
if(!Object.hasOwn)Object.hasOwn=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
if(!Element.prototype.replaceChildren)Element.prototype.replaceChildren=function(...n){while(this.firstChild)this.firstChild.remove();this.append(...n)}; // eski WebView
// Android uygulamasının köprüsü; tarayıcıda yoktur.
const N=window.EstNative||null;
window.__est={fix:(lat,lon,speed,heading,accuracy)=>onPos({latitude:lat,longitude:lon,speed,heading,accuracy}),err:c=>onPosErr(c),tts:on=>duck(on),msg:t=>msg(t,9000)};
const $=id=>document.getElementById(id), show=(id,v)=>{$(id).hidden=!v};
const S={stops:[],adding:false,via:null,pos:null,manual:null,dest:null,routes:{},mode:'ara',nav:null,picking:false,mute:false,req:0,watch:null,wake:null,sim:null};

{const f=store.get('theme'),h=new Date().getHours();S.theme=f==='gunes'?(h>=7&&h<19?f:'dark'):f||(h>=7&&h<19?'light':'dark');document.documentElement.dataset.theme=S.theme}
const map=new maplibregl.Map({container:'map',style:API[S.theme==='dark'?'dark':'style'],center:[29.0,41.03],zoom:11,transformRequest:u=>offReq(u),attributionControl:{compact:true}});
const icon=document.createElement('div');icon.className='me';icon.innerHTML='<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#fff"/><path d="M24 8l11 28-11-6-11 6z" fill="#0b4da2"/></svg>';
const me=new maplibregl.Marker({element:icon,rotationAlignment:'map',pitchAlignment:'viewport'});
const flag=new maplibregl.Marker({color:'#d92d20'}), startFlag=new maplibregl.Marker({color:'#1467e0'});
const EMPTY={type:'FeatureCollection',features:[]};
// ---- 3 boyut: zayıf telefonda kapalı başlar
S.d3=store.get('d3')?store.get('d3')==='1':!(navigator.deviceMemory<=3);
const tilt=()=>S.d3?52:0;
function d3Look(){if(!map.getLayer('b3'))return;const nav=!!S.nav,k=nav?.35:1; // sürerken alçak ve saydam: yolu kapatmasın
 map.setLayoutProperty('b3','visibility',S.d3?'visible':'none');map.setPaintProperty('b3','fill-extrusion-opacity',nav?.45:.85);
 const h=p=>['interpolate',['linear'],['zoom'],14,0,15,['*',k,['coalesce',['get',p],0]]];map.setPaintProperty('b3','fill-extrusion-height',h('render_height'));map.setPaintProperty('b3','fill-extrusion-base',h('render_min_height'))}
function d3UI(){const b=$('d3Btn');b.setAttribute('aria-pressed',!!S.d3)}
function d3Set(on){if(on&&pilVar())pilSet(false);S.d3=on;store.set('d3',on?'1':'0');d3UI();d3Look();if(S.nav){S.nav.follow=true;map.easeTo({pitch:S.d3?55:0,duration:600});return}
 const z=map.getZoom();map.easeTo({pitch:tilt(),zoom:on&&document.body.dataset.view==='home'?Math.max(z,16):z,duration:600})}
// Yer adları: gece stilinde dükkân, AVM ve yakından semt adı hiç yok; iki temada da aynı adlar çıksın, yazılar okunacak boyda olsun
const AD=['coalesce',['get','name:tr'],['get','name:latin'],['get','name']],ONEM=['any',['==',['get','subclass'],'mall'],['match',['get','class'],['hospital','fuel','railway','stadium'],true,false]];
const buyut=(v,k)=>typeof v==='number'?v*k:Array.isArray(v)&&v[0]==='interpolate'?v.map((x,i)=>i>3&&i%2===0?buyut(x,k):x):v&&Array.isArray(v.stops)?{...v,stops:v.stops.map(([z,x])=>[z,x*k])}:v;
function adlar(dk){const Y=map.getStyle().layers;
 for(const l of Y)if(l.type==='symbol'&&/"name/.test(JSON.stringify(l.layout?.['text-field']||''))){map.setLayoutProperty(l.id,'text-field',AD);const z=l.layout['text-size'];if(z!=null&&l['source-layer']==='transportation_name')map.setLayoutProperty(l.id,'text-size',buyut(z,dk?1.35:1.15));
  if(l['source-layer']==='place'&&/suburb|village|town|other/.test(l.id)&&l.maxzoom)map.setLayerZoomRange(l.id,l.minzoom||0,18)}
 if(!map.getSource('openmaptiles'))return;const P=(id,min,f,b)=>map.addLayer({id,type:'symbol',source:'openmaptiles','source-layer':'poi',minzoom:min,filter:['all',['has','name'],f],layout:{'icon-image':['match',['get','subclass'],['florist','furniture'],['get','subclass'],['get','class']],'text-field':AD,'text-font':[b?'Noto Sans Bold':'Noto Sans Regular'],'text-anchor':'top','text-offset':[0,.7],'text-max-width':9,'text-size':b?14:13,'icon-size':b?1.15:1,'symbol-sort-key':['get','rank'],'text-optional':!b},
  paint:{'text-color':dk?(b?'#fff':'#c3ced8'):b?'#14181c':'#555','text-halo-color':dk?'#12181e':'#fff','text-halo-width':1.5,'icon-opacity':dk?.7:1}},b?undefined:Y.find(l=>l['source-layer']==='transportation_name')?.id); // önce sokak adı yerleşir, dükkânlar boşluğa
 const az=['!',['match',['get','class'],['bus','entrance','gate','lift_gate','bollard','waste_basket','recycling','parking','bicycle_parking','atm','toilets','telephone','cycle_barrier','railway','hospital','fuel','stadium'],true,false]],dgl=['!=',['get','subclass'],'mall'];
 if(!Y.some(l=>l['source-layer']==='poi'))for(const[id,min,a,b]of[['yer3',17.4,20,1e9],['yer2',16,7,20],['yer1',15,0,7]])P(id,min,['all',az,dgl,['>=',['get','rank'],a],['<',['get','rank'],b]]);
 P('yerO',14.5,['all',ONEM,['<',['get','rank'],60]],true)} // AVM, hastane, benzinlik: en son eklenen önce yerleşir, kalabalıkta kaybolmaz
map.on('style.load',()=>{ // tema değişince katmanlar yeniden kurulur
 map.addSource('r',{type:'geojson',data:EMPTY});const dk=S.theme==='dark';
 for(const l of map.getStyle().layers){const sl=l['source-layer'],P=(k,v)=>map.setPaintProperty(l.id,k,v);
  if(l.type==='fill-extrusion'){map.removeLayer(l.id);continue} // kendi bina katmanımız aşağıda
  if(S.theme==='gunes'){if(l.type==='symbol'){P('text-color','#000');P('text-halo-color','#fff');P('text-halo-width',2)}else if(l.type==='line'&&/transportation/.test(sl)&&/casing/.test(l.id))P('line-color','#444');continue}
  if(!dk)continue;
  if(l.type==='background')P('background-color','#1a2128');
  else if(l.type==='fill')P('fill-color',sl==='water'?'#123049':sl==='building'?'#222b34':/park|wood|grass/.test(l.id+sl)?'#1c2b26':'#1d252d');
  else if(l.type==='line'&&/transportation/.test(sl))P('line-color',/casing/.test(l.id)?'#141a20':/motorway|trunk|major|primary/.test(l.id)?'#64748a':'#435062');
  else if(l.type==='symbol'){P('text-color','#d3dde6');P('text-halo-color','#12181e');P('text-halo-width',1.4)}}
 adlar(dk);const KY=map.getStyle().layers,sym=KY.find(l=>l.type==='symbol')?.id,ust=KY.slice(KY.reduce((a,l,i)=>l.type!=='symbol'&&/transportation|building|water|land/.test(l['source-layer'])?i:a,-1)+1).find(l=>l.type==='symbol')?.id;if(map.getSource('openmaptiles'))map.addLayer({id:'b3',type:'fill-extrusion',source:'openmaptiles','source-layer':'building',minzoom:14,filter:['!',['has','hide_3d']],paint:{'fill-extrusion-color':dk?'#4d5f70':'#d9dde0'}},sym);d3Look();
 const L=(id,on,color,w)=>map.addLayer({id,type:'line',source:'r',filter:['==',['get','on'],on],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':color,'line-width':['interpolate',['linear'],['zoom'],11,w*.7,17,w*1.5]}},ust); // rota adların altında kalır, sokak adı kapanmaz
 L('alt',false,dk?'#66727d':'#8d99a5',6);L('edge',true,dk?'#0a1420':'#fff',12);L('on',true,dk?'#5aa2ff':'#1467e0',8);L('jam','jam',dk?'#ff5a4d':'#d1261c',8);L('bad','bad','#f08c00',5);
 map.addSource('yk',{type:'geojson',data:EMPTY});map.addLayer({id:'yk',type:'line',source:'yk',filter:['==',['geometry-type'],'LineString'],layout:{'line-cap':'round'},paint:{'line-color':['match',['get','c'],1,dk?'#8a63b8':'#a986dc',2,dk?'#b48cf0':'#7a35c4',3,dk?'#e6d4ff':'#430a78','#f08c00'],'line-width':['interpolate',['linear'],['zoom'],10,2,17,7]}},'alt');map.addLayer({id:'ykp',type:'circle',source:'yk',filter:['==',['geometry-type'],'Point'],paint:{'circle-color':'#ffc21a','circle-stroke-color':'#14181c','circle-stroke-width':1.5,'circle-radius':['interpolate',['linear'],['zoom'],10,2,17,8]}},'alt');if(typeof ykDraw==='function')try{ykDraw()}catch{}
 draw();setTimeout(()=>document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'),4000)});
let msgT;
function msg(t,ms=6000,ad,fn){clearTimeout(msgT);$('msg').textContent=t;if(ad){const b=el('button',0,ad);b.onclick=()=>{msg('');fn()};$('msg').append(b)}show('msg',!!t);if(t&&ms)msgT=setTimeout(()=>show('msg',false),ms)}
function sheet(){const v=document.body.dataset.view,e=$(v);document.body.style.setProperty('--sheet',(e?e.offsetHeight:0)+'px');document.body.style.setProperty('--turn',$('turn').offsetHeight+'px')}
function view(v){document.body.dataset.view=v;for(const x of['home','plan','nav'])show(x,x===v);show('turn',v==='nav');show('search',v!=='nav');if(v==='home')planOpen(false);if(v==='nav')show('results',false);sheet()}
const ico=(e,id,t)=>{e.innerHTML='<svg class="i"><use href="#i-'+id+'"/></svg>'+(t?'<span>'+t+'</span>':'')};

// ---- geometri
const R=6371000,rad=Math.PI/180;
function dist(a,b){const x=(b[0]-a[0])*rad*Math.cos((a[1]+b[1])/2*rad),y=(b[1]-a[1])*rad;return Math.hypot(x,y)*R}
function bearing(a,b){return(Math.atan2((b[0]-a[0])*Math.cos(a[1]*rad),b[1]-a[1])/rad+360)%360}
function decode(s){let i=0,la=0,lo=0;const o=[];const n=()=>{let b,sh=0,r=0;do{b=s.charCodeAt(i++)-63;r|=(b&31)<<sh;sh+=5}while(b>=32);return r&1?~(r>>1):r>>1};while(i<s.length){la+=n();lo+=n();o.push([lo/1e6,la/1e6])}return o}
function project(p,r,from,to){ // rotadaki en yakın nokta
 let best={d:Infinity};const k=Math.cos(p[1]*rad);
 for(let i=Math.max(0,from);i<Math.min(r.line.length-1,to);i++){const a=r.line[i],b=r.line[i+1];
  const dx=(b[0]-a[0])*k,dy=b[1]-a[1],l=dx*dx+dy*dy;
  const t=l?Math.max(0,Math.min(1,((p[0]-a[0])*k*dx+(p[1]-a[1])*dy)/l)):0;
  const q=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])],d=dist(p,q);
  if(d<best.d)best={d,i,q,at:r.cum[i]+t*(r.cum[i+1]-r.cum[i])};}
 return best}
const fD=m=>m>=10000?Math.round(m/1000)+' km':m>=1000?(m/1000).toFixed(1).replace('.',',')+' km':m>=100?Math.round(m/50)*50+' m':Math.max(0,Math.round(m/10)*10)+' m';
const fT=s=>{const m=Math.max(1,Math.round(s/60));return m<60?m+' dk':Math.floor(m/60)+' sa '+m%60+' dk'};

// ---- servisler
async function getJSON(url,opt={},ms=15000){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);
 try{const r=await fetch(url,{...opt,signal:c.signal});if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}finally{clearTimeout(t)}}
async function fetchRoute(m,from,to,heading,via,noToll=$('toll').checked,ek){
 const pt={lon:from[0],lat:from[1]},st=S.stops.slice();if(st.length)via=null;
if(heading!=null){pt.heading=Math.round(heading)%360;pt.heading_tolerance=60}
 const body={locations:[pt,...(via?[{lon:via[0],lat:via[1],type:'through',radius:1500,search_filter:{min_road_class:'tertiary'}}]:[]),...st.map(s=>({lon:s.c[0],lat:s.c[1],type:'break'})),{lon:to[0],lat:to[1]}],costing:m.costing,costing_options:{[m.costing]:{...m.opt,...(m.id==='viraj'&&!virS()?{use_highways:.3}:{}),...($('otoyol').checked&&m.opt.use_highways>.2?{use_highways:.2}:{}),use_tolls:noToll||$('otoyol').checked?0:.5}},language:'tr-TR',units:'kilometers',...(S.kapali?.length?{exclude_locations:S.kapali.map(p=>({lon:p[0],lat:p[1]}))}:{}),...ek};
 const j=await getJSON(API.route+'?json='+encodeURIComponent(JSON.stringify(body)));
 const line=[],cum=[],man=[],stops=[];j.trip.legs.forEach((leg,k)=>{const o=line.length;for(const p of decode(leg.shape)){cum.push(line.length?cum[cum.length-1]+dist(line[line.length-1],p):0);line.push(p)}
  for(const x of leg.maneuvers){const m={...x,begin_shape_index:x.begin_shape_index+o,at:cum[x.begin_shape_index+o]};if(k<st.length&&x.type>=4&&x.type<=6){m.instruction='Mola: '+st[k].n;m.verbal_pre_transition_instruction=m.verbal_transition_alert_instruction='Mola yeri, '+st[k].n}man.push(m)}
  if(k<st.length)stops.push({...st[k],at:cum[cum.length-1]})});
 return{line,cum,len:cum[cum.length-1],time:j.trip.summary.time,toll:j.trip.summary.has_toll,ferry:j.trip.summary.has_ferry,man,stops}}

const nomi=(q,c)=>getJSON('https://nominatim.openstreetmap.org/search?format=geojson&limit=6&addressdetails=1&accept-language=tr&q='+encodeURIComponent(q)+'&viewbox='+[c[0]-.7,c[1]+.5,c[0]+.7,c[1]-.5].map(x=>x.toFixed(2)))
 .then(j=>({features:j.features.map(f=>{const p=f.properties,a=p.address||{};return{geometry:f.geometry,properties:{name:p.name||p.display_name.split(',')[0],street:a.road,district:a.suburb||a.town,city:a.city||a.province,state:a.state,country:a.country,countrycode:a.country_code}}})}));
const photon=(q,c,ms=5000)=>getJSON(API.geo+'?limit=6&q='+encodeURIComponent(q)+'&lat='+c[1].toFixed(2)+'&lon='+c[0].toFixed(2)+'&zoom=10&location_bias_scale=0.6',{},ms); // yakınlık ağır basmasın: uzaktaki şehir de bulunsun
function showPlaces(j,ek){const seen=new Set(),rows=[];
 for(const f of j.features){const p=f.properties,name=p.name||[p.street,p.housenumber].filter(Boolean).join(' '),sub=[...new Set([p.street,p.district,p.city,p.state,/^(TR|)$/i.test(p.countrycode||'')?'':p.country])].filter(x=>x&&x!==name).join(', ');
  if(!name||seen.has(name+sub))continue;seen.add(name+sub);
  rows.push(placeRow('search',name,sub,()=>{show('results',false);$('q').blur();setDest(f.geometry.coordinates,name)}))}
 if(ek)rows.push(ek);listResults(rows);return rows.length}

// ---- planlama
$('search').onsubmit=async e=>{e.preventDefault();const q=$('q').value.trim();if(!q)return;clearTimeout(sugT);$('q').blur();{const t=!S.saving&&!S.adding&&turBul(q);if(t){yakinAc(t.k,t.m);return}}msg('Aranıyor…',0);
 try{const c=origin()||map.getCenter().toArray();
  const j=await yerAra(q,c);msg('');
  if(!showPlaces(j,j.servis||j.tam?null:ilceSatir(q,c)))msg('Sonuç yok. İlçe veya şehir adını da ekle.');else if(!j.iyi&&!tomVar())msg('Tam bu adres açık haritada yok. Ayarlar > Canlı trafik ve hız kısmına TomTom anahtarı girersen daha çok sokak ve kapı numarası bulunur.',9000);
 }catch{msg('Arama yapılamadı. İnternetini kontrol edip tekrar dene.')}};
const origin=()=>S.manual||S.pos;
function setDest(c,name,o){if(!S.adding)S.fixed=null;if(S.adding){addStop(c,name);return}const k=S.saving;S.stops=o?.stops||[];S.via=o?.via||null;
 if(k){S.saving=null;const P=load('places',{});P[k]={c,n:k==='home'?'Ev':'İş'};save('places',P);name=P[k].n;msg(name+' kaydedildi.')}
 S.kapali=null;S.dest=c;S.destName=name||'Seçilen nokta';S.userMode=o?.mode||null;$('q').value=name||'';$('destName').textContent=S.destName;flag.setLngLat(c).addTo(map);if(!k)remember(c,name);plan()}
function goHome(){S.req++;S.fixed=null;S.stops=[];S.adding=false;S.via=null;stopsUI();S.dest=null;S.routes={};S.manual=null;S.picking=false;S.saving=null;yolPlan();yolPins();$('q').value='';flag.remove();startFlag.remove();msg('');view('home');draw();if(S.pos)map.easeTo({center:S.pos,zoom:S.d3?16:15,bearing:0,pitch:tilt()})}
map.on('click',e=>{if(S.nav)return;const c=e.lngLat.toArray();show('results',false);
 if(S.picking){S.picking=false;S.manual=c;startFlag.setLngLat(c).addTo(map);msg('');if(S.dest)plan();return}
 setDest(c)});
$('pickStart').onclick=()=>{S.picking=true;msg('Başlangıç noktasına haritada dokun.',0)};
$('otoyol').checked=store.get('otoyol')==='1';$('otoyol').onchange=()=>{store.set('otoyol',$('otoyol').checked?'1':'');if(S.dest)plan()};
$('toll').checked=store.get('toll')!=='1';
$('toll').onchange=()=>{store.set('toll',$('toll').checked?'':'1');if(S.dest)plan()};
async function plan(){
 if(S.fixed){showFixed();return} // tur, GPX veya favori: çizgi değişmez
 const id=++S.req;S.routes={};view('plan');cards(true);draw();
 $('fromText').textContent=S.manual?'Başlangıç: haritadan seçildi':S.pos?'Başlangıç: konumun':'Konumun bilinmiyor';
 const from=origin();if(!from){msg('Konum izni ver veya başlangıcı haritadan seç.',0);cards();return}
 msg('Rotalar hesaplanıyor…',0);let err=0;
 if(CFG.key){try{const L=await trafficRoutes(from,S.dest,ttOpt());if(id!==S.req)return;
   L.slice(0,3).forEach((r,i)=>{r.name=i?(i+1)+'. seçenek':'Motora en iyi';S.routes['t'+i]=r});S.mode='t0';cards();draw();fit();
   try{const v=await fetchRoute(CURVY,from,S.dest,null,S.via);v.via=S.stops.length?null:S.via;v.curvy=curviness(v).deg;const m=await curvyLive(v,from,S.dest);if(id!==S.req)return;S.routes.viraj=m;if(S.userMode==='viraj')S.mode='viraj'}catch{}
   if(id!==S.req)return;cards();draw();fit();msg('');tollTip(from);planEk(from);return}
  catch(e){if(id!==S.req)return;err=0;S.noLive=CFG.key!=='ortak'&&/HTTP 40[13]/.test(e.message)?'TomTom anahtarı kabul edilmedi. Süreler trafiksiz.':'Canlı trafik alınamadı. Süreler trafiksiz.'}}
 else S.noLive='';
 if(!MODES.some(m=>m.id===S.mode))S.mode='ara';
 for(const m of MODES){ // ücretsiz sunucuyu yormamak için sırayla
  try{const r=await fetchRoute(m,from,S.dest,null,m.id==='viraj'?S.via:null);if(m.id==='viraj'){r.via=S.stops.length?null:S.via;r.curvy=curviness(r).deg}if(id!==S.req)return;S.routes[m.id]=r;if(!S.routes[S.mode])S.mode=m.id}catch{err++}
  if(id!==S.req)return;cards(true);draw()}
 if(!Object.keys(S.routes).length){const r=await savedRoute(from,S.dest);if(id!==S.req)return;if(r){S.routes.kayit=r;S.mode='kayit';cards();draw();fit();msg('İnternet yok. Telefonda kayıtlı rotan açıldı.');return}}
 const ids=Object.keys(S.routes).sort((a,b)=>S.routes[a].time-S.routes[b].time);
 if(ids.length)S.mode=S.routes[S.userMode]?S.userMode:ids[0];
 cards();draw();fit();msg(err===MODES.length?'Rota bulunamadı. Noktayı bir yola yaklaştır veya biraz sonra dene.':S.noLive);if(ids.length){tollTip(from);planEk(from)}}
const ttOpt=()=>({stops:S.stops.slice(),key:CFG.key,style:CFG.style,noToll:$('toll').checked,noOto:$('otoyol').checked});
function cards(loading){if(loading)show('tollN',false);const live=Object.keys(S.routes).some(k=>k[0]==='t');
 $('setT').textContent=live?'Canlı trafik açık':CFG.key?'Trafik ayarları':'Canlı trafiği aç';
 const list=live?Object.entries(S.routes).map(([id,r])=>({id,name:r.name})):S.routes.ozel?[{id:'ozel',name:'Rota'}]:S.routes.kayit?[{id:'kayit',name:'Kayıtlı rota'}]:[...MODES,...['manzara','cevre'].filter(k=>S.routes[k]).map(k=>({id:k,name:S.routes[k].name}))];$('cards').classList.toggle('two',list.length%2===0);$('cards').classList.toggle('one',list.length===1);
 $('cards').replaceChildren(...list.map(m=>{const r=S.routes[m.id],b=document.createElement('button');
  const t=document.createElement('b'),s=document.createElement('small');t.className=r&&r.time>=3600?'long':'';t.textContent=r?fT(r.time):loading?'…':'Yok';s.textContent=r?fD(r.len)+(r.ferry?', vapurlu':'')+ucTag(r)+(r.noLive?', trafiksiz süre':'')+(r.car?', arabayla '+fT(r.car):'')+(r.curvy?', '+(r.curvy>=250?'çok virajlı':r.curvy>=120?'virajlı':'az virajlı'):''):'';
  b.append(m.name,t,s);b.disabled=!r;b.setAttribute('aria-pressed',m.id===S.mode&&!!r);b.onclick=()=>{S.mode=S.userMode=m.id;cards(loading);draw();if(m.id==='viraj'&&!loading)curvyMore();if(!loading&&m.id!=='viraj')kapaliPlan(origin())};return b}));
 const ok=!!S.routes[S.mode]&&!loading;$('go').disabled=!ok;$('addStop').disabled=!ok;show('addStop',!S.fixed);show('setT',!S.fixed);show('tollL',!S.fixed);show('otoL',!S.fixed);show('sehirL',!S.fixed);virUI();kapUI();if(ok)gunTip();else show('gunP',false);show('pickStart',!S.fixed);show('detayBtn',ok);if(ok)wayUI();else show('way',false);yolPlan(ok);gezTip();if(ok)ucCards();stopsUI()}
function draw(){const ft=(r,on)=>({type:'Feature',properties:{on},geometry:{type:'LineString',coordinates:r.line}});
 const f=S.nav?[ft(S.nav.r,true)]:Object.entries(S.routes).map(([k,r])=>ft(r,k===S.mode)),a=S.nav?S.nav.r:S.routes[S.mode];
 for(const s of a?.jams||[])if(s.car-s.moto>1)f.push(ft({line:a.line.slice(s.i,s.j+1)},'jam'));
 for(const b of badLines(a))f.push(ft(b,'bad'));
 map.getSource('r')?.setData({type:'FeatureCollection',features:f})}
function fit(){const all=Object.values(S.routes).flatMap(r=>r.line);if(!all.length)return;const b=new maplibregl.LngLatBounds();all.forEach(p=>b.extend(p));
 const wide=innerWidth>innerHeight&&innerHeight<=520;map.fitBounds(b,wide?{padding:{top:90,left:Math.min(440,innerWidth*.54)+30,right:30,bottom:30},maxZoom:16,bearing:0,pitch:0}:{padding:{top:110,left:40,right:40,bottom:$('plan').offsetHeight+30},maxZoom:16,bearing:0,pitch:0})}

// ---- konum
function onPos(c){if(S.sim)return;if($('msg').textContent.startsWith('GPS'))msg('');const first=!S.pos;S.pos=[c.longitude,c.latitude];S.spd=c.speed||0;kilitFix(S.spd*3.6);if(c.heading!=null&&!Number.isNaN(c.heading)&&S.spd>1.5)S.hd=Math.round(c.heading);sendPos();sosFix(S.spd);if(first){setTimeout(hzSync,1500);resume()}if(S.nav&&!S.sim)store.set('navOn',Date.now());
 if(S.nav||S.free){logFix(S.pos,c.speed||0);rideFix(c.speed||0,c.heading,c.accuracy)}onFix(S.pos,c.speed||0,c.heading,c.accuracy);ekPush();if(first)weather();
 if(first&&!S.nav){if(S.dest&&!S.manual)plan();else if(!S.dest)map.jumpTo({center:S.pos,zoom:S.d3?16:15,pitch:tilt()})}}
function onPosErr(code){msg(code===1?'Konum izni yok. Rotayı görmek için başlangıcı haritadan seçebilirsin.':'GPS sinyali bekleniyor…')}
function startWatch(){if(N){N.startLocation();return}
 if(!navigator.geolocation||S.watch!=null)return;
 S.watch=navigator.geolocation.watchPosition(p=>onPos(p.coords),e=>{if(e.code===1){navigator.geolocation.clearWatch(S.watch);S.watch=null}onPosErr(e.code)},{enableHighAccuracy:true,maximumAge:1000,timeout:20000})}
$('d3Btn').onclick=()=>d3Set(!S.d3);d3UI();
$('locate').onclick=()=>{if(S.nav){if(S.nav.follow)S.uz=0;S.nav.follow=true;return}if(S.pos){S.manual=null;startFlag.remove();map.flyTo({center:S.pos,zoom:16,pitch:tilt()});if(S.dest)plan()}else startWatch()};
// Sürerken yakınlaştırma kalıcıdır: hız değişince fark korunur. Konum düğmesi otomatiğe döndürür. Parmak ekrandayken kamera bekler.
// (Harita zaten kayarken MapLibre kullanıcıya ait zoom olayı vermeyebiliyor; o yüzden dokunuş doğrudan dinlenir.)
const uzTut=ms=>{if(S.nav)S.nav.pinch=Date.now()+ms},uzTutuk=n=>Date.now()<(n.pinch||0);let uzT;
function uzBitir(){const n=S.nav;if(!n)return;n.pinch=0;n.uzT=Date.now();const d=map.getZoom()-n.oz;S.uz=Math.max(-5,Math.min(4,d))}
{const C=map.getCanvasContainer(),iki=e=>e.touches.length>1;let var2=false;
 for(const k of['touchstart','touchmove'])C.addEventListener(k,e=>{if(iki(e)){var2=true;uzTut(2000)}},{passive:true,capture:true});
 for(const k of['touchend','touchcancel'])C.addEventListener(k,e=>{if(var2&&!iki(e)){var2=false;uzTut(400);clearTimeout(uzT);uzT=setTimeout(uzBitir,250)}},{passive:true,capture:true}); // kısa kayma da sayılsın
 C.addEventListener('wheel',()=>{uzTut(600);clearTimeout(uzT);uzT=setTimeout(uzBitir,400)},{passive:true,capture:true});
 map.on('dblclick',()=>{uzTut(700);clearTimeout(uzT);uzT=setTimeout(uzBitir,450)})}
map.on('dragstart',e=>{const n=S.nav;if(n&&!uzTutuk(n)&&!(e.originalEvent?.touches?.length>1)&&Date.now()-(n.uzT||0)>400)n.follow=false});

// ---- sürüş
const speaking=()=>N?!!duck.on:!!window.speechSynthesis?.speaking;
function hush(){N?N.stopSpeak():window.speechSynthesis?.cancel();duck(false)}
function say(t){if(S.mute||!t)return;if(N){N.speak(t);return}if(!window.speechSynthesis)return;hush();const u=new SpeechSynthesisUtterance(t);u.lang='tr-TR';u.onstart=()=>duck(true);u.onend=u.onerror=()=>duck(false);speechSynthesis.speak(u)}
async function wake(){if(N){N.setActive(!!S.nav||!!S.free,T.on);return}try{S.wake=await navigator.wakeLock?.request('screen')}catch{}}
document.addEventListener('visibilitychange',()=>{if((S.nav||S.free||T.on)&&!document.hidden)wake()});
const newNav=r=>({r,i:0,at:0,off:0,said:{},fresh:Date.now(),follow:true,busy:false,last:0,hd:null,oz:17});
function begin(sim){const r=S.routes[S.mode];if(!r)return;
 if(!sim&&!S.pos){msg('Sürüşü başlatmak için GPS konumu gerekiyor. Açık alana çıkıp biraz bekle.');return}
 if(S.free&&!sim){S.free=false;endLog();freeUI()}
 S.req++;S.uz=0;S.nav=newNav(r);document.body.classList.add('navving');startFlag.remove();
 if(!sim){motionOk();store.set('navOn',Date.now());if(S.mode!=='kayit')saveRoute(r,S.dest,S.destName)}S.log=sim?null:{t:Date.now(),m:0,max:0,p:S.pos,name:S.destName};view('nav');theme();msg('');draw();yolPins();d3Look();wake();
 say(r.man[0].verbal_pre_transition_instruction||r.man[0].instruction);
 if(sim){let at=0;const v=14;let i=0;onFix(r.line[0],0,null,5);
  S.sim=setInterval(()=>{at=Math.min(r.len,at+v*(window.SIM_X||1));while(i<r.line.length-2&&r.cum[i+1]<at)i++;
   const a=r.line[i],b=r.line[i+1],t=(at-r.cum[i])/((r.cum[i+1]-r.cum[i])||1);
   onFix([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])],v,bearing(a,b),5);ekPush()},1000)}
 else onFix(S.pos,0,null,5)}
$('go').onclick=()=>begin(false);
const muteUI=()=>ico($('mute'),S.mute?'mute':'vol',S.mute?'Ses kapalı':'Ses açık');muteUI();
$('stop').onclick=()=>{const t=end();if(t)msg(t)};
$('mute').onclick=()=>{S.mute=!S.mute;muteUI();if(S.mute)hush()};
function end(){clearInterval(S.sim);S.sim=null;S.nav=null;store.set('navOn','');if(!T.on){S.wake?.release?.();S.wake=null}if(N)N.setActive(false,T.on);$('limit').hidden=true;S.limV=null;$('lean').hidden=true;$('speed').classList.remove('over');hush();document.body.classList.remove('navving');isik();
 view('plan');theme();msg('');d3Look();const sum=endLog();
 if(S.manual)startFlag.setLngLat(S.manual).addTo(map);
 if(S.pos)me.setLngLat(S.pos).addTo(map);else me.remove();sheet();draw();fit();return sum}
// Gidiş dönüşte iki yön üst üste biner: varmadan dönüş çizgisine, dönerken gidişe atlama. Erken dönen, ters yöne gidişinden anlaşılır.
const donAt=r=>r.don!==undefined?r.don:(r.don=r.man.find(m=>/dönüş noktası$/.test(m.instruction))?.at??null);
function donSinir(n,hd){const r=n.r,D=donAt(r);if(D==null)return[0,Infinity];const k=Math.max(1,r.cum.findIndex(c=>c>=D-1));if(n.gecti)return[k,Infinity];
 if(n.at>=D-40){n.gecti=true;n.i=k;return[k,Infinity]}
 if(hd!=null&&n.at>300&&r.line[n.i+1]&&Math.abs(((hd-bearing(r.line[n.i],r.line[n.i+1])+540)%360)-180)>130){if((n.ters=(n.ters||0)+1)>=5){n.gecti=true;n.i=k;return[k,Infinity]}}else n.ters=0;
 return[0,k]}
function onFix(p,speed,heading,acc){
 me.setLngLat(p).addTo(map);const n=S.nav;if(!n)return;
 $('speed').firstChild.textContent=Math.round(speed*3.6);
 const r=n.r,moving=heading!=null&&!Number.isNaN(heading)&&speed>1.5,[lo,hi]=donSinir(n,moving?heading:null);
 let q=project(p,r,Math.max(lo,n.i-3),Math.min(hi,n.i+60));if(q.d>40){const g=project(p,r,lo,hi);if(g.d<q.d-15)q=g}
 const limit=Math.max(45,Math.min(100,acc*1.5));
 if(q.d>limit){me.setLngLat(p);if(++n.off>=3)reroute(p,moving?heading:null)}
 else{n.off=0;n.i=q.i;n.at=q.at;me.setLngLat(q.q)}
 n.hd=moving?heading:n.hd??bearing(r.line[n.i],r.line[n.i+1]);me.setRotation(n.hd);
 n.oz=speed>22?15.5:17;
 if(n.follow&&!uzTutuk(n))map.easeTo({center:p,bearing:n.hd,pitch:S.d3?55:0,zoom:Math.max(10,Math.min(20,n.oz+(S.uz||0))),offset:[0,innerHeight*.18],duration:pilVar()?0:900,easing:t=>t});
 speedLimit(n,speed*3.6);
 n.p=p;hzWarn(p,n,speed);yolNav(n);stopCheck(p,n);fuelCheck(n);wayRide(n);gunNav(n);kapaliNav(n);
 const left=r.len-n.at;
 if(left<25&&q.d<=limit){const sim=!!S.sim,t=end();say('Hedefine ulaştın.');if(!sim)goHome();msg('Hedefine ulaştın. '+t,9000);return}
 const k=r.man.findIndex((m,i)=>i>0&&m.at>n.at+3),m=r.man[k]||r.man[r.man.length-1],d=Math.max(0,m.at-n.at);
 isik(d);$('dist').textContent=fD(d);$('road').textContent=m.instruction;$('arrow').innerHTML=arrow(m.type);
 const nx=r.man[k+1],soon=k>0&&nx&&nx.at-m.at<400;show('then',soon);if(soon&&n.thenK!==k){n.thenK=k;$('then').innerHTML='<svg viewBox="0 0 48 48">'+arrow(nx.type)+'</svg><span></span>';$('then').lastChild.textContent='Ardından '+fD(nx.at-m.at)+' sonra';sheet()}
 const far=Math.max(200,speed*15),near=Math.max(40,speed*4),sd=n.said[k];
 if(d<=near&&sd!=='near'){n.said[k]='near';say(m.verbal_pre_transition_instruction||m.instruction)}
 else if(d<=far&&d>near&&!sd){n.said[k]='far';say(fD(d).replace(' km',' kilometre').replace(' m',' metre')+' sonra. '+(m.verbal_transition_alert_instruction||m.instruction))}
 const jam=(r.jams||[]).find(s=>s.from>n.at&&s.from-n.at<Math.max(300,speed*15)&&s.to-s.from>100&&!s.said);
 if(jam&&d>near+80){jam.said=true;const t=fD(jam.from-n.at)+' sonra trafik sıkışık, yavaşla.';msg(t);if(!speaking())say(t)}
 yolWarn(n,speed,d>near+50);
 if(CFG.key&&!S.stops.length&&S.mode!=='viraj'&&!n.r.fixed&&!S.sim&&Date.now()-n.fresh>(CFG.key==='ortak'?3e5:18e4))refresh(p,moving?heading:null);
 const sec=remain(r,n.at),e=$('eta'),s=document.createElement('small');s.textContent=fT(sec)+', '+fD(left);
 e.replaceChildren(new Date(Date.now()+sec*1000).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'}),s)}
async function reroute(p,heading,why){const n=S.nav;if(n.busy||Date.now()-n.last<10000)return;n.busy=true;n.last=Date.now();msg(why||(navigator.onLine?'Rotadan çıktın, yenisi hesaplanıyor…':'İnternet yok, yeni rota alınamıyor. Mavi çizgiye dön.'),0);
 try{let r;const cv=S.mode==='viraj',fx=n.r.fixed;if(fx)r=await rejoin(n.r,n,p,heading);else if(cv){let v=n.r.via;if(v&&project(v,n.r,0,Infinity).at<n.at+500)v=null;r=await fetchRoute(CURVY,p,S.dest,heading,v);r.via=v;r.name='Virajlı'}else if(CFG.key)try{[r]=await trafficRoutes(p,S.dest,{...ttOpt(),heading});r.name='Motora en iyi'}catch{}
  if(!r){S.mode=MODES.some(m=>m.id===S.mode)?S.mode:'ara';r=await fetchRoute(MODES.find(m=>m.id===S.mode),p,S.dest,heading)}else if(!fx)S.mode=cv?'viraj':'t0';
  if(S.nav!==n)return;
  const f=n.follow;S.nav=newNav(r);S.nav.follow=f;S.nav.last=n.last;S.routes={[S.mode]:r};keepRoute(r);cards();draw();msg('')}
 catch{if(S.nav===n)msg(navigator.onLine?'Yeni rota alınamadı, tekrar denenecek.':'İnternet yok, yeni rota alınamıyor. Mavi çizgiye dön.')}finally{n.busy=false}}
// Sürerken 3 dakikada bir trafiği yeniden ölç; 2 dakikadan fazla kazandıran yol varsa geç.
async function refresh(p,heading){const n=S.nav;if(n.busy)return;n.busy=true;n.fresh=Date.now();
 try{const L=await trafficRoutes(p,S.dest,{...ttOpt(),heading,current:{line:[p,...n.r.line.slice(n.i+1)],len:n.r.len-n.at}});
  if(S.nav!==n||n.off)return;const best=L[0],cur=L.find(r=>r.current);if(!cur)return;const gain=cur.time-best.time,sw=best!==cur&&gain>120;
  if(!sw&&best!==cur&&gain<=120){swap(n,cur);return}
  swap(n,best);if(sw){const t='Motorla '+fT(gain).replace('dk','dakika')+' kazandıran yola geçildi.';msg(t);say(t)}
 }catch{}finally{n.busy=false}}
function swap(n,r){r.name='Motora en iyi';const x=newNav(r);x.follow=n.follow;x.last=n.last;S.nav=x;S.mode='t0';S.routes={t0:r};keepRoute(r);cards();draw()}
{const ro=new ResizeObserver(sheet);for(const x of['home','plan','nav','turn'])ro.observe($(x))}
const ANG={9:45,10:90,11:135,12:180,13:180,14:-135,15:-90,16:-45,18:45,19:-45,20:45,21:-45,23:30,24:-30,37:30,38:-30};
function arrow(t){const st='fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"';let h;
 if(t>=4&&t<=6)h='<path d="M14 44V6h22l-6 8 6 8H14" '+st+'/>';
 else if(t===26||t===27)h='<circle cx="24" cy="24" r="10" '+st+'/><path d="M24 45V34M34 24h10M39 18l6 6-6 6" '+st+'/>';
 else if(t===12||t===13)h='<path d="M34 44V16a10 10 0 0 0-20 0v18M6 27l8 8 8-8" '+st+(t===12?' transform="matrix(-1 0 0 1 48 0)"':'')+'/>';
 else{const a=ANG[t]||0;h=(a?'<path d="M24 45V25" '+st+'/>':'<path d="M24 45V25" '+st+'/>')+'<path d="M24 25V6M16 14l8-8 8 8" '+st+' transform="rotate('+a+' 24 25)"/>'}
 return h}
