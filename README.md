# EST Navi

Motosiklet için web navigasyonu: araç arası geçişe göre süre ve rota, motosiklet hız sınırı uyarısı, sesli grup sohbeti.

- Kaynak `src/` içinde. `npm install && npm run build` hepsini tek dosyaya, `index.html`'e gömer.
- Test: `npm test` (Playwright ve Chromium gerekir).
- Yayın: Settings > Pages > Deploy from a branch > `main` / root.
- TomTom anahtarı uygulamanın ayarlarından girilir ve yalnızca o telefonda saklanır. Depoya yazma.

Süreler tahmindir. Yoldaki tabela ve trafik kuralları esastır.

Servisler: OpenFreeMap, OpenStreetMap, Valhalla, Photon, Nominatim, TomTom, PeerJS.

## Android uygulaması

`android/` aynı sayfayı APK içine koyar; GPS, Türkçe seslendirme, interkom yönlendirmesi ve ekran kapalıyken çalışma telefonun kendi sisteminden gelir. Derleme (Android SDK 34 ve Gradle 8.9+ gerekir): `npm run build && cd android && gradle assembleRelease`. İmza için `EST_KEYSTORE` ve `EST_PASS` ortam değişkenleri verilir; imza anahtarı depoya konmaz.

## Yeni özellikler (1.1)
- **Arkadaşlar haritada:** konum yalnızca gruptaki telefonlara doğrudan gider, sunucuda saklanmaz.
- **Kaza algılama ve SOS:** sert darbe ve ardından durma birlikte görülürse 30 saniye sayar; SMS yalnızca Android uygulamasında kendiliğinden gider.
- **Virajlı rota**, **internetsiz harita**, **tehlike bildirme**.

## Tehlike bildirimlerini herkese açma (Firebase)
Kurulana kadar bildirimleri yalnızca bildiren ve grubu görür.
1. console.firebase.google.com adresinde proje aç (ücretsiz Spark planı yeter).
2. Authentication > Sign-in method bölümünde Anonymous'u aç.
3. Firestore Database oluştur, Rules sekmesine `firestore.rules` içeriğini yapıştır ve yayınla.
4. Project settings bölümünde web uygulaması ekle; `projectId` ve `apiKey` değerlerini `src/hazard.js` başındaki `FB` içine yaz.

Test: `FIRESTORE_JAR=/yol/cloud-firestore-emulator.jar node test/hazard.js`

## 1.2
Sade sürüş ekranı ve ayarlar, mola noktası, rotayı gruba gönderme, yakıt menzili, yol boyunca hava uyarısı. "Otoyolsuz" ve "Virajlı" tek seçenekte birleşti.

## Ortak canlı trafik (isteğe bağlı)
`sunucu/worker.js` bir Cloudflare Worker'dır; TomTom anahtarı orada `TOMTOM_KEY` adlı gizli değişkende durur, uygulamada ve depoda bulunmaz. Worker adresi `src/traffic.js` içindeki `ORTAK` değerine sonunda `/r/` ile yazılır. Boşsa her kullanıcı kendi anahtarını girer. Test: `node test/worker.mjs`

## 1.3
3 boyutlu harita: binalar yükseklikleriyle görünür, 2D/3D düğmesiyle değişir.

## 1.4
Canlı trafik gerçek TomTom anahtarıyla denendi: vapurlu ve çok dolanan rotalar elenir, Virajlı süresi de canlı trafikle ölçülür. Deneme: `TTKEY=... node test/traffic-live.js`

