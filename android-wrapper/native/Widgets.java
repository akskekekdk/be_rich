package com.berich.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.os.Bundle;
import android.widget.RemoteViews;
import java.util.Date;
import org.json.JSONObject;

/** 홈 화면 위젯. 앱이 보내 준 자료를 그림으로 그려서 보여 줌 */
public final class Widgets {
    static final String EXTRA_VIEW = "berich_view";

    /** 종류, 위젯 클래스, 눌렀을 때 열 화면, 기본 크기(dp) */
    enum Type {
        total(Total.class, "assets", 280, 130), pill(Pill.class, "dash", 280, 64), flower(Flower.class, "dash", 140, 140),
        budget(Budget.class, "dash", 140, 140), goal(Goal.class, "assets", 140, 140), mix(Mix.class, "assets", 280, 130),
        save(Save.class, "dash", 280, 130), events(Events.class, "acct", 280, 140), accts(Accts.class, "acct", 280, 200), quick(Quick.class, "input", 280, 64),
        spend(Spend.class, "log", 280, 64), cap(Cap.class, "perk", 140, 140), caps(Caps.class, "perk", 280, 140);

        final Class<?> cls;
        final String view;
        final int w, h;

        Type(Class<?> cls, String view, int w, int h) { this.cls = cls; this.view = view; this.w = w; this.h = h; }

        static Type of(String s) { for (Type t : values()) if (t.name().equals(s)) return t; return null; }
    }

    static void store(Context x, String json) { x.getSharedPreferences("berich_widget", 0).edit().putString("json", json).apply(); }

    static JSONObject load(Context x) {
        try { return new JSONObject(x.getSharedPreferences("berich_widget", 0).getString("json", "")); } catch (Exception e) { return null; }
    }

    static void updateAll(Context x) {
        AppWidgetManager m = AppWidgetManager.getInstance(x);
        if (m == null) return;
        for (Type t : Type.values()) for (int id : m.getAppWidgetIds(new ComponentName(x, t.cls))) update(x, m, id, t);
    }

    static void update(Context x, AppWidgetManager m, int id, Type t) {
        Bundle o = m.getAppWidgetOptions(id);
        JSONObject d = load(x);
        // 세로 화면은 최소 폭 × 최대 높이, 가로 화면은 최대 폭 × 최소 높이로 놓임
        RemoteViews port = view(x, t, d, size(o, AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, t.w), size(o, AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, t.h));
        RemoteViews land = view(x, t, d, size(o, AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, t.w), size(o, AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, t.h));
        m.updateAppWidget(id, new RemoteViews(land, port));
    }

    private static int size(Bundle o, String key, int def) { int v = o == null ? 0 : o.getInt(key, 0); return v > 0 ? Math.max(40, Math.min(900, v)) : def; }

    static Bitmap bitmap(Context x, Type t, JSONObject d, float w, float h, float density) {
        boolean night = (x.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        float dens = (float) Math.min(density, Math.sqrt(600000 / (w * h))); // 위젯 그림 용량 한도를 넘지 않게 제한
        return WidgetRender.draw(t.name(), w, h, dens, d, night, new Date());
    }

    private static RemoteViews view(Context x, Type t, JSONObject d, int w, int h) {
        boolean quick = t == Type.quick;
        RemoteViews v = new RemoteViews(x.getPackageName(), quick ? R.layout.widget_quick : R.layout.widget_image);
        v.setImageViewBitmap(R.id.widget_img, bitmap(x, t, d, w, h, x.getResources().getDisplayMetrics().density));
        if (quick) {
            v.setOnClickPendingIntent(R.id.widget_a, open(x, "input"));
            v.setOnClickPendingIntent(R.id.widget_b, open(x, "acct"));
            v.setOnClickPendingIntent(R.id.widget_c, open(x, "assets"));
        } else v.setOnClickPendingIntent(R.id.widget_img, open(x, t.view));
        return v;
    }

    private static PendingIntent open(Context x, String view) {
        Intent i = new Intent(x, MainActivity.class).setAction("com.berich.app.OPEN_" + view).putExtra(EXTRA_VIEW, view)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(x, view.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    public abstract static class Base extends AppWidgetProvider {
        private Type type() { for (Type t : Type.values()) if (t.cls == getClass()) return t; return Type.total; }

        @Override
        public void onUpdate(Context x, AppWidgetManager m, int[] ids) { for (int id : ids) update(x, m, id, type()); }

        @Override
        public void onAppWidgetOptionsChanged(Context x, AppWidgetManager m, int id, Bundle o) { update(x, m, id, type()); }
    }

    public static class Total extends Base {}
    public static class Pill extends Base {}
    public static class Flower extends Base {}
    public static class Budget extends Base {}
    public static class Goal extends Base {}
    public static class Mix extends Base {}
    public static class Save extends Base {}
    public static class Events extends Base {}
    public static class Accts extends Base {}
    public static class Quick extends Base {}
    public static class Spend extends Base {}
    public static class Cap extends Base {}
    public static class Caps extends Base {}

    private Widgets() {}
}
