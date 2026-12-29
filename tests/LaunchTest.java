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
}
