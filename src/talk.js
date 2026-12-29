'use strict';
// Grup sohbeti: ses telefondan telefona gider (WebRTC). İlk giren "g-KOD" adını alır,
// sonrakiler ondan kişi listesini alıp herkesi tek tek arar.
const T={peer:null,code:null,mic:null,calls:new Map(),host:null,guests:new Map(),links:new Map(),muted:false,on:false,try:0,timer:null,gen:0};
const PRE='motornav1-',ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789',myName=()=>($('nick').value.trim()||'Sürücü').slice(0,20);
const newCode=()=>[...crypto.getRandomValues(new Uint8Array(8))].map(x=>ABC[x%ABC.length]).join('');
function talkUI(t){const c=T.calls.size;$('talkState').textContent=t||(!T.on?'':c?'Bağlı: '+[...T.calls.values()].map(x=>x.name).join(', '):'Arkadaşların bekleniyor');
 show('talkOff',!T.on);show('talkOn',T.on);$('code').textContent=T.code||'';
 ico($('talkBtn'),'group',T.on?'Grup '+(c+1):'Grup');$('talkBtn').classList.toggle('live',c>0);
 const mt=T.muted?'Mikrofon kapalı':'Mikrofon açık',mi=T.muted?'micoff':'mic';ico($('micBtn'),mi,mt);ico($('micNav'),mi,T.muted?'Sessizde':'Mikrofon');$('micNav').setAttribute('aria-label',mt);show('micNav',T.on);show('hmNav',T.on);sheet()}
const audioOpt=()=>({echoCancellation:true,noiseSuppression:true,autoGainControl:true,...(store.get('mic')?{deviceId:{ideal:store.get('mic')}}:{})});
async function mics(){const s=$('micSel'),cur=store.get('mic');const d=(await navigator.mediaDevices.enumerateDevices()).filter(x=>x.kind==='audioinput'&&x.deviceId&&x.deviceId!=='default');
 s.replaceChildren(new Option('Telefonun seçtiği',''),...d.map((x,i)=>new Option(x.label||'Mikrofon '+(i+1),x.deviceId)));s.value=d.some(x=>x.deviceId===cur)?cur:''}
async function setMic(){const m=await navigator.mediaDevices.getUserMedia({audio:audioOpt()});if(!T.on){m.getTracks().forEach(t=>t.stop());return}
 const old=T.mic;T.mic=m;const tr=m.getAudioTracks()[0];tr.enabled=!T.muted;
 tr.onended=()=>{if(T.on&&T.mic===m)setMic().catch(()=>talkUI('Mikrofon kesildi. Interkomu kontrol et.'))};
 for(const c of T.calls.values())c.call.peerConnection?.getSenders().find(s=>s.track?.kind==='audio')?.replaceTrack(tr);
 old?.getTracks().forEach(t=>{t.onended=null;t.stop()});await mics()}
async function joinGroup(code,auto){
 code=code.toUpperCase().replace(/[^A-Z0-9]/g,'');if(code.length!==8){msg('Grup kodu 8 karakter olmalı.');return}
 if(T.on)return;
 if(!navigator.mediaDevices?.getUserMedia){msg('Konuşma için uygulama https adresinden açılmalı.');return}
 T.on=true;T.code=code;T.muted=!!auto;store.set('nick',$('nick').value.trim());talkUI('Mikrofon açılıyor…');
 try{await setMic()}catch{leaveGroup();msg('Mikrofon izni verilmedi veya mikrofon bulunamadı.');return}
 if(T.on){odaIn();connect();wake()}}
function drop(){const p=T.peer;T.peer=T.host=null;T.gen++;p?.destroy();T.guests.clear();T.links.clear();for(const id of [...F.keys()])forget(id);fList();for(const id of [...T.calls.keys()])hang(id)}
function leaveGroup(){T.on=false;clearTimeout(T.timer);T.try=0;drop();T.mic?.getTracks().forEach(t=>{t.onended=null;t.stop()});T.mic=null;T.code=null;if(N)N.setActive(!!S.nav,false);if(!S.nav){S.wake?.release?.();S.wake=null}talkUI()}
function again(){if(!T.on)return;drop();clearTimeout(T.timer);talkUI('Bağlantı koptu, yeniden bağlanıyor…');
 T.timer=setTimeout(connect,Math.min(15000,800*2**T.try++)+Math.random()*1200)}
// Sunucu bağlantısı kopsa da süren konuşma telefonlar arasındadır; onu kesmeden geri bağlan.
function keep(p,live){let k=0,was=false;p.on('open',()=>{k=0;was=true});
 p.on('disconnected',()=>{if(!live())return;if(p.destroyed||!was){again();return}
  setTimeout(()=>{if(live()&&!p.destroyed&&p.disconnected)try{p.reconnect()}catch{again()}},Math.min(15000,1000*2**k++))});
 return e=>was&&['network','server-error','socket-error','socket-closed'].includes(e.type)}
