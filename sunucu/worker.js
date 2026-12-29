// EST Navi trafik ara sunucusu (Cloudflare Worker). TomTom anahtarı burada, TOMTOM_KEY adlı gizli değişkende durur.
// Yalnızca uygulamanın kullandığı rota isteğini geçirir; konum kaydetmez.
const ORIGINS = ['https://emrezurna7.github.io'];
const PATH = /^\/r\/(-?\d{1,2}(\.\d{1,15})?,-?\d{1,3}(\.\d{1,15})?)(:-?\d{1,2}(\.\d{1,15})?,-?\d{1,3}(\.\d{1,15})?){1,6}\/json$/;
const PARAMS = { traffic: /^(true|false)$/, maxAlternatives: /^[12]$/, vehicleHeading: /^\d{1,3}$/ };
const FIXED = { travelMode: 'car', routeType: 'fastest', instructionsType: 'text', language: 'tr-TR', computeTravelTimeFor: 'all' };
const PER_MINUTE = 20, PER_HOUR = 150; // bir bağlantı için; bir rota en çok 5 istek
const hits = new Map(); // her Cloudflare merkezinde ayrı sayılır: kaba ama ücretsiz bir fren

function tooMany(ip, now) {
  if (hits.size > 5000) hits.clear();
  const list = (hits.get(ip) || []).filter(t => now - t < 36e5);
  if (list.length >= PER_HOUR || list.filter(t => now - t < 6e4).length >= PER_MINUTE) return true;
  list.push(now); hits.set(ip, list); return false;
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin'), ok = ORIGINS.includes(origin);
    const cors = ok ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } : {};
    const no = (status, text) => new Response(text, { status, headers: { ...cors, 'Cache-Control': 'no-store' } });
    const url = new URL(req.url);
    if (url.pathname === '/') return no(200, env.TOMTOM_KEY ? 'EST Navi trafik sunucusu hazir' : 'TOMTOM_KEY eksik');
    if (!ok) return no(403, 'izin yok');
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (!PATH.test(url.pathname) || !['GET', 'POST'].includes(req.method)) return no(404, 'yok');
    if (!env.TOMTOM_KEY) return no(503, 'anahtar eksik');
    if (tooMany(req.headers.get('CF-Connecting-IP') || '?', Date.now())) return no(429, 'cok istek');
    const q = new URLSearchParams({ ...FIXED, key: env.TOMTOM_KEY });
    for (const k in PARAMS) { const v = url.searchParams.get(k); if (v !== null) { if (!PARAMS[k].test(v)) return no(400, 'gecersiz'); q.set(k, v); } }
    for (const s of ['traffic', 'ferry', 'tollRoad']) q.append('sectionType', s);
    for (const a of new Set(url.searchParams.getAll('avoid'))) { if (!['tollRoads', 'ferries'].includes(a)) return no(400, 'gecersiz'); q.append('avoid', a); }
    const init = { method: req.method };
    if (req.method === 'POST') {
      const text = await req.text(); let pts;
      if (text.length > 60000) return no(413, 'buyuk');
      try { pts = JSON.parse(text).supportingPoints.map(p => ({ latitude: +p.latitude, longitude: +p.longitude })); } catch { return no(400, 'gecersiz'); }
      if (!pts.length || pts.length > 500 || pts.some(p => !(Math.abs(p.latitude) <= 90 && Math.abs(p.longitude) <= 180))) return no(400, 'gecersiz');
      init.headers = { 'Content-Type': 'application/json' }; init.body = JSON.stringify({ supportingPoints: pts });
    }
    let r; try { r = await fetch('https://api.tomtom.com/routing/1/calculateRoute/' + url.pathname.slice(3) + '?' + q, init); } catch { return no(502, 'ulasilamadi'); }
    if (!r.ok) return no(r.status === 401 || r.status === 403 || r.status === 429 ? 503 : r.status, 'TomTom ' + r.status); // hata metni anahtarı içerebilir, geçirme
    return new Response(r.body, { status: 200, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }
};
