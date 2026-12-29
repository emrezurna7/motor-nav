package com.estnavi.app;

import android.app.*;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.*;

/** Ekran kapalıyken GPS ve mikrofonun sürmesi için ön plan servisi. */
public class RideService extends Service {
    static RideService running;
    private PowerManager.WakeLock lock;

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        running = this;
        if (i == null || !apply(i.getBooleanExtra("nav", false), i.getBooleanExtra("talk", false), i.getBooleanExtra("dash", false))) { stopSelf(); return START_NOT_STICKY; }
        if (lock == null) {
            lock = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "estnavi:ride");
            lock.acquire(12 * 60 * 60 * 1000L);
        }
        return START_NOT_STICKY;
    }

    boolean apply(boolean nav, boolean talk, boolean dash) {
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel("ride", "Sürüş", NotificationManager.IMPORTANCE_LOW));
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(this, "ride").setSmallIcon(R.drawable.notif).setContentTitle("EST Navi")
            .setContentText(nav && talk ? "Navigasyon ve grup sohbeti açık" : nav ? "Navigasyon açık" : talk ? "Grup sohbeti açık, mikrofon kullanılıyor" : "Motor ekranı bağlı")
            .setContentIntent(open).setOngoing(true).build();
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                int t = (nav ? ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION : 0) | (talk ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE : 0) | (dash ? ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE : 0);
                startForeground(1, n, t);
            } else startForeground(1, n);
            return true;
        } catch (RuntimeException e) { android.util.Log.w("EST", "servis", e); return false; }
    }

    @Override public void onTaskRemoved(Intent i) { stopSelf(); }
    @Override public void onDestroy() { running = null; if (lock != null && lock.isHeld()) lock.release(); super.onDestroy(); }
}
