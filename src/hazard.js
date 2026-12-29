'use strict';
// Tehlike bildirme. Kayıt önce telefona, sonra gruba, FB doluysa herkese açık veritabanına gider.
const FB={project:'',key:'',db:'https://firestore.googleapis.com',auth:'https://identitytoolkit.googleapis.com'}; // Firebase web bilgisi; gizli değildir, koruma firestore.rules içinde
const HZ={cukur:['Çukur',14,'M3 13h4c1 7 9 7 10 0h4'],micir:['Mıcır',7,'M6 17h.1M10 13h.1M12 18h.1M15 14h.1M18 18h.1M12 9h.1'],yag:['Yağ',1,'M12 5c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9z'],
 kasis:['Kasis',60,'M3 17h4c2-8 8-8 10 0h4'],bozuk:['Bozuk asfalt',30,'M3 15l3-4 3 5 3-7 3 6 3-4 3 4'],buz:['Buz',.5,'M12 4v16M5 8l14 8M19 8L5 16'],kaza:['Kaza',.125,'M6 6l12 12M18 6L6 18'],calisma:['Yol çalışması',14,'M5 20h14M8 20l4-15 4 15M9.5 14h5']};
const H={L:new Map(),cell:'',t:0,busy:false,hide:new Set(load('hzHide',[]))};
const DAY=864e5,week=t=>Math.floor(t/DAY/7),cellOf=(p,t)=>week(t)+'/'+tx(p[0],10)+'/'+ty(p[1],10);
const live=h=>Date.now()-h.t<HZ[h.k][1]*DAY&&!H.hide.has(h.i);
const okHz=h=>h&&typeof h.i==='string'&&/^[a-z0-9]{8,16}$/.test(h.i)&&typeof h.k==='string'&&Object.hasOwn(HZ,h.k)&&okPos(h.p)&&Number.isFinite(h.t)&&h.t<Date.now()+6e5;
function hzAdd(h){if(!okHz(h)||!live(h))return false;const o=H.L.get(h.i);if(o){if(h.doc)o.doc=h.doc;return false}if(H.L.size>=600)return false;H.L.set(h.i,h);return true}
function hzKeep(){save('hz',[...H.L.values()].filter(h=>h.mine&&live(h)).map(({i,k,p,t,mine,doc})=>({i,k,p,t,mine,doc})))}
function hzDraw(){const c=S.pos||map.getCenter().toArray();for(const[id,h]of H.L)if(!live(h)){h.m?.remove();H.L.delete(id)}
 [...H.L.values()].map(h=>[dist(c,h.p),h]).sort((a,b)=>a[0]-b[0]).forEach(([d,h],i)=>{if(i<80&&d<40000){if(!h.m){const e=el('button','hz');e.setAttribute('aria-label',HZ[h.k][0]);e.innerHTML='<svg viewBox="0 0 24 24"><path d="'+HZ[h.k][2]+'"/></svg>';e.onclick=ev=>{ev.stopPropagation();hzOpen(h)};h.m=new maplibregl.Marker({element:e}).setLngLat(h.p)}h.m.addTo(map)}else h.m?.remove()})}
const since=t=>{const m=Math.round((Date.now()-t)/6e4);return m<2?'az önce':m<60?m+' dk önce':m<1440?Math.round(m/60)+' saat önce':Math.round(m/1440)+' gün önce'};
function hzOpen(h){$('hzT').textContent=HZ[h.k][0];$('hzP').textContent=(h.mine?'Sen bildirdin, ':'Bildirildi, ')+since(h.t)+'.';$('hzGone').textContent=h.mine?'Bildirimi sil':'Artık yok';$('hzGone').onclick=()=>{hzGone(h);show('hzInfo',false)};show('hzInfo',true)}
function hzHide(id){H.hide.add(id);save('hzHide',[...H.hide].slice(-300));H.L.get(id)?.m?.remove();H.L.delete(id);hzKeep()}
function hzGone(h){hzHide(h.i);toAll({f:'hzno',i:h.i});if(h.doc)hzVote(h).catch(()=>{});msg(h.mine?'Bildirimin silindi.':'Teşekkürler, haritandan kaldırıldı.')}
function hzReport(k){show('hzNew',false);if(!S.pos){msg('Konumun bilinmeden bildirim yapılamaz.');return}
 const h={i:[...crypto.getRandomValues(new Uint8Array(12))].map(x=>'abcdefghijklmnopqrstuvwxyz012345'[x%32]).join(''),k,p:S.pos.map(x=>+x.toFixed(5)),t:Date.now(),mine:1,told:true};
 hzAdd(h);hzKeep();hzDraw();const g=toAll({f:'hz',l:[hzOut(h)]});msg(HZ[k][0]+' bildirildi'+(FB.project?'.':g?', gruptaki '+g+' kişi görecek.':'. Şimdilik yalnızca sen ve grubun görebilir.'));hzSync(true)}
