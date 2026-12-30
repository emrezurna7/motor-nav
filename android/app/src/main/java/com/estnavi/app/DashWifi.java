// SPDX-License-Identifier: AGPL-3.0-only
// OpenCfMoto'daki BikeWifiP2p ve BikeWifi örnek alındı: Copyright (C) 2026 Alexandru ve OpenCfMoto katkıcıları.
// Wi-Fi Direct katılma sırası MOTO-HUB'dan uyarlandı (TBoxWifiDirectConnector): Copyright (C) 2026 Vincenzo Buonomano ve MOTO-HUB katkıcıları. Ayrıntı: NOTICE
package com.estnavi.app;

import android.annotation.SuppressLint;
import android.content.Context;
import android.net.*;
import android.net.wifi.*;
import android.net.wifi.p2p.*;
import android.os.Looper;
import java.io.IOException;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.Consumer;

/** Motorun kendi ağına katılır. Telefonun interneti hücreselden sürer: süreç bu ağa bağlanmaz, yalnızca soketler. */
@SuppressLint("MissingPermission") // izinler MainActivity'de istenir
final class DashWifi {
    static final class Fail extends Exception { Fail(String t) { super(t); } }
    private final Context c;
    private final Consumer<String> log, say;
    private WifiP2pManager p2p;
    private WifiP2pManager.Channel ch;
    private ConnectivityManager.NetworkCallback cb;
    private volatile Network net;
    private volatile WifiP2pInfo info;
    private volatile String iface;
    private volatile boolean stop, lost;
    Inet4Address me, bike;

    DashWifi(Context c, Consumer<String> log, Consumer<String> say) { this.c = c; this.log = log; this.say = say; }

