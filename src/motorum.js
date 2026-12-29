'use strict';
// Motorum: kilometre, yakıt tüketimi ve menzil, lastik basıncı, bakım takvimi
const appM=()=>(+store.get('odo')||0)+(S.log?.m||0),bike=()=>load('bike',{}),today=()=>{const d=new Date();return new Date(d.getFullYear(),d.getMonth(),d.getDate(),12).getTime()};
const kmNow=()=>{const b=bike();return(b.km||0)+(appM()-(b.at||0))/1000}; // son girilen sayaç + uygulamanın ölçtüğü yol
function setKm(km){const b=bike(),first=b.km==null,sh=km-kmNow();if(first){ // ilk kez gerçek sayaç girildi: eski kayıtları aynı miktarda kaydır
  save('fills',load('fills',[]).map(f=>({...f,km:f.km+sh})));const B=load('bakim',{});for(const k in B)B[k].lk+=sh;save('bakim',B)}
 save('bike',{...bike(),km,at:appM()})}
const num=v=>{const n=parseFloat(String(v).trim().replace(',','.'));return Number.isFinite(n)?n:NaN},dec=(n,k=1)=>n.toFixed(k).replace('.',',');
// ---- yakıt
function fuelAvg(){ // iki dolu depo arasında konan litre / gidilen yol
 const F=load('fills',[]).slice().sort((a,b)=>a.km-b.km||a.t-b.t),Q=[];let from=null,l=0;for(const f of F){if(from!=null)l+=f.l;if(f.f){const d=f.km-from;if(from!=null&&d>=20){const c=l/d*100;if(c>=1&&c<=25)Q.push({d,l})}from=f.km;l=0}}
 const R=Q.slice(-5);if(!R.length)return null;return R.reduce((t,q)=>t+q.l,0)/R.reduce((t,q)=>t+q.d,0)*100}
function fuelLeft(){const F=load('fills',[]).slice().sort((a,b)=>a.km-b.km||a.t-b.t),c=fuelAvg(),cap=bike().cap,i=F.map(f=>!!f.f).lastIndexOf(true),now=kmNow(),range=+store.get('range');
 if(c&&cap>0&&i>=0){let lv=cap,at=F[i].km;for(const f of F.slice(i+1)){lv=Math.min(cap,Math.max(0,lv-(f.km-at)*c/100)+f.l);at=f.km}return(lv-(now-at)*c/100)/c*1e5}
 if(range>0)return i>=0?(range-(now-F[i].km))*1000:range*1000-(appM()-(+store.get('tankAt')||0));return null}
