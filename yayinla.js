// İmzalı APK'yı indirme sayfasına koyar ve uygulamalara yeni sürümü duyurur (surum.json).
// Kullanım: node yayinla.js <apk> "yenilik 1" "yenilik 2" …   Sonra commit ve push. Push'tan önce Android testleri geçmiş olmalı.
const fs=require('fs'),p=require('path'),{execFileSync}=require('child_process'),[apk,...yeni]=process.argv.slice(2),g=fs.readFileSync(p.join(__dirname,'android/app/build.gradle'),'utf8');
if(!apk||!yeni.length)throw new Error('APK ve en az bir yenilik yaz');
const kod=+/versionCode (\d+)/.exec(g)[1],ad=/versionName "([\d.]+)"/.exec(g)[1],bt=fs.readdirSync(process.env.ANDROID_HOME+'/build-tools').sort().pop(),T=x=>process.env.ANDROID_HOME+'/build-tools/'+bt+'/'+x;
if(!/certificate SHA-256 digest: af99ac22/.test(execFileSync(T('apksigner'),['verify','--print-certs',apk],{encoding:'utf8'})))throw new Error('İmza EST Navi imzası değil');
if(!execFileSync(T('aapt2'),['dump','badging',apk],{encoding:'utf8'}).includes(`package: name='com.estnavi.app' versionCode='${kod}' versionName='${ad}'`))throw new Error('APK sürümü build.gradle ile aynı değil');
const b=fs.readFileSync(apk);fs.writeFileSync(p.join(__dirname,'indir/EST-Navi.apk'),b);
fs.writeFileSync(p.join(__dirname,'surum.json'),JSON.stringify({kod,ad,sha:require('crypto').createHash('sha256').update(b).digest('hex'),mb:+(b.length/1e6).toFixed(1),yeni},null,1)+'\n');console.log('surum.json',kod,ad,b.length);
