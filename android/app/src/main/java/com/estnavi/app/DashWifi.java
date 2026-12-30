// SPDX-License-Identifier: AGPL-3.0-or-later
// OpenCfMoto'daki BikeWifiP2p ve BikeWifi örnek alındı: Copyright (C) 2026 Alexandru ve OpenCfMoto katkıcıları. Ayrıntı: NOTICE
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
import java.util.function.Consumer;

/** Motorun kendi ağına katılır. Telefonun interneti hücreselden sürer: süreç bu ağa bağlanmaz, yalnızca soketler. */
@SuppressLint("MissingPermission") // izinler MainActivity'de istenir
final class DashWifi {
    static final class Fail extends Exception { Fail(String t) { super(t); } }
    private final Context c;
    private final Consumer<String> log;
    private WifiP2pManager p2p;
    private WifiP2pManager.Channel ch;
    private ConnectivityManager.NetworkCallback cb;
    private volatile Network net;
    private volatile WifiP2pInfo info;
    private volatile String iface, peer; // peer: motorun arama listesindeki gerçek adresi
    private volatile boolean stop, asked, lost;
    private volatile int refused;
    Inet4Address me, bike;

    DashWifi(Context c, Consumer<String> log) { this.c = c; this.log = log; }

    /** Bağlanana kadar bekler. */
    void join(DashQr q) throws Exception {
        boolean direct = q.ssid.startsWith("DIRECT-"), p = q.p2p() && !q.ap() || direct && (q.p2p() || !q.ap());
        if (p) try { p2p(q, q.ap() ? 15000 : 40000); return; } catch (Fail e) { if (stop || !q.ap() && q.pwd.length() < 8) throw e; log.accept(e.getMessage() + " Öbür yol deneniyor."); leaveP2p(); }
        ap(q);
    }
    private final class Did implements WifiP2pManager.ActionListener {
        final String n; Did(String n) { this.n = n; }
        @Override public void onSuccess() { log.accept(n + ": tamam"); }
        @Override public void onFailure(int r) { log.accept(n + ": olmadı " + r); if (n.startsWith("katıl")) { asked = false; refused++; } }
    }
    private void p2p(DashQr q, long ms) throws Exception {
        p2p = c.getSystemService(WifiP2pManager.class);
        ch = p2p == null ? null : p2p.initialize(c, Looper.getMainLooper(), null);
        if (ch == null) throw new Fail("Bu telefonda Wi-Fi Direct yok.");
        p2p.removeGroup(ch, new Did("eski grup")); nap(400);
        p2p.discoverPeers(ch, new Did("arama"));
        long end = System.currentTimeMillis() + ms, again = 0;
        while (System.currentTimeMillis() < end) {
            if (stop) throw new Fail("Durduruldu.");
            if (!asked && System.currentTimeMillis() > again) {
                asked = true; again = System.currentTimeMillis() + 2500;
                WifiP2pConfig k = null;
                if (q.ssid.startsWith("DIRECT-") && q.pwd.length() >= 8 && refused < 3) try { k = new WifiP2pConfig.Builder().setNetworkName(q.ssid).setPassphrase(q.pwd).enablePersistentMode(false).build(); } catch (RuntimeException e) { log.accept("ad uygun değil: " + e.getMessage()); }
                String mac = peer != null ? peer : q.mac;
                if (k == null && !mac.isEmpty()) { // bazı telefonlar arama sürerken adresle katılmayı reddediyor
                    k = new WifiP2pConfig(); k.deviceAddress = mac; k.wps.setup = WpsInfo.PBC; p2p.stopPeerDiscovery(ch, null); nap(300);
                }
                if (k == null) throw new Fail("Motorun ağına girilemedi. Motorda QR ekranını yenileyip tekrar okut.");
                p2p.connect(ch, k, new Did(!mac.isEmpty() && mac.equals(k.deviceAddress) ? "katıl (adres)" : "katıl (ad)"));
            }
            if (asked && System.currentTimeMillis() > again + 17500) { p2p.cancelConnect(ch, null); asked = false; refused++; log.accept("yanıt yok, yeniden"); p2p.discoverPeers(ch, new Did("arama")); } // sessiz kalan istek
            look(); peers(q); nap(500);
            WifiP2pInfo i = info;
            if (i == null || !i.groupFormed) continue;
            if (i.isGroupOwner) throw new Fail("Telefon ağı kendisi kurdu. Telefonun Wi-Fi'ını kapatıp aç, tekrar dene.");
            if (!(i.groupOwnerAddress instanceof Inet4Address)) continue;
            bike = (Inet4Address) i.groupOwnerAddress; me = mine();
            if (me != null) { log.accept("Wi-Fi Direct: telefon " + me.getHostAddress() + ", motor " + bike.getHostAddress()); return; }
        }
        throw new Fail("Motorun ağı bulunamadı. Motora yaklaş, MotoPlay QR ekranı açık kalsın.");
    }
    private void look() {
        p2p.requestConnectionInfo(ch, i -> info = i);
        p2p.requestGroupInfo(ch, g -> iface = g == null ? null : g.getInterface());
    }
    /** Motoru arama listesinde bul: adres QR'dakiyle aynı ya da son hanesi bir kaymış olabilir, yoksa ada bakılır. */
    private void peers(DashQr q) {
        if (peer != null) return;
        p2p.requestPeers(ch, l -> {
            if (peer != null) return;
            String byName = null;
            for (WifiP2pDevice d : l.getDeviceList()) {
                if (near(q.mac, d.deviceAddress)) { found(d.deviceAddress, l, "adresten"); return; }
                if (d.deviceName != null && d.deviceName.length() > 3 && (d.deviceName.equalsIgnoreCase(q.ssid) || q.ssid.toLowerCase(Locale.ROOT).endsWith("-" + d.deviceName.toLowerCase(Locale.ROOT)))) byName = d.deviceAddress;
            }
            if (byName != null) found(byName, l, "adından");
        });
    }
    private void found(String a, WifiP2pDeviceList l, String how) { peer = a.toLowerCase(Locale.ROOT); log.accept("motor listede " + how + " bulundu (" + l.getDeviceList().size() + " cihaz)"); }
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
