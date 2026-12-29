'use strict';
// Sürüş analizi: yatış açısı, virajlar, sert fren ve hızlanma, puan.
// Virajda telefon da motorla yattığı için eğim ölçer yatışı göremez; açı hızdan ve dönüş hızından bulunur.
const G=9.81,deg=r=>r*180/Math.PI,A={imuT:0,lean:0,show:0};
const newRide=()=>({hist:[],brk:[],gaz:0,turns:[],limT:0,over5:0,over20:0,R:0,L:0,cur:null,last:0,ev:null});
const rideOf=()=>S.log?(S.log.a=S.log.a||newRide()):null;
// wz: telefonun yukarı eksenindeki dönüş hızı (rad/sn, sola artı). Motorla yatan eksende sin(açı)=v*wz/g
function imu(wz){if(!S.nav&&!S.free||S.sim)return;A.imuT=Date.now();const v=S.spd||0;leanStep(v<4?0:Math.asin(Math.max(-.87,Math.min(.87,v*wz/G))),v,.35)}
function leanGps(v,h){const p=A.gps,t=Date.now();A.gps=h==null||v<4?null:{h,t};if(t-A.imuT<2500)return; // sensör varsa gerek yok
 if(!p||!A.gps){leanStep(0,v,1);return}const dt=(t-p.t)/1000;if(dt<.4||dt>4)return;
 const w=-(((h-p.h+540)%360)-180)*Math.PI/180/dt;leanStep(Math.max(-1.05,Math.min(1.05,Math.atan(v*w/G))),v,.7)}
function leanStep(l,v,k){A.lean+=(l-A.lean)*k;const r=rideOf(),t=Date.now(),a=deg(A.lean),abs=Math.abs(a);leanUI(a);if(!r)return;
 if(v>=5){if(a>0)r.L=Math.max(r.L,a);else r.R=Math.max(r.R,-a)}
 let c=r.cur;if(c&&(abs<6||(a>0)!==(c.d==='sol')||v<4)){r.cur=null;c.v1=v;const s=(t-c.t)/1000;
   if(s>=1.2&&c.a>=10){r.turns.push({d:c.d,a:Math.round(c.a),v0:Math.round(c.v0*3.6),vm:Math.round(c.vm*3.6),v1:Math.round(v*3.6),s:+s.toFixed(1),r:Math.round(c.r),b:c.b?1:0,p:c.p});
    if(r.turns.length>400)r.turns.splice(r.turns.reduce((m,x,i,q)=>x.a<q[m].a&&!x.b?i:m,0),1)}c=null}
 if(!c&&abs>=9&&v>=7)c=r.cur={d:a>0?'sol':'sağ',t,a:0,v0:v,vm:v,r:0,p:S.pos};
 if(c){c.vm=Math.min(c.vm,v);if(abs>c.a){c.a=abs;c.r=v*v/(G*Math.tan(abs*Math.PI/180));c.p=S.pos}}}
function rideFix(v,h,acc){const r=rideOf();if(!r||S.sim)return;const t=Date.now(),dt=r.last?Math.min(3,(t-r.last)/1000):0;r.last=t;
 if(h!=null&&!Number.isNaN(h))leanGps(v,h);else if(v<4)leanGps(v,null);
 if(S.limV&&v>1){r.limT+=dt;const o=v*3.6-S.limV;if(o>5)r.over5+=dt;if(o>20)r.over20+=dt}
 if(acc>30){r.hist=[];r.raw=[];return}r.raw=[...(r.raw||[]).slice(-2),v];v=r.raw.slice().sort((x,y)=>x-y)[r.raw.length>>1];const H=r.hist; // üç ölçümün ortancası: tek hatalı GPS hızı elenir
if(H.length&&t-H[H.length-1].t>4000)H.length=0;H.push({t,v});while(H.length&&t-H[0].t>5000)H.shift();
 const o=H.filter(x=>t-x.t>=1500).pop();if(!o)return;const a=(v-o.v)/((t-o.t)/1000); // en az 1,5 sn'lik ortalama
 if(r.cur&&a<=-2.5&&r.cur.a>=15)r.cur.b=true;
 if(r.ev&&a>-1.5&&a<1.5)r.ev=null;
 if(a<=-3.5&&o.v>5.5){if(r.ev?.k!=='f'){r.ev={k:'f',a:-a,v:Math.round(o.v*3.6),t,p:S.pos};r.brk.push(r.ev);if(r.brk.length>60)r.brk.shift();r.nb=(r.nb||0)+1}else r.ev.a=Math.max(r.ev.a,-a)}
 else if(a>=3.2&&v>5.5&&r.ev?.k!=='g'){r.ev={k:'g'};r.gaz++}}
