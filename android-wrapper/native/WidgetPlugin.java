package com.berich.app;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.graphics.Bitmap;
import android.os.Build;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;

@CapacitorPlugin(name = "BerichWidget")
public class WidgetPlugin extends Plugin {

    /** 앱의 최신 자료를 저장하고 놓여 있는 위젯을 모두 다시 그림 */
    @PluginMethod
    public void sync(PluginCall call) {
        try {
            Widgets.store(getContext(), call.getString("json", ""));
            Widgets.updateAll(getContext());
            call.resolve();
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    /** 홈 화면에 위젯 추가 창 띄우기 (안드로이드 8 이상) */
    @PluginMethod
    public void pin(PluginCall call) {
        try {
            Widgets.Type t = Widgets.Type.of(call.getString("type", ""));
            boolean ok = false;
            if (t != null && Build.VERSION.SDK_INT >= 26) {
                AppWidgetManager m = AppWidgetManager.getInstance(getContext());
                ok = m != null && m.isRequestPinAppWidgetSupported() && m.requestPinAppWidget(new ComponentName(getContext(), t.cls), null, null);
            }
            JSObject r = new JSObject();
            r.put("ok", ok);
            call.resolve(r);
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    @PluginMethod
    public void preview(PluginCall call) {
        try {
            Widgets.Type t = Widgets.Type.of(call.getString("type", ""));
            if (t == null) { call.reject("type"); return; }
            Bitmap b = Widgets.bitmap(getContext(), t, Widgets.load(getContext()), t.w, t.h, 2);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            b.compress(Bitmap.CompressFormat.PNG, 100, out);
            JSObject r = new JSObject();
            r.put("png", Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP));
            call.resolve(r);
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    /** 위젯을 눌러 앱을 켰다면 열 화면 이름 */
    @PluginMethod
    public void launchView(PluginCall call) {
        JSObject r = new JSObject();
        r.put("view", take(getActivity().getIntent()));
        call.resolve(r);
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        String v = take(intent);
        if (v.isEmpty()) return;
        JSObject r = new JSObject();
        r.put("view", v);
        notifyListeners("open", r, true);
    }

    private static String take(Intent i) {
        if (i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return "";
        String v = i.getStringExtra(Widgets.EXTRA_VIEW);
        i.removeExtra(Widgets.EXTRA_VIEW);
        return v == null ? "" : v;
    }
}
