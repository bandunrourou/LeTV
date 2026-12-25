package com.letv.webview;

import android.app.Activity;
import android.widget.FrameLayout;

/**
 * 手机版（mobile flavor）软解模块桩：不引入 libVLC，APK 保持极小体积。
 * 接口与 bigscreen flavor 的 {@code src/bigscreen/java/.../SoftDecoder.java} 保持一致，
 * 前端通过 {如 LeTVBridge.softAvailable()} 得到 false，不会触发软解回退。
 */
public class SoftDecoder {

    public interface Host {
        void onSoftExit();
        void onSoftNav(int delta);
    }

    public SoftDecoder(Activity activity, FrameLayout root, Host host) {
    }

    public boolean isAvailable() {
        return false;
    }

    public boolean isActive() {
        return false;
    }

    public void play(String url, String title) {
    }

    public void stop() {
    }

    public boolean handleKey(String action) {
        return false;
    }

    public void release() {
    }
}
