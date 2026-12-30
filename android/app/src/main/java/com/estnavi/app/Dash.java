// SPDX-License-Identifier: AGPL-3.0-or-later
package com.estnavi.app;

import android.content.Context;
import android.net.nsd.*;
import android.net.wifi.WifiManager;
import android.os.*;
import java.net.*;
import java.text.SimpleDateFormat;
import java.util.*;
import java.util.concurrent.*;
import org.json.JSONObject;

/** Motor ekranı oturumu: ağa katıl, motoru dürt, yayınla, koparsa yeniden dene. */
final class Dash implements DashLink.Host {
    interface Listener { void state(String s, String text); }
    static final DashPaint paint = new DashPaint();
    private static final ArrayDeque<String> LOG = new ArrayDeque<>();
    private final Context c;
    private final DashQr qr;
    private final Listener out;
    private volatile boolean on = true, seen, shown;
    private volatile DashWifi wifi;
    private volatile DashLink link;
    private volatile DashVideo video;
    private final Thread main = new Thread(this::run, "dash");

    Dash(Context c, DashQr qr, Listener out) { this.c = c.getApplicationContext(); this.qr = qr; this.out = out; }
    void start() { main.start(); }
    void stop() { on = false; DashWifi w = wifi; if (w != null) w.cancel(); DashLink l = link; if (l != null) l.close(); main.interrupt(); }

    static String logs(Context c) { // uygulama kapatılıp açılsa da son denemenin kaydı durur
        synchronized (LOG) { if (!LOG.isEmpty()) return String.join("\n", LOG); }
        try { return new String(java.nio.file.Files.readAllBytes(kayit(c).toPath()), java.nio.charset.StandardCharsets.UTF_8); } catch (java.io.IOException e) { return "Henüz bağlantı denemesi yok."; }
    }
    private static java.io.File kayit(Context c) { return new java.io.File(c.getFilesDir(), "motor-kayit.txt"); }
    private void sakla() { String t; synchronized (LOG) { t = String.join("\n", LOG); } try { java.nio.file.Files.write(kayit(c).toPath(), t.getBytes(java.nio.charset.StandardCharsets.UTF_8)); } catch (java.io.IOException ignored) {} }
    @Override public void log(String t) {
        if (!qr.pwd.isEmpty()) t = t.replace(qr.pwd, "***");
        android.util.Log.i("ESTDASH", t);
        synchronized (LOG) { LOG.add(new SimpleDateFormat("HH:mm:ss.SSS", Locale.US).format(new Date()) + " " + t); while (LOG.size() > 1500) LOG.poll(); }
    }
    private void say(String s, String t) { if (on) { log("durum " + s + ": " + t); sakla(); out.state(s, t); } }

