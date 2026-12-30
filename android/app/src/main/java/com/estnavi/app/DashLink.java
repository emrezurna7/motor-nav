// SPDX-License-Identifier: AGPL-3.0-or-later
// Bu dosya OpenCfMoto'dan uyarlandı (EasyConnProber, PxcFrame, PxcHandshake, RsaKeys, BikeProfile):
// Copyright (C) 2026 Alexandru <https://alexandru.rocks> ve OpenCfMoto katkıcıları. Ayrıntı: NOTICE
package com.estnavi.app;

import java.io.*;
import java.net.*;
import java.nio.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.text.SimpleDateFormat;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;
import org.json.JSONObject;

/** Motorun ekranıyla konuşan kısım. Telefon sunucudur: önce motor dürtülür, sonra o bize bağlanır. Android'e bağımlı değildir. */
final class DashLink implements Closeable {
    interface Host {
        void log(String t);
        Socket open() throws IOException;       // motorun ağına bağlı, henüz bağlanmamış soket
        JSONObject phone() throws Exception;    // telefonun kendini tanıtan bilgileri
        void size(int w, int h);                // motor görüntü boyutunu söyledi
        void videoStart();                      // sıradaki kare baştan çözülebilir olmalı
        byte[] frame(long ms) throws InterruptedException;
        void sent(int n);
    }
    static final int DATA = 10920, MEDIA = 10921, CTRL = 10922, WAKE = 10930;
    private static final int[] PORTS = {CTRL, MEDIA, DATA};
    private static final int PROBE = 0x70000010, BEAT = 0x70000000, MAX = 1 << 20;
    private final Host host;
    private final InetAddress me, bike;
    private final List<ServerSocket> servers = new ArrayList<>();
    private final Set<Socket> clients = Collections.synchronizedSet(new HashSet<>());
    private final AtomicInteger live = new AtomicInteger();
    private final String uuid = UUID.randomUUID().toString();
    private KeyPair keys;
    private volatile boolean on = true;
    volatile long lastFrame, lastClosed;
    volatile int frames, w = 800, h = 384;
    private int infos;

    DashLink(Host host, InetAddress me, InetAddress bike) { this.host = host; this.me = me; this.bike = bike; }

    /** Motor geri bağlanmadan önce kapılar açık olmalı. */
    void listen() throws Exception {
        KeyPairGenerator g = KeyPairGenerator.getInstance("RSA"); g.initialize(1024); keys = g.generateKeyPair(); // motorun beklediği boy
        for (int port : PORTS) {
            ServerSocket s = new ServerSocket(); servers.add(s);
            s.setReuseAddress(true); s.bind(new InetSocketAddress(me, port), 50);
            run("dash-" + port, () -> accept(port, s));
        }
        host.log("dinleniyor " + me.getHostAddress());
    }
    private void run(String n, Runnable r) { Thread t = new Thread(r, n); t.setDaemon(true); t.start(); }
    int conns() { return live.get(); }

    private void accept(int port, ServerSocket s) {
        while (on) {
            Socket c;
            try { c = s.accept(); } catch (IOException e) { if (on) host.log(port + " kapandı: " + e.getMessage()); return; }
            if (!c.getInetAddress().equals(bike) && !me.isLoopbackAddress()) { quiet(c); continue; } // yalnızca motor
            host.log(port + " < motor bağlandı");
            clients.add(c); live.incrementAndGet();
            run("dash-c" + port, () -> {
                try {
                    c.setTcpNoDelay(true);
                    InputStream in = new BufferedInputStream(c.getInputStream());
                    if (port == CTRL) control(in, c); else media(port, in, c.getOutputStream());
                } catch (Exception e) { if (on) host.log(port + " koptu: " + e); }
                finally { quiet(c); clients.remove(c); lastClosed = System.currentTimeMillis(); live.decrementAndGet(); if (on) host.log(port + " bağlantı bitti"); }
            });
        }
    }
    private static void quiet(Closeable c) { try { c.close(); } catch (IOException ignored) {} }
    void drop() { synchronized (clients) { for (Socket s : new ArrayList<>(clients)) quiet(s); } }
    @Override public void close() { on = false; for (ServerSocket s : servers) quiet(s); drop(); }

    // ---- 16 baytlık denetim çerçevesi: komut, boy, komut^boy, 0
    static void write(OutputStream o, int cmd, byte[] body) throws IOException {
        int n = 16 + body.length;
        ByteBuffer b = ByteBuffer.allocate(n).order(ByteOrder.LITTLE_ENDIAN);
        b.putInt(cmd).putInt(n).putInt(cmd ^ n).putInt(0).put(body);
        synchronized (o) { o.write(b.array()); o.flush(); }
    }
    private static byte[] need(InputStream in, int n) throws IOException { byte[] b = new byte[n]; new DataInputStream(in).readFully(b); return b; }

