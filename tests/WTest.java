package com.berich.app;
import static org.junit.Assert.*;
import android.app.Application; import android.app.PendingIntent; import android.appwidget.*; import android.content.*; import android.graphics.Bitmap; import android.os.Bundle; import android.view.*; import android.widget.*;
import java.io.*; import java.text.SimpleDateFormat; import java.util.*;
import org.json.*; import org.junit.Test; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.*; import org.robolectric.shadows.*;
@RunWith(RobolectricTestRunner.class) @Config(sdk = 34) @GraphicsMode(GraphicsMode.Mode.NATIVE)
public class WTest {
  static final String OUT = System.getProperty("out");
  static Date NOW; static { try { NOW = new SimpleDateFormat("yyyy-MM-dd").parse("2026-12-10"); } catch (Exception e) {} }
  static String S = "{'v':1,'at':'2026-12-10','hide':false,'mode':'dark','acc':'#22d3ee','acc2':'#a3e635','total':128450000,'diff':1850000,'trend':[96e6,98e6,101e6,103e6,107e6,109e6,112e6,115e6,118e6,122e6,126.6e6,128.45e6],"
   + "'mix':[{'n':'예금','c':'#3987e5','v':52e6},{'n':'투자','c':'#c98500','v':38e6},{'n':'적금','c':'#199e70','v':24e6},{'n':'입출금','c':'#d55181','v':14.45e6}],"
   + "'save':[{'m':'7월','v':1200000},{'m':'8월','v':1500000},{'m':'9월','v':900000},{'m':'10월','v':1700000},{'m':'11월','v':1400000},{'m':'12월','v':1850000}],"
   + "'budget':{'ym':'2026-12','limit':1200000,'used':540000},'goal':{'n':'내 집 마련','p':64.2,'cur':128450000,'target':200000000},"
   + "'events':[{'d':'2026-12-12','k':'tr','t':'월급통장 → 적금','a':500000},{'d':'2026-12-25','k':'mat','t':'정기예금 만기','a':20592000},{'d':'2027-01-05','k':'tr','t':'월급통장 → 투자','a':300000}],"
   + "'cap':'perk','spend':{'d':'2026-12-10','day':23400,'ym':'2026-12','month':1820495},'caps':[{'id':'perk','n':'임직원 할인','k':'use','y':2026,'limit':6000000,'used':3650900,'left':[12],'parts':[{'c':'#3987e5','v':2400900},{'c':'#199e70','v':1250000}]},{'id':'pen','n':'연금저축·IRP','k':'pay','y':2026,'limit':9000000,'used':7500000,'left':[12],'parts':[{'c':'#3987e5','v':6000000},{'c':'#199e70','v':1500000}]},{'id':'isa','n':'ISA','k':'pay','y':2026,'limit':20000000,'used':20000000,'left':[],'parts':[{'c':'#3987e5','v':20000000}]}],"
   + "'accts':[{'n':'정기예금','b':'국','c':'#c98500','v':52e6},{'n':'증권 계좌','b':'미','c':'#d55181','v':38e6},{'n':'자유적금','b':'신','c':'#3987e5','v':24e6},{'n':'월급통장','b':'토','c':'#199e70','v':14450000}]}";
  static void png(String n, Bitmap b) throws Exception { try (OutputStream o = new FileOutputStream(OUT + "/" + n + ".png")) { b.compress(Bitmap.CompressFormat.PNG, 100, o); } }
  static JSONObject j(String s) throws Exception { return new JSONObject(s.replace('\'', '"')); }
  @Test public void previews() throws Exception { for (Widgets.Type t : Widgets.Type.values()) png("widget_" + t, WidgetRender.draw(t.name(), t.w, t.h, 2.5f, j(S), true, NOW)); }
  @Test public void variants() throws Exception {
    JSONObject L = j(S).put("mode", "light").put("acc", "#7c3aed").put("acc2", "#ec4899"), H = j(S).put("hide", true);
    JSONObject X = j(S).put("total", 1e15).put("diff", -999999999999999L).put("goal", j("{'n':'아주아주긴이름의목표아주아주긴이름','p':100,'cur':1e15,'target':1e15}")).put("budget", j("{'ym':'2026-12','limit':1000000,'used':99999999999}")).put("save", j("{'a':[{'m':'7월','v':-500000},{'m':'8월','v':900000},{'m':'9월','v':0},{'m':'10월','v':-100},{'m':'11월','v':1e12},{'m':'12월','v':-3e11}]}").getJSONArray("a"));
    X.getJSONArray("accts").getJSONObject(0).put("n", "아주아주긴이름의자유입출금통장").put("v", -1e15); X.getJSONArray("events").getJSONObject(0).put("t", "아주아주긴이름의자유입출금통장 → 아주아주긴이름").put("a", 1e15); X.getJSONArray("mix").getJSONObject(0).put("n", "아주아주긴이름의자유입출금통장");
    X.put("cap", "pen"); X.getJSONObject("spend").put("day", 1e15).put("month", 1e15); X.getJSONArray("caps").getJSONObject(0).put("n", "아주아주긴이름의연간한도이름").put("used", 0).put("limit", 1e15).put("left", new JSONArray("[12]")); X.getJSONArray("caps").getJSONObject(1).put("n", "아주아주긴이름의연간한도이름").put("used", 1e15);
    for (Widgets.Type t : Widgets.Type.values()) {
      png("L_" + t, WidgetRender.draw(t.name(), t.w, t.h, 1.5f, L, true, NOW)); png("H_" + t, WidgetRender.draw(t.name(), t.w, t.h, 1.5f, H, true, NOW)); png("X_" + t, WidgetRender.draw(t.name(), t.w, t.h, 1.5f, X, true, NOW)); png("N_" + t, WidgetRender.draw(t.name(), t.w, t.h, 1.5f, null, true, NOW));
      png("E_" + t, WidgetRender.draw(t.name(), t.w, t.h, 1.5f, j("{'mode':'auto','at':'2026-12-01','budget':null,'goal':null,'trend':[0],'mix':[],'save':[],'events':[],'accts':[]}"), true, NOW));
      png("S_" + t, WidgetRender.draw(t.name(), t.w * .66f, Math.max(48, t.h * .72f), 1.5f, j(S), true, NOW)); png("B_" + t, WidgetRender.draw(t.name(), t.w * 1.3f, t.h * 1.7f, 1.5f, j(S), true, NOW));
      for (float w : new float[]{40, 110, 411, 900}) for (float h : new float[]{40, 58, 110, 300, 900}) WidgetRender.draw(t.name(), w, h, 1, X, false, NOW);
    }
    // 앱을 안 열고 달이 바뀐 경우
    png("M_budget", WidgetRender.draw("budget", 140, 140, 1.5f, j(S), true, new SimpleDateFormat("yyyy-MM-dd").parse("2027-01-02"))); png("M_events", WidgetRender.draw("events", 280, 140, 1.5f, j(S), true, new SimpleDateFormat("yyyy-MM-dd").parse("2027-01-02"))); for (String t : new String[]{"cap", "caps", "spend"}) png("M_" + t, WidgetRender.draw(t, Widgets.Type.of(t).w, Widgets.Type.of(t).h, 1.5f, j(S), true, new SimpleDateFormat("yyyy-MM-dd").parse("2027-01-02")));
    png("M_total", WidgetRender.draw("total", 280, 130, 1.5f, j(S), true, new SimpleDateFormat("yyyy-MM-dd").parse("2027-01-02")));
  }
  @Test public void darkAccent() throws Exception { String[][] c = {{"dark", "#000080", "#000000"}, {"light", "#ffffff", "#ffff00"}}; for (int i = 0; i < 2; i++) for (Widgets.Type t : Widgets.Type.values()) png("C" + i + "_" + t, WidgetRender.draw(t.name(), t.w, t.h, 1.5f, j(S).put("mode", c[i][0]).put("acc", c[i][1]).put("acc2", c[i][2]), true, NOW)); }
  /** 어떤 색 위에서도 글자가 보여야 함 (대비 3 이상). 선명한 초록 위 흰 글자처럼 묻히지 않게 */
  @Test public void textOnAnyColor() throws Exception {
    for (int i = 0; i < 4913; i++) { int r = Math.min(255, i % 17 * 16), g = Math.min(255, i / 17 % 17 * 16), b = Math.min(255, i / 289 * 16), c = android.graphics.Color.rgb(r, g, b); double x = android.graphics.Color.luminance(c), y = android.graphics.Color.luminance(WidgetRender.on(c)), k = (Math.max(x, y) + .05) / (Math.min(x, y) + .05); assertTrue(String.format("#%06x 대비 %.2f", c & 0xFFFFFF, k), k >= 3); }
    JSONObject G = j(S).put("acc", "#1fd11f").put("acc2", "#19c219"); for (Widgets.Type t : new Widgets.Type[]{Widgets.Type.pill, Widgets.Type.flower, Widgets.Type.spend, Widgets.Type.quick}) png("G_" + t, WidgetRender.draw(t.name(), t.w, t.h, 1.5f, G, true, NOW));
  }
  static Bitmap at(String t, JSONObject d, String day) throws Exception { return WidgetRender.draw(t, Widgets.Type.of(t).w, Widgets.Type.of(t).h, 1.5f, d, true, new SimpleDateFormat("yyyy-MM-dd").parse(day)); }
  /** 앱을 열지 않고 날·달·해가 바뀌어도 오늘 기준으로 다시 계산한 그림과 같아야 함 */
  @Test public void capAndSpendFollowToday() throws Exception {
    String k = "{'at':'%s','mode':'dark','cap':'a','caps':[{'id':'a','n':'가','k':'use','y':%d,'limit':1200000,'used':%d,'left':%s,'parts':[{'c':'#3987e5','v':%d}]}],'spend':{'d':'%s','day':%d,'ym':'%s','month':%d}}";
    JSONObject old = j(String.format(k, "2026-10-05", 2026, 300000, "[10,11,12]", 300000, "2026-10-05", 7000, "2026-10", 90000));
    JSONObject dec = j(String.format(k, "2026-12-02", 2026, 300000, "[12]", 300000, "2026-12-02", 0, "2026-12", 0)), nxt = j(String.format(k, "2027-03-01", 2027, 0, "[3,4,5,6,7,8,9,10,11,12]", 0, "2027-03-01", 0, "2027-03", 0));
    JSONObject day = j(String.format(k, "2026-10-06", 2026, 300000, "[10,11,12]", 300000, "2026-10-06", 0, "2026-10", 90000));
    for (String t : new String[]{"cap", "caps", "spend"}) { assertTrue(t + " 12월", at(t, old, "2026-12-02").sameAs(at(t, dec, "2026-12-02"))); assertTrue(t + " 새해", at(t, old, "2027-03-01").sameAs(at(t, nxt, "2027-03-01"))); assertTrue(t + " 다음 날", at(t, old, "2026-10-06").sameAs(at(t, day, "2026-10-06"))); assertFalse(t + " 달 비교", at(t, old, "2026-10-05").sameAs(at(t, old, "2026-12-02"))); }
    // 고른 한도에 따라 다른 그림, 옛 버전이 남긴 자료(한도 없음)에서는 안내
    JSONObject two = j(S); assertFalse(at("cap", two, "2026-12-10").sameAs(at("cap", j(S).put("cap", "isa"), "2026-12-10"))); JSONObject prev = j(S); prev.remove("caps"); prev.remove("cap"); prev.remove("spend");
    for (String t : new String[]{"cap", "caps", "spend"}) assertFalse(t, at(t, prev, "2026-12-10").sameAs(at(t, two, "2026-12-10")));
  }
  /** 앱이 실제로 만든 위젯 자료(JSON 폴더)를 모든 위젯·여러 크기로 그림 */
  @Test public void realData() throws Exception {
    File[] fs = new File(OUT + "/../json").listFiles(); if (fs == null) return; Date d = new SimpleDateFormat("yyyy-MM-dd").parse("2026-02-10");
    for (File f : fs) { JSONObject o = new JSONObject(new String(java.nio.file.Files.readAllBytes(f.toPath()), "UTF-8"));
      for (Widgets.Type t : Widgets.Type.values()) { png("R_" + f.getName().charAt(0) + "_" + t, WidgetRender.draw(t.name(), t.w, t.h, 1.5f, o, true, d)); for (float w : new float[]{60, 180, 411}) for (float h : new float[]{50, 110, 400}) WidgetRender.draw(t.name(), w, h, 1, o, false, d); } }
  }
  @Test public void providersAndClicks() throws Exception {
    Application x = RuntimeEnvironment.getApplication(); ShadowAppWidgetManager m = Shadows.shadowOf(AppWidgetManager.getInstance(x));
    Map<Widgets.Type, Integer> ids = new HashMap<>();
    for (Widgets.Type t : Widgets.Type.values()) {
      android.content.pm.ActivityInfo r = x.getPackageManager().getReceiverInfo(new ComponentName(x, t.cls), android.content.pm.PackageManager.GET_META_DATA); assertEquals(x.getResources().getIdentifier("widget_" + t, "xml", x.getPackageName()), r.metaData.getInt("android.appwidget.provider"));
      ids.put(t, m.createWidget((Class) t.cls, t == Widgets.Type.quick ? R.layout.widget_quick : R.layout.widget_image));
    }
    Widgets.store(x, S.replace('\'', '"')); Widgets.updateAll(x);
    for (Widgets.Type t : Widgets.Type.values()) {
      View v = m.getViewFor(ids.get(t)); ImageView i = v.findViewById(R.id.widget_img); assertNotNull(t.name(), i.getDrawable());
      int[] b = t == Widgets.Type.quick ? new int[]{R.id.widget_a, R.id.widget_b, R.id.widget_c} : new int[]{R.id.widget_img}; String[] e = t == Widgets.Type.quick ? new String[]{"input", "acct", "assets"} : new String[]{t.view};
      for (int k = 0; k < b.length; k++) { assertTrue(v.findViewById(b[k]).performClick()); ShadowLooper.idleMainLooper(); Intent n = Shadows.shadowOf(x).getNextStartedActivity(); assertEquals(t.name(), e[k], n.getStringExtra("berich_view")); }
    }
  }
}
