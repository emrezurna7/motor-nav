# Motor Navigasyon

Motosiklet için web navigasyonu: araç arası geçişe göre süre ve rota, motosiklet hız sınırı uyarısı, sesli grup sohbeti.

- Kaynak `src/` içinde. `npm install && npm run build` hepsini tek dosyaya, `index.html`'e gömer.
- Test: `npm test` (Playwright ve Chromium gerekir).
- Yayın: Settings > Pages > Deploy from a branch > `main` / root.
- TomTom anahtarı uygulamanın ayarlarından girilir ve yalnızca o telefonda saklanır. Depoya yazma.

Süreler tahmindir. Yoldaki tabela ve trafik kuralları esastır.

Servisler: OpenFreeMap, OpenStreetMap, Valhalla, Photon, Nominatim, TomTom, PeerJS.
