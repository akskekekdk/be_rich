package com.berich.app;
import static org.junit.Assert.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import android.app.Application; import android.appwidget.AppWidgetManager; import android.content.*; import android.net.Uri; import android.provider.Settings;
import com.getcapacitor.*;
import java.io.*; import java.net.*; import java.util.*;
import org.json.JSONObject; import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.*;
/** 앱 안 업데이트(내려받기·설치 화면)와 여러 안드로이드 버전의 위젯 */
@RunWith(RobolectricTestRunner.class) @Config(sdk = 34) @GraphicsMode(GraphicsMode.Mode.NATIVE)
public class InstallTest {
  Application x; ApkInstallerPlugin p; ServerSocket s; byte[] apk = new byte[300000]; String base;
  @Before public void up() throws Exception { x = RuntimeEnvironment.getApplication(); java.lang.reflect.Field f = androidx.core.content.FileProvider.class.getDeclaredField("sCache"); f.setAccessible(true); ((Map) f.get(null)).clear(); /* 앞 테스트의 임시 폴더 경로를 기억하지 않게 함 */ Bridge b = mock(Bridge.class); when(b.getContext()).thenReturn(x); p = spy(new ApkInstallerPlugin()); p.setBridge(b); new Random(1).nextBytes(apk);
    s = new ServerSocket(0, 50, InetAddress.getByName("127.0.0.1")); base = "http://127.0.0.1:" + s.getLocalPort();
    Thread t = new Thread(() -> { while (!s.isClosed()) try { Socket c = s.accept(); new Thread(() -> serve(c)).start(); } catch (IOException e) { return; } }); t.setDaemon(true); t.start(); }
  void serve(Socket c) { try (Socket k = c) { BufferedReader r = new BufferedReader(new InputStreamReader(k.getInputStream())); String path = r.readLine().split(" ")[1], l; while ((l = r.readLine()) != null && !l.isEmpty()) {} OutputStream o = k.getOutputStream();
      if (path.equals("/go")) o.write(("HTTP/1.1 302 Found\r\nLocation: " + base + "/ok\r\nContent-Length: 0\r\nConnection: close\r\n\r\n").getBytes());
      else if (path.equals("/no")) o.write("HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".getBytes());
      else { o.write(("HTTP/1.1 200 OK\r\nContent-Length: " + apk.length + "\r\nConnection: close\r\n\r\n").getBytes()); o.write(apk, 0, path.equals("/cut") ? 100000 : apk.length); } o.flush(); } catch (Exception e) {} }
  @After public void down() throws Exception { s.close(); }
  PluginCall run(String path) { PluginCall c = mock(PluginCall.class); when(c.getString("url")).thenReturn(path == null ? null : base + path); p.install(c); return c; }
  void allow(boolean b) { Shadows.shadowOf(x.getPackageManager()).setCanRequestPackageInstalls(b); }
  @Test public void downloadsAndOpensInstaller() throws Exception { allow(true); for (String u : new String[]{"/ok", "/go"}) { PluginCall c = run(u); verify(c, timeout(8000)).resolve(); Intent i = Shadows.shadowOf(x).getNextStartedActivity(); assertEquals("application/vnd.android.package-archive", i.getType()); assertTrue((i.getFlags() & Intent.FLAG_GRANT_READ_URI_PERMISSION) != 0);
      byte[] got = java.nio.file.Files.readAllBytes(new File(x.getCacheDir(), "update/berich.apk").toPath()); assertArrayEquals(apk, got); }
    long n = mockingDetails(p).getInvocations().stream().filter(v -> v.getMethod().getName().equals("notifyListeners")).count(); assertTrue("진행률 " + n, n > 2 && n <= 202); }
  @Test public void brokenDownloadsNeverOpenInstaller() { allow(true); for (String u : new String[]{"/cut", "/no"}) { PluginCall c = run(u); verify(c, timeout(8000)).reject(anyString()); verify(c, never()).resolve(); assertNull(u, Shadows.shadowOf(x).getNextStartedActivity()); }
    PluginCall ok = run("/ok"); verify(ok, timeout(8000)).resolve(); assertNotNull("실패 뒤 다시 시도", Shadows.shadowOf(x).getNextStartedActivity()); }
  @Test public void asksPermissionFirst() { allow(false); PluginCall c = run("/ok"); verify(c).reject("permission"); assertEquals(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Shadows.shadowOf(x).getNextStartedActivity().getAction()); verify(run(null)).reject("no url"); }
  /** 안드로이드 8·11·15에서 위젯을 모두 그리고 눌러 열 수 있음, 기기 다크/라이트를 따름 */
  @Test @Config(sdk = {26, 30, 35}) public void widgetsOnOldAndNewAndroid() throws Exception { AppWidgetManager w = AppWidgetManager.getInstance(x); org.robolectric.shadows.ShadowAppWidgetManager m = Shadows.shadowOf(w); Widgets.store(x, WTest.S.replace('\'', '"').replace("\"dark\"", "\"auto\""));
    for (Widgets.Type t : Widgets.Type.values()) { int id = m.createWidget((Class) t.cls, t == Widgets.Type.quick ? R.layout.widget_quick : R.layout.widget_image); Widgets.update(x, w, id, t); assertNotNull(((android.widget.ImageView) m.getViewFor(id).findViewById(R.id.widget_img)).getDrawable()); }
    JSONObject d = Widgets.load(x); RuntimeEnvironment.setQualifiers("+night"); int n = Widgets.bitmap(x, Widgets.Type.total, d, 280, 130, 1).getPixel(140, 8); RuntimeEnvironment.setQualifiers("+notnight"); int l = Widgets.bitmap(x, Widgets.Type.total, d, 280, 130, 1).getPixel(140, 8); assertEquals(0xFF111826, n); assertEquals(0xFFFFFFFF, l); }
}