function rideScore(r,m){if(m<2000)return null;const per=10/Math.max(5,m/1000),c=x=>Math.round(Math.max(0,Math.min(100,x))),bt=r.turns.filter(t=>t.b).length;
 const P={'Hız':r.limT>60?c(100-150*r.over5/r.limT-250*r.over20/r.limT):null,'Frenleme':c(100-18*(r.nb||0)*per),'Hızlanma':c(100-12*r.gaz*per),'Viraj':r.turns.length>=3?c(100-25*bt*per):null},W={'Hız':35,'Frenleme':25,'Hızlanma':15,'Viraj':25};
 let s=0,w=0;for(const k in P)if(P[k]!=null){s+=P[k]*W[k];w+=W[k]}return{n:Math.round(s/w),P}}
function ridePack(log){const r=log.a;if(!r)return{};const T=r.turns.slice().sort((a,b)=>b.b-a.b||b.a-a.a).slice(0,40);
 return{sc:rideScore(r,log.m),lR:Math.round(r.R),lL:Math.round(r.L),nb:r.nb||0,ng:r.gaz,nt:r.turns.length,B:r.brk.map(b=>({a:+(b.a/G).toFixed(2),v:b.v,t:b.t,p:b.p})).slice(-20),T}}
// ---- sürüş ekranındaki gösterge
function leanUI(a){const e=$('lean'),t=Date.now();if(!S.nav||store.get('lean')==='0'){e.hidden=true;return}if(t-A.show<180)return;A.show=t;e.hidden=false;const n=Math.round(Math.abs(a));
 $('leanN').textContent=n+'°';$('leanD').textContent=n<4?'dik':a>0?'sol':'sağ';$('leanI').style.transform='rotate('+Math.round(-a)+'deg)'}
// ---- sürüş ayrıntısı
function rideDetail(r){const B=$('ridesBody'),row=(a,b,s)=>{const x=el('div','ride'),d=el('div',0,a);if(s)d.append(el('small',0,s));x.append(d,el('span',0,b));return x},back=el('button',0,'Bütün sürüşler');back.id='rideBack';back.onclick=()=>$('ridesBtn').click();
 B.replaceChildren(back,el('h2',0,r.n||'Sürüş'),el('p',0,new Date(r.t).toLocaleString('tr-TR',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})+', '+fD(r.m)+', '+fT(r.s)));
 if(r.nb==null){B.append(el('p',0,'Bu sürüş analiz eklenmeden önce kaydedilmiş.'));trkUI(B,r);grp(B);$('rides').scrollTop=0;return}
 if(r.sc){const c=el('div','score');c.append(el('b',0,r.sc.n),el('span',0,r.sc.n>=85?'Sakin ve düzgün sürüş':r.sc.n>=65?'İyi, birkaç sert an var':'Sert bir sürüş, biraz yumuşat'));B.append(c);
  for(const k in r.sc.P){const v=r.sc.P[k],x=el('div','bar'),i=el('i');i.style.width=(v??0)+'%';const t=el('div');t.append(i);x.append(el('span',0,k),t,el('b',0,v??'Yok'));B.append(x)}
  B.append(el('p',0,'Yatış açısı puanı değiştirmez. "Yok" yazan bölüm için yeterli veri toplanmadı.'))}
 else B.append(el('p',0,'Puan için en az 2 km sürüş gerekiyor.'));
 B.append(el('h3',0,'Özet'),row('En yüksek hız',r.max+' km/sa'),row('En çok yatış, sol',r.lL+'°'),row('En çok yatış, sağ',r.lR+'°'),row('Sert fren',r.nb),row('Ani hızlanma',r.ng),row('Viraj',r.nt));
 if(r.B.length){B.append(el('h3',0,'Sert frenler'));for(const b of r.B)B.append(row(new Date(b.t).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})+', '+b.v+' km/sa hızda',String(b.a).replace('.',',')+' g'))}
 if(r.T?.length){B.append(el('h3',0,'Öne çıkan virajlar'));for(const t of r.T.slice(0,15))B.append(row((t.d==='sol'?'Sol':'Sağ')+' viraj, '+(t.r<60?'dar':t.r<200?'orta':'geniş'),t.a+'°','Giriş '+t.v0+', en düşük '+t.vm+', çıkış '+t.v1+' km/sa'+(t.b?'. Yatarken sert yavaşladın, freni virajdan önce bitir.':'')))}
 B.append(el('p',0,'Açılar tahmindir, birkaç derece yanılabilir. Telefon motora sabit olmalı.'));trkUI(B,r);grp(B);$('rides').scrollTop=0}
window.__est.imu=imu;$('leanOn').onchange=e=>store.set('lean',e.target.checked?'1':'0');$('leanOn').checked=store.get('lean')!=='0';
