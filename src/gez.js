'use strict';
// Şehir dışına giderken varış yerinin çevresinde gezilecek yerler ve nedeni. Liste telefonda durur, internet istemez (kaynak: src/gez.txt, konumlar: src/gez.json).
const GEZ=/*GEZ*/null; // [ad, boylam, enlem, neden, kış uyarısı, il]
const kisMi=()=>[10,11,0,1,2,3].includes(new Date().getMonth());
const GEZMIN=6e4; // bundan yakın yer "şehir dışı" sayılmaz
function gezBul(c){const y=YER.reduce((b,x)=>{const d=dist(c,x.c);return d<b.d?{d,x}:b},{d:Infinity}).x,il=y.il||y.n,m=YER.find(x=>!x.il&&x.n===il);
 if(dist(c,y.c)>5e4)return{ad:'',L:[]}; // yurt dışı
 const A=GEZ.map(([n,a,b,t,k,i])=>({n,c:[a,b],t,k,il:i,d:dist(c,[a,b])})).sort((a,b)=>a.d-b.d),L=A.filter(x=>x.d<6e4);
 if(L.length<4)L.push(...A.filter(x=>x.d>=6e4&&x.d<12e4&&x.il===il).slice(0,4-L.length));
 return{ad:dist(c,m.c)<12e3?il:y.n,L:L.slice(0,8)}}
function gezTip(){const c=origin(),G=S.dest&&!S.fixed&&c&&dist(c,S.dest)>=GEZMIN?gezBul(S.dest):null,B=$('gezN');if(!G?.L.length){show('gezN',false);return}
 B.replaceChildren(el('b',0,G.ad+' çevresinde gez'),el('small',0,G.L.slice(0,3).map(x=>x.n).join(', ')));B.onclick=()=>gezAc(G);show('gezN',true)}
function gezAc(G){const kis=kisMi();$('gezH').textContent=G.ad+' çevresi';
 $('gezB').replaceChildren(...G.L.map(x=>{const d=el('article','box gz'),r=el('div','gzb'),git=btn('Buraya git',()=>{show('gez',false);S.adding=false;setDest(x.c,x.n)}),mola=btn('Mola ekle',()=>{if(S.stops.length>=5){msg('En çok 5 mola eklenebilir.');return}show('gez',false);addStop(x.c,x.n)});
  r.append(mola,git);d.append(el('h3',0,x.n),el('small',0,x.d<2000?'Varış noktanın hemen yanında':'Varış noktana kuş uçuşu '+fD(x.d)),el('p',0,x.t+'.'));if(kis&&x.k)d.append(el('p','bad','Kışın yolu karlı veya kapalı olabilir, çıkmadan sor.'));d.append(r);return d}),
  el('p','gzs','Açılış saatlerini ve yolun durumunu gitmeden kontrol et.'));show('gez',true);$('gez').scrollTop=0}
$('gezX').onclick=()=>show('gez',false);