const hzOut=h=>({i:h.i,k:h.k,p:h.p,t:h.t});
onMsg.hz=(id,d)=>{if(!Array.isArray(d.l))return;let n=0;for(const h of d.l.slice(0,30))if(okHz(h)&&hzAdd(hzOut(h)))n++;if(n)hzDraw()};
onMsg.hzno=(id,d)=>{const h=typeof d.i==='string'&&H.L.get(d.i);if(h&&!h.mine)hzHide(h.i)};
const hzHello=c=>{const l=[...H.L.values()].filter(h=>h.mine&&live(h)).slice(-30).map(hzOut);if(l.length)c.send({f:'hz',l})};
// ---- sürerken uyarı
function hzWarn(p,n,speed){if(!H.L.size)return;const r=n.r,ahead=Math.max(300,speed*15);
 for(const h of H.L.values()){if(h.told===n||h.told===true||!live(h)||dist(p,h.p)>ahead*1.1)continue;
  const q=project(h.p,r,n.i-1,n.i+120),d=q.at-n.at;if(q.d>30||d<30||d>ahead)continue;
  h.told=n;const t=fD(d)+' sonra '+HZ[h.k][0].toLocaleLowerCase('tr')+' bildirilmiş.';msg(t,7000);say(t.replace(' m ',' metre ').replace(' km ',' kilometre '));return}}
// ---- herkese açık veritabanı (Firestore REST)
const hzDocs=()=>'projects/'+FB.project+'/databases/(default)/documents';
async function hzPost(u,body,tok){return getJSON(u,{method:'POST',headers:{'content-type':'application/json',...(tok?{authorization:'Bearer '+tok}:{})},body:JSON.stringify(body)},12000)}
async function hzUser(){let a=load('hzUser',null);if(a&&a.exp>Date.now()+6e4)return a;
 if(a&&Date.now()-a.born<7*DAY&&a.r){try{const c=new URLSearchParams({grant_type:'refresh_token',refresh_token:a.r}),j=await getJSON((FB.tok||'https://securetoken.googleapis.com')+'/v1/token?key='+FB.key,{method:'POST',body:c});a={...a,tok:j.id_token,r:j.refresh_token,exp:Date.now()+j.expires_in*1000};save('hzUser',a);return a}catch(e){if(!/HTTP 40/.test(e.message))throw e}}
 const j=await hzPost(FB.auth+'/v1/accounts:signUp?key='+FB.key,{returnSecureToken:true}); // hesap haftada bir yenilenir, bildirimler uzun süre tek kişiye bağlanamaz
 a={id:j.localId,tok:j.idToken,r:j.refreshToken,exp:Date.now()+j.expiresIn*1000,born:Date.now(),slot:0};save('hzUser',a);return a}
async function hzUp(h){const a=await hzUser(),doc=hzDocs()+'/hz/'+a.id+'_'+a.slot%20;
 await hzPost(FB.db+'/v1/'+hzDocs()+':commit',{writes:[{update:{name:doc,fields:{i:{stringValue:h.i},k:{stringValue:h.k},x:{doubleValue:h.p[0]},y:{doubleValue:h.p[1]},c:{stringValue:cellOf(h.p,Date.now())},no:{arrayValue:{}}}},updateTransforms:[{fieldPath:'t',setToServerValue:'REQUEST_TIME'}]}]},a.tok);
 save('hzUser',{...a,slot:a.slot+1});h.doc=doc;hzKeep()}
async function hzVote(h){const a=await hzUser(),mine=h.doc.startsWith(hzDocs()+'/hz/'+a.id+'_');
 await hzPost(FB.db+'/v1/'+hzDocs()+':commit',{writes:[mine?{delete:h.doc}:{update:{name:h.doc,fields:{}},updateMask:{fieldPaths:[]},updateTransforms:[{fieldPath:'no',appendMissingElements:{values:[{stringValue:a.id}]}}],currentDocument:{exists:true}}]},a.tok)}
async function hzSync(now){if(!FB.project||H.busy||!S.pos||S.sim)return;const x=tx(S.pos[0],10),y=ty(S.pos[1],10),cell=x+'/'+y;if(!now&&cell===H.cell&&Date.now()-H.t<3e5)return;
 H.busy=true;H.t=Date.now();H.cell=cell;try{
  for(const h of H.L.values())if(h.mine&&!h.doc&&live(h))await hzUp(h);
  const a=await hzUser(),w=week(Date.now()),V=[];for(let k=0;k<3;k++)for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)V.push({stringValue:(w-k)+'/'+(x+i)+'/'+(y+j)});
  const R=await hzPost(FB.db+'/v1/'+hzDocs()+':runQuery',{structuredQuery:{from:[{collectionId:'hz'}],where:{fieldFilter:{field:{fieldPath:'c'},op:'IN',value:{arrayValue:{values:V}}}},limit:300}},a.tok);
  const seen=new Set();for(const{document:d}of R){if(!d)continue;const f=d.fields,no=f.no?.arrayValue?.values||[],h={i:f.i?.stringValue,k:f.k?.stringValue,p:[+(f.x?.doubleValue??f.x?.integerValue),+(f.y?.doubleValue??f.y?.integerValue)],t:Date.parse(f.t?.timestampValue),doc:d.name,pub:1};
   if(!okHz(h)||no.length>=2)continue;seen.add(h.i);hzAdd(h)}
  for(const[id,h]of H.L)if(h.pub&&!seen.has(id)){h.m?.remove();H.L.delete(id)}hzDraw()
 }catch{H.t=Date.now()-24e4}finally{H.busy=false}}
$('hzGrid').replaceChildren(...Object.entries(HZ).map(([k,[n,,d]])=>{const b=el('button');b.innerHTML='<svg viewBox="0 0 24 24"><path d="'+d+'"/></svg>';b.append(n);b.onclick=()=>hzReport(k);return b}));
$('hzBtn').onclick=()=>show('hzNew',true);$('hzNewX').onclick=()=>show('hzNew',false);$('hzInfoX').onclick=()=>show('hzInfo',false);
for(const h of load('hz',[]))hzAdd(h);hzDraw();setInterval(()=>{hzDraw();hzSync()},3e4);