## 1.5 (hazırlanıyor)
Yatış açısı ve viraj analizi, sert fren, sürüş puanı (`src/analiz.js`); tüketim, menzil, lastik basıncı ve bakım takvimi (`src/motorum.js`).
Yol uyarıları (`src/yol.js`): keskin viraj ve eğim (Valhalla yükseklik), hız kamerası, kasis, bozuk ve dar yol, aydınlatma (OpenStreetMap, Overpass); gece rota önerisi; sis ve yoğun yağmur uyarısı. Rota çizgisi bu servislere gönderilir, kişi bilgisi gönderilmez.
Rotalar (`src/rota.js`): tur, farklı yoldan gidiş dönüş, manzaralı yol, favoriler, GPX açma ve kaydetme, rakım grafiği, masraf, zorluk; virajlı yollar haritası.
Menü (`src/menu.js`): alt sekmeler ve menü araması. Yeni özellik eklerken `MN` listesine bir satır ekle, aramada çıksın.
Rapor (`src/rapor.js`): günlük, haftalık, aylık kilometre, rekorlar, aylık hedef, rozetler, gezilen şehirler, grup yarışması, yıl özeti resmi, hedefsiz sürüş kaydı. Şehir adı için sürüşte 8 km’de bir, 1 km’ye yuvarlanmış nokta Nominatim’e sorulur.

## 1.6: Köprü ve otoyol ücretleri
`src/ucret.js` rotadaki köprü, tünel ve otoyolları bulur, motosiklet (6. sınıf) tutarını kendisi yazar. Otoyol kilometresi Valhalla'nın yol verisinden gelir, tutar `ucret.json` içindeki [km, TL] noktaları arasında oranlanır; bu yüzden tahmindir. Elle yazılan tutar önceliklidir ve hatırlanır.

Tarife değişince yalnızca `ucret.json` güncellenir (`d`: yürürlük tarihi): uygulamalar dosyayı günde bir kez `emrezurna7.github.io/motor-nav/ucret.json` adresinden alır, yeni APK gerekmez. `node build.js` aynı dosyayı uygulamanın içine de koyar. Yeni tarife, ondan önce elle yazılmış tutarların yerine geçer. İlk tablo 1 Temmuz 2026 tarifesinden, otoyollar.net'teki açık sayfalardan derlendi; Avrasya Tüneli tutarı haberlerden alındı. 1 Ocak 2027 tablosu Karayolları'nın resmî PDF'lerinden (kgm.gov.tr, Otoyol ve Köprü Geçiş Ücretleri) aynı gişe çiftleriyle alındı: `o5` iki kesimin toplamıdır (Bursa Kuzey'e kadar + Bursa Batı'dan sonra), `o6` ve `kmy` köprü ücreti düşülmüş halidir. Avrasya Tüneli'nin 2027 tutarı 2 Ocak'ta açıklanmamıştı, Temmuz 2026 tutarı duruyor.

## 1.9.2: Motorun ağına katılma

QR iki yolu birden bildirince (`action=73`) uygulama 15 saniyede vazgeçiyor, adresten katılmayı hiç denemiyordu. Yeni sıra: ara, motoru adından veya adresinden bul, aramayı durdur, yarım kalan daveti temizle, adresten katıl, olmazsa ağ adıyla; 60 saniye yineler, sonra normal Wi-Fi. Son denemenin kaydı uygulama kapansa da durur, "Kaydı kopyala" ile alınır.

Arama: TomTom anahtarı olan telefonda TomTom araması da kullanılır (sokak, kapı numarası, işletme). Yazarken yalnızca Photon bulamazsa sorulur. Hiçbiri bulamazsa yazılan ilçenin haritası önerilir. Kısaltmalar (`sok.`, `cad.`, `mah.`) tanınır.

Grup: sürerken durup 2 dakika kıpırdamayan arkadaş, yeniden yola çıkışı ve 3 dakikadır haber alınamayan arkadaş söylenir (`src/friends.js`, `izGel`, `izBak`). Yanında ya da varış yerinde duran için susar.

Gruba katılınca yöneticinin rotası kendiliğinden başlar; gruptayken yeni rota gelirse 10 saniye geri sayar (`odaBasla`, `odaTeklif`, test: `node test/odabas.js`). Başka yere giden, 12 saatten eski rota ve yönetici hariç. Mikrofon izni olmayan gruba sessiz girer.

