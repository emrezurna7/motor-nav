package com.estnavi.app;

import android.Manifest;
import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.location.*;
import android.media.*;
import android.net.Uri;
import android.os.*;
import android.speech.tts.*;
import android.view.WindowManager;
import android.webkit.*;
import java.io.*;
import java.util.*;

public class MainActivity extends Activity implements LocationListener {
    // Sayfa APK'nın içinden okunur; adres web sürümüyle aynı olduğu için davet bağlantısı da doğru çıkar.
    static final String HOST = "emrezurna7.github.io", BASE = "/motor-nav/", HOME = "https://" + HOST + BASE;
    private static final int LOC = 1, MIC = 2, CAM = 5, NEAR = 6;
    private WebView web;
    private TextToSpeech tts;
    private boolean ttsOk, nav, talk, visible, locOn, wantLoc;
    private AudioManager audio;
    private AudioFocusRequest focus;
    private PermissionRequest micReq, camReq;
    private LocationManager lm;
    private long lastGps;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final AudioDeviceCallback devices = new AudioDeviceCallback() {
        @Override public void onAudioDevicesAdded(AudioDeviceInfo[] d) { if (talk) route(); }
        @Override public void onAudioDevicesRemoved(AudioDeviceInfo[] d) { if (talk) route(); }
    };

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        audio = getSystemService(AudioManager.class);
        lm = getSystemService(LocationManager.class);
        audio.registerAudioDeviceCallback(devices, ui);
        tts = new TextToSpeech(this, st -> ui.post(() -> initTts(st)));
        web = new WebView(this);
        web.setBackgroundColor(0xff14171a);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100);
        web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        web.addJavascriptInterface(new Bridge(), "EstNative");
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest r) { ui.post(() -> askMic(r)); }
            @Override public boolean onShowFileChooser(WebView v, android.webkit.ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picked != null) picked.onReceiveValue(null);
                picked = cb;
                try { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), PICK); }
                catch (ActivityNotFoundException e) { picked = null; return false; }
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return asset(r.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost()) && "https".equals(u.getScheme())) return false;
                if ("https".equals(u.getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException ignored) {}
                return true;
            }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                android.util.Log.w("EST", "sayfa sureci kapandi, crash=" + d.didCrash());
                setActive(false, false);
                long now = SystemClock.elapsedRealtime();
                crashes = now - lastCrash < 120000 ? crashes + 1 : 1; lastCrash = now;
                if (crashes < 3) recreate(); else failed(); // sonsuz açılma döngüsüne girme
                return true;
            }
        });
        String r = b == null ? link(getIntent()) : null;
        web.loadUrl(r == null ? HOME : HOME + "#r=" + r);
    }

    // estnavi://rota?d=... : arkadaştan gelen rota. İçerik sayfada denetlenir, burada yalnızca düz harfler geçer.
    private static String link(Intent i) {
        Uri u = i == null || !Intent.ACTION_VIEW.equals(i.getAction()) ? null : i.getData();
        if (u == null || !"estnavi".equals(u.getScheme()) || !u.isHierarchical()) return null;
        String d = u.getQueryParameter("d");
        return d != null && d.matches("[A-Za-z0-9_-]{4,6000}") ? d : null;
    }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); String d = link(i); if (d != null) js("link('" + d + "')"); }

    private static int crashes; private static long lastCrash;
    private void failed() {
        WebView w = web; web = null;
        android.widget.TextView t = new android.widget.TextView(this);
        t.setText("EST Navi açılamadı.\n\nPlay Store'dan “Android System WebView” ve “Chrome” uygulamalarını güncelle, sonra yeniden dene.\n\nYeniden denemek için dokun.");
        t.setTextColor(0xffffffff); t.setTextSize(20); t.setGravity(android.view.Gravity.CENTER); t.setPadding(64, 64, 64, 64); t.setBackgroundColor(0xff0b4da2);
        t.setOnClickListener(v -> { crashes = 0; recreate(); });
        setContentView(t); if (w != null) w.destroy();
    }

    private WebResourceResponse asset(Uri u) {
        if (!HOST.equals(u.getHost())) return null;
        String p = u.getPath() == null ? "" : u.getPath();
        String f = p.startsWith(BASE) ? p.substring(BASE.length()) : "?";
        if (f.isEmpty()) f = "index.html";
        if (f.equals("surum.json") || f.equals("ucret.json")) return null; // güncel hali internetten
        try {
            if (f.contains("/") || f.contains("?")) throw new FileNotFoundException();
            String m = f.endsWith(".js") ? "text/javascript" : f.endsWith(".html") ? "text/html" : f.endsWith(".png") ? "image/png" : "application/manifest+json";
            return new WebResourceResponse(m, f.endsWith(".png") ? null : "utf-8", getAssets().open(f));
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
        }
    }

    private void js(String code) { if (web != null) web.evaluateJavascript("window.__est&&__est." + code, null); }
    private boolean has(String p) { return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }

    // ---- izinler
    private void askMic(PermissionRequest r) {
        boolean ours = HOST.equals(r.getOrigin().getHost()) && r.getResources().length == 1;
        boolean cam = ours && PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r.getResources()[0]); // QR okutmak için
        if (!ours || !cam && !PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r.getResources()[0])) { r.deny(); return; }
        if (cam) {
            if (has(Manifest.permission.CAMERA)) { r.grant(r.getResources()); return; }
            if (camReq != null) camReq.deny();
            camReq = r; requestPermissions(new String[]{Manifest.permission.CAMERA}, CAM); return;
        }
        if (has(Manifest.permission.RECORD_AUDIO)) { r.grant(r.getResources()); return; }
        if (micReq != null) micReq.deny();
        micReq = r;
        List<String> p = new ArrayList<>(); p.add(Manifest.permission.RECORD_AUDIO);
        if (Build.VERSION.SDK_INT >= 31) p.add(Manifest.permission.BLUETOOTH_CONNECT);
        if (Build.VERSION.SDK_INT >= 33) p.add(Manifest.permission.POST_NOTIFICATIONS);
        requestPermissions(p.toArray(new String[0]), MIC);
    }

    // GPX aç ve kaydet: yeri telefonun kendi dosya ekranında kullanıcı seçer
    private static final int PICK = 21, SAVE = 22;
    private android.webkit.ValueCallback<Uri[]> picked;
    private byte[] savingBytes;
    @Override protected void onActivityResult(int code, int result, Intent d) {
        super.onActivityResult(code, result, d);
        if (code == Updater.ASK) { updater.asked(); return; }
        Uri u = result == RESULT_OK && d != null ? d.getData() : null;
        if (code == PICK && picked != null) { picked.onReceiveValue(u == null ? null : new Uri[]{u}); picked = null; }
        if (code == SAVE && savingBytes != null) {
            byte[] t = savingBytes; savingBytes = null;
            if (u == null) return;
            try (java.io.OutputStream o = getContentResolver().openOutputStream(u, "wt")) { o.write(t); js("msg('Dosya kaydedildi.')"); }
            catch (Exception e) { js("msg('Dosya kaydedilemedi.')"); }
        }
    }

    private void shareImage(String name, String b64) {
        try {
            byte[] b = android.util.Base64.decode(b64, android.util.Base64.DEFAULT);
            if (Build.VERSION.SDK_INT < 29) { // eski Android: yeri kullanıcı seçer
                savingBytes = b;
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/png").putExtra(Intent.EXTRA_TITLE, name), SAVE);
                return;
            }
            android.content.ContentValues v = new android.content.ContentValues();
            v.put("_display_name", name); v.put("mime_type", "image/png"); v.put("relative_path", "Pictures/EST Navi");
            Uri u = getContentResolver().insert(android.provider.MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
            try (java.io.OutputStream o = getContentResolver().openOutputStream(u)) { o.write(b); }
            startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), "Resmi paylaş"));
        } catch (Exception e) { savingBytes = null; js("msg('Resim paylaşılamadı.')"); }
    }

    @Override public void onRequestPermissionsResult(int code, String[] p, int[] g) {
        if (code == MIC && micReq != null) {
            if (has(Manifest.permission.RECORD_AUDIO)) micReq.grant(micReq.getResources()); else micReq.deny();
            micReq = null;
        }
        if (code == CAM && camReq != null) { if (has(Manifest.permission.CAMERA)) camReq.grant(camReq.getResources()); else camReq.deny(); camReq = null; }
        if (code == NEAR) { if (has(nearPerm())) dashGo(); else dashState("hata", Build.VERSION.SDK_INT >= 33 ? "Motoru bulmak için “Yakındaki cihazlar” iznini ver." : "Motoru bulmak için konum iznini ver."); }
        if (code == LOC) { if (canLocate()) startLoc(); else js("err(1)"); }
    }

    private final Updater updater = new Updater(this, (s, t) -> js("surum('" + s + "'," + org.json.JSONObject.quote(t) + ")"));
    // ---- motorun ekranı
    private Dash dash;
    private String dashRaw;
    private static String nearPerm() { return Build.VERSION.SDK_INT >= 33 ? "android.permission.NEARBY_WIFI_DEVICES" : Manifest.permission.ACCESS_FINE_LOCATION; }
    private void dashState(String s, String t) { js("ekran('" + s + "'," + org.json.JSONObject.quote(t) + ")"); if (s.equals("hata")) { dash = null; syncService(); } }
    private void dashGo() {
        dashStop();
        DashQr q = DashQr.parse(dashRaw);
        if (Build.VERSION.SDK_INT < 29) { dashState("hata", "Motor ekranı için Android 10 veya üstü gerekiyor."); return; }
        if (q == null) { dashState("hata", "Bu QR bağlantı QR’ı değil. Motorda MotoPlay sayfasındaki QR’ı okut."); return; }
        if (!has(nearPerm())) { requestPermissions(new String[]{nearPerm()}, NEAR); return; }
        if (!getSystemService(android.net.wifi.WifiManager.class).isWifiEnabled()) {
            dashState("hata", "Telefonun Wi-Fi’ı kapalı. Aç, sonra tekrar dene.");
            try { startActivity(new Intent(android.provider.Settings.Panel.ACTION_WIFI)); } catch (ActivityNotFoundException ignored) {}
            return;
        }
        if (Build.VERSION.SDK_INT < 33 && !lm.isLocationEnabled()) { dashState("hata", "Telefonun konumu kapalı. Aç, sonra tekrar dene."); return; }
        Dash[] d = new Dash[1];
        d[0] = dash = new Dash(this, q, (s, t) -> ui.post(() -> { if (dash == d[0]) dashState(s, t); }));
        syncService(); dash.start();
    }
    private void dashStop() { if (dash != null) { dash.stop(); dash = null; } }

    // ---- konum
    private boolean canLocate() { return has(Manifest.permission.ACCESS_FINE_LOCATION) || has(Manifest.permission.ACCESS_COARSE_LOCATION); }

    @SuppressWarnings("MissingPermission")
    private void startLoc() {
        if (locOn || !canLocate()) return;
        boolean any = false;
        List<String> all = lm.getAllProviders();
        for (String p : new String[]{LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER}) {
            if (!all.contains(p)) continue;
            try {
                Location l = lm.getLastKnownLocation(p);
                if (l != null && System.currentTimeMillis() - l.getTime() < 60000) onLocationChanged(l);
                lm.requestLocationUpdates(p, 1000, 0, this, Looper.getMainLooper());
                any |= lm.isProviderEnabled(p);
                locOn = true;
            } catch (SecurityException ignored) {}
        }
        if (!any) js("msg('Telefonun konumu kapalı. Ayarlardan aç.')");
    }

    private void stopLoc() { lm.removeUpdates(this); locOn = false; }

    @Override public void onLocationChanged(Location l) {
        boolean gps = LocationManager.GPS_PROVIDER.equals(l.getProvider());
        if (gps) lastGps = SystemClock.elapsedRealtime();
        else if (lastGps > 0 && SystemClock.elapsedRealtime() - lastGps < 10000) return; // GPS varken baz istasyonu konumunu kullanma
        else if (nav && l.getAccuracy() > 60) return;
        js(String.format(Locale.US, "fix(%f,%f,%f,%s,%f)", l.getLatitude(), l.getLongitude(), l.getSpeed(),
            l.hasBearing() ? String.format(Locale.US, "%f", l.getBearing()) : "null", l.getAccuracy()));
    }
    @Override public void onProviderEnabled(String p) {}
    @Override public void onProviderDisabled(String p) { if (LocationManager.GPS_PROVIDER.equals(p)) js("msg('Telefonun konumu kapalı. Ayarlardan aç.')"); }
    @Override public void onStatusChanged(String p, int s, Bundle b) {}

    // ---- ses
    private void initTts(int st) {
        if (st != TextToSpeech.SUCCESS || tts == null) return;
        int r = tts.setLanguage(new Locale("tr", "TR"));
        ttsOk = r >= TextToSpeech.LANG_AVAILABLE;
        if (!ttsOk) return;
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { ui.post(() -> js("tts(true)")); }
            @Override public void onDone(String id) { ui.post(() -> spoken(id)); }
            @Override public void onError(String id) { ui.post(() -> spoken(id)); }
            @Override public void onStop(String id, boolean x) { ui.post(() -> spoken(id)); }
        });
    }
    private int uid;
    private void spoken(String id) { if (!id.equals("u" + uid)) return; js("tts(false)"); if (focus != null) { audio.abandonAudioFocusRequest(focus); focus = null; } }

    private void speak(String t) {
        if (!ttsOk) { js("msg('Türkçe ses paketi yok. Ayarlar > Metin okuma bölümünden indir.')"); return; }
        AudioAttributes a = new AudioAttributes.Builder().setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .setUsage(talk ? AudioAttributes.USAGE_VOICE_COMMUNICATION : AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE).build();
        tts.setAudioAttributes(a);
        if (!talk && focus == null) { // müziği kıs
            focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(a).build();
            audio.requestAudioFocus(focus);
        }
        String id = "u" + (++uid);
        if (tts.speak(t, TextToSpeech.QUEUE_FLUSH, null, id) != TextToSpeech.SUCCESS) spoken(id);
    }

    /** Konuşurken sesi interkoma ver; yoksa kulaklığa, o da yoksa hoparlöre. */
    @SuppressWarnings("deprecation")
    private void route() {
        audio.setMode(AudioManager.MODE_IN_COMMUNICATION);
        if (Build.VERSION.SDK_INT >= 31) {
            int[] want = {AudioDeviceInfo.TYPE_BLE_HEADSET, AudioDeviceInfo.TYPE_BLUETOOTH_SCO, AudioDeviceInfo.TYPE_WIRED_HEADSET, AudioDeviceInfo.TYPE_USB_HEADSET, AudioDeviceInfo.TYPE_WIRED_HEADPHONES, AudioDeviceInfo.TYPE_BUILTIN_SPEAKER};
            for (int w : want) for (AudioDeviceInfo d : audio.getAvailableCommunicationDevices())
                if (d.getType() == w) { AudioDeviceInfo c = audio.getCommunicationDevice(); if (c == null || c.getId() != d.getId()) audio.setCommunicationDevice(d); return; }
        } else {
            boolean bt = false, wired = false;
            for (AudioDeviceInfo d : audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
                bt |= d.getType() == AudioDeviceInfo.TYPE_BLUETOOTH_SCO;
                wired |= d.getType() == AudioDeviceInfo.TYPE_WIRED_HEADSET || d.getType() == AudioDeviceInfo.TYPE_WIRED_HEADPHONES;
            }
            if (bt) { audio.startBluetoothSco(); audio.setBluetoothScoOn(true); }
            audio.setSpeakerphoneOn(!bt && !wired);
        }
    }
    @SuppressWarnings("deprecation")
    private void unroute() {
        if (Build.VERSION.SDK_INT >= 31) audio.clearCommunicationDevice();
        else { audio.setBluetoothScoOn(false); audio.stopBluetoothSco(); audio.setSpeakerphoneOn(false); }
        audio.setMode(AudioManager.MODE_NORMAL);
    }

    // ---- arka plan
    private void setActive(boolean n, boolean t) {
        boolean was = talk; nav = n; talk = t;
        if (n) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (t && !was) route(); else if (!t && was) unroute();
        syncService(); feel(n);
        if (!nav && !visible) stopLoc();
    }

    // ---- kaza ve SOS
    private boolean feeling;
    private long lastHit;
    private final android.hardware.SensorEventListener shock = new android.hardware.SensorEventListener() {
        @Override public void onSensorChanged(android.hardware.SensorEvent e) {
            double g = Math.sqrt(e.values[0] * e.values[0] + e.values[1] * e.values[1] + e.values[2] * e.values[2]) / 9.81;
            if (g < Math.min(4, e.sensor.getMaximumRange() / 9.81 * .9) || SystemClock.elapsedRealtime() - lastHit < 500) return;
            lastHit = SystemClock.elapsedRealtime();
            js(String.format(Locale.US, "hit(%f)", g));
        }
        @Override public void onAccuracyChanged(android.hardware.Sensor s, int a) {}
    };
    // Yatış: telefonun duruşu ivmeden (yavaş ortalama), dönüş hızı jiroskoptan
    private final double[] up = new double[3];
    private boolean upOk;
    private double yaw;
    private int yawN;
    private long yawT;
    private final android.hardware.SensorEventListener turn = new android.hardware.SensorEventListener() {
        @Override public void onSensorChanged(android.hardware.SensorEvent e) {
            if (e.sensor.getType() == android.hardware.Sensor.TYPE_ACCELEROMETER) {
                double k = upOk ? .01 : 1; // saniyede 50 ölçümde yaklaşık 2 sn
                for (int i = 0; i < 3; i++) up[i] += (e.values[i] - up[i]) * k;
                upOk = true;
                return;
            }
            double n = Math.sqrt(up[0] * up[0] + up[1] * up[1] + up[2] * up[2]);
            if (!upOk || n < 3) return;
            yaw += (e.values[0] * up[0] + e.values[1] * up[1] + e.values[2] * up[2]) / n;
            yawN++;
            long t = SystemClock.elapsedRealtime();
            if (t - yawT < 200) return;
            js(String.format(Locale.US, "imu(%.4f)", yaw / yawN));
            yawT = t; yaw = 0; yawN = 0;
        }
        @Override public void onAccuracyChanged(android.hardware.Sensor s, int a) {}
    };
    private void feel(boolean on) {
        if (on == feeling) return;
        android.hardware.SensorManager sm = getSystemService(android.hardware.SensorManager.class);
        android.hardware.Sensor s = sm.getDefaultSensor(android.hardware.Sensor.TYPE_ACCELEROMETER);
        if (s == null) return;
        if (on) sm.registerListener(shock, s, android.hardware.SensorManager.SENSOR_DELAY_GAME, ui); else sm.unregisterListener(shock);
        android.hardware.Sensor g = sm.getDefaultSensor(android.hardware.Sensor.TYPE_GYROSCOPE);
        if (!on) sm.unregisterListener(turn);
        else if (g != null) {
            upOk = false; yaw = 0; yawN = 0;
            sm.registerListener(turn, s, android.hardware.SensorManager.SENSOR_DELAY_GAME, ui);
            sm.registerListener(turn, g, android.hardware.SensorManager.SENSOR_DELAY_GAME, ui);
        }
        feeling = on;
    }
    private int sosLeft; private String sosPhone = "", sosText = ""; private ToneGenerator tone;
    private final Runnable sosStep = new Runnable() {
        @Override public void run() {
            js("sosTick(" + sosLeft + ")");
            if (sosLeft-- <= 0) { quiet(); SosReceiver.disarm(MainActivity.this); if (!sosPhone.isEmpty()) sms(sosPhone, sosText); return; }
            try { if (tone == null) tone = new ToneGenerator(AudioManager.STREAM_ALARM, 100); tone.startTone(ToneGenerator.TONE_CDMA_EMERGENCY_RINGBACK, 500); } catch (RuntimeException ignored) {}
            getSystemService(Vibrator.class).vibrate(VibrationEffect.createOneShot(400, 255));
            ui.postDelayed(this, 1000);
        }
    };
    @SuppressWarnings("deprecation")
    private void sosStart(int sec, String phone, String text) {
        ui.removeCallbacks(sosStep); sosLeft = sec; sosPhone = phone; sosText = text;
        SosReceiver.arm(this, sec, phone, text);
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true); }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        android.app.NotificationManager nm = getSystemService(android.app.NotificationManager.class);
        nm.createNotificationChannel(new android.app.NotificationChannel("sos", "Acil durum", android.app.NotificationManager.IMPORTANCE_HIGH));
        android.app.PendingIntent open = android.app.PendingIntent.getActivity(this, 1, new Intent(this, MainActivity.class), android.app.PendingIntent.FLAG_IMMUTABLE);
        nm.notify(2, new android.app.Notification.Builder(this, "sos").setSmallIcon(R.drawable.notif).setContentTitle("İyi misin?")
            .setContentText("İptal etmek için dokun.").setCategory(android.app.Notification.CATEGORY_ALARM).setContentIntent(open).setFullScreenIntent(open, true).setOngoing(true).build());
        ui.post(sosStep);
    }
    private void quiet() {
        if (tone != null) { tone.release(); tone = null; }
        getSystemService(android.app.NotificationManager.class).cancel(2);
    }
    private void sosCancel() {
        ui.removeCallbacks(sosStep); quiet(); sosPhone = ""; SosReceiver.disarm(this);
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(false); setTurnScreenOn(false); }
        if (!nav) getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }
    @SuppressWarnings("deprecation")
    private void sms(String to, String text) {
        if (!has(Manifest.permission.SEND_SMS)) { js("sosSent('perm')"); return; }
        try {
            String act = "com.estnavi.app.SENT";
            BroadcastReceiver r = new BroadcastReceiver() {
                @Override public void onReceive(Context c, Intent i) { js(getResultCode() == RESULT_OK ? "sosSent('ok')" : "sosSent('fail')"); try { unregisterReceiver(this); } catch (RuntimeException ignored) {} }
            };
            if (Build.VERSION.SDK_INT >= 33) registerReceiver(r, new IntentFilter(act), Context.RECEIVER_NOT_EXPORTED); else registerReceiver(r, new IntentFilter(act));
            SosReceiver.send(this, to, text, android.app.PendingIntent.getBroadcast(this, 3, new Intent(act).setPackage(getPackageName()), android.app.PendingIntent.FLAG_IMMUTABLE | android.app.PendingIntent.FLAG_UPDATE_CURRENT));
        } catch (RuntimeException e) { android.util.Log.w("EST", "sms", e); js("sosSent('fail')"); }
    }

    private void syncService() {
        boolean n = nav && canLocate(), t = talk && has(Manifest.permission.RECORD_AUDIO), d = dash != null;
        if (!n && !t && !d) { stopService(new Intent(this, RideService.class)); return; }
        // Android arka plandayken mikrofon/konum türünü değiştirmeye izin vermez; onStart'ta eşitlenir.
        if (!visible) return;
        if (RideService.running != null) { RideService.running.apply(n, t, d); return; }
        try { startForegroundService(new Intent(this, RideService.class).putExtra("nav", n).putExtra("talk", t).putExtra("dash", d)); }
        catch (RuntimeException e) { android.util.Log.w("EST", "servis", e); }
    }

    @Override protected void onStart() { super.onStart(); visible = true; if (nav || talk || dash != null) syncService(); if (wantLoc) startLoc(); }
    @Override protected void onStop() { visible = false; if (!nav) stopLoc(); super.onStop(); }
    @SuppressWarnings("deprecation") @Override public void onBackPressed() {
        if (web == null) { moveTaskToBack(true); return; }
        web.evaluateJavascript("!!(window.__est&&__est.back&&__est.back())", v -> { if (!"true".equals(v)) moveTaskToBack(true); });
    }
    @Override protected void onDestroy() {
        updater.close(); dashStop(); stopLoc(); feel(false); ui.removeCallbacks(sosStep); quiet(); if (talk) unroute(); audio.unregisterAudioDeviceCallback(devices);
        stopService(new Intent(this, RideService.class));
        tts.shutdown(); tts = null; WebView w = web; web = null; if (w != null) w.destroy(); super.onDestroy();
    }

    /** Yalnızca APK içindeki sayfa yüklendiği için bu köprüye başka site erişemez. */
    private class Bridge {
        @JavascriptInterface public void speak(String t) { ui.post(() -> MainActivity.this.speak(t)); }
        @JavascriptInterface public void stopSpeak() { ui.post(() -> { if (tts != null) tts.stop(); spoken("u" + uid); }); }
        @JavascriptInterface public void setActive(boolean n, boolean t) { ui.post(() -> MainActivity.this.setActive(n, t)); }
        @JavascriptInterface public void startLocation() { ui.post(() -> {
            wantLoc = true;
            if (canLocate()) { startLoc(); return; }
            List<String> p = new ArrayList<>(Arrays.asList(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION));
            if (Build.VERSION.SDK_INT >= 33) p.add(Manifest.permission.POST_NOTIFICATIONS);
            requestPermissions(p.toArray(new String[0]), LOC);
        }); }
        @JavascriptInterface public void sos(int sec, String phone, String text) { ui.post(() -> sosStart(sec, phone, text)); }
        @JavascriptInterface public void sosCancel() { ui.post(() -> MainActivity.this.sosCancel()); }
        @JavascriptInterface public void dash(String qr) { ui.post(() -> { dashRaw = qr; dashGo(); }); }
        @JavascriptInterface public void dashStop() { ui.post(() -> { MainActivity.this.dashStop(); syncService(); }); }
        @JavascriptInterface public void dashDraw(String kind, String a, int x, int y) {
            try { if (kind.equals("durum")) Dash.paint.state(a); else if (kind.equals("rota")) Dash.paint.route(a); else if (kind.equals("karo")) Dash.paint.tile(x, y, a); else Dash.paint.margin = Math.max(0, Math.min(25, x)); }
            catch (org.json.JSONException e) { android.util.Log.w("EST", "ekran verisi", e); }
        }
        @JavascriptInterface public void update(int code, String sha) { ui.post(() -> updater.start(code, sha)); }
        @JavascriptInterface public void copyLog() { ui.post(() -> getSystemService(android.content.ClipboardManager.class).setPrimaryClip(android.content.ClipData.newPlainText("EST Navi", Dash.logs(MainActivity.this)))); }
        @JavascriptInterface public String dashLog() { return Dash.logs(MainActivity.this); }
        @JavascriptInterface public void shareLog() { ui.post(() -> startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, Dash.logs(MainActivity.this)), "Kaydı gönder"))); }
        @JavascriptInterface public void level(double v) { ui.post(() -> { android.view.WindowManager.LayoutParams p = getWindow().getAttributes(); float b = v < 0 ? -1f : (float) Math.max(.05, Math.min(1, v)); if (p.screenBrightness != b) { p.screenBrightness = b; getWindow().setAttributes(p); } }); }
        @JavascriptInterface public void askSms() { ui.post(() -> { if (!has(Manifest.permission.SEND_SMS)) requestPermissions(new String[]{Manifest.permission.SEND_SMS}, 3); }); }
        @JavascriptInterface public void dial(String n) { ui.post(() -> { try { startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + n))); } catch (ActivityNotFoundException ignored) {} }); }
        @JavascriptInterface public void remind(String id, double at, String title, String text) { ui.post(() -> RemindReceiver.set(MainActivity.this, id, (long) at, title, text)); }
        @JavascriptInterface public void saveFile(String name, String text) { ui.post(() -> {
            savingBytes = text.getBytes(java.nio.charset.StandardCharsets.UTF_8);
            try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/gpx+xml").putExtra(Intent.EXTRA_TITLE, name), SAVE); }
            catch (ActivityNotFoundException e) { savingBytes = null; js("msg('Dosya kaydedilemedi.')"); }
        }); }
        @JavascriptInterface public void shareImage(String name, String b64) { ui.post(() -> MainActivity.this.shareImage(name, b64)); }
        @JavascriptInterface public void unremind(String id) { ui.post(() -> RemindReceiver.cancel(MainActivity.this, id)); }
        @JavascriptInterface public void askNotify() { ui.post(() -> { if (Build.VERSION.SDK_INT >= 33 && !has(Manifest.permission.POST_NOTIFICATIONS)) requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 4); }); }
        @JavascriptInterface public void share(String t) { ui.post(() ->
            startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t), "Davet gönder"))); }
    }
}
