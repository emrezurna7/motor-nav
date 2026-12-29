package com.estnavi.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;

/** Bakım ve lastik basıncı hatırlatmaları. Uygulama kapalıyken ve telefon yeniden başlayınca da çalışır. */
public class RemindReceiver extends BroadcastReceiver {
    private static final String SEP = "\u0001";
    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("remind", Context.MODE_PRIVATE); }
    private static PendingIntent alarm(Context c, String id) {
        return PendingIntent.getBroadcast(c, 0, new Intent(c, RemindReceiver.class).setData(Uri.fromParts("remind", id, null)), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static void set(Context c, String id, long at, String title, String text) {
        cancel(c, id);
        if (at <= System.currentTimeMillis()) { post(c, id, title, text); return; }
        prefs(c).edit().putString(id, at + SEP + title + SEP + text).commit();
        c.getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, alarm(c, id));
    }

    static void cancel(Context c, String id) {
        prefs(c).edit().remove(id).commit();
        c.getSystemService(AlarmManager.class).cancel(alarm(c, id));
        c.getSystemService(NotificationManager.class).cancel(id, 3);
    }

    private static void post(Context c, String id, String title, String text) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel("bakim", "Bakım hatırlatmaları", NotificationManager.IMPORTANCE_DEFAULT));
        PendingIntent open = PendingIntent.getActivity(c, 2, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        nm.notify(id, 3, new Notification.Builder(c, "bakim").setSmallIcon(R.drawable.notif).setContentTitle(title).setContentText(text)
            .setStyle(new Notification.BigTextStyle().bigText(text)).setContentIntent(open).setAutoCancel(true).build());
    }

    @Override public void onReceive(Context c, Intent i) {
        if (i.getData() != null && "remind".equals(i.getData().getScheme())) {
            String id = i.getData().getSchemeSpecificPart(), v = prefs(c).getString(id, null);
            if (v == null) return;
            prefs(c).edit().remove(id).commit();
            String[] p = v.split(SEP, 3);
            post(c, id, p[1], p[2]);
            return;
        }
        String a = i.getAction(); // yeniden başlatma veya güncelleme alarmları siler
        if (!Intent.ACTION_BOOT_COMPLETED.equals(a) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) return;
        if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) post(c, "surum", "EST Navi güncellendi", "Açmak için dokun.");
        for (java.util.Map.Entry<String, ?> e : prefs(c).getAll().entrySet()) {
            String[] p = String.valueOf(e.getValue()).split(SEP, 3);
            if (p.length == 3) set(c, e.getKey(), Long.parseLong(p[0]), p[1], p[2]);
        }
    }
}
