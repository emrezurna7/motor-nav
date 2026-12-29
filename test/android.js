// Emülatörde gerçek APK: açılış, GPS, sürüş, seslendirme, mikrofon, arka plan servisi, geri tuşu
const {execFileSync}=require('child_process'),assert=require('assert'),fs=require('fs');
const adb=(...a)=>execFileSync('adb',a,{encoding:'utf8',maxBuffer:5e7}).trim(),sh=c=>adb('shell',c),sleep=t=>new Promise(r=>setTimeout(r,t));
const shot=n=>{fs.mkdirSync('shots',{recursive:true});fs.writeFileSync('shots/'+n+'.png',execFileSync('adb',['exec-out','screencap','-p'],{maxBuffer:5e7}))};
let ws,id=0;const wait=new Map();
async function connect(){for(let i=0;i<40;i++){try{adb('forward','tcp:9333','localabstract:webview_devtools_remote_'+sh('pidof com.estnavi.app').split(' ')[0]);const j=await(await fetch('http://127.0.0.1:9333/json')).json(),p=j.find(x=>x.url.includes('motor-nav'));
  if(p){ws=new WebSocket(p.webSocketDebuggerUrl);await new Promise((r,x)=>{ws.onopen=r;ws.onerror=x});ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){wait.get(m.id)?.(m);wait.delete(m.id)}else if(m.method==='Runtime.exceptionThrown'){errs.push(m.params.exceptionDetails.exception?.description||'?')}};ws.send(JSON.stringify({id:++id,method:'Runtime.enable'}));return}}catch{}await sleep(1500)}throw new Error('sayfaya bağlanılamadı')}
