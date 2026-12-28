package com.berich.app;
import static org.junit.Assert.*;
import android.graphics.*; import java.lang.reflect.*; import java.text.SimpleDateFormat; import java.util.*;
import org.json.*; import org.junit.Test; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.*;
/** 홈 화면 위젯에 무작위 자료·크기·날짜를 넣어 멈춤, 글자 겹침, 밖으로 나감이 없는지 확인. 앱이 만드는 자료 모양(widgetData)과 놓을 수 있는 크기(res/xml)를 따름 */
@RunWith(RobolectricTestRunner.class) @Config(sdk = 34) @GraphicsMode(GraphicsMode.Mode.NATIVE)
public class WFuzzTest {
  static class Rec extends Canvas { // 적힌 글자의 자리를 기록
    final List<RectF> at = new ArrayList<>(); final List<String> s = new ArrayList<>();
    Rec(Bitmap b) { super(b); }
    @Override public void drawText(String t, float x, float y, Paint p) { super.drawText(t, x, y, p); Paint q = new Paint(p); q.setTextAlign(Paint.Align.LEFT); Path g = new Path(); q.getTextPath(t, 0, t.length(), 0, 0, g); RectF r = new RectF(); g.computeBounds(r, true); if (r.isEmpty()) { Rect z = new Rect(); q.getTextBounds(t, 0, t.length(), z); r.set(z); } float w = p.measureText(t), l = p.getTextAlign() == Paint.Align.LEFT ? x : p.getTextAlign() == Paint.Align.CENTER ? x - w / 2 : x - w; at.add(new RectF(l + r.left, y + r.top, l + r.right, y + r.bottom)); s.add(t); }
  }
  static final String[] NAME = {"가", "월급통장", "아주아주긴이름의자유입출금통장입니다", "Emergency fund 2027", "🏠내 집 마련", "👨‍👩‍👧‍👦👨‍👩‍👧‍👦👨‍👩‍👧‍👦👨‍👩‍👧‍👦", "123,456", "ㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋ", "a b c d e f g h i j", "연금저축·IRP"}, COL = {"#3987e5", "#000080", "#ffffff", "#ffff00", "#000000", "#c98500"};
  static long money(Random r) { return (long) (Math.pow(10, r.nextInt(16)) * r.nextDouble()); }
  static String day(Random r, long ms) { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(ms)); }
  static JSONObject data(Random r, long ms) throws Exception {
    JSONObject o = new JSONObject(); String at = day(r, ms), ym = at.substring(0, 7); int year = Integer.parseInt(at.substring(0, 4));
    o.put("v", 1).put("at", at).put("hide", r.nextInt(6) == 0).put("mode", new String[]{"dark", "light", "auto"}[r.nextInt(3)]).put("acc", COL[r.nextInt(6)]).put("acc2", COL[r.nextInt(6)]).put("total", r.nextInt(5) == 0 ? -money(r) : money(r)).put("diff", r.nextInt(4) == 0 ? 0 : r.nextBoolean() ? money(r) : -money(r));
    JSONArray t = new JSONArray(); for (int i = r.nextInt(13); i > 0; i--) t.put(r.nextInt(3) == 0 ? -money(r) : money(r)); o.put("trend", t);
    JSONArray m = new JSONArray(); for (int i = r.nextInt(6); i > 0; i--) m.put(new JSONObject().put("n", NAME[r.nextInt(10)]).put("c", COL[r.nextInt(6)]).put("v", 1 + money(r))); o.put("mix", m);
    JSONArray s = new JSONArray(); for (int i = 1; i <= 6; i++) s.put(new JSONObject().put("m", (r.nextInt(12) + 1) + "월").put("v", r.nextInt(4) == 0 ? 0 : r.nextInt(4) == 0 ? -money(r) : money(r))); o.put("save", s);
    o.put("budget", r.nextInt(4) == 0 ? JSONObject.NULL : new JSONObject().put("ym", ym).put("limit", 1 + money(r)).put("used", money(r)));
    o.put("goal", r.nextInt(4) == 0 ? JSONObject.NULL : new JSONObject().put("n", NAME[r.nextInt(10)]).put("p", r.nextInt(1001) / 10.0).put("cur", r.nextInt(5) == 0 ? -money(r) : money(r)).put("target", 1 + money(r)));
    o.put("spend", new JSONObject().put("d", at).put("day", money(r)).put("ym", ym).put("month", money(r)));
    JSONArray c = new JSONArray(); int n = 1 + r.nextInt(12); for (int i = 0; i < n; i++) { long lim = money(r), a = money(r), b = money(r); JSONArray left = new JSONArray(); for (int q = Integer.parseInt(at.substring(5, 7)) + r.nextInt(2); q <= 12; q++) left.put(q); c.put(new JSONObject().put("id", "c" + i).put("n", NAME[r.nextInt(10)]).put("k", r.nextBoolean() ? "use" : "pay").put("y", year).put("limit", lim).put("used", a + b).put("left", left).put("parts", new JSONArray().put(new JSONObject().put("c", COL[r.nextInt(6)]).put("v", a)).put(new JSONObject().put("c", COL[r.nextInt(6)]).put("v", b)))); } o.put("caps", c).put("cap", "c" + r.nextInt(n));
    JSONArray e = new JSONArray(); long d = ms; for (int i = r.nextInt(12); i > 0; i--) { d += r.nextInt(20) * 86400000L; e.put(new JSONObject().put("d", day(r, d)).put("k", new String[]{"tr", "mat", "sub"}[r.nextInt(3)]).put("t", NAME[r.nextInt(10)] + (r.nextBoolean() ? " → " + NAME[r.nextInt(10)] : " 만기")).put("a", money(r))); } o.put("events", e);
    JSONArray a = new JSONArray(); for (int i = r.nextInt(11); i > 0; i--) a.put(new JSONObject().put("n", NAME[r.nextInt(10)]).put("b", new String[]{"국", "K", "🏠", "₩"}[r.nextInt(4)]).put("c", COL[r.nextInt(6)]).put("v", r.nextInt(4) == 0 ? -money(r) : money(r))); o.put("accts", a);
    if (r.nextInt(5) == 0) for (String k : new String[]{"caps", "cap", "spend"}) o.remove(k); // 옛 버전이 남긴 자료
    return o;
  }
  @Test public void random() throws Exception {
    Constructor<WidgetRender> k = WidgetRender.class.getDeclaredConstructor(Canvas.class, float.class, float.class, JSONObject.class, boolean.class, Date.class); k.setAccessible(true); Method run = WidgetRender.class.getDeclaredMethod("run", String.class); run.setAccessible(true);
    long seed = Long.getLong("fuzz", 1), base = new SimpleDateFormat("yyyy-MM-dd").parse("2026-01-01").getTime(); int count = 0, texts = 0; Map<String, String> bad = new TreeMap<>(); Map<String, Integer> times = new TreeMap<>();
    for (int i = 0; i < 700; i++) for (Widgets.Type t : Widgets.Type.values()) {
      Random r = new Random(seed * 1000003 + i * 31 + t.ordinal()); long ms = base + r.nextInt(1500) * 86400000L + 43200000L; JSONObject o = r.nextInt(40) == 0 ? null : data(r, ms); Date now = new Date(ms + new int[]{0, 0, 0, 1, 3, 40, 400, -2}[r.nextInt(8)] * 86400000L);
      boolean thin = t.h == 64, small = t.w == 140; int w = (small ? 110 : 180) + r.nextInt(small ? 200 : 240), h = thin ? 40 + r.nextInt(80) : 90 + r.nextInt(310); Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888); Rec c = new Rec(b); String why = null;
      try { run.invoke(k.newInstance(c, (float) w, (float) h, o, r.nextBoolean(), now), t.name()); } catch (InvocationTargetException x) { why = "멈춤 " + x.getCause(); }
      for (int p = 0; why == null && p < c.at.size(); p++) { RectF a = c.at.get(p); if (a.left < 0 || a.top < 0 || a.right > w || a.bottom > h) why = "밖으로 나감 '" + c.s.get(p) + "' " + a; if (c.s.get(p).matches(".*(NaN|null|Infinity|∞|�).*")) why = "이상한 글자 '" + c.s.get(p) + "'";
        for (int q = 0; why == null && q < p; q++) { RectF z = c.at.get(q); if (Math.min(a.right, z.right) - Math.max(a.left, z.left) > .3f && Math.min(a.bottom, z.bottom) - Math.max(a.top, z.top) > .3f) why = "겹침 '" + c.s.get(q) + "' · '" + c.s.get(p) + "' " + z + a; } }
      if (why != null) { String key = t + " " + why.split(" ")[0]; times.merge(key, 1, Integer::sum); bad.putIfAbsent(key, w + "×" + h + " (" + i + ") " + why); } count++; texts += c.at.size(); b.recycle();
    }
    System.out.println("위젯 무작위 " + count + "장, 글자 " + texts + "개 " + times); assertTrue(bad.toString(), bad.isEmpty()); assertTrue(texts > count);
  }
}
