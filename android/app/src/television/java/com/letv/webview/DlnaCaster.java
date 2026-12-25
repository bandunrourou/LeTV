package com.letv.webview;

import android.content.Context;

/**
 * 电视版（television flavor）投屏空实现桩。
 * 电视本身即是播放终端，不需要 DLNA/UPnP 投屏；保留与手机版/平板版一致的类签名，
 * 以便 MainActivity 共用，但不含任何 SSDP 发现、SOAP 控制或网络线程代码。
 */
public class DlnaCaster {
    public interface DeviceCallback {
        void onResult(java.util.List<Device> devices);
    }

    public interface ResultCallback {
        void onResult(boolean ok);
    }

    public static class Device {
        public final String name;
        public final String controlUrl;
        public final String serviceType;

        public Device(String name, String controlUrl, String serviceType) {
            this.name = name;
            this.controlUrl = controlUrl;
            this.serviceType = serviceType;
        }
    }

    public DlnaCaster(Context context) {}

    public void shutdown() {}

    public boolean isWifiConnected() {
        return false;
    }

    public void discover(DeviceCallback callback) {
        if (callback != null) callback.onResult(java.util.Collections.<Device>emptyList());
    }

    public void play(Device device, String url, ResultCallback callback) {
        if (callback != null) callback.onResult(false);
    }

    public void stop(Device device) {}
}
