package com.berich.app;
import static org.junit.Assert.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import android.app.*; import android.content.*;
import com.capacitorjs.plugins.localnotifications.*;
import com.getcapacitor.*;
import java.util.*; import org.json.*; import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.*; import org.robolectric.shadows.*;
/** 알림: 앱이 실제로 만든 자료(브라우저에서 JSON.stringify(ntfList())를 app/src/test/resources/ntf.json 으로 저장)를 공식 플러그인에 그대로 넣어, 정해진 시각에 예약되고 내용대로 뜨는지 */
@RunWith(RobolectricTestRunner.class)
public class NtfTest {
  Context x; NotificationStorage st; LocalNotificationManager m; JSArray src; NotificationManager nm; ShadowAlarmManager al;
  @Before public void up() throws Exception { x = RuntimeEnvironment.getApplication(); st = new NotificationStorage(x); m = new LocalNotificationManager(st, null, x, CapConfig.loadDefault(x)); m.createNotificationChannel();
    src = new JSArray(new String(getClass().getResourceAsStream("/ntf.json").readAllBytes(), "UTF-8")); nm = x.getSystemService(NotificationManager.class); al = Shadows.shadowOf(x.getSystemService(AlarmManager.class)); nm.createNotificationChannel(new NotificationChannel("berich", "일정 알림", 3)); }
  PluginCall call(JSArray a) { PluginCall c = mock(PluginCall.class); when(c.getArray("notifications")).thenReturn(a); return c; }
  List<LocalNotification> go() { PluginCall c = call(src); List<LocalNotification> l = LocalNotification.buildNotificationList(c); assertNotNull(l); assertNotNull(m.schedule(c, l)); verify(c, never()).reject(anyString()); st.appendNotifications(l); return l; }
  void check() throws Exception { java.text.SimpleDateFormat f = new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'"); f.setTimeZone(TimeZone.getTimeZone("UTC")); List<Long> e = new ArrayList<>(), g = new ArrayList<>(); long now = System.currentTimeMillis();
    for (int i = 0; i < src.length(); i++) { long t = f.parse(src.getJSONObject(i).getJSONObject("schedule").getString("at")).getTime(); assertTrue(t > now); e.add(t); } for (ShadowAlarmManager.ScheduledAlarm a : al.getScheduledAlarms()) g.add(a.triggerAtTime); Collections.sort(e); Collections.sort(g); assertEquals(e, g); }
  @Test @Config(sdk = 34) public void schedulesAtExactTimes14() throws Exception { go(); check(); }
  @Test @Config(sdk = 30) public void schedulesAtExactTimes11() throws Exception { go(); check(); }
  @Test @Config(sdk = 34) public void showsTextIconAndOpensView() throws Exception { go(); int n = 0;
    for (ShadowAlarmManager.ScheduledAlarm a : new ArrayList<>(al.getScheduledAlarms())) { Intent i = Shadows.shadowOf(a.operation).getSavedIntent(); new TimedNotificationPublisher().onReceive(x, i); n++; }
    assertEquals(src.length(), n); ShadowNotificationManager s = Shadows.shadowOf(nm); assertEquals(src.length(), s.size());
    for (int i = 0; i < src.length(); i++) { JSONObject o = src.getJSONObject(i); Notification t = s.getNotification(o.getInt("id")); assertNotNull(t); assertEquals(o.getString("title"), t.extras.getString("android.title")); assertEquals(o.getString("body"), t.extras.getString("android.text")); assertEquals("berich", t.getChannelId()); assertEquals(R.drawable.ic_stat_berich, t.getSmallIcon().getResId()); assertNotNull(x.getDrawable(t.getSmallIcon().getResId()));
      Intent tap = Shadows.shadowOf(t.contentIntent).getSavedIntent(); JSObject d = m.handleNotificationActionPerformed(tap, st); assertEquals(o.getJSONObject("extra").getString("view"), d.getJSONObject("notification").getJSONObject("extra").getString("view")); assertEquals("tap", d.getString("actionId")); }
    assertEquals(0, st.getSavedNotifications().size()); }
  @Test @Config(sdk = 34) public void cancelRemovesAllAndPendingMatches() throws Exception { go(); assertEquals(src.length(), st.getSavedNotifications().size()); JSObject p = LocalNotification.buildLocalNotificationPendingList(st.getSavedNotifications()); JSArray ids = new JSArray(); JSONArray l = p.getJSONArray("notifications"); for (int i = 0; i < l.length(); i++) ids.put(new JSObject().put("id", l.getJSONObject(i).getInt("id")));
    PluginCall c = call(ids); m.cancel(c); verify(c).resolve(); assertEquals(0, st.getSavedNotifications().size()); assertEquals(0, al.getScheduledAlarms().size()); }
  @Test @Config(sdk = 34) public void rebootRestores() throws Exception { go(); for (ShadowAlarmManager.ScheduledAlarm a : new ArrayList<>(al.getScheduledAlarms())) x.getSystemService(AlarmManager.class).cancel(a.operation); assertEquals(0, al.getScheduledAlarms().size()); new LocalNotificationRestoreReceiver().onReceive(x, new Intent(Intent.ACTION_BOOT_COMPLETED)); assertEquals(src.length(), al.getScheduledAlarms().size()); }
}
