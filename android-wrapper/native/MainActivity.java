package com.berich.app;

import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ApkInstallerPlugin.class);
        registerPlugin(WidgetPlugin.class);
        // 휴대폰이 정리한 앱을 되살릴 때는 맨 처음 누른 위젯·알림 신호가 다시 오므로 버림 (새로 누른 것은 onNewIntent로 따로 옴)
        if (savedInstanceState != null) setIntent(new Intent(Intent.ACTION_MAIN));
        // 안드로이드 15부터는 앱 화면이 시스템 막대 밑까지 깔려, 키보드가 적는 칸을 덮고 단추 줄이 앱 메뉴를 가림 → 예전처럼 그 위까지만 쓰게 함
        getTheme().applyStyle(R.style.FitSystemBars, true);
        super.onCreate(savedInstanceState);
        // 상태 표시줄 밑까지 쓰는 화면은 키보드가 올라와도 줄지 않아 적는 칸이 가려짐 → 키보드 높이만큼 직접 줄임
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        ViewCompat.setOnApplyWindowInsetsListener((View) getBridge().getWebView().getParent(), (v, in) -> {
            int keyboard = in.getInsets(WindowInsetsCompat.Type.ime()).bottom;
            v.setPadding(0, 0, 0, keyboard);
            return in.inset(0, 0, 0, keyboard);
        });
    }
}