    /** Motoru dürt; kabul ederse kendisi 10920-10922 kapılarına bağlanır. */
    boolean probe(InetAddress to, int port, int ms) {
        try (Socket s = host.open()) {
            s.connect(new InetSocketAddress(to, port), ms); s.setSoTimeout(5000);
            write(s.getOutputStream(), PROBE, "{\"phoneType\":\"Android\",\"packageName\":\"com.cfmoto.cfmotointernational\"}".getBytes(StandardCharsets.UTF_8));
            ByteBuffer q = ByteBuffer.wrap(need(s.getInputStream(), 16)).order(ByteOrder.LITTLE_ENDIAN);
            int cmd = q.getInt(), n = q.getInt() - 16;
            String t = n > 0 && n < MAX ? new String(need(s.getInputStream(), n), StandardCharsets.UTF_8) : "";
            host.log("dürtme " + port + " > 0x" + Integer.toHexString(cmd) + " " + t);
            return cmd == PROBE + 1 && t.contains("true");
        } catch (Exception e) { host.log("dürtme " + port + ": " + e.getMessage()); return false; }
    }
    boolean isOpen(InetAddress to, int port) { try (Socket s = host.open()) { s.connect(new InetSocketAddress(to, port), 350); return true; } catch (Exception e) { return false; } }

    private void control(InputStream in, Socket s) throws Exception {
        OutputStream o = s.getOutputStream(); byte[] none = {};
        while (on) {
            ByteBuffer q = ByteBuffer.wrap(need(in, 16)).order(ByteOrder.LITTLE_ENDIAN);
            int cmd = q.getInt(), n = q.getInt();
            if ((cmd ^ n) != q.getInt() || n < 16 || n > MAX) throw new IOException("bozuk çerçeve");
            byte[] body = need(in, n - 16);
            if (cmd == 0x10000 || cmd == 0x20000) { write(o, cmd + 1, none); beat(s, o); host.log("kanal 0x" + Integer.toHexString(cmd)); }
            else if (cmd == 0x10010) info(o, new JSONObject(new String(body, StandardCharsets.UTF_8)));
            else if (cmd == 0x103e0) { // seri no denetimi: biz onaylarız
                write(o, cmd + 1, none);
                String sn = new JSONObject(new String(body, StandardCharsets.UTF_8)).optString("sn");
                write(o, 0x201c0, new JSONObject().put("isOk", true).put("errCode", 0).put("errMsg", "").put("id", sn).put("client_set", "easy_conn").toString().getBytes(StandardCharsets.UTF_8));
                host.log("seri no onaylandı");
            }
            else if (cmd == 0x10600) write(o, cmd + 1, clock(body));
            else if ((cmd & 15) == 1) { /* bizim gönderdiğimizin onayı */ }
            else { if (cmd != BEAT) host.log("komut 0x" + Integer.toHexString(cmd) + " boy=" + body.length); write(o, cmd + 1, none); } // yanıtsız kalınca motor görüntü kapılarını açmıyor
        }
    }
    /** Bu model 7 sn sessizlikte koparıyor; iki kanalda da 2 sn'de bir nabız gerekir. */
    private void beat(Socket s, OutputStream o) { run("dash-nabiz", () -> { try { while (on && !s.isClosed()) { Thread.sleep(2000); write(o, BEAT, new byte[0]); } } catch (Exception ignored) {} }); }

    private void info(OutputStream o, JSONObject j) throws Exception {
        String id = j.optString("HUID", j.optString("huid"));
        host.log("motor: ad=" + j.optString("HUName") + " kanal=" + j.optString("channel") + " sdk=" + j.optString("sdkVersion") + " sürüm=" + j.optString("version_name") + " paket=" + j.optString("package_name") + " destek=" + j.optInt("supportFunction") + " kilit=" + j.optBoolean("enableSockServerAuth"));
        javax.crypto.Cipher c = javax.crypto.Cipher.getInstance("RSA/ECB/PKCS1Padding"); c.init(javax.crypto.Cipher.ENCRYPT_MODE, keys.getPrivate());
        Base64.Encoder b = Base64.getEncoder();
        // Bilinen modeller: 450CL-C ve eski kuşak 0, öbürleri kendi değerini bekliyor
        boolean belli = j.optString("channel").equals("66660736") || j.optString("HUName").toUpperCase(Locale.ROOT).contains("48FB4C");
        int f = belli || j.optString("channel").equals("66660734") ? 0 : j.optInt("supportFunction") == 128 ? 128 : 0;
        if (!belli && frames == 0 && infos++ / 2 % 2 == 1) f = 128 - f; // görüntü hiç istenmediyse iki denemede bir öbür değeri dene
        host.log("yanıt desteği " + f);
        JSONObject r = host.phone().put("pxcVersion", "1.0.2").put("phoneUUID", uuid).put("phoneOs", "Android").put("package", "com.cfmoto.cfmotointernational").put("versionCode", 126).put("token", 0)
            .put("pubkey", b.encodeToString(keys.getPublic().getEncoded())).put("encryptedHUID", id.isEmpty() ? "" : b.encodeToString(c.doFinal(id.getBytes(StandardCharsets.UTF_8))))
            .put("bluetoothName", "EST Navi").put("supportH264IFrame", true).put("supportFunction", f).put("supportSyncCorrectTime", false).put("appVersionFingerPrint", "estnavi");
        write(o, 0x10011, r.toString().getBytes(StandardCharsets.UTF_8));
    }

