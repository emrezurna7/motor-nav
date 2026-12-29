package com.estnavi.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.SystemClock;
import android.telephony.SmsManager;

import java.util.ArrayList;

/** Geri sayım sürerken uygulama kapanırsa yardım SMS'ini yine de gönderir. */
public class SosReceiver extends BroadcastReceiver {
    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("sos", Context.MODE_PRIVATE); }
    private static PendingIntent alarm(Context c) {
        return PendingIntent.getBroadcast(c, 9, new Intent(c, SosReceiver.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static void arm(Context c, int sec, String phone, String text) {
        disarm(c);
        if (phone.isEmpty()) return;
        prefs(c).edit().putString("phone", phone).putString("text", text).commit();
        AlarmManager am = c.getSystemService(AlarmManager.class);
        long at = SystemClock.elapsedRealtime() + (sec + 8) * 1000L;
        if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, at, alarm(c));
        else am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, at, alarm(c));
    }

    static void disarm(Context c) {
        prefs(c).edit().clear().commit();
        c.getSystemService(AlarmManager.class).cancel(alarm(c));
    }

    /** İzin yoksa SecurityException atar. done: son parça için sonuç bildirimi, boş olabilir. */
    @SuppressWarnings("deprecation")
    static void send(Context c, String to, String text, PendingIntent done) {
        SmsManager m = Build.VERSION.SDK_INT >= 31 ? c.getSystemService(SmsManager.class) : null;
        if (m == null) m = SmsManager.getDefault();
        ArrayList<String> parts = m.divideMessage(text);
        ArrayList<PendingIntent> d = new ArrayList<>();
        for (int i = 0; i < parts.size(); i++) d.add(i == parts.size() - 1 ? done : null);
        m.sendMultipartTextMessage(to, null, parts, d, null);
    }

    @Override public void onReceive(Context c, Intent i) {
        String phone = prefs(c).getString("phone", ""), text = prefs(c).getString("text", "");
        disarm(c);
        if (phone.isEmpty() || c.checkSelfPermission(Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) return;
        try { send(c, phone, text, null); android.util.Log.i("ESTSOS", "yedek SMS"); } catch (RuntimeException e) { android.util.Log.w("ESTSOS", "yedek SMS", e); }
    }
}
