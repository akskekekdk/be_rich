package com.berich.app;
import static org.junit.Assert.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import android.app.Activity; import android.appwidget.*; import android.content.*; import android.graphics.*; import android.os.Bundle; import android.util.Base64; import android.widget.ImageView;
import androidx.appcompat.app.AppCompatActivity;
import com.getcapacitor.*;
import org.json.JSONObject; import org.junit.*; import org.junit.runner.RunWith; import org.mockito.ArgumentCaptor; import org.robolectric.*; import org.robolectric.annotation.*; import org.robolectric.shadows.*;
/** 위젯 연결 코드: 앱이 부르는 함수와 위젯을 눌러 여는 동작 */
@RunWith(RobolectricTestRunner.class) @Config(sdk = 34) @GraphicsMode(GraphicsMode.Mode.NATIVE)
public class PluginTest {
  Context x; WidgetPlugin p; AppCompatActivity act; ShadowAppWidgetManager m;
  @Before public void up() { x = RuntimeEnvironment.getApplication(); act = mock(AppCompatActivity.class); Bridge b = mock(Bridge.class); when(b.getContext()).thenReturn(x); when(b.getActivity()).thenReturn(act); p = spy(new WidgetPlugin()); p.setBridge(b); m = Shadows.shadowOf(AppWidgetManager.getInstance(x)); }
  static PluginCall call(String k, String v) { PluginCall c = mock(PluginCall.class); when(c.getString(anyString(), any())).thenAnswer(i -> i.getArgument(0).equals(k) ? v : i.getArgument(1)); return c; }
  static JSObject got(PluginCall c) { ArgumentCaptor<JSObject> a = ArgumentCaptor.forClass(JSObject.class); verify(c).resolve(a.capture()); verify(c, never()).reject(anyString()); return a.getValue(); }
  int px(int id) { ImageView v = m.getViewFor(id).findViewById(R.id.widget_img); Bitmap b = ((android.graphics.drawable.BitmapDrawable) v.getDrawable()).getBitmap(); int h = 7; for (int i = 0; i < b.getWidth(); i += 3) for (int j = 0; j < b.getHeight(); j += 3) h = h * 31 + b.getPixel(i, j); return h; }
  String json(long total, String extra) { return WTest.S.replace('\'', '"').replace("\"total\":128450000", "\"total\":" + total).replace("\"hide\":false", "\"hide\":" + extra); }

