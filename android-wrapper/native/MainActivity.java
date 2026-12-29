package com.berich.app;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ApkInstallerPlugin.class);
        registerPlugin(WidgetPlugin.class);
        // 휴대폰이 정리한 앱을 되살릴 때는 맨 처음 누른 위젯·알림 신호가 다시 오므로 버림 (새로 누른 것은 onNewIntent로 따로 옴)
        if (savedInstanceState != null) setIntent(new Intent(Intent.ACTION_MAIN));
        super.onCreate(savedInstanceState);
    }
}
