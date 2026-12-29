package com.berich.app;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PathMeasure;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.text.TextPaint;
import java.text.NumberFormat;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** 홈 화면 위젯 그림. 좌표 단위는 모두 dp */
final class WidgetRender {
    private final Canvas c;
    private final float w, h;
    private final JSONObject data;
    private final boolean hide, fresh;
    private final int bg, bg2, line, txt, mut, good, bad, acc, acc2, ink;
    private final String today;
    private final long diff;

    static Bitmap draw(String type, float w, float h, float density, JSONObject data, boolean systemNight, Date now) {
        Bitmap b = Bitmap.createBitmap(Math.max(1, Math.round(w * density)), Math.max(1, Math.round(h * density)), Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        c.scale(density, density);
        new WidgetRender(c, w, h, data, systemNight, now).run(type);
        return b;
    }

    private WidgetRender(Canvas c, float w, float h, JSONObject data, boolean systemNight, Date now) {
        this.c = c;
        this.w = w;
        this.h = h;
        this.data = data;
        String mode = data == null ? "auto" : data.optString("mode", "dark");
        boolean dark = mode.equals("auto") ? systemNight : !mode.equals("light");
        hide = data != null && data.optBoolean("hide");
        bg = dark ? 0xFF111826 : 0xFFFFFFFF;
        bg2 = dark ? 0xFF1B2740 : 0xFFE8EEF7;
        line = dark ? 0xFF26344D : 0xFFD5DEEC;
        txt = dark ? 0xFFE8EEF8 : 0xFF0F172A;
        mut = dark ? 0xFF93A2BC : 0xFF58688A;
        good = dark ? 0xFF4ADE80 : 0xFF0B7A3E;
        bad = dark ? 0xFFFB7185 : 0xFFC81E45;
        int a0 = color(data == null ? "" : data.optString("acc"), 0xFF22D3EE), b0 = color(data == null ? "" : data.optString("acc2"), 0xFFA3E635);
        acc = legible(a0, bg, dark ? 2 : 1.4);
        acc2 = legible(b0, bg, dark ? 2 : 1.4);
        ink = dark ? legible(a0, bg, 4.5) : mix(acc, 0xFF0B1220, .5f);
        today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(now);
        fresh = data != null && data.optString("at").startsWith(today.substring(0, 7)); // 달이 바뀐 뒤 앱을 안 열었으면 증감을 숨김
        diff = fresh ? data.optLong("diff") : 0;
    }

    private void run(String type) {
        if (type.equals("quick")) { quick(); return; }
        if (type.equals("spend")) { spend(); return; }
        if (data == null) { empty(type, "앱을 한 번 열면", "내용이 표시돼요"); return; }
        switch (type) {
            case "pill": pill(); break;
            case "flower": flower(); break;
            case "budget": budget(); break;
            case "goal": goal(); break;
            case "mix": mixCard(); break;
            case "save": save(); break;
            case "events": events(); break;
            case "accts": accounts(); break;
            case "cap": cap(); break;
            case "caps": caps(); break;
            default: total();
        }
    }

    /* ── 총 자산 ── */
    private void total() {
        RectF r = card();
        double[] t = nums(data.optJSONArray("trend"));
        boolean chart = h >= 100 && t.length > 1 && !hide;
        if (chart) {
            double lo = Double.MAX_VALUE, hi = -Double.MAX_VALUE;
            for (double v : t) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
            float top = h - Math.min(70, h * .42f), bot = h - 12, step = r.width() / (t.length - 1);
            Path p = new Path();
            for (int i = 0; i < t.length; i++) {
                float x = r.left + step * i, y = hi > lo ? (float) (bot - (t[i] - lo) / (hi - lo) * (bot - top)) : (top + bot) / 2;
                if (i == 0) p.moveTo(x, y); else p.lineTo(x, y);
            }
            Path a = new Path(p);
            a.lineTo(r.right, r.bottom);
            a.lineTo(r.left, r.bottom);
            a.close();
            c.save();
            Path clip = new Path();
            clip.addRoundRect(r, 24, 24, Path.Direction.CW);
            c.clipPath(clip);
            Paint f = fill(acc);
            f.setShader(new LinearGradient(0, top, 0, r.bottom, alpha(acc, 110), alpha(acc, 10), Shader.TileMode.CLAMP));
            c.drawPath(a, f);
            c.drawPath(p, stroke(ink, 2.5f));
            c.restore();
        }
        float y = chart ? 26 : h / 2 - 20;
        text("총 자산", 18, y, 12, w * .45f, 0, mut, false);
        stamp(y);
        text(won(data.optDouble("total")), 18, y + 28, 25, w - 36, 0, txt, true);
        text(delta(diff), 18, y + 46, 12, w - 36, 0, deltaColor(diff), true);
    }

    private void pill() {
        float ph = Math.min(h - 4, 64), top = (h - ph) / 2;
        RectF r = new RectF(2, top, w - 2, top + ph);
        c.drawRoundRect(r, ph / 2, ph / 2, fill(bg));
        c.drawRoundRect(r, ph / 2, ph / 2, stroke(line, 1));
        float cr = ph / 2 - 8, cx = r.left + 8 + cr, cy = r.centerY();
        c.drawCircle(cx, cy, cr, grad(cx - cr, cy - cr, cx + cr, cy + cr));
        text("₩", cx, cy + cr * .36f, cr, cr * 2, 1, on(acc), true);
        float x = cx + cr + 12, right = r.right - ph * .32f, dw = w > 200 ? Math.min(76, w * .26f) : 0;
        text("총 자산", x, cy - 6, 11, right - x - dw, 0, mut, false);
        text(won(data.optDouble("total")), x, cy + 15, 18, right - x - dw - 6, 0, txt, true);
        if (dw > 0) text(diff == 0 ? "" : arrow(diff), right, cy + 14, 12, dw, 2, deltaColor(diff), true);
    }

    private void flower() {
        float s = Math.min(w, h) / 2 - 2, cx = w / 2, cy = h / 2;
        Path p = new Path();
        for (int i = 0; i <= 360; i += 2) {
            double a = Math.toRadians(i), rr = s * (.925 + .075 * Math.cos(a * 9));
            float x = (float) (cx + rr * Math.sin(a)), y = (float) (cy - rr * Math.cos(a));
            if (i == 0) p.moveTo(x, y); else p.lineTo(x, y);
        }
        p.close();
        c.drawPath(p, grad(cx - s, cy - s, cx + s, cy + s));
        int o = on(mix(acc, acc2, .5f));
        text("총 자산", cx, cy - s * .3f, s * .19f, s * 1.3f, 1, alpha(o, 200), false);
        text(shortWon(data.optDouble("total")), cx, cy + s * .14f, s * .42f, s * 1.5f, 1, o, true);
        text(!fresh ? "" : diff == 0 ? "변화 없음" : arrow(diff), cx, cy + s * .46f, s * .19f, s * 1.2f, 1, alpha(o, 220), true);
    }

    /* ── 예산 · 목표 ── */
    private void budget() {
        JSONObject b = data.optJSONObject("budget");
        if (b == null) { empty("budget", "예산을 정하면", "남은 돈이 보여요"); return; }
        boolean same = b.optString("ym").equals(today.substring(0, 7));
        double limit = b.optDouble("limit"), used = same ? b.optDouble("used") : 0, left = limit - used, p = limit > 0 ? used / limit : 0;
        float s = Math.min(w, h) / 2 - 2, cx = w / 2, cy = h / 2, sw = s * .15f, rr = s - sw / 2 - s * .07f;
        c.drawCircle(cx, cy, s, fill(bg));
        c.drawCircle(cx, cy, s - .5f, stroke(line, 1));
        int col = p > 1 ? bad : p >= .8 ? 0xFFF59E0B : acc;
        c.drawCircle(cx, cy, rr, stroke(bg2, sw));
        float sweep = (float) (360 * Math.max(0, Math.min(1, p > 1 ? 1 : 1 - p)));
        if (sweep > 0) c.drawArc(new RectF(cx - rr, cy - rr, cx + rr, cy + rr), -90, sweep, false, stroke(col, sw));
        text(left < 0 ? "예산 초과" : "남은 예산", cx, cy - s * .22f, s * .17f, s * 1.1f, 1, mut, false);
        text(shortWon(Math.abs(left)), cx, cy + s * .14f, s * .36f, s * 1.3f, 1, left < 0 ? bad : txt, true);
        text(same ? (p > 9.99 ? "999%+" : Math.round(p * 100) + "%") + " 사용" : "새 달이에요", cx, cy + s * .42f, s * .17f, s, 1, mut, false);
    }

    private void goal() {
        JSONObject g = data.optJSONObject("goal");
        if (g == null) { empty("goal", "목표를 정하면", "달성률이 보여요"); return; }
        float s = Math.min(w, h) / 2 - 3, cx = w / 2, cy = h / 2, p = (float) Math.max(0, Math.min(100, g.optDouble("p"))) / 100;
        c.drawPath(hex(cx, cy, s, s * .28f), fill(bg));
        Path in = hex(cx, cy, s * .88f, s * .24f);
        c.drawPath(in, stroke(bg2, s * .12f));
        PathMeasure m = new PathMeasure(in, false);
        Path part = new Path();
        if (p > 0 && m.getSegment(0, m.getLength() * p, part, true)) {
            Paint q = stroke(acc, s * .12f);
            q.setShader(new LinearGradient(cx - s, cy - s, cx + s, cy + s, acc, acc2, Shader.TileMode.CLAMP));
            c.drawPath(part, q);
        }
        text(g.optString("n"), cx, cy - s * .26f, s * .18f, s * 1.1f, 1, mut, false);
        text((int) Math.floor(g.optDouble("p")) + "%", cx, cy + s * .18f, s * .48f, s * 1.3f, 1, txt, true);
        text(p >= 1 ? "달성했어요!" : shortWon(g.optDouble("cur")) + " / " + shortWon(g.optDouble("target")), cx, cy + s * .46f, s * .16f, s * 1.2f, 1, p >= 1 ? good : mut, false);
    }

    /** 위쪽 꼭짓점에서 시작하는 둥근 육각형 */
    private static Path hex(float cx, float cy, float r, float round) {
        float[][] v = new float[6][2];
        for (int i = 0; i < 6; i++) {
            double a = Math.toRadians(60 * i);
            v[i][0] = (float) (cx + r * Math.sin(a));
            v[i][1] = (float) (cy - r * Math.cos(a));
        }
        Path p = new Path();
        float t = round / r / 2;
        for (int i = 0; i <= 6; i++) {
            float[] a = v[(i + 5) % 6], b = v[i % 6], n = v[(i + 1) % 6];
            float ix = b[0] + (a[0] - b[0]) * t, iy = b[1] + (a[1] - b[1]) * t, ox = b[0] + (n[0] - b[0]) * t, oy = b[1] + (n[1] - b[1]) * t;
            float mx = (ix + 2 * b[0] + ox) / 4, my = (iy + 2 * b[1] + oy) / 4;
            if (i == 0) { p.moveTo(mx, my); p.quadTo((b[0] + ox) / 2, (b[1] + oy) / 2, ox, oy); }
            else if (i == 6) { p.lineTo(ix, iy); p.quadTo((ix + b[0]) / 2, (iy + b[1]) / 2, mx, my); }
            else { p.lineTo(ix, iy); p.quadTo(b[0], b[1], ox, oy); }
        }
        return p;
    }

    /* ── 구성 · 월별 저축 ── */
    private void mixCard() {
        card();
        JSONArray a = data.optJSONArray("mix");
        double sum = 0;
        for (int i = 0; a != null && i < a.length(); i++) sum += a.optJSONObject(i).optDouble("v");
        if (sum <= 0) { center("자산을 입력하면 구성이 보여요"); return; }
        float s = Math.min(h - 28, w * .42f), cx = 14 + s / 2, cy = h / 2, sw = s * .17f, rr = s / 2 - sw / 2, a0 = -90;
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            float sweep = (float) (o.optDouble("v") / sum * 360), gap = a.length() > 1 ? Math.min(3, sweep * .3f) : 0;
            Paint q = stroke(color(o.optString("c"), acc), sw);
            q.setStrokeCap(Paint.Cap.BUTT);
            c.drawArc(new RectF(cx - rr, cy - rr, cx + rr, cy + rr), a0 + gap / 2, sweep - gap, false, q);
            a0 += sweep;
        }
        text("총 자산", cx, cy - s * .05f, Math.max(9, s * .1f), s * .5f, 1, mut, false);
        text(shortWon(data.optDouble("total")), cx, cy + s * .12f, s * .17f, s * .56f, 1, txt, true);
        int n = Math.min(a.length(), Math.max(1, (int) ((h - 20) / 20)));
        float x = 14 + s + 16, y = cy - n * 10 + 14, right = w - 16;
        for (int i = 0; i < n; i++, y += 20) {
            JSONObject o = a.optJSONObject(i);
            c.drawRoundRect(new RectF(x, y - 9, x + 9, y), 3, 3, fill(color(o.optString("c"), acc)));
            text(o.optString("n"), x + 15, y, 12, right - x - 53, 0, txt, false);
            text(Math.round(o.optDouble("v") / sum * 100) + "%", right, y, 12, 36, 2, mut, true);
        }
    }