Harita: sürerken iki parmakla verilen yakınlık korunur, konum düğmesi otomatiğe döndürür (`S.uz`). Gece stilinde olmayan dükkân, AVM, hastane adları eklendi, rota çizgisi yazıların altına alındı (`adlar`). Test: `node test/harita.js`.

Rota ayrıntılarında "aynı yoldan dön" (`ayniDonus`). Gidiş ve dönüş üst üste binince konum yanlış yöne atlamaz (`donSinir`).

Yakındaki yerler: benzinlik, eczane, hastane gibi 13 tür ve bilinen markalar arama kutusundan da bulunur (`turBul`, yazım hatasına dayanıklı). Eski arama 20 km'lik kutudan en çok 30 kaydı önem sırasıyla aldığı için en yakındaki listeye girmeyebiliyordu; şimdi küçük kutudan başlar, sıra gerçek yol uzunluğuna göredir (Valhalla `sources_to_targets`). Test: `node test/yakin.js`.

Alt çubukta QR düğmesi (motor ekranı). Ana panel çizgisi dokununca değil, parmakla çekince açılır kapanır (`gripSet`).

## 1.9.1: Gerçek motorun QR'ı

450CL-C'nin gerçek ekranı: ters renkli, 49×49, en düşük hata düzeltme (L), model kodu 66660734, `action=73`. Karanlıkta parlayıp bulanıklaşınca hazır okuyucular QR'ı bulup içini yanlış okuyor. `src/qrzor.js` parlak kareyi bulur, ızgarayı sabit desenlere oturtur, bulanıklığı o desenlerden öğrenip geri alır. Kamera: arka kamera zorlanır, 2x yakınlaşır, parlaklığı kısar. Testteki `motor-*.jpg` görüntüleri yapaydır, bilgileri uydurmadır.

## 1.9: Ücretli yol farkı ve gezilecek yerler

- "Ücretli yoldan kaçın" açıkken ücretli yol en az 5 dakika ve yüzde 5 kısaysa rota ekranında fark ve geçiş ücreti yazar (`src/ucret.js`, `tollTip`). Seçim telefonda hatırlanır.
- Varış 60 km'den uzaksa çevresindeki gezilecek yerler ve nedeni gösterilir (`src/gez.js`). Metinler `src/gez.txt`, uygulamaya giren liste `src/gez.json` dosyasında. Konumlar OpenStreetMap Nominatim ile doğrulandı. Test: `node test/gez.js`.

- Sürüş (`src/surus.js`, test: `node test/surus.js`): gruba hazır mesaj (`hm` iletisi, yalnızca bilinen anahtarlar okunur), 20 km/sa üstünde Menü, Bitir ve harita görünümü kilidi (10 altında açılır, 1 saniye basılı tutunca 15 saniye açık), gün batımı uyarısı (telefonda hesaplanır), yakındaki servis, lastikçi ve motosiklet parkı (Nominatim), yol servisiyle denenmiş 23 hazır motor rotası.
- Yol boyu havada yan rüzgâr: hamlenin yola dik bileşeni 40 km/sa ve üstüyse tarafıyla söylenir (`src/ride.js`, `yanRuz`).
- "Otoyoldan kaçın": Valhalla'da `use_highways` 0,2 (0 değeri ana yollardan da kaçıp süreyi ikiye katlıyor), TomTom'da `avoid=motorways`. Az miktarda otoyol kalabilir.
- Ekler (`src/ek.js`, test: `node test/ek.js`): sürüş izi ve GPX (son 25 sürüş, yer yetmezse önce eski izler silinir), bağlantıyla rota (`#r=`, uygulamada `estnavi://rota?d=`; kendi konumun eklenmez), mola sırası, viraj miktarı, hava katmanı (ICON), pil tasarrufu.
- "Şehir içinden kaçın": il ve ilçe merkezinin 500 m yakınından geçmeyen yol aranır; süre %25 + 10 dakikadan fazla uzarsa önerilmez. TomTom'da `avoidAreas`, anahtarsızda Valhalla `exclude_polygons` (en çok 3 merkez).
- Kapalı yol: yalnızca TomTom anahtarı olan telefonda, `incidentDetails` kapanışları rotayla eşleştirilir; tarifli rotada `exclude_locations` ile etrafından dolaşılır, tur ve GPX'te yalnızca uyarılır.
- Güneş modu: gündüz siyah yazı ve koyu renkler, uygulamada sürerken ekran en parlak; gece kendiliğinden koyu tema.

