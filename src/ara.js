'use strict';
// Arama: il ve ilçeler telefonda durur (internetsiz, yazım hatasına dayanıklı); adres ve işletmeler servisten gelir.
// Sıra: adı tutan il/ilçe, yazılanı içeren servis sonuçları, yazım hatası düzeltilmiş il/ilçe, kalanlar.
const ILLER=/*ILLER*/null;
const katla=s=>String(s||'').replace(/[İIı]/g,'i').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9\u0400-\uffff ]+/g,' ').trim().replace(/ +/g,' ');
const YER=ILLER.flatMap(([n,x,y,D])=>[{n,f:katla(n),c:[x,y],il:''},...D.map(([d,a,b])=>({n:d,f:katla(d),c:[a,b],il:n,g:katla(n)}))]);
function harfFark(a,b,mx){ // yer değiştiren iki harf tek hata sayılır; mx aşılırsa mx+1
 if(Math.abs(a.length-b.length)>mx)return mx+1;let p2,p=[...Array(b.length+1).keys()];
 for(let i=1;i<=a.length;i++){const q=[i];let m=i;for(let j=1;j<=b.length;j++){let v=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])v=Math.min(v,p2[j-2]+1);q.push(v);if(v<m)m=v}if(m>mx)return mx+1;p2=p;p=q}
 return p[b.length]}
const hataPay=n=>n<4?0:n<7?1:2;
function yerBul(q,c){ // {tam:[…], yakin:[…]}
 const f=katla(q),W=f.split(' '),out=[];if(f.length<3)return{tam:[],yakin:[]};
 const puan=(w,z,il)=>{if(w===z)return 0;if(z.startsWith(w))return 1;if(il&&w.length>=4&&z.endsWith(w))return 2;if(w.length<4)return 9;const h=harfFark(w,z,hataPay(w.length));if(h<=hataPay(w.length)&&(w[0]===z[0]||h<2))return 3+h;return 9};
 for(const y of YER){let p=puan(f,y.f,!y.il);
  if(p>2&&y.il&&W.length>1)for(let k=1;k<W.length;k++){const a=W.slice(0,k).join(' '),b=W.slice(k).join(' ');for(const[i,d]of[[a,b],[b,a]]){const u=puan(d,y.f),v=puan(i,y.g,true);if(u<9&&v<9)p=Math.min(p,Math.max(u,v))}} // "ezine çanakkale", "çanakkale ezine"
  if(p<9)out.push({...y,p,d:c?dist(c,y.c):0})}
 out.sort((a,b)=>a.p-b.p||!!a.il-!!b.il||a.d-b.d);return{tam:out.filter(x=>x.p<3).slice(0,out.some(x=>x.p===0)?3:4),yakin:out.filter(x=>x.p>=3).slice(0,3)}}
const yerF=y=>({geometry:{coordinates:y.c},properties:{name:y.n,state:y.il?y.il+' ilçesi':'İl'}});
// Kısaltmalar ve ekler aynı sayılır: "yeşil sok.", "yeşil sk", "Yeşil Sokağı". Aranan metinde "no" sözü atılır.
const KIS=[[/^(sok|sk|sokak|sokagi|sokag)$/,'soka'],[/^(cad|cd|cadde|caddesi)$/,'cadde'],[/^(mah|mh|mahalle|mahallesi)$/,'mahalle'],[/^(blv|bul|bulv|bulvar|bulvari)$/,'bulvar']],kisa=s=>katla(s).split(' ').map(w=>KIS.find(k=>k[0].test(w))?.[1]||w);
const yakinIlce=c=>YER.filter(y=>y.il&&dist(y.c,c)<15000).map(y=>y.n+' '+y.il).join(' '); // servis ilçeyi yazmasa da "kadıköy bahariye caddesi" tutsun
function aramaSira(q,c,j){const L=yerBul(q,c),W=kisa(q).filter(w=>w&&w!=='no'),S_=(j?.features||[]).map(f=>{const p=f.properties;return{f,ad:kisa(p.name).join(' '),t:kisa([p.name,p.street,p.housenumber,p.district,p.city,p.county,p.state,p.country,p.tt?yakinIlce(f.geometry.coordinates):''].join(' ')).join(' ')}});
 const tek=[];for(const x of S_)if(!tek.some(y=>y.ad===x.ad&&dist(y.f.geometry.coordinates,x.f.geometry.coordinates)<400))tek.push(x); // iki serviste de olan yer bir kez çıksın
 const uy=x=>W.every(w=>/^\d{1,3}$/.test(w)?(' '+x.t+' ').includes(' '+w+' '):x.t.includes(w)),tamAd=x=>W.length>1&&W.every(w=>x.ad.includes(w)),iyi=tek.filter(uy),ayni=x=>[...L.tam,...(iyi.length?[]:L.yakin)].some(y=>katla(x.f.properties.name)===y.f&&dist(y.c,x.f.geometry.coordinates)<15000&&/^(city|town|district|county|state|administrative)?$/.test(x.f.properties.osm_value||''));
 iyi.sort((a,b)=>tamAd(b)-tamAd(a));
 return{features:[...L.tam.map(yerF),...iyi.filter(x=>!ayni(x)).map(x=>x.f),...L.yakin.map(yerF),...tek.filter(x=>!uy(x)&&!ayni(x)).map(x=>x.f)].slice(0,8),iyi:L.tam.length+iyi.length+L.yakin.length,tam:L.tam.length,servis:iyi.length}}
