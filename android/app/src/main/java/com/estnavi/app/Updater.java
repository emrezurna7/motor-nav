package com.estnavi.app;

import android.app.PendingIntent;
import android.content.*;
import android.content.pm.*;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;

/**
 * Uygulama içi güncelleme. APK yalnızca kendi sayfamızdan iner, özeti (SHA-256) tutmazsa atılır.
 * Kurulumu Android yapar: imzası bu uygulamanınkiyle aynı olmayan dosyayı kabul etmez.
 */
class Updater {
    static final int ASK = 31;
    private static final long MAX = 60_000_000;
    private static final String ACT = "com.estnavi.app.KURULUM";
    interface Out { void state(String s, String t); }

    private final MainActivity a;
    private final Out out;
    private boolean busy;
    private int code; private String sha;
    private BroadcastReceiver rec;
    Updater(MainActivity a, Out out) { this.a = a; this.out = out; }

    void start(int code, String sha) {
        if (busy) return;
        this.code = code; this.sha = sha;
        if (!sha.matches("[0-9a-f]{64}") || code <= mine()) { out.state("hata", "Bu sürüm zaten kurulu."); return; }
        if (!a.getPackageManager().canRequestPackageInstalls()) {
            out.state("izin", "");
            try { a.startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.getPackageName())), ASK); }
            catch (ActivityNotFoundException e) { out.state("hata", "Telefonun ayarlarından EST Navi için “Bilinmeyen uygulamaları yükle” iznini aç."); }
            return;
        }
        busy = true;
        new Thread(this::run, "guncelle").start();
    }
    void asked() { if (a.getPackageManager().canRequestPackageInstalls()) start(code, sha); else out.state("hata", "Güncellemek için “Bu kaynaktan izin ver” seçeneğini açman gerekiyor."); }
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Runnable late = () -> { if (busy) fail("Android’den yanıt gelmedi. Tekrar dene."); };
    void close() { ui.removeCallbacks(late); if (rec != null) { a.unregisterReceiver(rec); rec = null; } }

    private int mine() { try { return a.getPackageManager().getPackageInfo(a.getPackageName(), 0).versionCode; } catch (PackageManager.NameNotFoundException e) { return Integer.MAX_VALUE; } }
    private void say(String s, String t) { ui.post(() -> out.state(s, t)); }
    private void fail(String t) { busy = false; say("hata", t); }

    private void run() {
        File f = new File(a.getCacheDir(), "guncel.apk");
        try {
            if (!f.exists() || !sha.equals(sum(f))) { // yarım kalan kurulumda yeniden indirme
                f.delete(); say("iniyor", "0"); get(f);
                if (!sha.equals(sum(f))) { f.delete(); fail("Dosya eksik indi. Biraz sonra tekrar dene."); return; }
            }
        } catch (Exception e) { android.util.Log.w("EST", "guncelleme", e); f.delete(); fail("İndirilemedi. İnternetini kontrol edip tekrar dene."); return; }
        PackageInfo p = a.getPackageManager().getPackageArchiveInfo(f.getPath(), 0);
        if (p == null || !a.getPackageName().equals(p.packageName) || p.versionCode <= mine()) { f.delete(); fail("Bu sürüm zaten kurulu veya dosya bozuk."); return; }
        say("kuruluyor", "");
        try { install(f); } catch (Exception e) { android.util.Log.w("EST", "kurulum", e); fail("Kurulum başlatılamadı. Tekrar dene."); }
    }

    private void get(File f) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(MainActivity.HOME + "indir/EST-Navi.apk?v=" + code).openConnection();
        c.setConnectTimeout(15000); c.setReadTimeout(20000);
        try {
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
            long all = c.getContentLengthLong(), n = 0; int last = 0;
            try (InputStream i = c.getInputStream(); OutputStream o = new FileOutputStream(f)) {
                byte[] b = new byte[32768];
                for (int k; (k = i.read(b)) > 0; ) {
                    if ((n += k) > MAX) throw new IOException("buyuk");
                    o.write(b, 0, k);
                    int y = all > 0 ? (int) (n * 100 / all) : 0;
                    if (y >= last + 5) say("iniyor", "" + (last = y));
                }
            }
        } finally { c.disconnect(); }
    }
    private static String sum(File f) throws Exception {
        MessageDigest d = MessageDigest.getInstance("SHA-256");
        try (InputStream i = new FileInputStream(f)) { byte[] b = new byte[32768]; for (int k; (k = i.read(b)) > 0; ) d.update(b, 0, k); }
        StringBuilder s = new StringBuilder(); for (byte x : d.digest()) s.append(String.format("%02x", x)); return s.toString();
    }

    private void install(File f) throws IOException {
        PackageInstaller pi = a.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams q = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        q.setAppPackageName(a.getPackageName()); q.setSize(f.length());
        if (Build.VERSION.SDK_INT >= 31) q.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED); // kullanıcı "Güncelle"ye zaten bastı
        int id = pi.createSession(q);
        ui.post(() -> { listen(); ui.postDelayed(late, 120000); });
        try (PackageInstaller.Session s = pi.openSession(id)) {
            try (InputStream i = new FileInputStream(f); OutputStream o = s.openWrite("apk", 0, f.length())) {
                byte[] b = new byte[32768]; for (int k; (k = i.read(b)) > 0; ) o.write(b, 0, k);
                s.fsync(o);
            }
            int flag = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0); // sonucu Android yazar
            s.commit(PendingIntent.getBroadcast(a, id, new Intent(ACT).setPackage(a.getPackageName()), flag).getIntentSender());
        }
    }
    private void listen() {
        close();
        rec = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) {
            ui.removeCallbacks(late);
            int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                busy = false; out.state("onay", "");
                Intent ask = i.getParcelableExtra(Intent.EXTRA_INTENT);
                if (ask != null) try { a.startActivity(ask); } catch (RuntimeException e) { fail("Android’in kurulum ekranı açılamadı."); }
                return;
            }
            if (st == PackageInstaller.STATUS_SUCCESS) return;
            android.util.Log.w("EST", "kurulum " + st + " " + i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
            fail(st == PackageInstaller.STATUS_FAILURE_ABORTED ? "Güncellemeden vazgeçildi." : st == PackageInstaller.STATUS_FAILURE_STORAGE ? "Telefonda yer yok. Biraz yer aç, tekrar dene."
                : st == PackageInstaller.STATUS_FAILURE_CONFLICT ? "Bu dosyanın imzası farklı, güvenlik için kurulmadı." : "Android güncellemeyi kurmadı. Tekrar dene.");
        } };
        IntentFilter fl = new IntentFilter(ACT);
        if (Build.VERSION.SDK_INT >= 33) a.registerReceiver(rec, fl, Context.RECEIVER_NOT_EXPORTED); else a.registerReceiver(rec, fl);
    }
}
