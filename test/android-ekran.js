// Emülatörde gerçek APK + sahte motor ekranı: QR bağlantısı, H.264 kareleri, ekran kapalıyken yayın, kopup dönme
const {execFileSync}=require('child_process'),assert=require('assert'),fs=require('fs'),{dash}=require('./gosterge');
const adb=(...a)=>execFileSync('adb',a,{encoding:'utf8',maxBuffer:5e7}).trim(),sh=c=>adb('shell',c),sleep=t=>new Promise(r=>setTimeout(r,t)),errs=[];
let ws,id=0;const wait=new Map();fs.mkdirSync('shots',{recursive:true});
async function connect(){for(let i=0;i<40;i++){try{adb('forward','tcp:9333','localabstract:webview_devtools_remote_'+sh('pidof com.estnavi.app').split(' ')[0]);const p=(await(await fetch('http://127.0.0.1:9333/json')).json()).find(x=>x.url.includes('motor-nav'));
 if(p){ws=new WebSocket(p.webSocketDebuggerUrl);await new Promise((r,x)=>{ws.onopen=r;ws.onerror=x});ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){wait.get(m.id)?.(m);wait.delete(m.id)}else if(m.method==='Runtime.exceptionThrown')errs.push(m.params.exceptionDetails.exception?.description||'?')};ws.send(JSON.stringify({id:++id,method:'Runtime.enable'}));return}}catch{}await sleep(1500)}throw new Error('sayfaya bağlanılamadı')}
const ev=e=>new Promise((r,x)=>{const n=++id;setTimeout(()=>x(new Error('zaman aşımı: '+e)),30000);wait.set(n,m=>m.result.exceptionDetails?x(new Error(JSON.stringify(m.result.exceptionDetails.exception?.description))):r(m.result.result.value));ws.send(JSON.stringify({id:n,method:'Runtime.evaluate',params:{expression:e,awaitPromise:true,returnByValue:true,userGesture:true}}))});
const until=async(e,t=30)=>{for(let i=0;i<t;i++){if(await ev(e))return;await sleep(1000)}throw new Error('olmadı: '+e)};
const QR='http://www.carbit.com.cn/down/?modelid=66660736&action=8&ssid=DIRECT-go-CFMOTO-48FB4C&pwd=Ab12Cd34&mac=48fb4c112233';
(async()=>{const api=+sh('getprop ro.build.version.sdk');console.log('Android API',api,'motor ekranı');
 for(const p of['ACCESS_FINE_LOCATION','ACCESS_COARSE_LOCATION','CAMERA',...(api>=33?['POST_NOTIFICATIONS','NEARBY_WIFI_DEVICES']:[])])sh('pm grant com.estnavi.app android.permission.'+p);
 if(process.env.CI)sh('pm disable-user --user 0 com.google.android.gms');
 adb('emu','geo','fix','29.0253','40.9903');sh('am start -W -n com.estnavi.app/.MainActivity');{let ok=false;for(let i=0;i<4&&!ok;i++)try{await connect();await until("document.readyState==='complete'&&typeof EK!=='undefined'");ok=true}catch(e){console.log('açılış beklemesi:',e.message)}assert(ok,'sayfa açılmadı')} // yeni açılmış emülatörde ilk bağlantı boşa düşebiliyor
 
 assert.equal(await ev("qrLoad().then(()=>!!EK.zx)"),true,'QR okuyucu (ZXing) APK içinde açılmadı');
 // gerçek Wi-Fi Direct yolu: motor yokken çökmeden anlaşılır biçimde bitmeli (durdurarak kısa kes)
 const G=QR.replace('66660736','66660734').replace('action=8','action=73');await ev("ekOpen();ekGo("+JSON.stringify(G)+");0");await until("/Motorun ağına giriliyor/.test($('ekState').textContent)",25);await sleep(22000);console.log('motor yokken:',await ev("EK.st+' | '+$('ekState').textContent"));await ev("ekStop();0");await sleep(1500);console.log(await ev("N.dashLog()"));assert(!(await ev("N.dashLog()")).includes('Ab12Cd34'),'şifre kayıtta');
 {const k=await ev("N.dashLog()");for(const x of['arama','aramayı durdur','ağ adıyla katıl','kapandı'])assert(k.includes(x),'katılma sırasında yok: '+x);assert(k.indexOf('aramayı durdur')<k.indexOf('ağ adıyla katıl'),'arama durmadan katılıyor');assert(sh('run-as com.estnavi.app cat files/motor-kayit.txt 2>/dev/null || echo yok').length>0);await ev("N.copyLog();0")}
 const g=setInterval(()=>{try{adb('emu','geo','fix','29.0253','40.9903')}catch{}},1500);await until('!!S.pos',40);clearInterval(g);
 await ev("closePages();setDest([29.0290,41.0003],'Test');0");await until("!$('go').disabled",60);await ev("begin(true);0");await sleep(3000);
 for(const p of[10920,10921,10922])adb('forward','tcp:'+p,'tcp:'+p);
 const d=await dash({host:'127.0.0.1',ports:{ctrl:10922,media:10921,data:10920},rounds:2,sizes:[[544,512],[800,384]],n:150,pace:60,out:'shots/motor-%.h264',log:console.log,
  on:(i,k)=>{if(k===0&&i===75)sh('input keyevent SLEEP');if(k===1&&i===20){sh('input keyevent WAKEUP');sh('wm dismiss-keyguard')}}});
 await ev("ekGo("+JSON.stringify(QR+'&ip=10.0.2.2')+");0");
 const st=(async()=>{for(let i=0;i<60;i++){try{if(await ev("EK.st==='yayin'"))return true}catch{}await sleep(500)}return false})();
 try{await d.ready}catch(e){console.log(await ev("N.dashLog()"));throw e}
 assert(await st,'uygulama yayında demedi');for(const r of d.rounds){assert(r.frames===150&&r.fps>3,'yavaş: '+r.fps);assert(r.ilk<4000)}
 const svc=sh('dumpsys activity services com.estnavi.app');assert(/isForeground=true/.test(svc));
 for(const[k,w,h]of[[0,544,512],[1,800,384]]){const f='shots/motor-'+k+'.h264',err=execFileSync('sh',['-c',`ffmpeg -v error -y -f h264 -i ${f} -vf "select='eq(n,12)+eq(n,60)+eq(n,140)'" -vsync 0 shots/motor-${k}-%d.png 2>&1; ffprobe -v error -count_frames -show_entries stream=width,height,nb_read_frames,profile,has_b_frames -of csv=p=0 ${f}`],{encoding:'utf8'}).trim();console.log('çözüldü',err);assert.match(err,new RegExp('^[^\\n]*'+w+','+h+'[^\\n]*,150$'))}
 await until("true");await ev("ekStop();end();0");await sleep(1500);assert(!/isForeground=true/.test(sh('dumpsys activity services com.estnavi.app')),'servis kapanmadı');console.log(await ev("N.dashLog().split('\\n').slice(-45).join('\\n')"));
 const fatal=adb('logcat','-d').split('\n').filter(l=>/AndroidRuntime: Process: com\.estnavi|W EST /.test(l));console.log('kayıt:',fatal.slice(0,20).join('\n')||'temiz');assert(!fatal.some(l=>/Process: com\.estnavi/.test(l)));assert.deepEqual(errs,[]);console.log('EKRAN OK');process.exit()})().catch(e=>{console.error(e);try{console.log(adb('logcat','-d').split('\n').filter(l=>/estnavi|ESTDASH|EST |AndroidRuntime/.test(l)).slice(-60).join('\n'))}catch{}process.exit(1)});
