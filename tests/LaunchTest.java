package com.berich.app;
import static org.junit.Assert.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import android.content.*; import android.os.Bundle;
import com.getcapacitor.*;
import java.util.*;
import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.android.controller.ActivityController; import org.robolectric.annotation.*; import org.robolectric.shadows.*;
/** 진짜 MainActivity를 띄워서, 위젯·알림을 눌러 연 화면이 딱 한 번만 전해지는지 */
@RunWith(RobolectricTestRunner.class) @Config(sdk = 34, shadows = LaunchTest.Sw.class)
public class LaunchTest {
  /** 시험 환경에 없는 웹 화면 부품만 가짜로 */
  @Implements(android.webkit.ServiceWorkerController.class) public static class Sw { @Implementation public static android.webkit.ServiceWorkerController getInstance() { return mock(android.webkit.ServiceWorkerController.class); } }
  @Before public void up() { android.content.pm.PackageInfo i = new android.content.pm.PackageInfo(); i.packageName = "com.google.android.webview"; i.versionName = "130.0.0.0"; ShadowWebView.setCurrentWebViewPackage(i); }
  /** 앱 화면이 듣기 시작했을 때 전해지는 신호 */
  static List<JSObject> heard(MainActivity a, String plugin, String event) {
    List<JSObject> o = new ArrayList<>(); PluginCall c = mock(PluginCall.class); when(c.getString("eventName")).thenReturn(event); when(c.getCallbackId()).thenReturn("1");
    doAnswer(i -> { o.add(i.getArgument(0)); return null; }).when(c).resolve(any(JSObject.class)); Plugin p = a.getBridge().getPlugin(plugin).getInstance(); p.addListener(c); return o;
  }
  static String view(MainActivity a) { PluginCall c = mock(PluginCall.class); String[] v = {""}; doAnswer(i -> { v[0] = ((JSObject) i.getArgument(0)).getString("view"); return null; }).when(c).resolve(any(JSObject.class)); ((WidgetPlugin) a.getBridge().getPlugin("BerichWidget").getInstance()).launchView(c); return v[0]; }
  /** 앱이 켜지며 옮겨 갈 화면들 */
  static List<String> views(MainActivity a) {
    List<String> o = new ArrayList<>(); for (JSObject j : heard(a, "BerichWidget", "open")) o.add(j.getString("view")); String v = view(a); if (!v.isEmpty()) o.add(v);
    for (JSObject j : heard(a, "LocalNotifications", "localNotificationActionPerformed")) o.add("알림 " + j.getJSObject("notification").getJSObject("extra").getString("view")); return o;
  }
  static Intent widget(String v) { return new Intent("com.berich.app.OPEN_" + v).putExtra(Widgets.EXTRA_VIEW, v); }
  static Intent ntf(String v) { return new Intent(Intent.ACTION_MAIN).putExtra("LocalNotificationId", 7).putExtra("LocalNotificationUserAction", "tap").putExtra("LocalNotficationObject", "{\"id\":7,\"extra\":{\"view\":\"" + v + "\"}}"); }
  static MainActivity open(Intent i, Bundle b) { return Robolectric.buildActivity(MainActivity.class, i).create(b).get(); }

