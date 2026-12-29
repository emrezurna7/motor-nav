// SPDX-License-Identifier: AGPL-3.0-or-later
package com.estnavi.app;

import android.graphics.*;
import android.text.*;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import org.json.*;

/** Motorun ekranındaki resim: dönüş, hız, harita. Telefonun ekranı kapalıyken de çizilir. */
final class DashPaint {
    static final double WORLD = 16384 * 4096; // z14 karo birimi
    static double wx(double lon) { return (lon + 180) / 360 * WORLD; }
    static double wy(double lat) { double s = Math.sin(Math.toRadians(lat)); return (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD; }

    private static final class Tile { final int x, y; final Path[] road = new Path[6]; final Path water = new Path(), green = new Path(); Tile(int x, int y) { this.x = x; this.y = y; } }
    private static final class Route { double[] x, y; int[][] jam; }
    private static final class State { boolean nav, over, dark, has; int type, nextType; String dist, road, next, speed, limit, eta, left, warn; double x, y, lat; float hd, kmh; String raw; }

    private final Map<String, Tile> tiles = new ConcurrentHashMap<>();
    private volatile Route route;
    private volatile State st = new State();
    volatile int margin;
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final TextPaint t = new TextPaint(Paint.ANTI_ALIAS_FLAG);
    // çizim ipliğinin kendi durumu: konum bir saniyede yumuşakça kayar
    private double fx, fy, cx, cy; private float fh, ch, zoom = 1; private long since; private State shown = st;
    private Route built; private Path rp, jp; private double rx, ry;

    DashPaint() { st.speed = "0"; st.dark = true; st.dist = st.road = st.next = st.limit = st.eta = st.left = st.warn = st.raw = ""; }

    // ---- sayfadan gelenler
    void state(String s) throws JSONException {
        if (s.equals(st.raw)) return;
        JSONObject j = new JSONObject(s); State n = new State(); n.raw = s;
        n.nav = j.optInt("nav") == 1; n.over = j.optInt("o") == 1; n.dark = j.optInt("dk") == 1; n.type = j.optInt("t"); n.nextType = j.optInt("nt", -1);
        n.dist = j.optString("d"); n.road = j.optString("r"); n.next = j.optString("n"); n.speed = j.optString("s", "0"); n.limit = j.optString("l"); n.eta = j.optString("e"); n.left = j.optString("k"); n.warn = j.optString("w");
        n.has = j.has("x"); n.lat = j.optDouble("y", 0); if (n.has) { n.x = wx(j.optDouble("x")); n.y = wy(n.lat); }
        n.hd = (float) j.optDouble("h", 0); try { n.kmh = Float.parseFloat(n.speed); } catch (NumberFormatException ignored) {}
        st = n;
    }
    void route(String s) throws JSONException {
        JSONObject j = new JSONObject(s); JSONArray l = j.getJSONArray("l"), k = j.optJSONArray("j"); int n = l.length() / 2;
        if (n < 2) { route = null; return; }
        Route r = new Route(); r.x = new double[n]; r.y = new double[n];
        for (int i = 0; i < n; i++) { r.x[i] = wx(l.getDouble(2 * i)); r.y[i] = wy(l.getDouble(2 * i + 1)); }
        r.jam = new int[k == null ? 0 : k.length()][]; for (int i = 0; i < r.jam.length; i++) r.jam[i] = new int[]{k.getJSONArray(i).getInt(0), k.getJSONArray(i).getInt(1)};
        route = r;
    }
    void tile(int x, int y, String s) throws JSONException {
        JSONObject j = new JSONObject(s); Tile q = new Tile(x, y);
        for (int i = 0; i < 6; i++) { q.road[i] = new Path(); lines(q.road[i], j.getJSONArray("r").getJSONArray(i), false); }
        lines(q.water, j.getJSONArray("w"), true); lines(q.green, j.getJSONArray("g"), true);
        q.water.setFillType(Path.FillType.EVEN_ODD); q.green.setFillType(Path.FillType.EVEN_ODD);
        for (String k : new ArrayList<>(tiles.keySet())) { Tile o = tiles.get(k); if (o != null && (Math.abs(o.x - x) > 2 || Math.abs(o.y - y) > 2)) tiles.remove(k); }
        tiles.put(x + "/" + y, q);
    }
    private static void lines(Path p, JSONArray a, boolean close) throws JSONException {
        for (int i = 0; i < a.length(); i++) { JSONArray l = a.getJSONArray(i); for (int k = 0; k + 1 < l.length(); k += 2) if (k == 0) p.moveTo(l.getInt(0), l.getInt(1)); else p.lineTo(l.getInt(k), l.getInt(k + 1)); if (close) p.close(); }
    }
    /** Hareket yoksa az kare yeter. */
    boolean moving(long now) { return shown != st || now - since < 1200; }

    // ---- çizim
    private int bg, land, road, edge, big, water, green, ink, dim, panel, line;
    private void colors(boolean d) {
        land = d ? 0xff141b22 : 0xffeceff1; road = d ? 0xff46566a : 0xffffffff; edge = d ? 0xff0d1319 : 0xffb9c2ca; big = d ? 0xff6b7f96 : 0xffffd98a; water = d ? 0xff123a55 : 0xffa9d3ee; green = d ? 0xff1c3128 : 0xffcfe6cf;
        ink = d ? 0xffffffff : 0xff14181c; dim = d ? 0xffb6c2cd : 0xff4c5862; panel = d ? 0xff0b1015 : 0xffffffff; line = d ? 0xff5aa2ff : 0xff1467e0; bg = d ? 0xff000000 : 0xffffffff;
    }
    void draw(Canvas c, int W, int H, long now) {
        State s = st;
        if (s != shown) {
            boolean jump = !shown.has || Math.hypot(s.x - cx, s.y - cy) > 1500;
            fx = jump ? s.x : cx; fy = jump ? s.y : cy; fh = jump ? s.hd : ch; shown = s; since = now;
        }
        float k = Math.min(1, (now - since) / 1000f);
        cx = fx + (s.x - fx) * k; cy = fy + (s.y - fy) * k; ch = fh + ((s.hd - fh + 540) % 360 - 180) * k;
        colors(s.dark); c.drawColor(bg);
        float m = Math.min(W, H) * margin / 100f, w = W - 2 * m, h = H - 2 * m, u = Math.min(w, h);
        c.save(); c.translate(m, m); c.clipRect(0, 0, w, h);
        boolean wide = w > h * 1.35f;
        float top = !s.nav || wide ? 0 : h * .30f, left = s.nav && wide ? w * .42f : 0, bot = wide && s.nav ? 0 : u * .20f;
        map(c, s, left, top, w, h - bot, u);
        if (s.nav) if (wide) { turn(c, s, 0, 0, left, h * .62f, u); } else turn(c, s, 0, 0, w, top, u);
        if (wide && s.nav) foot(c, s, 0, h * .62f, left, h, u, true); else foot(c, s, 0, h - bot, w, h, u, false);
        float y = h - bot;
        if (!s.warn.isEmpty()) { p.setColor(0xffffc21a); p.setStyle(Paint.Style.FILL); float bh = u * .145f; c.drawRect(left, y - bh, w, y, p); text(c, s.warn, left + u * .03f, y - bh, w - left - u * .06f, bh, u * .056f, 0xff14181c, 2, true); }
        else if (s.nav && !s.next.isEmpty()) { // ardından
            float bh = u * .1f, bx = left + u * .02f, by = top + u * .02f; font(u * .056f, true); float tw = t.measureText(s.next);
            p.setStyle(Paint.Style.FILL); p.setColor(panel); c.drawRoundRect(bx, by, bx + bh + tw + u * .05f, by + bh, u * .02f, u * .02f, p);
            arrow(c, s.nextType, bx + u * .015f, by + u * .012f, bh - u * .024f, ink); t.setColor(ink); c.drawText(s.next, bx + bh, by + bh * .7f, t);
        }
        c.restore();
    }
    private void map(Canvas c, State s, float l, float t0, float r, float b, float u) {
        c.save(); c.clipRect(l, t0, r, b); c.drawColor(land);
        if (!s.has) { text(c, "Konum bekleniyor", l, t0, r - l, b - t0, u * .08f, ink, 2, false); c.restore(); return; }
        float want = s.kmh > 80 ? .55f : s.kmh > 45 ? .8f : 1.15f; zoom += (want - zoom) * .05f;
        float px = zoom * u / 512f * (float) (40075016.7 / WORLD * Math.cos(Math.toRadians(s.lat))); // birim başına piksel
        float ax = (l + r) / 2, ay = t0 + (b - (s.warn.isEmpty() ? 0 : u * .145f) - t0) * .72f, d = u / 512f;
        c.save(); c.translate(ax, ay); c.rotate(-ch); c.scale(px, px);
        int ox = (int) (cx / 4096), oy = (int) (cy / 4096); double ex = cx - ox * 4096.0, ey = cy - oy * 4096.0;
        p.setStyle(Paint.Style.FILL);
        for (Tile q : tiles.values()) { c.save(); c.translate((float) ((q.x - ox) * 4096 - ex), (float) ((q.y - oy) * 4096 - ey)); p.setColor(green); c.drawPath(q.green, p); p.setColor(water); c.drawPath(q.water, p); c.restore(); }
        p.setStyle(Paint.Style.STROKE); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeJoin(Paint.Join.ROUND);
        float[] wd = {4, 9, 12, 15, 18, 21};
        for (int pass = 0; pass < 2; pass++) for (int i = 0; i < 6; i++) for (Tile q : tiles.values()) {
            c.save(); c.translate((float) ((q.x - ox) * 4096 - ex), (float) ((q.y - oy) * 4096 - ey));
            p.setColor(pass == 0 ? edge : i > 3 ? big : road); p.setStrokeWidth((wd[i] + (pass == 0 ? 3 : 0)) * d / px); c.drawPath(q.road[i], p); c.restore();
        }
        Route g = route;
        if (g != null) {
            if (g != built || Math.hypot(cx - rx, cy - ry) > 1500) build(g);
            c.save(); c.translate((float) (rx - cx), (float) (ry - cy));
            p.setColor(s.dark ? 0xff06182e : 0xffffffff); p.setStrokeWidth(22 * d / px); c.drawPath(rp, p);
            p.setColor(line); p.setStrokeWidth(15 * d / px); c.drawPath(rp, p);
            p.setColor(s.dark ? 0xffff5a4d : 0xffd1261c); c.drawPath(jp, p); c.restore();
        }
        c.restore();
        // motor: her zaman yukarı bakar
        p.setStyle(Paint.Style.FILL); p.setColor(0xffffffff); c.drawCircle(ax, ay, 24 * d, p);
        Path a = new Path(); a.moveTo(ax, ay - 17 * d); a.lineTo(ax + 12 * d, ay + 13 * d); a.lineTo(ax, ay + 6 * d); a.lineTo(ax - 12 * d, ay + 13 * d); a.close(); p.setColor(0xff0b4da2); c.drawPath(a, p);
        c.restore();
    }
    private void build(Route g) { // yalnızca yakındaki parça: uzun yolda da akıcı kalsın
        built = g; rx = cx; ry = cy; rp = new Path(); jp = new Path(); boolean on = false;
        for (int i = 1; i < g.x.length; i++) {
            boolean near = Math.min(g.x[i - 1], g.x[i]) < rx + 7000 && Math.max(g.x[i - 1], g.x[i]) > rx - 7000 && Math.min(g.y[i - 1], g.y[i]) < ry + 7000 && Math.max(g.y[i - 1], g.y[i]) > ry - 7000;
            if (near) { if (!on) rp.moveTo((float) (g.x[i - 1] - rx), (float) (g.y[i - 1] - ry)); rp.lineTo((float) (g.x[i] - rx), (float) (g.y[i] - ry)); }
            on = near;
            if (near) for (int[] j : g.jam) if (i > j[0] && i <= j[1]) { jp.moveTo((float) (g.x[i - 1] - rx), (float) (g.y[i - 1] - ry)); jp.lineTo((float) (g.x[i] - rx), (float) (g.y[i] - ry)); }
        }
    }
    private void turn(Canvas c, State s, float l, float t0, float r, float b, float u) {
        p.setStyle(Paint.Style.FILL); p.setColor(0xff0b4da2); c.drawRect(l, t0, r, b, p);
        float h = b - t0, a = Math.min(h * .9f, u * .27f), pad = u * .03f; boolean col = h > u * .45f; // geniş ekranda alt alta
        arrow(c, s.type, l + pad, t0 + (col ? pad : (h - a) / 2), a, 0xffffffff);
        float x = l + pad + a + pad; font(u * .15f, true); fit(s.dist, r - x - pad); t.setColor(0xffffffff);
        c.drawText(s.dist, x, col ? t0 + pad + a * .68f : t0 + h * .47f, t);
        if (col) text(c, s.road, l + pad, t0 + pad + a, r - l - 2 * pad, h - a - 2 * pad, u * .07f, 0xffffffff, 3, true);
        else text(c, s.road, x, t0 + h * .52f, r - x - pad, h * .46f, u * .058f, 0xffffffff, 2, true);
    }
    private void foot(Canvas c, State s, float l, float t0, float r, float b, float u, boolean col) {
        p.setStyle(Paint.Style.FILL); p.setColor(s.over ? 0xffd1261c : panel); c.drawRect(l, t0, r, b, p);
        int i = s.over ? 0xffffffff : ink, g = s.over ? 0xffffffff : dim; float h = col ? (b - t0) * .55f : b - t0, pad = u * .03f, x = l + pad;
        font(Math.min(h * .92f, u * .2f), true); t.setColor(i); float base = t0 + h * .5f - (t.ascent() + t.descent()) / 2 - u * .004f; c.drawText(s.speed, x, base, t); x += t.measureText(s.speed) + u * .015f;
        font(u * .045f, false); t.setColor(g); c.drawText("km/sa", x, base, t); x += t.measureText("km/sa") + u * .03f;
        if (!s.limit.isEmpty()) { float q = h * .42f, y = t0 + h / 2; p.setColor(0xffd1261c); c.drawCircle(x + q, y, q, p); p.setColor(0xffffffff); c.drawCircle(x + q, y, q * .78f, p); font(q * .85f, true); t.setColor(0xff14181c); c.drawText(s.limit, x + q - t.measureText(s.limit) / 2, y - (t.ascent() + t.descent()) / 2, t); x += 2 * q + u * .02f; }
        if (col) { font(u * .075f, true); t.setColor(i); c.drawText(s.eta, l + pad, b - pad, t); float e = t.measureText(s.eta + " "); font(u * .05f, false); fit(s.left, r - l - 2 * pad - e); t.setColor(g); c.drawText(s.left, l + pad + e, b - pad, t); return; }
        t.setTextAlign(Paint.Align.RIGHT);
        if (s.nav) { font(u * .092f, true); t.setColor(i); c.drawText(s.eta, r - pad, t0 + h * .5f, t); font(u * .052f, false); fit(s.left, r - pad - x); t.setColor(g); c.drawText(s.left, r - pad, t0 + h * .84f, t); }
        else { font(u * .06f, true); t.setColor(g); c.drawText(s.eta.isEmpty() ? "EST Navi" : s.eta, r - pad, t0 + h * .6f, t); }
        t.setTextAlign(Paint.Align.LEFT);
    }
    private void font(float z, boolean b) { t.setTextSize(z); t.setTypeface(b ? Typeface.create("sans-serif-medium", Typeface.BOLD) : Typeface.DEFAULT); }
    private void fit(String s, float w) { float q = t.measureText(s); if (q > w && w > 0) t.setTextSize(t.getTextSize() * w / q); }
    private void text(Canvas c, String s, float x, float y, float w, float h, float z, int col, int max, boolean leftA) {
        font(z, true); t.setColor(col);
        StaticLayout a = StaticLayout.Builder.obtain(s, 0, s.length(), t, Math.max(1, (int) w)).setMaxLines(max).setEllipsize(TextUtils.TruncateAt.END).setIncludePad(false).setAlignment(leftA ? Layout.Alignment.ALIGN_NORMAL : Layout.Alignment.ALIGN_CENTER).build();
        c.save(); c.translate(x, y + Math.max(0, (h - a.getHeight()) / 2)); a.draw(c); c.restore();
    }
    private static final int[][] ANG = {{9, 45}, {10, 90}, {11, 135}, {14, -135}, {15, -90}, {16, -45}, {18, 45}, {19, -45}, {20, 45}, {21, -45}, {23, 30}, {24, -30}, {37, 30}, {38, -30}};
    /** app.js içindeki arrow() ile aynı biçimler, 48 birimlik kutuda. */
    private void arrow(Canvas c, int k, float x, float y, float z, int col) {
        c.save(); c.translate(x, y); c.scale(z / 48, z / 48);
        p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(6); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeJoin(Paint.Join.ROUND); p.setColor(col); Path a = new Path();
        if (k >= 4 && k <= 6) { a.moveTo(14, 44); a.lineTo(14, 6); a.lineTo(36, 6); a.lineTo(30, 14); a.lineTo(36, 22); a.lineTo(14, 22); }
        else if (k == 26 || k == 27) { c.drawCircle(24, 24, 10, p); a.moveTo(24, 45); a.lineTo(24, 34); a.moveTo(34, 24); a.lineTo(44, 24); a.moveTo(39, 18); a.lineTo(45, 24); a.lineTo(39, 30); }
        else if (k == 12 || k == 13) { if (k == 12) c.scale(-1, 1, 24, 0); a.moveTo(34, 44); a.lineTo(34, 16); a.arcTo(14, 6, 34, 26, 0, -180, false); a.lineTo(14, 34); a.moveTo(6, 27); a.lineTo(14, 35); a.lineTo(22, 27); }
        else { int d = 0; for (int[] q : ANG) if (q[0] == k) d = q[1]; a.moveTo(24, 45); a.lineTo(24, 25); c.drawPath(a, p); a = new Path(); c.rotate(d, 24, 25); a.moveTo(24, 25); a.lineTo(24, 6); a.moveTo(16, 14); a.lineTo(24, 6); a.lineTo(32, 14); }
        c.drawPath(a, p); c.restore();
    }
}
