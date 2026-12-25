package com.letv.webview;

import android.content.Context;

/**
 * 电视版（television flavor）本地转发代理空实现桩。
 * 本地 HLS→MPEG-TS 代理仅用于「手机推流给电视」的投屏场景；
 * 电视版直接在本机解码播放，因此不打包任何代理服务代码。
 */
public class LocalProxyServer {
    public LocalProxyServer(Context context) {}

    public boolean isRunning() {
        return false;
    }

    public String getLocalIp() {
        return null;
    }

    public boolean isWifiConnected() {
        return false;
    }

    public String proxyUrlFor(String originalUrl) {
        return null;
    }

    public synchronized boolean start() {
        return false;
    }

    public synchronized void stop() {}
}
