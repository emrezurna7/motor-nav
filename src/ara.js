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
function aramaSira(q,c,j){const L=yerBul(q,c),W=katla(q).split(' '),S_=j?.features||[],uy=f=>{const p=f.properties,t=katla([p.name,p.street,p.district,p.city,p.state,p.country].join(' '));return W.every(w=>t.includes(w))},ayni=f=>[...L.tam,...(iyi.length?[]:L.yakin)].some(y=>katla(f.properties.name)===y.f&&dist(y.c,f.geometry.coordinates)<15000&&/^(city|town|district|county|state|administrative)?$/.test(f.properties.osm_value||''));
 const iyi=S_.filter(uy);return{features:[...L.tam.map(yerF),...iyi.filter(f=>!ayni(f)),...L.yakin.map(yerF),...S_.filter(f=>!uy(f)&&!ayni(f))].slice(0,8),iyi:L.tam.length+iyi.length+L.yakin.length}}
// Enter: servis tutmayan şeyler döndürdüyse ikinci servise de sor
async function yerAra(q,c){let j=null,err=null;try{j=await photon(q,c)}catch(e){err=e}let r=aramaSira(q,c,j);if(r.iyi&&!err)return r;
 try{const k=await nomi(q,c);r=aramaSira(q,c,{features:[...k.features,...(j?.features||[])]})}catch(e){if(!r.features.length)throw e}return r}
