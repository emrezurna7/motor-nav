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