// ---- bakım
const BK={yag:['Motor yağı',6000,12],yagf:['Yağ filtresi',6000,12],havaf:['Hava filtresi',12000,24],zincir:['Zincir yağlama',500,0],balata:['Fren balatası kontrolü',5000,12],lastik:['Lastik kontrolü',5000,12]};
const addMonths=(t,n)=>{const d=new Date(t),g=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);d.setDate(Math.min(g,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return d.getTime()};
function bkState(k){const b=load('bakim',{})[k];if(!b)return null;const km=b.km>0?b.lk+b.km-kmNow():null,due=b.ay>0?addMonths(b.lt,b.ay):null,day=due?Math.round((due-today())/864e5):null;
 const late=km!=null&&km<=0||day!=null&&day<=0,soon=!late&&(km!=null&&km<=Math.max(50,b.km*.1)||day!=null&&day<=14);
 const p=[];if(km!=null)p.push(km>0?Math.ceil(km).toLocaleString('tr-TR')+' km':Math.round(-km)+' km geçti');if(day!=null)p.push(day>0?(day>60?Math.round(day/30)+' ay':day+' gün'):day===0?'bugün':-day+' gün geçti');
 return{k,late,soon,due,text:late?'Zamanı geldi: '+p.join(', '):p.join(' veya ')+' kaldı',frac:Math.min(km!=null?km/b.km:9,day!=null?day/(b.ay*30):9)}}
function psiState(){const p=load('psi',null);if(!p)return null;const due=p.t+p.days*864e5,day=Math.round((due-today())/864e5);return{due,day,late:day<=0,text:day<=0?'Kontrol zamanı geldi':day+' gün sonra kontrol et'}}
function bikeUrgent(only){const fl=fuelLeft();if(fl!=null&&fl<5e4)return'Yakıt azaldı';const L=Object.keys(BK).map(bkState).filter(Boolean),l=L.filter(x=>x.late);if(l.length)return l.length>1?l.length+' bakım zamanı geldi':BK[l[0].k][0]+' zamanı';if(psiState()?.late)return'Lastik basıncına bak';if(only)return'';
 const s=L.filter(x=>x.soon)[0];if(s)return BK[s.k][0]+' yaklaştı';return fl!=null?'Yakıt '+fD(fl):''}
function remindSync(){if(!N?.remind)return;const at10=t=>{const d=new Date(t);d.setHours(10,0,0,0);return d.getTime()},plan=(id,due,t,x)=>{if(due&&at10(due)>Date.now())N.remind(id,at10(due),t,x);else if(!due)N.unremind(id)},P=load('psi',null),B=load('bakim',{}),told=load('bkTold',{});
 plan('psi',P?psiState().due:null,'Lastik basıncını kontrol et',P?'Ön '+dec(P.f,P.f%1?1:0)+', arka '+dec(P.r,P.r%1?1:0)+' psi. Lastikler soğukken ölç.':'');
 for(const k in BK){const s=bkState(k);plan('bk_'+k,s?.due,BK[k][0]+' zamanı','Son bakımın üzerinden '+(B[k]?.ay||0)+' ay geçti.');
  if(s?.late&&B[k].km>0&&B[k].lk+B[k].km<=kmNow()&&told[k]!==B[k].lk){told[k]=B[k].lk;N.remind('km_'+k,Date.now(),BK[k][0]+' zamanı',Math.round(kmNow()-B[k].lk).toLocaleString('tr-TR')+' km oldu.')}else if(!s||!s.late)N.unremind('km_'+k)}save('bkTold',told)}
// ---- ekran
const field=(t,v,o={})=>{const l=el('label',0,t),i=el('input');Object.assign(i,{type:'text',inputMode:'decimal',autocomplete:'off',...o});i.value=v??'';l.append(i);l.i=i;return l},btn=(t,fn,c)=>{const b=el('button',c,t);b.type='button';b.onclick=fn;return b};
const askNotif=()=>N?.askNotify?.();
function garage(open){const B=$('bikeBody'),b=bike(),c=fuelAvg(),fl=fuelLeft(),F=load('fills',[]),P=load('psi',null),ps=psiState(),line=(t,s,...x)=>{const r=el('div','ride'),d=el('div',0,t);if(s)d.append(el('small',0,s));r.append(d,...x);return r};
 const go=k=>garage(open===k?null:k),done=m=>{garage();rideBtn();remindSync();if(m)msg(m,3000)},E=(...x)=>{const f=el('div','edit');f.append(...x);return f},bad=t=>msg(t);B.replaceChildren();
 // kilometre
 B.append(line(b.km==null?'Kilometre girilmedi':Math.round(kmNow()).toLocaleString('tr-TR')+' km','Navigasyonsuz gittiğin yol sayılmaz, arada sayaca bakıp düzelt.',btn(b.km==null?'Gir':'Düzelt',()=>go('km'))));
 if(open==='km'){const f=field('Motorun sayacındaki kilometre',b.km==null?'':Math.round(kmNow()));B.append(E(f,btn('Kaydet',()=>{const v=num(f.i.value);if(!(v>=0&&v<1e6)){bad('Geçerli bir kilometre yaz.');return}setKm(v);done('Kilometre kaydedildi.')},'main')))}
 // yakıt
 B.append(el('h3',0,'Yakıt'));const T=el('div','tot two');for(const[x,y]of[[fl!=null?fD(Math.max(0,fl)):'?','tahmini menzil'],[c?dec(c)+' L':'?','100 km’de ortalama']]){const d=el('div');d.append(el('b',0,x),el('span',0,y));T.append(d)}B.append(T);
 if(!c)B.append(el('p',0,'Tüketim için depoyu iki kez tam doldurup kaydetmen gerekiyor.'));else if(!b.cap)B.append(el('p',0,'Menzil için depo hacmini gir.'));
 if(+store.get('range')>0&&!F.length)B.append(line('Litre girmeden','Menzili dolu depodan yeniden başlatır.',btn('Doldurdum',()=>{store.set('tankAt',appM());S.fuelSaid=0;done('Depo dolu olarak kaydedildi.')})));
 const r1=el('div','row');r1.append(btn('Yakıt aldım',()=>go('fill'),'main'),btn('Depo bilgisi',()=>go('tank')));B.append(r1);
 if(open==='fill'){const k=field('Sayaçtaki kilometre',b.km==null?'':Math.round(kmNow())),l=field('Alınan litre',''),s=el('label','sw'),i=el('input');i.type='checkbox';i.checked=true;s.append(el('span',0,'Depo tam doldu'),i);
  B.append(E(k,l,s,btn('Kaydet',()=>{const km=num(k.i.value),L=num(l.i.value),m=F.length&&b.km!=null?Math.max(...F.map(f=>f.km)):0;if(!(km>=0&&km<1e6)){bad('Sayaçtaki kilometreyi yaz.');return}if(km<m){bad('Kilometre son yakıt kaydından ('+Math.round(m)+') küçük olamaz.');return}if(!(L>0&&L<=60)){bad('Litreyi yaz, örneğin 9,5.');return}
   if(b.cap&&L>b.cap*1.1&&!confirm('Alınan litre depo hacminden fazla. Yine de kaydedilsin mi?'))return;setKm(km);save('fills',[...load('fills',[]),{t:Date.now(),km,l:L,f:i.checked?1:0}].slice(-200));S.fuelSaid=0;done('Yakıt kaydedildi.')},'main')))}
 if(open==='tank'){const cap=field('Depo hacmi (litre)',b.cap?dec(b.cap,b.cap%1?1:0):''),rg=field('Tüketim hesaplanana kadar: dolu depoyla gittiğin yol (km)',store.get('range'));B.append(E(cap,rg,btn('Kaydet',()=>{const v=cap.i.value.trim()?num(cap.i.value):null,r=rg.i.value.trim()?num(rg.i.value):0;if(v!=null&&!(v>=2&&v<=60)||!(r>=0&&r<2000)){bad('Değerleri kontrol et.');return}const n=bike();n.cap=v;save('bike',n);if(r>0&&!(+store.get('range')>0))store.set('tankAt',appM());store.set('range',r>0?r:'');done('Kaydedildi.')},'main')))}
 for(const f of F.slice(-3).reverse())B.append(line(dec(f.l)+' L'+(f.f?', tam depo':''),new Date(f.t).toLocaleDateString('tr-TR',{day:'numeric',month:'long'})+(b.km==null?'':', '+Math.round(f.km).toLocaleString('tr-TR')+' km'),btn('Sil',()=>{if(confirm('Bu yakıt kaydı silinsin mi?')){save('fills',load('fills',[]).filter(x=>x.t!==f.t));done()}})));
 // lastik basıncı
 B.append(el('h3',0,'Lastik basıncı'));B.append(P?line('Ön '+dec(P.f,P.f%1?1:0)+', arka '+dec(P.r,P.r%1?1:0)+' psi',ps.text,btn('Kontrol ettim',()=>{save('psi',{...P,t:today()});done('Basınç kontrolü kaydedildi.')},ps.late?'main':''),btn('Ayarla',()=>go('psi'))):line('Hatırlatıcı kapalı','Doğru basınç motorun kılavuzunda veya salıncak etiketinde yazar.',btn('Kur',()=>go('psi'))));
 if(open==='psi'){const f=field('Ön lastik (psi)',P?dec(P.f,P.f%1?1:0):''),r=field('Arka lastik (psi)',P?dec(P.r,P.r%1?1:0):''),d=field('Kaç günde bir hatırlatsın',P?.days||14,{inputMode:'numeric'}),x=[btn('Kaydet',()=>{const a=num(f.i.value),q=num(r.i.value),g=Math.round(num(d.i.value));if(!(a>=15&&a<=60&&q>=15&&q<=60)){bad('Basınçları psi olarak yaz (15 ile 60 arası).');return}if(!(g>=1&&g<=90)){bad('Gün 1 ile 90 arasında olmalı.');return}save('psi',{f:a,r:q,days:g,t:P?.t||today()});askNotif();done('Hatırlatıcı kuruldu.')},'main')];
  if(P)x.push(btn('Hatırlatıcıyı kapat',()=>{store.set('psi','');done('Hatırlatıcı kapatıldı.')}));B.append(E(f,r,d,...x))}
 // bakım
 B.append(el('h3',0,'Bakım takvimi'),el('p',0,'Aralıklar yalnızca başlangıç önerisidir. Motorunun kılavuzundaki değerleri yaz.'));
 const D=load('bakim',{});for(const k of Object.keys(BK).sort((a,b)=>(bkState(a)?.frac??99)-(bkState(b)?.frac??99))){const s=bkState(k),it=D[k],[n,dk,dm]=BK[k],row=line(n,s?s.text:'Takip kapalı',...(s?[btn('Yapıldı',()=>{if(!confirm(n+' bugün, '+Math.round(kmNow()).toLocaleString('tr-TR')+' km’de yapıldı olarak kaydedilsin mi?'))return;const Q=load('bakim',{});Q[k]={...Q[k],lk:kmNow(),lt:today()};save('bakim',Q);done(n+' kaydedildi.')},s.late?'main':'')]:[]),btn(s?'Ayarla':'Kur',()=>go(k)));if(s?.late)row.classList.add('late');B.append(row);
  if(open===k){const iso=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')},a=field('Kaç km’de bir (boş: km takip etme)',it?it.km||'':dk||'',{inputMode:'numeric'}),m=field('Kaç ayda bir (boş: süre takip etme)',it?it.ay||'':dm||'',{inputMode:'numeric'}),lk=field('En son kaç km’de yapıldı',Math.round(it?it.lk:kmNow()),{inputMode:'numeric'}),lt=field('En son ne zaman yapıldı',iso(it?.lt||today()),{type:'date'});
   const x=[btn('Kaydet',()=>{const q=a.i.value.trim()?num(a.i.value):0,w=m.i.value.trim()?Math.round(num(m.i.value)):0,l=num(lk.i.value),t=lt.i.value?new Date(lt.i.value+'T12:00').getTime():NaN;if(!(q>0||w>0)||!(q>=0&&q<=1e5)||!(w>=0&&w<=120)){bad('Kilometre veya ay aralığını yaz.');return}if(!(l<=kmNow()+1)||!(t<=Date.now()+864e5)){bad('Son bakım bugünden ve şu anki kilometreden ileri olamaz.');return}
    const Q=load('bakim',{});Q[k]={km:q,ay:w,lk:it&&l===Math.round(it.lk)?it.lk:l,lt:t};save('bakim',Q);askNotif();done(n+' takibi kuruldu.')},'main')];if(it)x.push(btn('Takibi kapat',()=>{const Q=load('bakim',{});delete Q[k];save('bakim',Q);done('Takip kapatıldı.')}));B.append(E(a,m,lk,lt,...x))}}
 if(!N)B.append(el('p',0,'Bildirim yalnızca Android uygulamasında gelir. Burada hatırlatmaları uygulamayı açınca görürsün.'));grp(B)}
$('bikeBtn').onclick=()=>{garage();show('bike',true);$('bike').scrollTop=0};$('bikeX').onclick=()=>{show('bike',false);rideBtn()};
{const c=+store.get('chain');if(c>0){const B=load('bakim',{});B.zincir=B.zincir||{km:c,ay:0,lk:kmNow()-((+store.get('odo')||0)-(+store.get('chainAt')||0))/1000,lt:today()};save('bakim',B);store.set('chain','')}} // eski zincir ayarını taşı
setTimeout(remindSync,3000);