    /** Saat sorusu: motorun kendi saati geri gönderilir; boş yanıt bazı motorların saatini 1970'e alıyor. */
    static byte[] clock(byte[] q) {
        byte[] o = Arrays.copyOf(q, Math.max(45, q.length));
        String t = q.length > 20 ? new String(q, 16, Math.min(29, q.length - 16), StandardCharsets.US_ASCII).trim() : "";
        if (t.matches("\\d{4}-.*") && !t.matches("(1969|1970|1971)-.*")) return o;
        if (q.length < 16) ByteBuffer.wrap(o).order(ByteOrder.LITTLE_ENDIAN).putInt(-2).putInt(0).putInt(1).putInt(0);
        byte[] now = (new SimpleDateFormat("yyyy-MM-dd HH:mm:ss.SSS", Locale.US).format(new Date()) + "000000").getBytes(StandardCharsets.US_ASCII);
        System.arraycopy(now, 0, o, 16, 29);
        return o;
    }

    // ---- görüntü kapıları: komut(16 bit), boy(16 bit), 4 bayt
    private static void reply(OutputStream o, int cmd, byte[] body) throws IOException {
        ByteBuffer b = ByteBuffer.allocate(8 + body.length).order(ByteOrder.LITTLE_ENDIAN);
        b.putShort((short) cmd).putShort((short) body.length).putInt(0).put(body);
        synchronized (o) { o.write(b.array()); o.flush(); }
    }
    private void media(int port, InputStream in, OutputStream o) throws Exception {
        byte[] none = {};
        while (on) {
            ByteBuffer q = ByteBuffer.wrap(need(in, 8)).order(ByteOrder.LITTLE_ENDIAN);
            int cmd = q.getShort(), n = q.getShort() & 0xffff;
            ByteBuffer b = ByteBuffer.wrap(need(in, n)).order(ByteOrder.LITTLE_ENDIAN);
            switch (cmd) {
                case 16: { // görüntü boyutu
                    if (n < 4) throw new IOException("eksik boyut");
                    int rw = b.getShort(0) & 0xffff, rh = b.getShort(2) & 0xffff, enc = n >= 12 ? b.getInt(8) : 2;
                    host.log("görüntü isteği " + rw + "x" + rh + " kare=" + (n >= 8 ? b.getInt(4) : 0) + " kodlayıcı=" + enc);
                    if (rw >= 64 && rh >= 64 && rw <= 4096 && rh <= 4096) { w = rw & ~15; h = rh & ~15; }
                    host.size(w, h);
                    reply(o, 17, ByteBuffer.allocate(9).order(ByteOrder.LITTLE_ENDIAN).putInt(enc == 0 ? 2 : enc).putShort((short) w).putShort((short) h).put(n >= 30 ? b.get(29) : 0).array());
                    break;
                }
                case 48: reply(o, 49, ByteBuffer.allocate(8).order(ByteOrder.LITTLE_ENDIAN).putInt(3).putInt(1).array()); break;
                case 64: reply(o, 65, none); break;
                case 96: reply(o, 97, "{\"state\":0}".getBytes(StandardCharsets.UTF_8)); break;
                case 128: reply(o, 129, none); break;
                case 112: host.size(w, h); host.videoStart(); reply(o, 113, none); host.log("yayın başladı"); break;
                case 114: { // motor bir kare istiyor
                    byte[] f = null;
                    for (int i = 0; i < 12 && f == null && on; i++) f = host.frame(500);
                    if (f == null) { host.log("kare hazır değil"); break; }
                    ByteBuffer x = ByteBuffer.allocate(4 + f.length).order(ByteOrder.LITTLE_ENDIAN).putInt(f.length).put(f);
                    synchronized (o) { o.write(x.array()); o.flush(); }
                    lastFrame = System.currentTimeMillis(); host.sent(++frames);
                    break;
                }
                case 32: break; // dokunma: bu ekranda yok
                default: host.log("görüntü komutu " + cmd + " boy=" + n);
            }
        }
    }
}