// TomTom: sokak ve kapı numarasında açık haritadan çok daha dolu. Yalnızca anahtarı olan telefonda.
const tomVar=()=>!!CFG.key&&CFG.key!=='ortak';
const tomAra=(q,c,ms=6000)=>getJSON('https://api.tomtom.com/search/2/search/'+encodeURIComponent(q.replace(/[\/\\]/g,' '))+'.json?key='+CFG.key+'&language=tr-TR&limit=6&typeahead=true&idxSet=POI,PAD,Addr,Str,Geo&lat='+c[1].toFixed(2)+'&lon='+c[0].toFixed(2),{},ms)
 .then(j=>({features:(j.results||[]).flatMap(r=>{const a=r.address||{},e=r.entryPoints?.find(x=>x.type==='main')?.position||r.position;if(!e||!Number.isFinite(e.lat)||!Number.isFinite(e.lon))return[];
  const yol=[a.streetName,a.streetNumber].filter(Boolean).join(' '),poi=r.poi?.name,geo=r.type==='Geography',name=poi||yol||String(a.freeformAddress||'').split(',')[0];if(!name)return[];
  return[{geometry:{coordinates:[e.lon,e.lat]},properties:{tt:1,name,street:poi?yol:'',district:geo?'':a.municipalitySecondarySubdivision,city:[a.municipalitySubdivision,a.municipality].filter(x=>x&&x!==name).join(', '),state:a.countrySubdivision===a.municipality?'':a.countrySubdivision,country:a.country,countrycode:a.countryCode,osm_value:geo?'administrative':r.type}}]})}));
const birlestir=(...L)=>({features:L.flatMap(j=>j?.features||[])});
// Yazarken: açık servis yazılanı bulamazsa (veya hiç yanıt vermezse) TomTom'a sorulur
async function oneriAra(q,c){const j=await photon(q,c,4000).catch(()=>null);let r=aramaSira(q,c,j);if(r.servis||r.tam||!tomVar())return r;
 const t=await tomAra(q,c,4000).catch(()=>null);return aramaSira(q,c,birlestir(t,j))}
// Enter: anahtar varsa ikisine birden sor; yazılanı tutan yoksa Nominatim'e de
async function yerAra(q,c){let err=null;const[t,j]=await Promise.all([tomVar()?tomAra(q,c).catch(()=>null):null,photon(q,c).catch(e=>{err=e;return null})]);let r=aramaSira(q,c,birlestir(t,j));if(r.servis||r.iyi&&!err)return r;
 try{r=aramaSira(q,c,birlestir(t,await nomi(q,c),j))}catch(e){if(!r.features.length)throw e}return r}
// Adres hiçbir serviste yoksa yazılan ilçeyi haritada aç, sokağı elle seçtir
function ilceBul(q,c){const W=katla(q).split(' ');if(W.length<2)return null;const L=YER.filter(y=>y.f.split(' ').every(w=>W.includes(w))),il=new Set(L.filter(y=>!y.il).map(y=>y.n));
 return L.sort((a,b)=>!!b.il-!!a.il||il.has(b.il)-il.has(a.il)||b.f.length-a.f.length||dist(c,a.c)-dist(c,b.c))[0]||null}
function ilceSatir(q,c){const y=ilceBul(q,c);return y&&placeRow('search',y.n+' haritasını aç','Adres listede yok. Yerini haritada bulup dokun.',()=>{show('results',false);$('q').blur();map.jumpTo({center:y.c,zoom:14});msg('Gideceğin yere haritada dokun.',9000)})}