function connect(){if(!T.on)return;const g=++T.gen,p=T.peer=new Peer(PRE+T.code,API.peer),live=()=>T.on&&g===T.gen,soft=keep(p,live);talkUI('Bağlanıyor…');
 p.on('open',()=>{if(!live())return;T.try=0;talkUI()});
 p.on('connection',c=>{if(T.guests.size>=7){c.close();return}c.on('open',()=>{if(!live())return;T.guests.set(c.peer,c);link(c,c.metadata?.name);c.send({name:myName(),ids:[...T.guests].filter(([x])=>x!==c.peer).map(([x,g])=>[x,g.metadata?.name])})});c.on('close',()=>T.guests.delete(c.peer))});
 answer(p,live);
 p.on('error',e=>{if(!live()||soft(e))return;if(e.type==='unavailable-id'&&!T.calls.size){T.gen++;p.destroy();guest()}else if(e.type!=='peer-unavailable')again()});}
function guest(){const g=++T.gen,p=T.peer=new Peer(API.peer),live=()=>T.on&&g===T.gen,soft=keep(p,live);answer(p,live);p.on('connection',c=>{if(!live()||c.label!=='f'||T.links.size>=7){c.close();return}link(c,c.metadata?.name)});
 let ok=false;setTimeout(()=>{if(live()&&!ok)again()},12000);
 p.on('open',()=>{if(!live()||T.host)return;const c=T.host=p.connect(PRE+T.code,{reliable:true,metadata:{name:myName()}});
  c.on('data',d=>{if(!live()||ok||!Array.isArray(d?.ids))return;ok=true;T.try=0;for(const [id,n] of [[c.peer,d.name],...d.ids.slice(0,6)]){const x=String(id),nm=String(n||'Sürücü').slice(0,20);ring(p,x,nm);link(x===c.peer?c:p.connect(x,{label:'f',reliable:true,metadata:{name:myName()}}),nm)}talkUI()});
  c.on('close',()=>live()&&again())});
 p.on('error',e=>{if(live()&&!soft(e)&&!(ok&&e.type==='peer-unavailable'))again()})}
function ring(p,id,name){hook(p.call(id,T.mic,{metadata:{name:myName()}}),name)}
function answer(p,live){p.on('call',c=>{if(!live()||T.calls.size>=7){c.close();return}c.answer(T.mic);hook(c,String(c.metadata?.name||'Sürücü').slice(0,20))})}
function hook(call,name){const id=call.peer;hang(id);let set=false;
 call.on('stream',s=>{if(set)return;set=true;const a=new Audio();a.srcObject=s;a.autoplay=true;a.volume=duck.on?.2:1;a.play().catch(()=>msg('Sesi açmak için ekrana dokun.'));T.calls.set(id,{call,audio:a,name});talkUI()});
 const gone=()=>{if(T.calls.get(id)?.call===call){hang(id);talkUI()}};call.on('close',gone);call.on('error',gone);
 call.on('iceStateChanged',s=>{if(s==='failed'){gone();msg('Bir arkadaşınla ses bağlantısı kurulamadı.')}})}
function hang(id){const x=T.calls.get(id);if(!x)return;T.calls.delete(id);x.audio.pause();x.audio.srcObject=null;x.call.close()}
function duck(on){duck.on=on;for(const c of T.calls.values())c.audio.volume=on?.2:1} // yol tarifi okunurken arkadaşları kıs
document.addEventListener('click',()=>{for(const c of T.calls.values())if(c.audio.paused)c.audio.play().catch(()=>{})});
const toggleMic=()=>{T.muted=!T.muted;T.mic?.getAudioTracks().forEach(t=>t.enabled=!T.muted);talkUI()};
$('nick').value=store.get('nick');$('micBtn').onclick=$('micNav').onclick=toggleMic;
$('talkBtn').onclick=()=>{show('talk',$('talk').hidden)};$('talkX').onclick=()=>show('talk',false);
$('mk').onclick=async()=>{await joinGroup(newCode());odaKur()};$('join').onsubmit=e=>{e.preventDefault();joinGroup($('codeIn').value)};
$('leave').onclick=()=>{leaveGroup();odaOut()};$('micSel').onchange=e=>{store.set('mic',e.target.value);setMic().catch(()=>msg('Bu mikrofon açılamadı.'))};
$('share').onclick=async()=>{const web=location.protocol==='https:',url=location.origin+location.pathname+'#g='+T.code,text=(odaNow()?.n?'"'+odaNow().n+'" grubuna gel. ':'')+'EST Navi grup kodu: '+T.code;
 try{if(N)N.share(web?text+' '+url:text);else if(navigator.share)await navigator.share(web?{text,url}:{text});else{await navigator.clipboard.writeText(web?text+' '+url:text);msg('Davet kopyalandı.')}}catch{}};
navigator.mediaDevices?.addEventListener?.('devicechange',()=>{if(T.on)setMic().catch(()=>{})}); // interkom takılıp çıkınca
{const g=/#g=([A-Z0-9]{8})/i.exec(location.hash);if(g){$('codeIn').value=g[1].toUpperCase();show('talk',true)}}