## 1.8: Uygulama içi güncelleme
`surum.json` yeni sürümü duyurur, `indir/` herkese açık indirme sayfasıdır. APK (`Updater.java`) dosyayı indirir, SHA-256 özetini denetler, Android kurar; imza farklıysa Android reddeder. Yayınlama: sürümü `build.gradle` içinde artır, push et, Android testi geçince imzalı APK ile `node yayinla.js <apk> "yenilik"…` çalıştır ve yeniden push et. Testler: `test/surum.js`, `test/android-guncelle.js`.

## 1.7.2: Hava durumu
ICON (`icon_seamless`): Türkiye ve Avrupa'da ICON-EU, dışında ICON Global; Open-Meteo üzerinden. ICON görüş mesafesi vermediğinden görüş ve sis `best_match`ten tamamlanır (`wxBir`, `src/home.js`).

## 1.7: Arama
`src/ara.js`: 81 il ve ilçeler uygulamanın içindedir (`src/iller.json`), internetsiz ve yazım hatasıyla da bulunur ("canakakle" → Çanakkale). Adres, işletme ve yurt dışı Photon ile Nominatim'den gelir. İl ve ilçe adları [turkey-neighbourhoods](https://www.npmjs.com/package/turkey-neighbourhoods) (MIT), koordinatlar [GeoNames](https://www.geonames.org) (CC BY 4.0) ve OpenStreetMap (ODbL) verisidir. Test: `test/ara.js`.

## 1.7: Tur önerileri
`src/tur.js`: Rotalar sayfasında karışık, virajlı, deniz veya doğa manzaralı turlar. Deniz, göl ve ormanlar OpenFreeMap karolarından (z9) okunur, virajlı tur adayları yükseklik farkına göre sıralanır; denenen yollar gerçekten ölçülüp birbirine benzemeyen en iyi üçü önerilir.

## 1.7: Kalıcı gruplar, yönetici ve odanın rotası
`src/oda.js`: bir kez girilen grup telefonda kalır (`odalar`), uygulama açılınca mikrofon kapalı olarak geri bağlanır. Grubu kuran yöneticidir; odanın rotasını ve molalarını yalnızca o belirler. Sunucu olmadığından rota yöneticinin telefonundaki ECDSA anahtarıyla imzalanır, her telefon imzayı kendisi denetler. Yöneticilik imzalı bir kayıtla devredilir. Rota telefonlar arasında yayılır: yeni bağlanan, o anda bağlı olan herhangi birinden alır. Uygulama verisi silinirse yönetici anahtarı da gider, yeni grup kurmak gerekir. Test: `test/oda.js`.

## 1.6: Motor ekranı (CFMOTO MotoPlay)
Menü > Motor ekranı: motorun QR'ı okutulur, uygulama motorun ağına katılır ve navigasyonu motorun ekranına yollar. Yalnızca Android 10 ve üstü. 450CL-C (2024) hedeflendi; **gerçek motorun QR'ı fotoğraftan okundu, bağlantı henüz doğrulanmadı**, sahte ekranla (`test/gosterge.js`) sınandı.
- `DashQr` QR'ı okur, `DashWifi` ağa katılır, `DashLink` motorla konuşur, `DashPaint` resmi çizer, `DashVideo` H.264'e çevirir, `Dash` hepsini yönetir. Sayfa tarafı `src/ekran.js`.
- Emülatör testi: `node test/android-ekran.js` (ffmpeg gerekir).

## Lisans
AGPL-3.0-or-later (`LICENSE`). Motor ekranı kısmı OpenCfMoto'dan uyarlandı, ayrıntı `NOTICE` dosyasında.