const errs=[],ev=e=>new Promise((r,x)=>{const n=++id;setTimeout(()=>x(new Error('zaman aşımı: '+e)),30000);wait.set(n,m=>m.result.exceptionDetails?x(new Error(JSON.stringify(m.result.exceptionDetails.exception?.description))):r(m.result.result.value));ws.send(JSON.stringify({id:n,method:'Runtime.evaluate',params:{expression:e,awaitPromise:true,returnByValue:true,userGesture:true}}))});
const until=async(e,t=30,n=e)=>{for(let i=0;i<t;i++){if(await ev(e))return;await sleep(1000)}throw new Error('olmadı: '+n)};
const geo=(lat,lon)=>adb('emu','geo','fix',String(lon),String(lat));
const svc=()=>sh('dumpsys activity services com.estnavi.app');
// başka bir ekran açıksa geri tuşuyla kapatır, uygulama gerçekten öne gelene kadar bekler
const onTop=()=>/(topResumedActivity|mResumedActivity|ResumedActivity:).*com\.estnavi\.app/.test(sh('dumpsys activity activities'));
const front=async()=>{for(let i=0;i<12;i++){if(onTop()){await sleep(700);if(onTop())return}else{sh('input keyevent BACK');await sleep(2500)}}throw Error('uygulama öne gelmedi')};
(async()=>{const api=+sh('getprop ro.build.version.sdk');console.log('Android API',api);
 for(const p of['SEND_SMS','ACCESS_FINE_LOCATION','ACCESS_COARSE_LOCATION','RECORD_AUDIO',...(api>=31?['BLUETOOTH_CONNECT']:[]),...(api>=33?['POST_NOTIFICATIONS']:[])])sh('pm grant com.estnavi.app android.permission.'+p);
 if(process.env.CI)sh('pm disable-user --user 0 com.google.android.gms'); // Play Hizmetleri kendini yenilerken uygulamayı da kapatabiliyor
 geo(40.9903,29.0253);sh('am start -W -n com.estnavi.app/.MainActivity');await connect();
 await until("document.readyState==='complete'&&typeof S!=='undefined'");console.log('UA',await ev('navigator.userAgent'));
 assert.equal(await ev('typeof EstNative'),'object');assert.equal(await ev('isSecureContext'),true);
 const g=setInterval(()=>{try{geo(40.9903,29.0253)}catch{}},1500);await until('!!S.pos',40,'ilk konum');clearInterval(g);console.log('konum',await ev('S.pos'));
 await until('map.loaded()',40,'harita').catch(e=>console.log('uyarı',e.message));await sleep(3000);shot('1-ana');console.log('hava:',await ev("$('wx').textContent"));
 for(const[t,n]of[['menuBtn','12-menu'],['bikeBtn','13-motorum'],['ridesBtn','14-surusler'],['rotaBtn','15-rotalar']]){await ev("$('"+t+"').click();0");await sleep(700);shot(n)}await front();await ev("window.GERI=0;{const g=__est.back;__est.back=()=>{GERI++;return g()}};0");
 for(let i=0;i<3&&!await ev('GERI');i++){if(i)console.log('geri tuşu uygulamaya ulaşmadı, odak:',(sh('dumpsys window').match(/mCurrentFocus=.*/)||[''])[0]);sh('input keyevent BACK');for(let k=0;k<6&&!await ev('GERI');k++)await sleep(1000)} // basış uygulamaya ulaştıysa ilk seferde kapatmalı
 await until("tabNow()==='tabMap'",5,'geri tuşu');console.log('sekmeler: tamam');await ev("setDest([29.0253,41.0003],'Test');0");await until("!$('go').disabled",60,'rota');console.log('rotalar',await ev("$('cards').textContent"));await sleep(2500);shot('2-rota');await ev("$('detayBtn').click();0");await until("!!document.querySelector('.ele svg')",40,'rakım');await sleep(700);shot('8-ayrinti');console.log('ayrıntı:',await ev("$('detayBody').textContent.slice(0,200)"));await ev("saveFile('deneme.gpx',gpxOut(S.routes[S.mode],'deneme'));0");{let top='';for(let i=0;i<20&&!/documentsui/.test(top);i++){await sleep(1000);top=sh('dumpsys activity activities')}assert(/documentsui/.test(top),'kaydetme ekranı açılmadı')}await sleep(1500);shot('9-kaydet');await ev("N.setActive(true,false);0");await front();{let d='';for(let i=0;i<15&&!/isForeground=true/.test(d);i++){await sleep(1000);d=svc()}assert(/isForeground=true/.test(d),'öne dönünce servis başlamadı');await ev("N.setActive(false,false);0");await sleep(1500);console.log('öne dönünce servis: başladı')}await ev("show('detay',false);0");{await ev("save('gun',{[dKey(Date.now())]:{m:52000,s:4000,n:2}});raporOpen('yil');0");await sleep(1500);shot('10-yil');{await ev("shareCard(document.querySelector('canvas.card'),2026);0");let top='';for(let i=0;i<20&&!/ChooserActivity|ResolverActivity|intentresolver/.test(top);i++){await sleep(1000);top=sh('dumpsys activity activities')}assert(/ChooserActivity|ResolverActivity|intentresolver/.test(top),'paylaşma ekranı açılmadı');shot('11-paylas');console.log('resim:',sh('content query --uri content://media/external/images/media --projection _display_name:_size').trim());await front()}await ev("show('rapor',false);store.set('gun','');statInit();0")}await until('!!S.routes[S.mode].yol',70,'yol analizi');console.log('yol:',await ev("$('yolP').textContent+' | '+$('yolN').textContent"));
 await ev("$('go').click()");await sleep(3000);shot('3-surus');let d=svc();assert(/isForeground=true/.test(d),'ön plan servisi yok');console.log('servis:',(d.match(/isForeground=.*/)||[''])[0]);
 // yatış: gerçek jiroskop sensöründen, 54 km/sa hızda sola dönüş (sin a = v*w/g)
 {const mv0=()=>adb('emu','geo','fix','29.0253','40.9903','10','8','29');for(let i=0;i<3;i++){mv0();await sleep(900)}adb('emu','sensor','set','gyroscope','0:0.35:0');for(let i=0;i<4;i++){mv0();await sleep(900)}
 for(let i=0;i<8&&await ev('Date.now()-A.imuT')>1000;i++)await sleep(500); // yavaş emülatörde veri aralıklı gelir
 const l=await ev("[S.spd,A.lean*180/Math.PI,Date.now()-A.imuT,$('lean').textContent]");console.log('yatış',l);adb('emu','sensor','set','gyroscope','0:0:0');assert(l[2]<2000,'jiroskop verisi gelmiyor');assert(Math.abs(l[1]-Math.asin(l[0]*.35/9.81)*180/Math.PI)<6,'yatış açısı yanlış');shot('7-yatis')}
 // hatırlatma: hemen gelen ve kurulan alarm; güncelleme/yeniden başlatma sonrası da kalmalı
 await ev("N.remind('t1',Date.now(),'Deneme zamanı','x');N.remind('t2',Date.now()+36e5,'Sonraki','y');0");await sleep(1500);assert.match(sh('dumpsys notification --noredact'),/Deneme zamanı/,'bildirim yok');assert.match(sh('dumpsys alarm'),/RemindReceiver/,'alarm kurulmadı');await ev("N.unremind('t1');N.unremind('t2');0");await sleep(800);assert(!/Deneme zamanı/.test(sh("dumpsys notification --noredact | grep 'android.title'||true")));
 await ev("N.remind('t3',Date.now()+6000,'Geciken','z');0");await sleep(1000);{let ok=false;for(let i=0;i<60&&!ok;i++){await sleep(2000);ok=/Geciken/.test(sh('dumpsys notification --noredact'))}assert(ok,'zamanlı bildirim gelmedi')}await ev("N.unremind('t3');0");console.log('hatırlatmalar geldi');
 // rota boyunca ilerle, sonra uygulamayı arka plana at
 const line=await ev('S.nav.r.line');const at=()=>ev('S.nav?S.nav.at:-1');let k=0;const go=async n=>{for(let i=0;i<n&&k<line.length-2;i++,k++){geo(line[k][1],line[k][0]);await sleep(1100)}};
 await go(5);const a1=await at();sh('input keyevent HOME');await sleep(1500);console.log('sayfa gizli mi',await ev('document.hidden'));assert(!/topResumedActivity.*estnavi/.test(sh('dumpsys activity activities')),'arka plana geçmedi');await go(6);const a2=await at();console.log('ilerleme önde',a1,'arkada',a2);assert(a2>a1,'arka planda konum gelmiyor');
 sh('input keyevent SLEEP');await sleep(2000);await go(5);const a3=await at();console.log('ekran kapalı',a3);assert(a3>a2,'ekran kapalıyken konum gelmiyor');
 sh('input keyevent WAKEUP');sh('wm dismiss-keyguard');sh('am start -n com.estnavi.app/.MainActivity');await sleep(2500);
 // kaza: hızlı giderken gerçek ivme sensöründen darbe, sonra durma; 30 sn sonra SMS
 await ev("store.set('crash','1');store.set('sosPhone','5556');0");const mv=(la,lo,kn)=>adb('emu','geo','fix',String(lo),String(la),'10','8',String(kn));
 for(let i=0;i<5;i++,k++){mv(line[k][1],line[k][0],30);await sleep(1000)}console.log('hız',await ev('S.spd'));
 adb('emu','sensor','set','acceleration','70:20:0');await sleep(700);adb('emu','sensor','set','acceleration','0:9.8:0');
 for(let i=0;i<14;i++){mv(line[k][1],line[k][0]+i*1e-7,0);await sleep(1000);if(await ev('Z.on')==='crash')break}
 assert.equal(await ev('Z.on'),'crash','kaza algılanmadı');shot('6-sos');sh('input keyevent SLEEP');await sleep(3000);
 await until("Z.on==='done'",40,'geri sayım');await until("!/gönderiliyor/.test($('sosP').textContent)",20,'SMS sonucu');console.log('sos:',await ev("$('sosP').textContent"));sh('input keyevent WAKEUP');sh('wm dismiss-keyguard');await sleep(1000);await ev("$('sosClose').click()");
 // internet kesilince: gidilen yolun karoları telefondan gelmeli
 await until('OFF.busy===false',60,'rota çevresi kaydı');sh('svc wifi disable');sh('svc data disable');await sleep(3000);console.log('internetsiz karo:',await ev("offLoad(tileUrl(14,tx(S.pos[0],14),ty(S.pos[1],14))).then(r=>r.arrayBuffer()).then(b=>b.byteLength)"));sh('svc wifi enable');sh('svc data enable');await until("fetch('https://tiles.openfreemap.org/styles/dark').then(r=>r.ok,()=>false)",40,'internet dönmedi');
 // geri sayımda uygulama ölürse SMS yine gitmeli, açılınca sürüş sürmeli
 adb('root');await sleep(3000);adb('wait-for-device');adb('logcat','-c');await connect();await ev("sos('manual');0");await sleep(2500);sh('kill -9 $(pidof com.estnavi.app)');await sleep(20000);
 assert.match(adb('logcat','-d','-s','ESTSOS'),/yedek SMS/,'yedek SMS gitmedi');console.log('yedek SMS gitti');
 const g2=setInterval(()=>{try{geo(line[k][1],line[k][0])}catch{}},1500);sh('am start -W -n com.estnavi.app/.MainActivity');await connect();await until("typeof S!=='undefined'&&!!S.nav",40,'sürüş devam etmedi');clearInterval(g2);console.log('sürüş geri geldi',await at());
 // mikrofon ve grup
 await ev("$('mk').click()");await until('T.on&&!!T.mic',20,'mikrofon');await until('T.peer&&T.peer.open',25,'grup sunucusu');await sleep(1500);d=svc();console.log('servis:',(d.match(/isForeground=.*/)||[''])[0]);
 const am=sh('dumpsys audio');console.log('ses modu:',(am.match(/MODE_IN_COMMUNICATION|mMode.*|Actual mode.*/)||[''])[0]);
 await ev("show('talk',true)");await sleep(800);shot('4-grup');await ev("show('talk',false);leaveGroup()");
 await ev("$('stop').click()");await sleep(1500);assert(!/isForeground=true/.test(svc()),'servis kapanmadı');assert.equal(await ev('document.body.dataset.view'),'plan');
 sh('input keyevent BACK');await sleep(1200);assert.equal(await ev('document.body.dataset.view'),'home');
 { // arkadaştan gelen rota: açıkken ve kapalıyken; bozuk adres yok sayılır
  const kod=Buffer.from(JSON.stringify({n:'Kadıköy',d:[[29.03,40.985,'Mola'],[29.05,40.98,'Kadıköy']]})).toString('base64url'),ac=d=>sh("am start -W -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d 'estnavi://rota?d="+d+"'");
  ac(kod);await until("S.destName==='Kadıköy'&&S.stops.length===1",10,'bağlantı açılmadı');await ev('goHome()');ac('x%27);alert(1)//');await sleep(1200);assert.equal(await ev('S.dest'),null);
  await ev("$('pilBtn').click()");assert.equal(await ev('pilVar()'),true);await ev("$('pilBtn').click();N.level(.06);0");await sleep(600);await ev('N.level(-1);0');console.log('pil bilgisi',await ev("typeof navigator.getBattery"));
  sh('am force-stop com.estnavi.app');await sleep(1000);ac(kod);await connect();await until("window.S0||typeof S!=='undefined'&&S.destName==='Kadıköy'",30,'kapalıyken bağlantı açılmadı');await ev('goHome()')}
 await ev("store.set('theme','dark');theme()");await sleep(4000);shot('5-gece');
 const crash=adb('logcat','-d').split('\n').filter(l=>/FATAL EXCEPTION|W EST |E AndroidRuntime/.test(l));console.log('kayıt:',crash.slice(0,20).join('\n')||'temiz');assert(!crash.some(l=>/FATAL/.test(l)));
 console.log('sayfa hataları',errs);assert.equal(errs.length,0);console.log('ANDROID OK');process.exit()})().catch(e=>{try{shot('hata')}catch{}console.error(e);try{console.log(adb('logcat','-d').split('\n').filter(l=>/estnavi|EST |AndroidRuntime|chromium/.test(l)).slice(-40).join('\n'))}catch{}process.exit(1)});
