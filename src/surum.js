'use strict';
// Güncelleme (yalnızca APK): surum.json yeni sürümü söyler, indirip kurmayı telefon tarafı yapar. Sürüşte haber verilmez.
const SURUM=/*SURUM*/null,SURL='https://emrezurna7.github.io/motor-nav/surum.json';
const suOk=x=>!!x&&Number.isInteger(x.kod)&&x.kod>0&&/^[\d.]{1,12}$/.test(x.ad)&&/^[0-9a-f]{64}$/.test(x.sha)&&Array.isArray(x.yeni);
const suYeni=()=>{const x=load('surum',null)?.x;return N?.update&&suOk(x)&&x.kod>SURUM.kod?x:null};
const SU={is:'',t:0};
function suNot(){const x=suYeni();show('surumNote',!!x);if(x)ico($('surumNote'),'dl','Yeni sürüm hazır: '+x.ad);sheet()}
function suSayfa(){const x=suYeni();if(!x)return;$('surumH').textContent='EST Navi '+x.ad+' hazır';$('surumL').replaceChildren(...x.yeni.slice(0,8).map(t=>el('li',0,String(t).slice(0,160))));if(!SU.is)$('surumP').textContent='Kayıtların ve odaların silinmez.'+(x.mb?' '+x.mb+' MB.':'');$('surumGo').disabled=!!SU.is;show('surum',true)}
async function suBak(elle){if(!N?.update)return;const c=load('surum',{});if(elle||Date.now()-(c.at||0)>216e5||c.at>Date.now()){if(elle)msg('Yeni sürüm aranıyor…',0);try{const x=await getJSON(SURL,{cache:'no-cache'},8000);if(suOk(x))save('surum',{...load('surum',{}),at:Date.now(),x});if(elle)msg('')}catch{if(elle){msg('Güncelleme bilgisi alınamadı. İnternetini kontrol et.');return}}}
 suNot();const x=suYeni();if(elle){if(x)suSayfa();else msg('En yeni sürümü kullanıyorsun: '+SURUM.ad+'.');return}
 if(x&&load('surum',{}).gor!==x.kod&&!S.nav&&!S.free&&!T.on&&document.body.dataset.view==='home'&&PAGES.every(k=>$(k).hidden)&&$('sos').hidden&&$('offer').hidden){save('surum',{...load('surum',{}),gor:x.kod});suSayfa()}} // kendiliğinden bir kez açılır, sonra yalnızca düğme durur
$('surumNote').onclick=suSayfa;$('surumX').onclick=()=>show('surum',false);
$('surumGo').onclick=()=>{const x=suYeni();if(!x||SU.is)return;if(S.nav||S.free){msg('Önce sürüşü bitir, sonra güncelle.');return}if(T.on&&!confirm('Güncellerken grup konuşman kapanır. Devam edilsin mi?'))return;SU.is='basla';$('surumGo').disabled=true;$('surumP').textContent='Hazırlanıyor…';N.update(x.kod,x.sha)};
__est.surum=(s,t)=>{SU.is=s==='iniyor'||s==='kuruluyor'?s:'';$('surumGo').disabled=!!SU.is;
 $('surumP').textContent=s==='iniyor'?'İndiriliyor, %'+t:s==='kuruluyor'?'Kuruluyor. Uygulama kapanabilir, bitince yeniden aç.':s==='izin'?'Açılan ekranda “Bu kaynaktan izin ver” seçeneğini aç, sonra geri dön. Uygulama kapanırsa yeniden açıp Güncelle’ye bas.':s==='onay'?'Android sorunca “Güncelle” veya “Yükle”ye dokun.':t};
if(N?.update){suNot();setTimeout(suBak,4000);setInterval(()=>{if(!document.hidden)suBak()},18e5)}
