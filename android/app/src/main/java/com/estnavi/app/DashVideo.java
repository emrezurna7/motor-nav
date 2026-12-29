// SPDX-License-Identifier: AGPL-3.0-or-later
// Kodlayıcı ayarları OpenCfMoto'daki VideoPipeline'dan: Copyright (C) 2026 Alexandru ve OpenCfMoto katkıcıları. Ayrıntı: NOTICE
package com.estnavi.app;

import android.graphics.Canvas;
import android.media.*;
import android.os.*;
import android.view.Surface;
import java.nio.ByteBuffer;
import java.util.concurrent.*;
import java.util.function.Consumer;

/** Resmi H.264'e çevirir. Motor çektikçe çizer; böylece görüntü ne birikir ne de kare atlayıp bozulur. */
final class DashVideo {
    private static final int FPS = 15, RATE = 2_500_000;
    final int w, h;
    private final DashPaint paint;
    private final Consumer<String> log;
    private final LinkedBlockingDeque<byte[]> q = new LinkedBlockingDeque<>();
    private final MediaCodec codec;
    private final Surface in;
    private volatile boolean on = true, waitKey = true;
    private volatile long pulled = SystemClock.elapsedRealtime();
    private byte[] head = {};

    DashVideo(int w, int h, DashPaint paint, Consumer<String> log) throws Exception {
        this.w = w; this.h = h; this.paint = paint; this.log = log;
        codec = MediaCodec.createEncoderByType("video/avc");
        // Motor B kare ve yüksek profil çözemeyebilir: önce Baseline, olmazsa telefonun varsayılanı
        try { codec.configure(format(true), null, null, MediaCodec.CONFIGURE_FLAG_ENCODE); }
        catch (Exception e) { log.accept("Baseline olmadı: " + e); codec.reset(); codec.configure(format(false), null, null, MediaCodec.CONFIGURE_FLAG_ENCODE); }
        in = codec.createInputSurface(); codec.start();
        new Thread(this::draw, "dash-ciz").start(); new Thread(this::drain, "dash-kod").start();
        log.accept("kodlayıcı " + w + "x" + h + " " + codec.getName());
    }
    private MediaFormat format(boolean full) {
        MediaFormat f = MediaFormat.createVideoFormat("video/avc", w, h);
        f.setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface);
        f.setInteger(MediaFormat.KEY_BIT_RATE, RATE); f.setInteger(MediaFormat.KEY_FRAME_RATE, FPS); f.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1);
        f.setLong(MediaFormat.KEY_REPEAT_PREVIOUS_FRAME_AFTER, 900_000); f.setInteger(MediaFormat.KEY_LATENCY, 1);
        if (full) {
            f.setInteger(MediaFormat.KEY_BITRATE_MODE, MediaCodecInfo.EncoderCapabilities.BITRATE_MODE_CBR);
            f.setInteger(MediaFormat.KEY_PROFILE, MediaCodecInfo.CodecProfileLevel.AVCProfileBaseline); f.setInteger(MediaFormat.KEY_LEVEL, MediaCodecInfo.CodecProfileLevel.AVCLevel31);
        }
        return f;
    }
    private void draw() {
        int bad = 0;
        while (on) {
            long t0 = SystemClock.uptimeMillis();
            boolean idle = SystemClock.elapsedRealtime() - pulled > 3000 && !waitKey;
            if (q.size() < 2 && !idle) try {
                Canvas c = in.lockHardwareCanvas();
                try { paint.draw(c, w, h, t0); } finally { in.unlockCanvasAndPost(c); }
                bad = 0;
            } catch (RuntimeException e) { if (!on) return; if (bad++ < 3) log.accept("çizim: " + e); if (bad > 50) return; }
            // yeni bilgi gelene kadar bekle; durunca saniyede 3 kare yeter
            for (int i = 0; i < 5 && on; i++) { SystemClock.sleep(Math.max(1, 1000 / FPS - (i == 0 ? SystemClock.uptimeMillis() - t0 : 0))); if (waitKey || paint.moving(SystemClock.uptimeMillis())) break; }
        }
    }
    private void drain() {
        MediaCodec.BufferInfo i = new MediaCodec.BufferInfo();
        while (on) try {
            int k = codec.dequeueOutputBuffer(i, 100_000);
            if (k < 0) continue;
            ByteBuffer b = codec.getOutputBuffer(k);
            if (b != null && i.size > 0) {
                b.position(i.offset); b.limit(i.offset + i.size); byte[] f = new byte[i.size]; b.get(f);
                boolean key = (i.flags & MediaCodec.BUFFER_FLAG_KEY_FRAME) != 0;
                if ((i.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) != 0) head = f;
                else if (key || !waitKey) {
                    if (key) { byte[] x = new byte[head.length + f.length]; System.arraycopy(head, 0, x, 0, head.length); System.arraycopy(f, 0, x, head.length, f.length); f = x; }
                    synchronized (q) { if (key || !waitKey) { waitKey = false; q.add(f); } }
                }
            }
            codec.releaseOutputBuffer(k, false);
        } catch (IllegalStateException e) { if (on) log.accept("kodlayıcı durdu: " + e); return; }
    }
    /** Motor yeni bağlandı: ilk kare SPS+PPS+IDR olmalı, yoksa ekran siyah kalır. */
    void restart() {
        synchronized (q) { q.clear(); waitKey = true; } pulled = SystemClock.elapsedRealtime();
        Bundle b = new Bundle(); b.putInt(MediaCodec.PARAMETER_KEY_REQUEST_SYNC_FRAME, 0);
        try { codec.setParameters(b); } catch (IllegalStateException ignored) {}
    }
    byte[] frame(long ms) throws InterruptedException { pulled = SystemClock.elapsedRealtime(); return q.poll(ms, TimeUnit.MILLISECONDS); }
    void close() { on = false; SystemClock.sleep(150); try { codec.stop(); } catch (IllegalStateException ignored) {} codec.release(); in.release(); }
}