    /** Bağlanana kadar bekler. */
    void join(DashQr q) throws Exception {
        boolean direct = q.ssid.startsWith("DIRECT-"), p = q.p2p() && !q.ap() || direct && (q.p2p() || !q.ap());
        if (p) try { p2p(q, 60000); return; } catch (Fail e) { if (stop || !q.ap() && q.pwd.length() < 8) throw e; log.accept(e.getMessage() + " Öbür yol deneniyor."); leaveP2p(); say.accept("Öbür yol deneniyor. Telefon sorarsa motorun adını seçip onayla."); }
        ap(q);
    }
    private interface Is { void yap(WifiP2pManager.ActionListener l); }
    /** Sistemden istek yapar ve yanıtını bekler: 0 tamam, öbürleri Android'in ret kodu, -1 yanıt yok. */
    private int iste(String n, long ms, Is is) throws InterruptedException {
        BlockingQueue<Integer> y = new LinkedBlockingQueue<>();
        try { is.yap(new WifiP2pManager.ActionListener() {
            @Override public void onSuccess() { y.add(0); }
            @Override public void onFailure(int r) { y.add(r == 0 ? 100 : r); } // Android'de 0 "iç hata" demek
        }); } catch (RuntimeException e) { log.accept(n + ": " + e); return -2; }
        Integer r = y.poll(ms, TimeUnit.MILLISECONDS); int k = r == null ? -1 : r;
        log.accept(n + ": " + (k == 0 ? "tamam" : k == -1 ? "yanıt yok" : "olmadı " + (k == 100 ? "iç hata" : k == 1 ? "desteklenmiyor" : k == 2 ? "meşgul" : "" + k)));
        return k;
    }
    /** CFMOTO uygulamasının sırası: ara, listede bul, aramayı durdur, yarım daveti temizle, adresten katıl; olmazsa ağ adıyla. */
    private void p2p(DashQr q, long ms) throws Exception {
        p2p = c.getSystemService(WifiP2pManager.class);
        ch = p2p == null ? null : p2p.initialize(c, Looper.getMainLooper(), null);
        if (ch == null) throw new Fail("Bu telefonda Wi-Fi Direct yok.");
        nap(iste("eski grubu bırak", 3000, l -> p2p.removeGroup(ch, l)) == 0 ? 1500 : 200);
        long end = System.currentTimeMillis() + ms; boolean gordu = false, kabul = false;
        for (int tur = 1; System.currentTimeMillis() < end; tur++) {
            say.accept(tur == 1 ? "Motor aranıyor…" : "Motor yeniden aranıyor… (" + tur + ". deneme)");
            boolean ara = iste("arama", 3000, l -> p2p.discoverPeers(ch, l)) == 0; WifiP2pDevice d = null;
            for (long t = System.currentTimeMillis() + 8000; ara && d == null && System.currentTimeMillis() < t; ) { if (stop) throw new Fail("Durduruldu."); d = bul(q); if (d == null) nap(500); }
            log.accept(d == null ? "motor listede yok" : "motor listede, durum=" + d.status); gordu |= d != null;
            iste("aramayı durdur", 3000, l -> p2p.stopPeerDiscovery(ch, l));
            if (tur > 1 || !ara || d != null && d.status == WifiP2pDevice.INVITED) { iste("yarım daveti temizle", 3000, l -> p2p.cancelConnect(ch, l)); nap(500); }
            List<WifiP2pConfig> yol = new ArrayList<>(); List<String> ad = new ArrayList<>();
            if (d != null) { yol.add(adres(d.deviceAddress)); ad.add("adresten katıl"); }
            if (q.ssid.startsWith("DIRECT-") && q.pwd.length() >= 8) try { yol.add(new WifiP2pConfig.Builder().setNetworkName(q.ssid).setPassphrase(q.pwd).enablePersistentMode(false).build()); ad.add("ağ adıyla katıl"); } catch (RuntimeException e) { log.accept("ağ adı uygun değil: " + e.getMessage()); }
            if (d == null && !q.mac.isEmpty()) { yol.add(adres(q.mac)); ad.add("QR adresinden katıl"); }
            if (yol.isEmpty()) throw new Fail("Motorun ağına girilemedi. Motorda QR ekranını yenileyip tekrar okut.");
            for (int i = 0; i < yol.size(); i++) {
                if (stop) throw new Fail("Durduruldu.");
                WifiP2pConfig k = yol.get(i); say.accept("Motorun ağına giriliyor… (" + ad.get(i) + ")");
                int y = iste(ad.get(i), 6000, l -> p2p.connect(ch, k, l));
                if (y != 0 && y != 2) { nap(1200); continue; } // meşgul: bekleyen katılma sonuçlanabilir
                kabul = true;
                if (grup(15000)) return;
                iste("sonuçsuz katılmayı bırak", 3000, l -> p2p.cancelConnect(ch, l)); nap(800);
            }
            nap(2500);
        }
        throw new Fail(!gordu && !kabul ? "Telefon motoru göremiyor. Motora yaklaş, MotoPlay QR ekranı açık kalsın, telefonun Wi-Fi'ını kapatıp aç." : "Motor görüldü ama ağına girilemedi. CFMOTO uygulamasını zorla durdur, telefonun Wi-Fi'ını kapatıp aç, tekrar dene.");
    }
    private static WifiP2pConfig adres(String mac) { WifiP2pConfig k = new WifiP2pConfig(); k.deviceAddress = mac.toLowerCase(Locale.ROOT); k.groupOwnerIntent = 0; k.wps.setup = WpsInfo.PBC; return k; } // ağın sahibi motor olmalı
    /** Grup kurulup iki adres de belli olana kadar bekler. Grup kurulduysa adres için ek süre tanır. */
    private boolean grup(long ms) throws Exception {
        boolean uzadi = false; info = null;
        for (long end = System.currentTimeMillis() + ms; System.currentTimeMillis() < end; nap(400)) {
            if (stop) throw new Fail("Durduruldu.");
            look(); WifiP2pInfo i = info;
            if (i == null || !i.groupFormed) continue;
            if (i.isGroupOwner) { log.accept("telefon ağın sahibi oldu, bırakılıyor"); iste("grubu bırak", 3000, l -> p2p.removeGroup(ch, l)); info = null; return false; }
            if (!uzadi) { uzadi = true; end = Math.max(end, System.currentTimeMillis() + 12000); log.accept("grup kuruldu, adres bekleniyor"); }
            if (!(i.groupOwnerAddress instanceof Inet4Address)) continue;
            bike = (Inet4Address) i.groupOwnerAddress; me = mine();
            if (me != null) { log.accept("Wi-Fi Direct: telefon " + me.getHostAddress() + ", motor " + bike.getHostAddress()); return true; }
        }
        log.accept(uzadi ? "grup kuruldu ama telefon adres alamadı" : "grup kurulmadı"); return false;
    }
    private void look() {
        p2p.requestConnectionInfo(ch, i -> info = i);
        p2p.requestGroupInfo(ch, g -> iface = g == null ? null : g.getInterface());
    }
    /** Motoru arama listesinde bul: ad ağ adının sonudur (DIRECT-go-CFMOTO-1234); adres QR'dakiyle aynı ya da son hanesi bir kaymış olabilir. */
    private WifiP2pDevice bul(DashQr q) throws InterruptedException {
        BlockingQueue<Collection<WifiP2pDevice>> y = new LinkedBlockingQueue<>();
        p2p.requestPeers(ch, l -> y.add(new ArrayList<>(l.getDeviceList())));
        Collection<WifiP2pDevice> l = y.poll(3, TimeUnit.SECONDS); if (l == null) return null;
        String ad = q.ssid.replaceFirst("^DIRECT-[A-Za-z0-9]{2}-", "");
        for (WifiP2pDevice d : l) if (ad.equalsIgnoreCase(d.deviceName) || near(q.mac, d.deviceAddress)) return d;
        return null;
    }
    static boolean near(String a, String b) {
        if (a == null || b == null || a.length() != 17 || b.length() != 17) return false;
        if (a.equalsIgnoreCase(b)) return true;
        try { return a.regionMatches(true, 0, b, 0, 15) && Math.abs(Integer.parseInt(a.substring(15), 16) - Integer.parseInt(b.substring(15), 16)) == 1; } catch (NumberFormatException e) { return false; }
    }
    private Inet4Address mine() throws SocketException {
        for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
            if (!n.isUp() || n.isLoopback()) continue;
            for (InetAddress a : Collections.list(n.getInetAddresses())) if (a instanceof Inet4Address && !a.equals(bike)
                && (n.getName().equals(iface) || Arrays.equals(Arrays.copyOf(a.getAddress(), 3), Arrays.copyOf(bike.getAddress(), 3)))) return (Inet4Address) a;
        }
        return null;
    }
    private void ap(DashQr q) throws Exception {
        if (q.pwd.length() < 8) throw new Fail("QR'da ağ şifresi yok.");
        ConnectivityManager cm = c.getSystemService(ConnectivityManager.class);
        boolean[] no = {false};
        cb = new ConnectivityManager.NetworkCallback() {
            @Override public void onAvailable(Network n) { net = n; }
            @Override public void onUnavailable() { no[0] = true; }
            @Override public void onLost(Network n) { lost = true; }
        };
        log.accept("ağa katılma isteği");
        cm.requestNetwork(new NetworkRequest.Builder().addTransportType(NetworkCapabilities.TRANSPORT_WIFI).removeCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
            .setNetworkSpecifier(new WifiNetworkSpecifier.Builder().setSsid(q.ssid).setWpa2Passphrase(q.pwd).build()).build(), cb, 60000);
        for (long end = System.currentTimeMillis() + 65000; System.currentTimeMillis() < end && !no[0] && !stop; nap(300)) {
            LinkProperties l = net == null ? null : cm.getLinkProperties(net);
            if (l == null) continue;
            for (LinkAddress a : l.getLinkAddresses()) if (a.getAddress() instanceof Inet4Address) {
                me = (Inet4Address) a.getAddress();
                for (RouteInfo r : l.getRoutes()) if (r.isDefaultRoute() && r.getGateway() instanceof Inet4Address && !r.getGateway().isAnyLocalAddress()) bike = (Inet4Address) r.getGateway();
                if (bike == null) { byte[] b = me.getAddress(); b[3] = 1; bike = (Inet4Address) InetAddress.getByAddress(b); }
                log.accept("Wi-Fi: telefon " + me.getHostAddress() + ", motor " + bike.getHostAddress()); return;
            }
        }
        throw new Fail("Motorun Wi-Fi'ına bağlanılamadı. Çıkan soruda motorun adını seçip onayla.");
    }
    Socket open() throws IOException {
        if (net != null) return net.getSocketFactory().createSocket();
        Socket s = new Socket(); s.bind(new InetSocketAddress(me, 0)); return s;
    }
    /** Ağ hâlâ duruyor mu? */
    boolean up() { if (cb != null) return !lost; if (ch == null) return true; look(); WifiP2pInfo i = info; return i != null && i.groupFormed; }
    void cancel() { stop = true; }
    private void leaveP2p() { if (ch == null) return; try { p2p.stopPeerDiscovery(ch, null); p2p.cancelConnect(ch, null); p2p.removeGroup(ch, null); } catch (RuntimeException ignored) {} ch = null; }
    void leave() { stop = true; leaveP2p(); if (cb != null) try { c.getSystemService(ConnectivityManager.class).unregisterNetworkCallback(cb); } catch (RuntimeException ignored) {} }
    static void nap(long ms) throws InterruptedException { Thread.sleep(ms); }
}