  @Test public void tapOpensItsView() {
    assertEquals(Arrays.asList("log"), views(open(widget("log"), null))); assertEquals(Arrays.asList("알림 acct"), views(open(ntf("acct"), null))); assertEquals(Arrays.asList(), views(open(new Intent(Intent.ACTION_MAIN), null)));
  }
  /** 휴대폰이 앱을 정리한 뒤 아이콘으로 다시 열면, 안드로이드는 맨 처음의 신호를 다시 줌 → 따라가지 않아야 함 */
  @Test public void restoredAppDoesNotJumpAgain() {
    assertEquals("위젯", Arrays.asList(), views(open(widget("log"), new Bundle()))); assertEquals("알림", Arrays.asList(), views(open(ntf("acct"), new Bundle())));
  }
  /** 정리된 앱을 다른 위젯으로 다시 열면 새로 누른 화면으로만 */
  @Test public void restoredByNewTapOpensOnlyNewView() {
    ActivityController<MainActivity> c = Robolectric.buildActivity(MainActivity.class, widget("log")).create(new Bundle()); c.newIntent(widget("assets")); assertEquals(Arrays.asList("assets"), views(c.get()));
    c = Robolectric.buildActivity(MainActivity.class, ntf("acct")).create(new Bundle()); c.newIntent(widget("perk")); assertEquals(Arrays.asList("perk"), views(c.get()));
  }
  /** 안드로이드 15부터: 화면이 시스템 막대·키보드 밑으로 깔리지 않게 예전 방식을 씀 (깔리면 키보드가 적는 칸을 덮음) */
  @Test @Config(sdk = 35) public void keyboardAndBarsDoNotCoverApp() {
    android.util.TypedValue v = new android.util.TypedValue(); MainActivity a = open(new Intent(Intent.ACTION_MAIN), null); assertEquals("목표 버전", 35, a.getApplicationInfo().targetSdkVersion);
    assertTrue(a.getTheme().resolveAttribute(android.R.attr.windowOptOutEdgeToEdgeEnforcement, v, true) && v.data != 0); assertEquals("시스템 막대만큼 비켜야 함", 0, a.getWindow().getAttributes().flags & android.view.WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS);
  }
  /** 휴대폰이 밝은 모드여도 아래 단추 줄은 검은 바탕에 흰 단추 */
  @Test @Config(sdk = {28, 30, 34, 35}, qualifiers = "notnight") public void systemButtonsStayVisible() {
    android.view.Window w = open(new Intent(Intent.ACTION_MAIN), null).getWindow(); assertEquals(android.graphics.Color.BLACK, w.getNavigationBarColor()); assertFalse(androidx.core.view.WindowCompat.getInsetsController(w, w.getDecorView()).isAppearanceLightNavigationBars());
  }
  /** 키보드가 올라오면 그 높이만큼 앱 화면을 줄이고, 내려가면 되돌림. 웹 화면에는 이미 줄인 만큼을 다시 알리지 않음 (두 번 줄면 안 됨) */
  @Test @Config(sdk = {30, 34, 35}) public void keyboardShrinksApp() {
    MainActivity a = open(new Intent(Intent.ACTION_MAIN), null); android.view.View web = a.getBridge().getWebView(), box = (android.view.View) web.getParent(); List<androidx.core.view.WindowInsetsCompat> got = new ArrayList<>();
    androidx.core.view.ViewCompat.setOnApplyWindowInsetsListener(web, (v, in) -> { got.add(in); return in; }); int bars = androidx.core.view.WindowInsetsCompat.Type.systemBars(), ime = androidx.core.view.WindowInsetsCompat.Type.ime();
    for (int[] k : new int[][]{{600, 600, 0, 0}, {0, 0, 0, 90}, {550, 550, 0, 0}, {60, 60, 0, 30}}) {
      androidx.core.view.ViewCompat.dispatchApplyWindowInsets(box, new androidx.core.view.WindowInsetsCompat.Builder().setInsets(bars, androidx.core.graphics.Insets.of(0, 48, 0, 90)).setInsets(ime, androidx.core.graphics.Insets.of(0, 0, 0, k[0])).build());
      assertEquals("줄인 높이", k[1], box.getPaddingBottom()); assertEquals(0, box.getPaddingTop()); androidx.core.view.WindowInsetsCompat w = got.get(got.size() - 1); assertEquals("웹 화면에 남은 키보드", k[2], w.getInsets(ime).bottom); assertEquals("위쪽 여백은 그대로", 48, w.getInsets(bars).top); assertEquals("아래 막대", k[3], w.getInsets(bars).bottom);
    }
    assertEquals(android.view.WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE, a.getWindow().getAttributes().softInputMode & android.view.WindowManager.LayoutParams.SOFT_INPUT_MASK_ADJUST);
  }
}
