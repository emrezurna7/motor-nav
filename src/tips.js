'use strict';
// Günün bilgisi: her gün sıradaki. Genel bilgidir; motorun kullanım kitabı önceliklidir.
const TIPS=`Sürüş|Baktığın yere gidersin|Virajda gözünü çukura ya da bariyere değil, çıkmak istediğin noktaya çevir. Motor bakışını izler.
Sürüş|Düşük hızda arka fren|U dönüşü ve park manevrasında ön freni sıkma. Hafif arka fren ve kavramayla dengede kalırsın.
Sürüş|Ters gidon|Yaklaşık 20 km/sa üstünde sağa yatmak için sağ elciği hafifçe ileri itersin. Ani kaçışta en hızlı yön değiştirme yolu budur.
Sürüş|Freni kademeli sık|Ön freni aniden değil, artan baskıyla sık. Yük öne geçtikçe ön lastik daha iyi tutunur.
Sürüş|En çok ön fren durdurur|Kuru asfaltta durma gücünün büyük bölümü ön frenden gelir. Boş bir alanda acil fren çalış.
Sürüş|Hızını virajdan önce ayarla|Yavaşlamayı düz yolda bitir, viraj içinde hafif ve sabit gaz ver. Viraj ortasında sert fren tutunmayı azaltır.
Sürüş|Kör noktadan çık|Aynasında sürücünün yüzünü göremiyorsan o da seni göremiyordur. Araçların yanında oyalanma.
Sürüş|Kavşakta göz teması yetmez|Sürücü sana baksa bile hızını yanlış tahmin edebilir. Tekerleklerine bak ve frene hazır ol.
Sürüş|En az iki saniye|Öndeki araçla aranda en az iki saniye bırak. Yağmurda bunu ikiye katla.
Sürüş|Araç arasında yavaş kal|Akan trafikten çok hızlı geçme. Şerit değiştiren ya da kapısı açılan araca tepki verecek süren olsun.
Sürüş|Tekerlek izini kullan|Şeridin ortasında yağ birikebilir. Kırmızı ışıklarda ve gişelerde tekerlek izlerinden git.
Sürüş|Boyalı çizgiler kaygandır|Yaya geçidi, şerit çizgisi ve rögar kapağı ıslakken buz gibi olabilir. Üstünde fren yapma, gaz açma.
Sürüş|Ray geçişi|Rayları olabildiğince dik açıyla geç. Paralel yaklaşırsan lastik raya girebilir.
Sürüş|Çakıl görürsen|Motoru dikleştir, ani fren yapma, gidonu gevşek tut. Hızını çakıla girmeden düşür.
Sürüş|Artçıyla sürüş|Fren mesafen uzar, motor daha ağır tepki verir. Artçına virajda seninle birlikte yatmasını söyle.
Sürüş|Kuru lastikle ilk kilometreler|Soğuk lastik daha az tutunur. İlk birkaç kilometrede sert yatma ve sert frenden kaçın.
Sürüş|Yeni lastik|Yeni lastiğin yüzeyi kaygan olabilir. İlk 150 kilometre kadar sakin sür.
Sürüş|Dörtlüleri unutma|Trafik aniden durduğunda fren lambanı birkaç kez yakıp arkandakini uyar ve aynanı izle.
Bakım|Lastik basıncı|Basıncı lastikler soğukken ölç. Doğru değer motorun kitabında ya da salıncak üstündeki etikettedir.
Bakım|Zincir yağı|Zinciri genelde 500 ile 1.000 km arasında, yağmurdan sonra ise hemen yağla. Kesin aralık için kitabına bak.
Bakım|Zinciri sıcakken yağla|Yağlamayı sürüşten sonra yap. Ilık zincire yağ daha iyi işler, yola çıkana kadar da oturur.
Bakım|Zincir gerginliği|Çok gergin zincir rulmanları yorar, çok gevşek zincir atabilir. Boşluğu kitaptaki değere göre ayarla.
Bakım|Diş derinliği|Lastiğin aşınma göstergesine gelmesini bekleme. Dişler azaldıkça su atma gücü düşer.
Bakım|Lastiğin yaşı|Yan yüzdeki dört haneli DOT kodu üretim haftası ve yılıdır. 2324, 2024 yılının 23. haftası demektir.
Bakım|Fren hidroliği|Hidrolik zamanla nem çeker ve ısınınca fren boşalabilir. Çoğu üretici iki yılda bir değişim önerir.
Bakım|Balata sesi|Frende metal sürtünme sesi balatanın bittiğini gösterebilir. Diski çizmeden kontrol ettir.
Bakım|Yağ seviyesi|Seviyeyi motor dik dururken kontrol et. Yan ayakta bakarsan yanlış görürsün.
Bakım|Akü kışın zayıflar|Motor haftalarca duracaksa akü koruyucu şarj cihazı bağla ya da aküyü çıkar.
Bakım|Uzun park|Depoyu doldurup yakıt dengeleyici eklemek, uzun beklemede pası ve yakıt bozulmasını azaltır.
Bakım|Kısa kontrol|Yola çıkmadan lastiklere, farlara, sinyallere, frene ve sızıntıya bak. Bir dakika sürer.
Bakım|Yüksek basınçlı su|Tazyikli suyu rulmana, zincire ve elektrik bağlantısına tutma. Gresi söküp su sokabilir.
Bakım|Kavrama boşluğu|Kolun ucunda küçük bir boşluk olmalı. Hiç boşluk yoksa kavrama kaçırıp erken aşınabilir.
Bakım|Gidon ağırlaştıysa|Gidon ortada takılıyor ya da tıklıyorsa boyun rulmanı aşınmış olabilir. Kontrol ettir.
Ekipman|Kaskın ömrü|Üreticilerin çoğu kaskı 5 ile 7 yılda bir değiştirmeyi önerir. Sert darbe almışsa hemen değiştir.
Ekipman|Kask sıkı olmalı|Kaskı salladığında yanakların da hareket etmeli. Dönüyorsa büyüktür.
Ekipman|ECE 22.06|Kaskın etiketinde bu kodu ara. Avrupa’nın güncel kask onayıdır ve eğik darbeleri de test eder.
Ekipman|Çift D halkası|Kayışın gevşemeden kalmasını sağlar. İki parmak sığacak kadar sıkman yeterli.
Ekipman|Eldiven neden önemli?|Düşerken içgüdüyle elini uzatırsın. Avuç korumalı eldiven en sık yaralanan yerlerden birini korur.
Ekipman|Koruma etiketleri|Mont ve pantolonda EN 17092 sınıfı A’dan AAA’ya yükselir. AAA en yüksek aşınma dayanımıdır.
Ekipman|Sırt koruması|Birçok mont yalnızca sünger pedle gelir. EN 1621-2 onaylı sırt korumasıyla değiştir.
Ekipman|Bot bileği kapatmalı|Spor ayakkabı kazada ayağından çıkabilir. Bileği saran, tabanı sert bot seç.
Ekipman|Görünür ol|Reflektörlü yelek ya da açık renk kask fark edilmeni kolaylaştırır.
Ekipman|Buğuya karşı|Pinlock iç vizör iki yüzey arasında hava bırakır ve buğulanmayı büyük ölçüde önler.
Ekipman|Kulağını koru|Yüksek hızda rüzgâr sesi işitmene zarar verebilir. Uzun yolda motorcu kulak tıkacı kullan.
Ekipman|İnterkom sesi|Sesi siren ve kornayı duyacak kadar kısık tut. Uzun konuşmayı molaya bırak.
Hava|İlk yağmur en kaygandır|Yağmurun ilk dakikalarında yağ ve toz yüzeye çıkar. Mümkünse biraz bekle ya da çok sakin sür.
Hava|Rüzgâr üşütür|5 derecede 80 km/sa hızla giderken rüzgâr yüzünden hissedilen sıcaklık sıfırın altına iner. Boynunu ve ellerini kapat.
Hava|Yan rüzgâr|Gidonu sıkma, dizlerinle depoyu kavra. Köprüde ve kamyon geçerken savrulmaya hazır ol.
Hava|Gizli buz|Köprü üstü ve gölge virajlar önce donar. 3 derecenin altında yolda buz olabileceğini varsay.
Hava|Sıcakta su iç|Susamayı bekleme. Hafif susuzluk bile dikkatini ve tepki süreni bozar.
Hava|Suda kızaklama|Su birikintisinde gidon hafiflerse fren yapma. Gazı yavaşça kes ve motoru düz tut.
Hava|Güneş alçaktayken|Güneş arkandaysa karşıdaki sürücü seni göremeyebilir. Önündeyse hızını düşür.
Uzun yol|İki saatte bir mola|Yorgunluk tepkiyi yavaşlatır. En geç iki saatte bir inip on dakika yürü.
Uzun yol|Yükü alçağa koy|Ağır eşyayı ortaya ve aşağıya yerleştir. Arka çantanın üst sınırını aşma.
Uzun yol|Yüke göre ayar|Artçı ya da bagajla lastik basıncı ve arka süspansiyon ayarı değişir. Değerler kitapta yazar.
Uzun yol|Yakıtı yarıda düşün|Bilmediğin yolda depo yarıya inince benzinlik ara. Ana ekrandaki Benzinlik düğmesi yakındakileri gösterir.
Grup|Fermuar düzeni|Düz yolda çapraz dizilin, virajda ve dar yolda tek sıraya geçin.
Grup|Kendi sürüşünü yap|Gruba yetişmek için sınırını zorlama. Gerideki sürücü hızı belirler, kavşakta beklenir.
Grup|Yola çıkmadan konuşun|Rota, mola ve yakıt noktalarını, bir de birinin kopması durumunda buluşma yerini belirleyin.
İlk yardım|Önce güvenlik, sonra 112|Kazada önce kendini ve yeri güvene al, 112’yi ara. Hayati tehlike yoksa yaralıyı kıpırdatma.
İlk yardım|Kaskı çıkarma|Yaralı nefes alıyorsa kaskı eğitimsiz çıkarma, boynu zarar görebilir. 112 görevlisinin yönlendirmesini izle.
İlk yardım|Acil durum bilgisi|Telefonunun kilit ekranına kan grubunu ve bir yakınının numarasını ekle.`.split('\n').map(l=>l.split('|'));