    private void save() {
        card();
        JSONArray a = data.optJSONArray("save");
        text("월별 저축·투자", 18, 26, 12, w * .6f, 0, mut, false);
        if (a == null || a.length() == 0) return;
        double hi = 0, lo = 0;
        for (int i = 0; i < a.length(); i++) { double v = a.optJSONObject(i).optDouble("v"); hi = Math.max(hi, v); lo = Math.min(lo, v); }
        text(shortWon(a.optJSONObject(a.length() - 1).optDouble("v")), w - 18, 28, 17, w * .4f, 2, txt, true);
        if (hi == 0 && lo == 0) { center("저축을 입력하면 막대가 보여요"); return; }
        float top = 42, bot = h - 28, bw = (w - 32) / a.length(), span = (float) (hi - lo), zero = top + (float) (hi / span) * (bot - top);
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            double v = o.optDouble("v");
            float cx = 16 + bw * (i + .5f), hw = Math.min(14, bw * .32f), y = zero - (float) (v / span) * (bot - top);
            boolean last = i == a.length() - 1;
            RectF b = new RectF(cx - hw, Math.min(y, zero - 3), cx + hw, Math.max(y, zero));
            c.drawRoundRect(b, 5, 5, v < 0 ? fill(bad) : last ? grad(b.left, b.top, b.left, b.bottom + 1) : fill(alpha(acc, 105)));
            text(o.optString("m"), cx, h - 12, 11, bw, 1, last ? txt : mut, last);
        }
    }

    /* ── 목록 ── */
    private void events() {
        card();
        text("다가오는 일정", 18, 26, 12, w * .6f, 0, mut, false);
        JSONArray a = data.optJSONArray("events");
        int max = Math.max(1, (int) ((h - 38) / 32)), n = 0;
        float y = 38;
        for (int i = 0; a != null && i < a.length() && n < max; i++) {
            JSONObject o = a.optJSONObject(i);
            String d = o.optString("d");
            if (d.compareTo(today) < 0) continue; // 앱을 열지 않은 사이 지난 일정은 숨김
            long left = days(d);
            boolean mat = o.optString("k").equals("mat");
            c.drawRoundRect(new RectF(16, y + 3, 62, y + 25), 11, 11, fill(alpha(mat ? acc2 : acc, 45)));
            text(left == 0 ? "오늘" : "D-" + left, 39, y + 18, 11, 42, 1, txt, true);
            float aw = Math.min(84, w * .28f);
            text(Integer.parseInt(d.substring(5, 7)) + "월 " + Integer.parseInt(d.substring(8)) + "일", 70, y + 26, 10, w * .4f, 0, mut, false);
            float used = text(shortWon(o.optDouble("a")), w - 18, y + 19, 13, aw, 2, mat ? good : txt, true);
            text(o.optString("t"), 70, y + 13, 12, w - 70 - 18 - used - 8, 0, txt, false);
            y += 32;
            n++;
        }
        if (n == 0) center("예정된 일정이 없어요");
    }

    private void accounts() {
        card();
        JSONArray a = data.optJSONArray("accts");
        text("내 계좌", 18, 26, 12, w * .3f, 0, mut, false);
        if (a == null || a.length() == 0) { center("계좌를 추가하면 잔액이 보여요"); return; }
        text(won(data.optDouble("total")), w - 18, 28, 16, w * .6f, 2, txt, true);
        int n = Math.min(a.length(), Math.max(1, (int) ((h - 46) / 30)));
        float y = 38;
        for (int i = 0; i < n; i++, y += 30) {
            JSONObject o = a.optJSONObject(i);
            int col = color(o.optString("c"), acc);
            c.drawRoundRect(new RectF(16, y + 3, 40, y + 27), 8, 8, fill(col));
            text(o.optString("b"), 28, y + 19.5f, 12, 20, 1, on(col), true);
            String v = w < 230 && !hide ? shortNum(o.optDouble("v")) : won(o.optDouble("v"));
            float used = text(v, w - 18, y + 19, 13, w * .5f, 2, o.optDouble("v") < 0 ? bad : txt, true);
            text(o.optString("n"), 48, y + 19, 13, w - 48 - 18 - used - 8, 0, txt, false);
        }
    }

    /* ── 연간 한도 ── */
    /** {쓴 금액, 남은 금액, 남은 달 월평균(없으면 -1)}. 앱을 안 열고 달이나 해가 바뀌어도 오늘 기준으로 다시 계산 */
    private double[] capNow(JSONObject k) {
        int y = Integer.parseInt(today.substring(0, 4)), m = Integer.parseInt(today.substring(5, 7)), n = 0;
        boolean same = k.optInt("y") == y;
        double used = same ? k.optDouble("used", 0) : 0, rest = k.optDouble("limit", 0) - used;
        JSONArray left = k.optJSONArray("left");
        if (!same) n = 13 - m;
        else for (int i = 0; left != null && i < left.length(); i++) if (left.optInt(i) >= m) n++;
        return new double[]{used, rest, n > 0 ? Math.floor(Math.max(0, rest) / n) : -1};
    }

    private String capDone(JSONObject k, double rest) { return rest < 0 ? "한도 초과" : k.optString("k").equals("pay") ? "다 채웠어요" : "다 썼어요"; }

    private void cap() {
        JSONArray a = data.optJSONArray("caps");
        JSONObject k = null;
        for (int i = 0; a != null && i < a.length(); i++) if (a.optJSONObject(i).optString("id").equals(data.optString("cap"))) k = a.optJSONObject(i);
        if (k == null) { empty("cap", "앱을 한 번 열면", "한도가 보여요"); return; }
        double[] v = capNow(k);
        double limit = k.optDouble("limit", 0), full = Math.max(limit, v[0]);
        float s = Math.min(w, h) / 2 - 2, cx = w / 2, cy = h / 2, sw = s * .17f, rr = s - sw / 2 - s * .06f, at = -90;
        c.drawCircle(cx, cy, s, fill(bg));
        c.drawCircle(cx, cy, s - .5f, stroke(line, 1));
        c.drawCircle(cx, cy, rr, stroke(bg2, sw));
        JSONArray p = k.optJSONArray("parts");
        for (int i = 0; v[0] > 0 && p != null && i < p.length(); i++) {
            float sweep = (float) (p.optJSONObject(i).optDouble("v", 0) / full * 360);
            if (sweep <= 0) continue;
            Paint q = stroke(color(p.optJSONObject(i).optString("c"), acc), sw);
            q.setStrokeCap(Paint.Cap.BUTT);
            c.drawArc(new RectF(cx - rr, cy - rr, cx + rr, cy + rr), at, Math.max(1.5f, sweep), false, q);
            at += sweep;
        }
        text(k.optString("n"), cx, cy - s * .24f, s * .17f, s * 1.05f, 1, mut, false);
        text(shortWon(Math.abs(v[1])), cx, cy + s * .13f, s * .36f, s * 1.2f, 1, v[1] < 0 ? bad : txt, true);
        text(v[1] <= 0 ? capDone(k, v[1]) : v[2] >= 0 ? "남음 · 월 " + shortWon(v[2]) : "남음", cx, cy + s * .4f, s * .17f, s * 1.15f, 1, v[1] < 0 ? bad : mut, false);
    }

    private void caps() {
        card();
        JSONArray a = data.optJSONArray("caps");
        if (a == null || a.length() == 0) { center("앱을 한 번 열면 한도가 보여요"); return; }
        int n = Math.min(a.length(), Math.max(1, (int) ((h - 16) / 38)));
        float y = h / 2 - n * 19;
        for (int i = 0; i < n; i++, y += 38) {
            JSONObject k = a.optJSONObject(i);
            double[] v = capNow(k);
            double full = Math.max(k.optDouble("limit", 0), v[0]);
            float right = w - 18, used = text(v[1] <= 0 ? capDone(k, v[1]) : shortWon(v[1]) + " 남음", right, y + 17, 13, w * .42f, 2, v[1] < 0 ? bad : txt, true);
            float avg = w >= 230 && v[1] > 0 && v[2] >= 0 ? text("월 " + shortWon(v[2]), right - used - 8, y + 17, 11, w * .24f, 2, mut, false) + 8 : 0;
            text(k.optString("n"), 18, y + 17, 13, w - 36 - used - avg - 8, 0, txt, false);
            RectF b = new RectF(18, y + 24, right, y + 31);
            c.drawRoundRect(b, 3.5f, 3.5f, fill(bg2));
            JSONArray p = k.optJSONArray("parts");
            Path clip = new Path();
            clip.addRoundRect(b, 3.5f, 3.5f, Path.Direction.CW);
            c.save();
            c.clipPath(clip);
            float x = b.left;
            for (int j = 0; v[0] > 0 && p != null && j < p.length(); j++) {
                float pw = (float) (p.optJSONObject(j).optDouble("v", 0) / full * b.width());
                if (pw <= 0) continue;
                c.drawRect(x, b.top, x + Math.max(1.5f, pw), b.bottom, fill(color(p.optJSONObject(j).optString("c"), acc)));
                x += pw;
            }
            c.restore();
        }
    }

    /* ── 지출 적기 ── */
    private void spend() {
        JSONObject s = data == null ? null : data.optJSONObject("spend");
        float ph = Math.min(h - 4, 64), top = (h - ph) / 2, cy = h / 2;
        RectF r = new RectF(2, top, w - 2, top + ph);
        c.drawRoundRect(r, ph / 2, ph / 2, fill(bg));
        c.drawRoundRect(r, ph / 2, ph / 2, stroke(line, 1));
        boolean wide = w >= 170;
        float bw = s == null ? w - 14 : wide ? Math.min(150, w * .44f) : ph - 10;
        RectF b = new RectF(7, top + 5, 7 + bw, top + ph - 5);
        c.drawRoundRect(b, ph / 2, ph / 2, grad(b.left, b.top, b.right, b.bottom));
        int col = on(mix(acc, acc2, .4f));
        boolean label = bw >= 70;
        float x = label ? b.left + 24 : b.centerX();
        Paint q = stroke(col, 2.2f);
        c.drawLine(x - 7, cy, x + 7, cy, q);
        c.drawLine(x, cy - 7, x, cy + 7, q);
        if (label) text("지출 적기", x + 14, cy + 5, 14, b.right - x - 24, 0, col, true);
        if (s == null) return;
        double day = s.optString("d").equals(today) ? s.optDouble("day", 0) : 0, month = s.optString("ym").equals(today.substring(0, 7)) ? s.optDouble("month", 0) : 0;
        float right = r.right - ph * .32f, room = right - b.right - 10;
        text("오늘 " + (w < 230 ? shortWon(day) : won(day)), right, cy - 2, 15, room, 2, txt, true);
        text("이번 달 " + shortWon(month), right, cy + 15, 11, room, 2, mut, false);
    }

    /* ── 빠른 실행 ── */
    private void quick() {
        float ph = Math.min(h - 4, 64), top = (h - ph) / 2, cy = h / 2;
        RectF r = new RectF(2, top, w - 2, top + ph);
        c.drawRoundRect(r, ph / 2, ph / 2, fill(bg));
        c.drawRoundRect(r, ph / 2, ph / 2, stroke(line, 1));
        String[] n = {"입력", "계좌", "자산"};
        float bw = w / 3;
        c.drawRoundRect(new RectF(7, top + 5, bw - 1, top + ph - 5), ph / 2, ph / 2, grad(7, top, bw, top + ph));
        for (int i = 0; i < 3; i++) {
            int col = i == 0 ? on(mix(acc, acc2, .4f)) : txt;
            float x = bw * i + bw / 2 - Math.min(19, bw * .24f), tx = x + Math.min(14, bw * .2f);
            Paint q = stroke(col, 2);
            if (i == 0) { c.drawLine(x - 6, cy, x + 6, cy, q); c.drawLine(x, cy - 6, x, cy + 6, q); }
            else if (i == 1) { c.drawRoundRect(new RectF(x - 8, cy - 6, x + 8, cy + 6), 3, 3, q); c.drawLine(x - 8, cy - 1.5f, x + 8, cy - 1.5f, q); }
            else { Path p = new Path(); p.moveTo(x - 8, cy + 5); p.lineTo(x - 2, cy - 1); p.lineTo(x + 2, cy + 2); p.lineTo(x + 8, cy - 6); c.drawPath(p, q); }
            text(n[i], tx, cy + 5, 14, bw * (i + 1) - tx - 4, 0, col, true);
        }
    }

    /* ── 공통 ── */
    private RectF card() {
        RectF r = new RectF(1, 1, w - 1, h - 1);
        c.drawRoundRect(r, 24, 24, fill(bg));
        c.drawRoundRect(r, 24, 24, stroke(line, 1));
        return r;
    }

    private void empty(String type, String a, String b) {
        float cx = w / 2, cy = h / 2, s = Math.min(w, h) / 2 - 2;
        boolean small = type.equals("budget") || type.equals("goal") || type.equals("flower") || type.equals("cap");
        if (type.equals("goal")) c.drawPath(hex(cx, cy, s, s * .28f), fill(bg));
        else if (small) c.drawCircle(cx, cy, s, fill(bg));
        else card();
        float size = small ? s * .19f : 13, mw = small ? s * 1.5f : w - 32;
        text(a, cx, cy - 2, size, mw, 1, mut, false);
        text(b, cx, cy + size + 3, size, mw, 1, mut, false);
    }

    private void center(String s) { text(s, w / 2, h / 2 + 12, 13, w - 32, 1, mut, false); }

    private void stamp(float y) { // 오늘 갱신된 값이 아니면 기준일 표시
        String at = data.optString("at");
        if (at.length() == 10 && !at.equals(today)) text(Integer.parseInt(at.substring(5, 7)) + "." + Integer.parseInt(at.substring(8)) + " 기준", w - 18, y, 11, w * .4f, 2, mut, false);
    }

    private float text(String s, float x, float y, float size, float max, int align, int color, boolean bold) {
        if (max <= 4 || s.isEmpty()) return 0;
        TextPaint p = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
        p.setTypeface(Typeface.create("sans-serif", bold ? Typeface.BOLD : Typeface.NORMAL));
        p.setColor(color);
        p.setTextSize(size);
        float tw = p.measureText(s);
        if (tw > max) { // 굵은 글자(금액)는 자르지 않고 줄이기만, 이름은 85%까지 줄인 뒤 말줄임
            float z = size * max / tw * .98f;
            p.setTextSize(bold ? z : Math.max(size * .85f, z));
            while (bold && z > 1 && p.measureText(s) > max) p.setTextSize(z *= .96f);
            tw = p.measureText(s);
            if (tw > max && !bold) {
                int n = p.breakText(s, true, max - p.measureText("…"), null);
                if (n > 0 && n < s.length() && Character.isLowSurrogate(s.charAt(n))) n--;
                s = s.substring(0, n).trim() + "…";
            }
        }
        p.setTextAlign(align == 0 ? Paint.Align.LEFT : align == 1 ? Paint.Align.CENTER : Paint.Align.RIGHT);
        c.drawText(s, x, y, p);
        return Math.min(tw, max);
    }

    private static Paint fill(int color) { Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); p.setColor(color); return p; }

    private static Paint stroke(int color, float width) {
        Paint p = fill(color);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(width);
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setStrokeJoin(Paint.Join.ROUND);
        return p;
    }

    private Paint grad(float x0, float y0, float x1, float y1) {
        Paint p = fill(acc);
        p.setShader(new LinearGradient(x0, y0, x1, y1, acc, acc2, Shader.TileMode.CLAMP));
        return p;
    }

    private static double[] nums(JSONArray a) {
        double[] r = new double[a == null ? 0 : a.length()];
        for (int i = 0; i < r.length; i++) r[i] = a.optDouble(i, 0);
        return r;
    }

    private static int color(String s, int def) { try { return s.isEmpty() ? def : Color.parseColor(s); } catch (Exception e) { return def; } }

    /** 고른 색이 배경에 묻히면 대비가 min 이상이 될 때까지만 보정 (앱 화면과 같은 규칙) */
    private static int legible(int color, int bg, double min) {
        double b = lum(bg);
        int to = b < .2 ? 0xFFFFFFFF : 0xFF000000, out = color;
        for (int i = 0; i <= 20; i++) {
            out = mix(color, to, i / 20f);
            double x = lum(out);
            if ((Math.max(x, b) + .05) / (Math.min(x, b) + .05) >= min) break;
        }
        return out;
    }

    private static double lum(int c) { return .2126 * lin(Color.red(c)) + .7152 * lin(Color.green(c)) + .0722 * lin(Color.blue(c)); }

    private static double lin(int v) { double x = v / 255.0; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }

    private static int alpha(int color, int a) { return (color & 0xFFFFFF) | a << 24; }

    private static int mix(int a, int b, float t) {
        return Color.rgb(Math.round(Color.red(a) * (1 - t) + Color.red(b) * t), Math.round(Color.green(a) * (1 - t) + Color.green(b) * t), Math.round(Color.blue(a) * (1 - t) + Color.blue(b) * t));
    }

    /** 색 위의 글자색. 밝은 색이거나 흰 글자의 대비가 3이 안 되면 검게 (앱 화면과 같은 규칙) */
    static int on(int color) { return .299 * Color.red(color) + .587 * Color.green(color) + .114 * Color.blue(color) > 150 || 1.05 / (lum(color) + .05) < 3 ? 0xFF04141A : 0xFFFFFFFF; }

    private String won(double v) { return hide ? "•••••" : NumberFormat.getIntegerInstance(Locale.KOREA).format(Math.round(v)) + "원"; }

    private String shortWon(double v) { return hide ? "•••" : shortNum(v); }

    static String shortNum(double v) {
        double a = Math.abs(v);
        String s = v < 0 ? "-" : "";
        if (a >= 9.95e12) return s + NumberFormat.getIntegerInstance(Locale.KOREA).format(Math.round(a / 1e12)) + "조";
        if (a >= 9.9995e11) return s + unit(a / 1e12) + "조";
        if (a >= 9.95e8) return s + NumberFormat.getIntegerInstance(Locale.KOREA).format(Math.round(a / 1e8)) + "억";
        if (a >= 99995000) return s + unit(a / 1e8) + "억";
        if (a >= 1e4 && a < 99500) return s + unit(a / 1e4) + "만";
        if (a >= 1e4) return s + NumberFormat.getIntegerInstance(Locale.KOREA).format(Math.round(a / 1e4)) + "만";
        return NumberFormat.getIntegerInstance(Locale.KOREA).format(Math.round(v)) + "원";
    }

    private static String unit(double v) {
        String s = String.format(Locale.US, "%.1f", v);
        return s.endsWith(".0") ? s.substring(0, s.length() - 2) : s;
    }

    private String arrow(long d) { return hide ? "•••" : (d > 0 ? "▲ " : "▼ ") + shortNum(Math.abs(d)); }

    private String delta(long d) { return hide || !fresh ? "" : d == 0 ? "이번 달 변화 없음" : "이번 달 " + arrow(d); }

    private int deltaColor(long d) { return hide || d == 0 ? mut : d > 0 ? good : bad; }

    private long days(String d) { return Math.round((time(d) - time(today)) / 864e5); }

    private static long time(String d) {
        Calendar k = Calendar.getInstance();
        k.clear();
        k.set(Integer.parseInt(d.substring(0, 4)), Integer.parseInt(d.substring(5, 7)) - 1, Integer.parseInt(d.substring(8)));
        return k.getTimeInMillis();
    }
}