    private void run() {
        log("---- EST Navi, " + Build.MANUFACTURER + " " + Build.MODEL + ", Android " + Build.VERSION.RELEASE + ", model=" + qr.model + " action=" + qr.action + " ağ=" + qr.ssid.replaceAll("[0-9A-Fa-f]{4}$", "****"));
        WifiManager wm = c.getSystemService(WifiManager.class);
        WifiManager.MulticastLock mc = wm.createMulticastLock("estnavi:dash"); mc.setReferenceCounted(false); mc.acquire();
        WifiManager.WifiLock wl = wm.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "estnavi:dash"); wl.setReferenceCounted(false); wl.acquire();
        String end = null; long lost = 0;
        try {
            while (on) try {
                session(); // yalnızca kopunca döner
                throw new DashWifi.Fail("Motorla bağlantı koptu.");
            } catch (InterruptedException e) { break; }
            catch (Exception e) {
                String t = e instanceof DashWifi.Fail ? e.getMessage() : e instanceof BindException ? "CFMOTO uygulaması bağlantıyı tutuyor. Onu tamamen kapatıp tekrar dene." : "Bağlantı kurulamadı.";
                log("oturum bitti: " + e);
                if (seen) { lost = SystemClock.elapsedRealtime(); seen = false; }
                if (lost == 0 || SystemClock.elapsedRealtime() - lost > 300000) { end = t; break; } // mola: kontak kapanıp açılınca 5 dk içinde geri gelir
                say("ara", "Bağlantı koptu, yeniden deneniyor…");
                leave(); DashWifi.nap(4000);
            }
        } catch (InterruptedException ignored) {}
        finally { leave(); DashVideo v = video; video = null; if (v != null) v.close(); mc.release(); wl.release(); }
        boolean mine = on; on = false; log("kapandı"); sakla();
        if (mine) out.state("hata", end == null ? "Bağlantı kapandı." : end);
    }
    private void leave() { DashLink l = link; link = null; if (l != null) l.close(); DashWifi w = wifi; wifi = null; if (w != null) w.leave(); }

    private void session() throws Exception {
        say("wifi", "Motorun ağına bağlanılıyor…");
        InetAddress me, bike; DashWifi w = new DashWifi(c, this::log, t -> say("wifi", t));
        if (!qr.ip.isEmpty() && emulator()) { me = InetAddress.getByName("127.0.0.1"); bike = InetAddress.getByName(qr.ip); } // yalnızca emülatör testi
        else { wifi = w; w.join(qr); me = w.me; bike = w.bike; }
        DashLink l = link = new DashLink(this, me, bike); l.listen();
        say("ara", "Motor bulundu, ekran aranıyor…");
        for (int tries = 0; on; ) {
            if (l.conns() == 0 && System.currentTimeMillis() - l.lastClosed > 1000) {
                if (++tries > 6) throw new DashWifi.Fail(seen ? "Motorla bağlantı koptu." : "Motorun ağına girildi ama ekran yanıt vermedi. Motorda MotoPlay ekranını kapatıp aç, QR’ı yeniden okut.");
                shown = false; if (l.frames > 0) say("ara", "Bağlantı koptu, yeniden deneniyor…");
                boolean ok = poke(l, bike, tries);
                for (int i = 0; i < (ok ? 16 : 4) && on && l.conns() == 0; i++) DashWifi.nap(500);
                if (ok && l.conns() > 0 && !shown) say("ara", "Motor yanıt verdi, görüntü hazırlanıyor…");
                continue;
            }
            if (l.frames > 0 && System.currentTimeMillis() - l.lastFrame < 5000) tries = 0;
            if (l.lastFrame > 0 && l.conns() > 0 && System.currentTimeMillis() - l.lastFrame > 15000) { log("15 sn'dir kare istenmedi, bağlantı yenileniyor"); l.lastFrame = System.currentTimeMillis(); l.drop(); }
            if (wifi != null && !w.up()) { DashWifi.nap(1500); if (!w.up()) throw new DashWifi.Fail("Motorun Wi-Fi'ı kapandı."); }
            DashWifi.nap(500);
        }
        throw new InterruptedException();
    }
    /** Önce bilinen kapı, sonra ağ duyurusu, en son yakın kapılar. */
    private boolean poke(DashLink l, InetAddress bike, int tries) throws InterruptedException {
        for (int i = 0; i < 2; i++) { if (l.probe(bike, DashLink.WAKE, 3000)) return true; DashWifi.nap(700); }
        if (tries % 2 == 0) { InetSocketAddress a = mdns(); if (a != null && l.probe(a.getAddress(), a.getPort(), 3000)) return true; }
        else for (int p = 10915; p <= 10935 && on; p++) if (p != DashLink.WAKE && l.isOpen(bike, p) && l.probe(bike, p, 3000)) return true;
        return false;
    }
    @SuppressWarnings("deprecation")
    private InetSocketAddress mdns() throws InterruptedException {
        NsdManager n = c.getSystemService(NsdManager.class); BlockingQueue<InetSocketAddress> got = new LinkedBlockingQueue<>();
        NsdManager.DiscoveryListener d = new NsdManager.DiscoveryListener() {
            @Override public void onServiceFound(NsdServiceInfo s) {
                log("duyuru: " + s.getServiceType());
                try { n.resolveService(s, new NsdManager.ResolveListener() {
                    @Override public void onResolveFailed(NsdServiceInfo x, int e) { log("duyuru çözülemedi " + e); }
                    @Override public void onServiceResolved(NsdServiceInfo x) { if (x.getHost() instanceof Inet4Address) got.add(new InetSocketAddress(x.getHost(), x.getPort())); }
                }); } catch (RuntimeException ignored) {}
            }
            @Override public void onServiceLost(NsdServiceInfo s) {}
            @Override public void onDiscoveryStarted(String t) {}
            @Override public void onDiscoveryStopped(String t) {}
            @Override public void onStartDiscoveryFailed(String t, int e) { log("duyuru araması açılmadı " + e); }
            @Override public void onStopDiscoveryFailed(String t, int e) {}
        };
        try { n.discoverServices("_EasyConn._tcp.", NsdManager.PROTOCOL_DNS_SD, d); } catch (RuntimeException e) { return null; }
        try { return got.poll(8, TimeUnit.SECONDS); } finally { try { n.stopServiceDiscovery(d); } catch (RuntimeException ignored) {} }
    }
    static boolean emulator() { return Build.HARDWARE.contains("ranchu") || Build.HARDWARE.contains("goldfish"); }

    // ---- DashLink.Host
    @Override public Socket open() throws java.io.IOException { DashWifi w = wifi; return w == null ? new Socket() : w.open(); }
    @Override public JSONObject phone() throws Exception { return new JSONObject().put("phoneBrand", Build.BRAND).put("phoneModel", Build.MODEL).put("phoneOsVersion", "" + Build.VERSION.SDK_INT); }
    @Override public synchronized void size(int w, int h) {
        DashVideo v = video; if (!on || v != null && v.w == w && v.h == h) return;
        try { if (v != null) { video = null; v.close(); } video = new DashVideo(w, h, paint, this::log); }
        catch (Exception e) { log("kodlayıcı açılmadı: " + e); say("ara", "Telefon görüntüyü hazırlayamadı."); }
    }
    @Override public void videoStart() { DashVideo v = video; shown = false; if (v != null) v.restart(); }
    @Override public byte[] frame(long ms) throws InterruptedException { DashVideo v = video; if (v == null) { Thread.sleep(ms); return null; } return v.frame(ms); }
    @Override public void sent(int n) { if (!shown) { shown = seen = true; say("yayin", "Motorun ekranında"); } if (n == 1 || n == 30 || n % 900 == 0) log("gönderilen kare " + n); }
}
