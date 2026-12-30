// SPDX-License-Identifier: AGPL-3.0-or-later
// OpenCfMoto'daki QrData örnek alındı: Copyright (C) 2026 Alexandru ve OpenCfMoto katkıcıları. Ayrıntı: NOTICE
package com.estnavi.app;

import java.net.URLDecoder;
import java.util.*;

/** Motorun QR'ı: ...?modelid=..&action=8&ssid=DIRECT-..&pwd=..&mac=.. */
final class DashQr {
    String ssid = "", pwd = "", mac = "", model = "", ip = "";
    int action;
    boolean ap() { return (action & 3) != 0; }
    boolean p2p() { return (action & 8) != 0; }

    static DashQr parse(String raw) {
        int q = raw == null ? -1 : raw.indexOf('?');
        if (q < 0) return null;
        Map<String, String> m = new HashMap<>();
        String s = raw.trim().substring(q + 1); if (s.indexOf('#') >= 0) s = s.substring(0, s.indexOf('#'));
        for (String p : s.split("&")) { int e = p.indexOf('='); if (e > 0) try { m.put(p.substring(0, e).toLowerCase(Locale.ROOT), URLDecoder.decode(p.substring(e + 1), "UTF-8")); } catch (Exception x) { m.put(p.substring(0, e).toLowerCase(Locale.ROOT), p.substring(e + 1)); } }
        DashQr r = new DashQr();
        r.ssid = m.getOrDefault("ssid", "").trim(); r.pwd = m.getOrDefault("pwd", ""); r.model = m.getOrDefault("modelid", ""); r.ip = m.getOrDefault("ip", "");
        try { r.action = Integer.parseInt(m.getOrDefault("action", "0").trim()); } catch (NumberFormatException ignored) {}
        String x = m.getOrDefault("mac", m.getOrDefault("bm", "")).replaceAll("[^0-9A-Fa-f]", "").toLowerCase(Locale.ROOT);
        if (x.length() == 12) r.mac = x.replaceAll("(..)(?!$)", "$1:");
        return r.ssid.isEmpty() ? null : r;
    }
}