  @Test public void syncRedrawsEveryPlacedWidget() {
    int a = m.createWidget((Class) Widgets.Total.class, R.layout.widget_image), b = m.createWidget((Class) Widgets.Total.class, R.layout.widget_image), c = m.createWidget((Class) Widgets.Flower.class, R.layout.widget_image);
    int e = px(a); PluginCall k = call("json", json(1000000, "false")); p.sync(k); verify(k).resolve(); int s1 = px(a), f1 = px(c); assertNotEquals(e, s1); assertEquals(s1, px(b));
    p.sync(call("json", json(2000000, "false"))); assertNotEquals(s1, px(a)); assertNotEquals(f1, px(c)); int s2 = px(a);
    p.sync(call("json", json(2000000, "true"))); int hid = px(a); assertNotEquals(s2, hid); p.sync(call("json", json(9000000, "true"))); assertEquals("가리기 중에는 총액이 바뀌어도 그림이 같아야 함", hid, px(a));
  }
  @Test public void brokenOrMissingDataShowsHint() {
    int a = m.createWidget((Class) Widgets.Budget.class, R.layout.widget_image); int e = px(a);
    for (String s : new String[]{"", "{", "null", "[]"}) { PluginCall k = call("json", s); p.sync(k); verify(k).resolve(); assertEquals(s, e, px(a)); }
  }
  @Test public void resizeKeepsBitmapWithinLimit() {
    p.sync(call("json", json(1, "false"))); AppWidgetManager w = AppWidgetManager.getInstance(x);
    for (Widgets.Type t : Widgets.Type.values()) { int id = m.createWidget((Class) t.cls, t == Widgets.Type.quick ? R.layout.widget_quick : R.layout.widget_image);
      for (int[] z : new int[][]{{40, 40, 60, 60}, {110, 320, 411, 890}, {880, 200, 900, 900}, {0, 0, 0, 0}, {5000, 5000, 9000, 9000}}) { Bundle o = new Bundle(); o.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, z[0]); o.putInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, z[1]); o.putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, z[2]); o.putInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, z[3]); w.updateAppWidgetOptions(id, o); Widgets.update(x, w, id, t);
        for (float d : new float[]{1, 2.6f, 4}) { Bitmap b = Widgets.bitmap(x, t, Widgets.load(x), Math.max(40, Math.min(900, z[0])), Math.max(40, Math.min(900, z[3])), d); assertTrue(t + " " + b.getByteCount(), b.getByteCount() <= 2450000); } } }
  }
  @Test public void previewGivesPngForAllTypesAndRejectsUnknown() {
    for (Widgets.Type t : Widgets.Type.values()) { PluginCall k = call("type", t.name()); p.preview(k); byte[] b = Base64.decode(got(k).getString("png"), Base64.DEFAULT); Bitmap i = BitmapFactory.decodeByteArray(b, 0, b.length); assertEquals(t.w * 2, i.getWidth()); assertEquals(t.h * 2, i.getHeight()); }
    PluginCall k = call("type", "zz"); p.preview(k); verify(k).reject("type");
  }
  /** 줄임 금액 표기가 앱(tests/r16.js의 표)과 같음 */
  @Test public void shortAmountsMatchApp() {
    Object[][] v = {{10000d, "1만"}, {10499d, "1만"}, {10500d, "1.1만"}, {99499d, "9.9만"}, {99500d, "10만"}, {1234567d, "123만"}, {99994999d, "9,999만"}, {99995000d, "1억"}, {149999999d, "1.5억"}, {994999999d, "9.9억"}, {995000000d, "10억"}, {999949999999d, "9,999억"}, {999950000000d, "1조"}, {9949999999999d, "9.9조"}, {9950000000000d, "10조"}, {9999000000000000d, "9,999조"}, {1e16, "10,000조"}};
    for (Object[] o : v) { assertEquals(o[1], WidgetRender.shortNum((Double) o[0])); assertEquals("-" + o[1], WidgetRender.shortNum(-(Double) o[0])); }
    assertEquals("9,999원", WidgetRender.shortNum(9999)); assertEquals("0원", WidgetRender.shortNum(0));
  }
  @Test public void pinReportsSupport() {
    for (boolean ok : new boolean[]{true, false}) { m.setRequestPinAppWidgetSupported(ok); PluginCall k = call("type", "goal"); p.pin(k); assertEquals(ok, got(k).getBool("ok")); }
    PluginCall k = call("type", "zz"); p.pin(k); assertEquals(false, got(k).getBool("ok"));
  }
  @Test public void tapOpensViewOnce() {
    Intent i = new Intent().putExtra(Widgets.EXTRA_VIEW, "acct"); when(act.getIntent()).thenReturn(i);
    PluginCall a = call("", ""); p.launchView(a); assertEquals("acct", got(a).getString("view")); PluginCall b = call("", ""); p.launchView(b); assertEquals("", got(b).getString("view"));
    // 최근 앱 목록에서 다시 연 경우에는 화면을 옮기지 않음
    when(act.getIntent()).thenReturn(new Intent().putExtra(Widgets.EXTRA_VIEW, "acct").addFlags(Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY)); PluginCall c = call("", ""); p.launchView(c); assertEquals("", got(c).getString("view"));
    when(act.getIntent()).thenReturn(null); PluginCall d = call("", ""); p.launchView(d); assertEquals("", got(d).getString("view"));
  }
  @Test public void tapWhileRunningNotifiesOnlyForWidgets() {
    p.handleOnNewIntent(new Intent(Intent.ACTION_MAIN)); p.handleOnNewIntent(null); assertFalse(mockingDetails(p).getInvocations().stream().anyMatch(v -> v.getMethod().getName().equals("notifyListeners")));
    p.handleOnNewIntent(new Intent().putExtra(Widgets.EXTRA_VIEW, "input")); assertTrue(mockingDetails(p).getInvocations().stream().anyMatch(v -> v.getMethod().getName().equals("notifyListeners") && v.getArgument(0).equals("open") && ((JSObject) v.getArgument(1)).getString("view").equals("input") && (Boolean) v.getArgument(2)));
  }
}
