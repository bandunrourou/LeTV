package com.letv.webview;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.hardware.display.DisplayManager;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.view.Display;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.OrientationEventListener;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.List;
import java.util.zip.GZIPInputStream;
import org.json.JSONArray;
import org.json.JSONObject;
import org.json.JSONTokener;

/**
 * LeTV Mobile - 独立版
 * 前端为内置 Web App（file:///android_asset/index.html），无需任何服务端。
 * 通过 LeTVBridge 提供原生网络请求（绕过 CORS）与本地配置存储。
 */
public class MainActivity extends Activity {

    private WebView webView;
    private FrameLayout root;
    private View customView;
    private WebChromeClient.CustomViewCallback customViewCallback;
    private DlnaCaster caster;
    private DlnaCaster.Device castDevice;
    private LocalProxyServer proxy;   // 本地流转发代理：手机代拉流并转 TS，电视直连
    private Button castButton;
    private RotateLockView rotateLockButton;
    private AlertDialog castProgress;
    private AlertDialog castPicker;

    // 横竖屏自动切换：加速度计检测物理方向（Activity 本身锁竖屏，只能靠传感器）
    private OrientationEventListener orientationListener;
    // 持续姿态监测：直接读取加速度传感器，实时判断手机「当前是横置还是竖着」。
    // 与只监听「旋转事件」不同——旋转事件在屏幕方向稳定后不再回调，手机停在横/竖
    // 状态时无法再感知；加速度采样在每个周期都刷新权威姿态，配合常驻对账确保
    // 「横置必进全屏、竖着必退全屏」，即使中途错过旋转事件也能被状态对账纠正。
    private SensorManager sensorManager;
    private Sensor accelerometer;
    private SensorEventListener accelListener;
    private boolean accelRegistered = false;
    private volatile boolean postureLandscape = false;  // 持续采样的实时姿态：true=横置
    private volatile float smoothGx = 0f, smoothGy = 0f, smoothGz = 9.8f;  // 低通滤波后的重力分量（传感器线程写/ Bridge线程读）
    private static final float ACCEL_ALPHA = 0.25f;   // 低通系数：兼顾灵敏与稳定
    // 纯平放阈值：X/Y 水平分量之和低于此值（重力几乎全在 Z 轴、屏幕朝天）才认为横竖无意义。
    // 旧值 4.0 会把「横置但略微倾斜」（躺着/靠着看视频，如 gx≈3.35/gy≈0/gz≈9.2）误判为平放，
    // 导致首次横置姿态始终建立不起来——表现为播放后横置不进全屏、手动旋转一次后才正常。
    private static final float FLAT_G = 1.5f;
    private boolean rotationLocked = false;   // 用户点右上角锁按钮后不再自动切换
    // 是否正在进行真实用户触摸。合成手势绝不能插入用户自己的触摸序列，
    // 否则会打断 seek/点按；由 WebView 的 OnTouchListener 精确跟踪 DOWN/UP/CANCEL。
    private volatile boolean userTouching = false;
    // 合成手势注入节流：User Activation 窗口约 5 秒，无需每个对账周期（500ms）都注入，
    // 否则高频 ACTION_DOWN/UP 会影响 WebView 手势判定。2 秒一次足以维持窗口有效。
    private static final long GESTURE_ARM_INTERVAL_MS = 2000;
    private long lastGestureArmMs = 0;
    private final Handler rotationHandler = new Handler(Looper.getMainLooper());
    private Runnable rotationConfirm;
    private Runnable enterFullscreenRetry;   // 横屏补进轮询：起播时序错位时兜底
    private int enterFullscreenRetryCount;
    // 常驻全屏状态对账：周期性核对「物理方向期望的全屏态」与「实际全屏态」，
    // 不一致就纠正。不依赖方向变化那一瞬间的单次触发，彻底根治
    // "有时可以有时不可以"——只要横屏缺全屏就会补进、竖屏残留全屏就会退出。
    private Runnable fullscreenReconcile;
    private static final long RECONCILE_INTERVAL_MS = 500;
    // 区分「旋转自动进全屏」与「用户手动点播放器全屏」：竖屏对账只自动退出
    // 由旋转触发的全屏，手动全屏始终保留，直到用户自己退出（符合既有策略）。
    private boolean autoFullscreenActive = false;   // 当前全屏是否由旋转自动触发：竖屏据此决定是否自动退出
    private volatile boolean autoEnterPending = false;   // 自动进全屏请求待 showCustomView 消费（桥线程写/UI 线程读）
    private static final String PREF_ROTATE_LOCK = "rotate_lock";
    private ExecutorService pool = Executors.newFixedThreadPool(8);
    private ExecutorService probePool = Executors.newFixedThreadPool(16);
    // 直播批量测速专用池：内置频道多达两百余个，16 并发要排队十几批，
    // 常被 budget 截断导致大量频道没测完。48 并发把排队压到 5 批以内。
    // 与点播择优的 probePool 分开，避免互相挤占。
    private ExecutorService speedPool = Executors.newFixedThreadPool(48);
    // 只负责等待/派发轻量任务，避免占满 probePool 导致探测任务饥饿
    private ExecutorService dispatchPool = Executors.newCachedThreadPool();

    private static final String PREF = "letv_pref";

    // 平板 / TV 横屏版（tablet / television flavor）：Activity 固定横屏，不参与手机端的
    // 加速度姿态自动全屏，改为启用左侧导航 / 宽屏布局 / 遥控器方向键焦点导航。
    private boolean bigScreen = false;

    // 投屏开关（castEnabled）：4.3 电视版为 false，彻底关闭投屏入口、弹窗与本地代理；
    // 手机版与 4.2 平板版为 true。
    private boolean castEnabled = true;

    // 内置软解层（仅 television flavor 基于 libVLC；mobile / tablet 为空实现桩）
    private SoftDecoder softDecoder;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        bigScreen = getResources().getBoolean(R.bool.bigscreen);
        castEnabled = getResources().getBoolean(R.bool.castEnabled);
        root = new FrameLayout(this);
        setContentView(root);

        webView = new WebView(this);
        root.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        // 页面完全来自本地 assets、无远程 HTML 注入入口。红牛等源的 CDN 会直接 RST
        // Java 网络栈的 TLS 指纹，只能由 WebView 内核用 XHR 访问，因此放开本地页跨域。
        s.setAllowUniversalAccessFromFileURLs(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        // 页面自带 width=device-width 视口；开启 overview 会在部分机型整体缩放页面，
        // 导致按钮变小、触摸坐标与可见位置偏移（表现为"点按钮没反应"）。
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(false);
        // 固定 100% 文字缩放，避免部分 OEM 系统字体大小设置撑乱固定 px 布局。
        s.setTextZoom(100);
        s.setDatabaseEnabled(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        }

        webView.addJavascriptInterface(new Bridge(), "LeTVBridge");

        // 跟踪用户真实触摸：合成手势注入时必须并入用户激活窗口，
        // 但绝不能打断用户自己的触摸序列（seek/点击）。
        webView.setOnTouchListener(new View.OnTouchListener() {
            @Override public boolean onTouch(View v, MotionEvent ev) {
                int a = ev.getActionMasked();
                if (a == MotionEvent.ACTION_DOWN) userTouching = true;
                else if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) userTouching = false;
                return false;   // 不消费，交给 WebView 正常处理
            }
        });

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                // 只加载本地 assets，外链一律交给系统浏览器
                if (url.startsWith("file:///android_asset/")) return false;
                try {
                    android.content.Intent i = new android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(url));
                    startActivity(i);
                } catch (Exception e) {}
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onShowCustomView(View view, CustomViewCallback callback) {
                showCustomView(view, callback);
            }

            @Override
            public void onHideCustomView() {
                hideCustomView();
            }
        });

        webView.loadUrl("file:///android_asset/index.html");
        if (castEnabled) {
            caster = new DlnaCaster(this);
            proxy = new LocalProxyServer(this);
        }

        // 内置软解层（仅 television 版有实现）：覆盖在 WebView 之上播放直播，退出 / 切台回调前端
        softDecoder = new SoftDecoder(this, root, new SoftDecoder.Host() {
            @Override public void onSoftExit() {
                if (webView != null) {
                    webView.evaluateJavascript("try{App.onSoftExit&&App.onSoftExit()}catch(e){}", null);
                }
            }
            @Override public void onSoftNav(final int delta) {
                if (webView != null) {
                    webView.evaluateJavascript("try{App.onSoftNav&&App.onSoftNav(" + delta + ")}catch(e){}", null);
                }
            }
        });

        // 读取旋转锁定偏好，并启动物理方向监听（大屏横屏版固定横屏，不需要姿态自动全屏）
        rotationLocked = "1".equals(getSharedPreferences(PREF, MODE_PRIVATE).getString(PREF_ROTATE_LOCK, "0"));
        if (!bigScreen) {
            setupOrientation();
            if (orientationListener != null && orientationListener.canDetectOrientation()) {
                orientationListener.enable();
            }
            enableAccel();   // 持续姿态采样：横置/竖着状态随时被感知
        }
    }

    /** 全屏视频容器：拦截明显横向滑动切换剧集，点击/纵向滑动仍交给播放器本身 */
    private static class SwipeWrapper extends FrameLayout {
        private final MainActivity host;
        private final float slop;
        private final float minSwipe;
        private float startX, startY;
        private boolean swiping;

        SwipeWrapper(MainActivity a) {
            super(a);
            host = a;
            float density = a.getResources().getDisplayMetrics().density;
            slop = 40 * density;      // 判定为横向滑动的起始位移
            minSwipe = 60 * density;  // 触发切集的最小位移
        }

        @Override
        public boolean dispatchTouchEvent(MotionEvent ev) {
            int action = ev.getActionMasked();
            if (action == MotionEvent.ACTION_DOWN) {
                startX = ev.getX();
                startY = ev.getY();
                swiping = false;
            } else if (!swiping && action == MotionEvent.ACTION_MOVE) {
                float dx = ev.getX() - startX;
                float dy = ev.getY() - startY;
                if (Math.abs(dx) > slop && Math.abs(dx) > Math.abs(dy) * 2.0f) {
                    swiping = true;   // 认定为用户在左右滑动切集
                }
            }
            if (swiping) {
                if (action == MotionEvent.ACTION_UP) {
                    float dx = ev.getX() - startX;
                    float dy = ev.getY() - startY;
                    if (Math.abs(dx) > minSwipe && Math.abs(dx) > Math.abs(dy) * 1.5f) {
                        host.onSwipe(dx < 0 ? 1 : -1); // 左滑下一个，右滑上一个
                    }
                    swiping = false;
                }
                return true;  // 消费手势，避免播放器把滑动误判为进度拖动
            }
            return super.dispatchTouchEvent(ev);
        }
    }

    /** 全屏右上角「旋转锁定」小按钮：抽象锁形，锁定=锁梁闭合，未锁=锁梁断开 */
    private static class RotateLockView extends View {
        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private boolean locked;
        private final float density;

        RotateLockView(Context c, boolean locked) {
            super(c);
            this.locked = locked;
            density = c.getResources().getDisplayMetrics().density;
        }

        void setLocked(boolean v) { locked = v; invalidate(); }

        @Override
        protected void onDraw(Canvas canvas) {
            super.onDraw(canvas);
            float w = getWidth(), h = getHeight();
            float cx = w / 2f, cy = h / 2f;
            // 半透明圆底，贴合画面不抢眼
            paint.setStyle(Paint.Style.FILL);
            paint.setColor(Color.argb(80, 0, 0, 0));
            canvas.drawCircle(cx, cy, Math.min(w, h) / 2f, paint);

            // 锁体
            float bw = 11 * density, bh = 8 * density;
            float bl = cx - bw / 2f, bt = cy + 1 * density;
            paint.setColor(Color.argb(235, 255, 255, 255));
            paint.setStyle(Paint.Style.FILL);
            canvas.drawRoundRect(new RectF(bl, bt, bl + bw, bt + bh),
                    1.5f * density, 1.5f * density, paint);

            // 锁梁：锁定闭合居中；未锁断开并右上偏移
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(1.8f * density);
            paint.setColor(Color.argb(235, 255, 255, 255));
            RectF arc = new RectF(cx - 4.5f * density, bt - 6f * density,
                    cx + 4.5f * density, bt + 3f * density);
            if (locked) {
                canvas.drawArc(arc, 180, 180, false, paint);
            } else {
                RectF open = new RectF(arc.left + 2f * density, arc.top - 2f * density,
                        arc.right + 2f * density, arc.bottom - 2f * density);
                canvas.drawArc(open, 200, 140, false, paint);
            }
        }
    }

    /** 由滑动手势调用：前端按当前页决定切剧集/切频道/切影片 */
    private void onSwipe(int delta) {
        if (webView != null) {
            webView.evaluateJavascript("try{App.playAdjacent(" + delta + ")}catch(e){}", null);
        }
    }

    private int dp(float value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private void showToast(String msg) {
        Toast.makeText(this, msg, Toast.LENGTH_SHORT).show();
    }

    private interface UrlCallback { void onUrl(String url); }

    /** 从前端读取当前正在播放的地址（直播/点播通用） */
    private void fetchCurrentUrl(final UrlCallback callback) {
        if (webView == null || callback == null) return;
        webView.evaluateJavascript(
                "(function(){try{return App.currentPlayUrl||''}catch(e){return ''}})()",
                new ValueCallback<String>() {
                    @Override public void onReceiveValue(String value) {
                        if (isFinishing() || isDestroyed()) return;
                        String url = "";
                        try {
                            Object v = new JSONTokener(value == null ? "null" : value).nextValue();
                            if (v != null && !"null".equals(v.toString())) url = v.toString();
                        } catch (Exception ignored) {}
                        callback.onUrl(url);
                    }
                });
    }

    /** 关闭投屏相关的弹窗，避免退出全屏后弹窗残留 */
    private void dismissCastDialogs() {
        if (!castEnabled) return;
        if (castProgress != null) {
            try { if (castProgress.isShowing()) castProgress.dismiss(); } catch (Exception ignored) {}
            castProgress = null;
        }
        if (castPicker != null) {
            try { if (castPicker.isShowing()) castPicker.dismiss(); } catch (Exception ignored) {}
            castPicker = null;
        }
    }

    /** 停止投屏（退出全屏、切后台或退出应用时调用） */
    private void stopCast() {
        if (!castEnabled) return;
        dismissCastDialogs();
        if (caster != null && castDevice != null) {
            caster.stop(castDevice);
            castDevice = null;
        }
        // 关闭本地转发代理：中断手机正在为电视拉流的连接，释放端口
        if (proxy != null && proxy.isRunning()) proxy.stop();
    }

    /** 全屏右上角「投屏」：弹出方式选择，DLNA 只是其中一种，不再单一依赖它 */
    private void showCastDialog() {
        if (!castEnabled || isFinishing() || isDestroyed()) return;
        dismissCastDialogs();
        final CharSequence[] items = {
                "① 分享给投屏 App（微信/浏览器/乐播等）",
                "② 用其他播放器打开（可再投屏）",
                "③ 复制播放地址（贴到电视/其他工具）",
                "④ 系统无线投屏（屏幕镜像 · 手机解码，兼容性最好）",
                "⑤ 局域网设备（DLNA · 本地转发，推荐）"
        };
        castPicker = new AlertDialog.Builder(this)
                .setTitle("选择投屏方式")
                .setItems(items, new DialogInterface.OnClickListener() {
                    @Override public void onClick(DialogInterface dialog, int which) {
                        // 前三种方式需要先拿到当前播放地址
                        if (which <= 2) {
                            fetchCurrentUrl(new UrlCallback() {
                                @Override public void onUrl(String url) {
                                    if (isFinishing() || isDestroyed()) return;
                                    if (url.isEmpty()) {
                                        showToast("当前没有可投屏的视频");
                                        return;
                                    }
                                    if (which == 0) shareUrl(url);
                                    else if (which == 1) openInPlayer(url);
                                    else copyUrl(url);
                                }
                            });
                        } else if (which == 3) {
                            openSystemCastSettings();
                        } else {
                            startDlnaCast();
                        }
                    }
                })
                .setNegativeButton("取消", null)
                .show();
    }

    /** 方式①：把播放地址作为文本分享给已安装的应用，由其完成投屏 */
    private void shareUrl(String url) {
        try {
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("text/plain");
            send.putExtra(Intent.EXTRA_SUBJECT, "LeTV 播放地址");
            send.putExtra(Intent.EXTRA_TEXT, url);
            startActivity(Intent.createChooser(send, "分享到（支持投屏的 App）"));
        } catch (Exception e) {
            showToast("分享失败：没有可用的应用");
        }
    }

    /** 方式②：交给本机其它播放器打开，多数播放器自带投屏按钮 */
    private void openInPlayer(String url) {
        try {
            Intent view = new Intent(Intent.ACTION_VIEW);
            String mime = url.toLowerCase().contains(".m3u8") ? "application/x-mpegURL" : "video/*";
            view.setDataAndType(Uri.parse(url), mime);
            view.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(view, "选择播放器"));
        } catch (Exception e) {
            showToast("没有能打开该视频的播放器");
        }
    }

    /** 方式③：复制播放地址到剪贴板 */
    private void copyUrl(String url) {
        try {
            ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm == null) { showToast("复制失败"); return; }
            cm.setPrimaryClip(ClipData.newPlainText("LeTV 播放地址", url));
            showToast("播放地址已复制");
        } catch (Exception e) {
            showToast("复制失败");
        }
    }

    /**
     * 方式④：系统无线投屏 = 屏幕镜像（手机解码、电视只收画面）。
     * 相比旧版直接跳设置，这里先给清晰引导，并做「已连接检测 + 多重入口兜底」。
     */
    private void openSystemCastSettings() {
        if (isFinishing() || isDestroyed()) return;

        // 1) 若系统已连接外接显示（Miracast/WiFi Display/厂商投屏），说明镜像已就绪，
        //    此时只需提示用户回本应用播放即可，不必再跳设置打断流程。
        if (hasExternalDisplay()) {
            new AlertDialog.Builder(this)
                    .setTitle("已连接投屏设备")
                    .setMessage("检测到手机已连接外接显示设备（电视/盒子）。\n\n"
                            + "当前为「屏幕镜像」模式：视频由手机解码，电视只接收画面，兼容性最好。\n\n"
                            + "请返回本应用正常播放视频，画面会同步到电视。若电视无画面，请在手机下拉快捷开关中确认无线投屏/屏幕镜像已开启。")
                    .setPositiveButton("知道了", null)
                    .show();
            return;
        }

        // 2) 未连接：给引导对话框，明确原理与步骤，避免用户跳进设置后不知所措
        new AlertDialog.Builder(this)
                .setTitle("系统无线投屏 · 屏幕镜像")
                .setMessage("视频由手机解码，电视只接收画面——兼容性最好，不受视频格式和防盗链影响。\n\n"
                        + "使用步骤：\n"
                        + "① 点击下方「打开投屏设置」；\n"
                        + "② 在系统设置中开启「无线投屏 / 屏幕镜像 / 无线显示」，连接你的电视；\n"
                        + "③ 返回本应用播放视频，画面即同步到电视。\n\n"
                        + "提示：多数手机也可从屏幕顶部下拉，在快捷开关里直接打开「投屏 / 无线显示」。")
                .setPositiveButton("打开投屏设置", new DialogInterface.OnClickListener() {
                    @Override public void onClick(DialogInterface dialog, int which) {
                        launchCastSettings();
                    }
                })
                .setNegativeButton("取消", null)
                .show();
    }

    /** 检测是否已连接外接显示设备（非默认 display 即视为投屏已就绪） */
    private boolean hasExternalDisplay() {
        try {
            DisplayManager dm = (DisplayManager) getSystemService(Context.DISPLAY_SERVICE);
            if (dm == null) return false;
            Display[] displays = dm.getDisplays();
            if (displays == null) return false;
            for (Display d : displays) {
                if (d != null && d.getDisplayId() != Display.DEFAULT_DISPLAY) return true;
            }
        } catch (Exception ignored) {}
        return false;
    }

    /**
     * 依次尝试系统/厂商的投屏设置入口，任一能解析就跳转；
     * 全部失败时回退到系统设置首页并给出手动路径提示。
     */
    private void launchCastSettings() {
        Intent chosen = resolveCastIntent();
        try {
            stopCast();  // 离开本应用界面前停掉 DLNA/代理投屏，避免与镜像并行占用
            if (chosen != null) {
                startActivity(chosen);
                showToast("请开启无线投屏并连接电视，再返回播放");
            } else {
                // 兜底：打开系统设置首页，引导用户自行找到投屏入口
                Intent fallback = new Intent(Settings.ACTION_SETTINGS);
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(fallback);
                showToast("请在设置中搜索「投屏」或「无线显示」");
            }
        } catch (Exception e) {
            showToast("无法打开投屏设置，请下拉快捷开关开启无线投屏");
        }
    }

    /**
     * 构造并按优先级返回第一个可解析的投屏设置 Intent（静态逻辑，便于回归测试）。
     * 覆盖 AOSP 标准 action 与主流厂商定制 action/组件。
     */
    static Intent resolveCastIntentFor(android.content.pm.PackageManager pm) {
        if (pm == null) return null;
        // 标准 action 优先
        String[] actions = {
                Settings.ACTION_CAST_SETTINGS,            // android.settings.CAST_SETTINGS
                "android.settings.WIRELESS_DISPLAY_SETTINGS",
                "android.settings.WIFI_DISPLAY_SETTINGS",
                Settings.ACTION_DISPLAY_SETTINGS
        };
        for (String a : actions) {
            Intent i = new Intent(a);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            if (pm.resolveActivity(i, 0) != null) return i;
        }
        // 厂商定制组件兜底（小米/华为/OPPO/vivo/三星等常见投屏设置页）
        String[][] components = {
                {"com.android.settings", "com.android.settings.Settings$WifiDisplaySettingsActivity"},
                {"com.android.settings", "com.android.settings.Settings$CastSettingsActivity"},
                {"com.miui.miracast", "com.miui.miracast.MiracastActivity"},
                {"com.huawei.android.wfd", "com.huawei.android.wfd.MainActivity"},
                {"com.samsung.android.wfd", "com.samsung.android.wfd.MainActivity"}
        };
        for (String[] c : components) {
            Intent i = new Intent();
            i.setClassName(c[0], c[1]);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            if (pm.resolveActivity(i, 0) != null) return i;
        }
        return null;
    }

    private Intent resolveCastIntent() {
        return resolveCastIntentFor(getPackageManager());
    }

    /** 方式⑤：原有 DLNA/UPnP 搜索与推送（保留全部逻辑） */
    private void startDlnaCast() {
        if (caster == null || !caster.isWifiConnected()) {
            showToast("请先连接 Wi-Fi，并确保电视在同一局域网");
            return;
        }
        dismissCastDialogs();
        final AlertDialog progress = new AlertDialog.Builder(this)
                .setTitle("投屏")
                .setMessage("正在搜索附近的投屏设备…")
                .setCancelable(true)
                .show();
        castProgress = progress;
        caster.discover(new DlnaCaster.DeviceCallback() {
            @Override public void onResult(final List<DlnaCaster.Device> devices) {
                runOnUiThread(new Runnable() {
                    @Override public void run() {
                        if (isFinishing() || isDestroyed()) return;
                        try { if (progress.isShowing()) progress.dismiss(); } catch (Exception ignored) {}
                        if (castProgress == progress) castProgress = null;
                        if (devices.isEmpty()) {
                            showToast("未发现设备，请确认电视已开启 DLNA 并与手机同网");
                            return;
                        }
                        CharSequence[] names = new CharSequence[devices.size()];
                        for (int i = 0; i < devices.size(); i++) names[i] = devices.get(i).name;
                        AlertDialog.Builder builder = new AlertDialog.Builder(MainActivity.this)
                                .setTitle("投屏到")
                                .setItems(names, new DialogInterface.OnClickListener() {
                                    @Override public void onClick(DialogInterface dialog, int which) {
                                        final DlnaCaster.Device device = devices.get(which);
                                        fetchCurrentUrl(new UrlCallback() {
                                            @Override public void onUrl(String url) {
                                                // Activity 销毁后不再派发，避免对已销毁界面弹 Toast / 发起投屏
                                                if (isFinishing() || isDestroyed()) return;
                                                if (url.isEmpty()) {
                                                    showToast("当前没有可投屏的视频");
                                                    return;
                                                }
                                                showToast("正在连接 " + device.name + "…");
                                                // 启动本地转发代理：手机代拉流并转 TS，电视直连手机局域网地址。
                                                // 若拿不到局域网 IP 或端口被占用，回退到原始直推（保留旧行为）。
                                                String pushUrl = url;
                                                if (proxy != null && proxy.start()) {
                                                    String pu = proxy.proxyUrlFor(url);
                                                    if (pu != null) pushUrl = pu;
                                                    else proxy.stop();
                                                }
                                                final String finalUrl = pushUrl;
                                                caster.play(device, finalUrl, new DlnaCaster.ResultCallback() {
                                                    @Override public void onResult(boolean ok) {
                                                        runOnUiThread(new Runnable() {
                                                            @Override public void run() {
                                                                if (isFinishing() || isDestroyed()) return;
                                                                if (ok) {
                                                                    castDevice = device;
                                                                    showToast("已投屏到 " + device.name
                                                                            + (!finalUrl.equals(url) ? "（本地转发）" : ""));
                                                                } else {
                                                                    // SOAP 失败时代理可能已启动但没用上，关掉避免空占端口
                                                                    if (proxy != null && proxy.isRunning()) proxy.stop();
                                                                    showToast("投屏失败，请确认设备支持该视频格式");
                                                                }
                                                            }
                                                        });
                                                    }
                                                });
                                            }
                                        });
                                    }
                                });
                        if (castDevice != null) {
                            builder.setNeutralButton("停止投屏", new DialogInterface.OnClickListener() {
                                @Override public void onClick(DialogInterface dialog, int which) { stopCast(); }
                            });
                        }
                        castPicker = builder.setNegativeButton("取消", null).show();
                    }
                });
            }
        });
    }

    /** 初始化物理方向监听：Activity 锁竖屏，只能靠加速度计感知用户把手机转到横/竖 */
    private void setupOrientation() {
        orientationListener = new OrientationEventListener(this, SensorManager.SENSOR_DELAY_NORMAL) {
            @Override
            public void onOrientationChanged(int orientation) {
                if (orientation == OrientationEventListener.ORIENTATION_UNKNOWN) return;
                if (isFinishing() || isDestroyed()) return;
                // 旋转事件作为「快速响应通道」：把 0~359° 映射到离横屏轴(90/270)的夹角，
                // 用于旋转瞬间的即时校正；权威姿态仍由加速度持续采样维护。
                // 磁滞：进入横屏用更严阈值(35°)、退出横屏用更宽阈值(55°)，
                // 避免在 45° 附近来回抖动导致反复进出全屏。
                int d90 = Math.abs(orientation - 90);
                if (d90 > 180) d90 = 360 - d90;
                int d270 = Math.abs(orientation - 270);
                if (d270 > 180) d270 = 360 - d270;
                int distToLandscape = Math.min(d90, d270);   // 0=正横屏, 90=正竖屏
                int threshold = postureLandscape ? 55 : 35;
                boolean landscape = distToLandscape <= threshold;
                // 汇入统一姿态入口：与加速度持续采样共用同一权威姿态与同一套响应逻辑，
                // 避免两个来源各自维护状态导致判定打架。
                updatePosture(landscape);
            }
        };

        // 持续姿态监测：与上面「旋转事件」并行。加速度传感器每个周期都刷新权威姿态，
        // 不再只依赖旋转那一瞬间的回调——手机稳定停在横置/竖着时也能持续感知。
        sensorManager = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        if (sensorManager != null) {
            accelerometer = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        }
        if (accelerometer != null) {
            accelListener = new SensorEventListener() {
                @Override
                public void onSensorChanged(SensorEvent event) {
                    if (isFinishing() || isDestroyed()) return;
                    float gx = event.values[0], gy = event.values[1], gz = event.values[2];
                    // 低通滤波：滤掉手持微抖，重力向量更稳定
                    smoothGx = ACCEL_ALPHA * gx + (1 - ACCEL_ALPHA) * smoothGx;
                    smoothGy = ACCEL_ALPHA * gy + (1 - ACCEL_ALPHA) * smoothGy;
                    smoothGz = ACCEL_ALPHA * gz + (1 - ACCEL_ALPHA) * smoothGz;
                    updatePosture(computeLandscape());
                }
                @Override
                public void onAccuracyChanged(Sensor sensor, int accuracy) {}
            };
        }
    }

    /**
     * 用低通滤波后的重力分量实时判定手机是横置还是竖着。
     * 关键：X/Y 分量谁占主导决定横竖，与 Z 轴（平放程度）无关——
     * 只要 X 明显大于 Y 就判横置，即便手机略向后倾斜躺着看（gz 较大）也一样。
     * 只有 X/Y 都极小（屏幕几乎完全朝天）才视为姿态无意义、保持当前值。
     * 该方法不依赖"旋转事件"是否触发，随时可读，供采样/对账/Bridge 共用。
     */
    private boolean computeLandscape() {
        float hx = Math.abs(smoothGx), hy = Math.abs(smoothGy);
        if (hx + hy < FLAT_G) return postureLandscape;   // 近乎纯平放：保持当前姿态
        // 磁滞：进入横置用更严阈值(1.15)、退出用更宽阈值(0.85)，临界角不抖动
        return postureLandscape ? (hx > hy * 0.85f) : (hx > hy * 1.15f);
    }

    /**
     * 统一姿态更新入口：旋转事件与加速度持续采样都汇入这里。
     * 只在类别真正变化时触发 260ms 去抖响应，但每次都唤醒常驻对账做状态校正。
     */
    private void updatePosture(boolean land) {
        if (land == postureLandscape) return;
        postureLandscape = land;
        rotationHandler.removeCallbacks(rotationConfirm);
        rotationConfirm = new Runnable() {
            @Override public void run() {
                if (isFinishing() || isDestroyed()) return;
                if (rotationLocked) return;   // 用户锁定后不自动切换
                applyPhysicalOrientation(postureLandscape);
            }
        };
        rotationHandler.postDelayed(rotationConfirm, 260);
        startReconcile();   // 姿态一变就唤醒对账，确保全屏态收敛
    }

    /** 注册/注销加速度姿态采样（前台采样，后台停止以省电） */
    private void enableAccel() {
        if (accelListener == null || sensorManager == null || accelerometer == null || accelRegistered) return;
        sensorManager.registerListener(accelListener, accelerometer, SensorManager.SENSOR_DELAY_UI);
        accelRegistered = true;
    }
    private void disableAccel() {
        if (!accelRegistered || sensorManager == null || accelListener == null) return;
        sensorManager.unregisterListener(accelListener);
        accelRegistered = false;
    }

    /**
     * 按当前物理方向自动切换全屏（旋转锁定或未在播放时由调用方/前端兜底）。
     * 横屏进入：必须让 video 元素触发 WebChromeClient.onShowCustomView，原生没有视频视图。
     * 竖屏退出：直接原生 hideCustomView()，不依赖 JS 的 document.exitFullscreen —— Android
     * WebView 的全屏是 customView，document.fullscreenElement 恒为空，JS 路径经常失效。
     * 手动点击 video 控件全屏仍走同一条 onShowCustomView 路径，不受影响。
     */
    private void applyPhysicalOrientation(boolean land) {
        if (rotationLocked || webView == null || isFinishing() || isDestroyed()) return;
        if (!land) autoEnterPending = false;   // 转竖屏：取消尚未消费的自动进全屏请求
        if (land && customView == null) {
            // 转横屏：立即请求一次，并启动常驻对账持续补进直到真正进入全屏。
            // 不再依赖"方向变化那一瞬间"的单次成功——起播缓冲期 webkitEnterFullscreen
            // 必失败，只有持续重试到视频就绪才能确保横屏一定进全屏。
            requestAutoEnterFullscreen();
        } else if (!land && customView != null) {
            // 转竖屏：仅自动退出「由旋转触发的全屏」；用户手动点播放器全屏则保留
            if (autoFullscreenActive) {
                autoFullscreenActive = false;
                stopEnterFullscreenRetry();
                hideCustomView();
            }
        }
    }

    /** 发起自动进全屏请求：置 pending 标记，供 showCustomView 判定为自动触发（不依赖起播快慢） */
    private void requestAutoEnterFullscreen() {
        issueAutoEnterRequest();
        startEnterFullscreenRetry();
        startReconcile();
    }

    /**
     * 注入合成用户触摸，建立 Chromium 的 User Activation 窗口。
     *
     * 根因：Android WebView 的 webkitEnterFullscreen()/requestFullscreen() 被内核强制
     * 要求"API can only be initiated by a user gesture"。原生 evaluateJavascript 触发的
     * JS 调用处于"无用户手势"上下文，会被内核静默拒绝——这正是"点一下播放窗口后旋转
     * 才正常"的现象：点击建立了约 5 秒的用户激活窗口，之后自动全屏才被放行。
     * 派发一对 ACTION_DOWN/UP（落点 -1,-1 不命中任何控件）即可让内核认为发生了真实触摸，
     * 从而放行紧随其后的 webkitEnterFullscreen。
     *
     * 必须在 UI 线程同步派发、且必须发生在 evaluateJavascript 之前：本方法的所有调用方
     * （applyPhysicalOrientation / reconcileFullscreen / 补进轮询）都运行在 rotationHandler
     * 的 main looper 上，故此处直接派发即可保证"手势 → JS 全屏"的先后顺序。
     * 用户正在真实触摸时跳过，绝不打断其 seek/点按。
     */
    private void armFullscreenGesture() {
        if (webView == null || userTouching || isFinishing() || isDestroyed()) return;
        long now = System.currentTimeMillis();
        if (now - lastGestureArmMs < GESTURE_ARM_INTERVAL_MS) return;
        lastGestureArmMs = now;
        long t = SystemClock.uptimeMillis();
        MotionEvent down = MotionEvent.obtain(t, t, MotionEvent.ACTION_DOWN, -1f, -1f, 0);
        MotionEvent up = MotionEvent.obtain(t, t + 1, MotionEvent.ACTION_UP, -1f, -1f, 0);
        try {
            webView.dispatchTouchEvent(down);
            webView.dispatchTouchEvent(up);
        } catch (Throwable ignored) {
        } finally {
            down.recycle();
            up.recycle();
        }
    }

    /**
     * 所有自动进全屏路径的统一入口：置 pending 后调前端。
     * pending 由 showCustomView 读取并清除；手动点播放器全屏不经过这里，
     * 因此 pending 为 false，竖屏时不会被自动退出（保留用户手动全屏）。
     */
    private void issueAutoEnterRequest() {
        if (bigScreen || webView == null || customView != null || rotationLocked) return;
        autoEnterPending = true;
        // 先建立用户激活上下文，再让 JS 调用 webkitEnterFullscreen，否则内核因
        // "无用户手势"拒绝全屏（点一下播放窗口后正常即此原因）。
        armFullscreenGesture();
        webView.evaluateJavascript("try{App.autoFullscreen(true)}catch(e){}", null);
    }

    /**
     * 常驻全屏状态对账：每 500ms 核对「物理方向期望态」与「实际 customView 态」。
     * - 横屏缺全屏：持续补进（不设 8 次上限，直到真正进全屏或转竖屏/锁定/切后台）。
     * - 竖屏残留自动全屏：立即退出。
     * 这是根治"有时可以有时不可以"的关键：任何单次触发失败都会被后续周期纠正。
     */
    private void startReconcile() {
        if (bigScreen) return;   // 大屏横屏版固定横屏，不跑姿态对账
        if (rotationLocked || fullscreenReconcile != null) return;   // 锁定/已在运行则不启动
        fullscreenReconcile = new Runnable() {
            @Override public void run() {
                if (isFinishing() || isDestroyed()) { fullscreenReconcile = null; return; }
                reconcileFullscreen();
                if (fullscreenReconcile != null) {
                    rotationHandler.postDelayed(this, RECONCILE_INTERVAL_MS);
                }
            }
        };
        rotationHandler.postDelayed(fullscreenReconcile, RECONCILE_INTERVAL_MS);
    }

    private void stopReconcile() {
        if (fullscreenReconcile != null) {
            rotationHandler.removeCallbacks(fullscreenReconcile);
            fullscreenReconcile = null;
        }
    }

    private void reconcileFullscreen() {
        if (rotationLocked || webView == null || isFinishing() || isDestroyed()) return;
        // 每个对账周期都用最新重力分量重算一次姿态：播放开始后才横置、或采样回调
        // 因某帧被跳过时，这里都能基于实时数据纠正，而不是只读可能滞后的 postureLandscape。
        boolean land = computeLandscape();
        if (land != postureLandscape) {
            postureLandscape = land;   // 对账直接校正权威姿态（无需去抖，对账本身已周期稳定）
        }
        if (postureLandscape) {
            // 横屏且未全屏：持续补进并置 pending，直到视频就绪真正进全屏。
            // 走统一入口置 pending 是关键：慢源数秒后才 onShowCustomView 时仍判为自动，
            // 转竖屏才能自动退出（这正是时间窗口方案的失效点）。
            issueAutoEnterRequest();
        } else {
            autoEnterPending = false;   // 竖屏：取消尚未消费的自动请求
            if (customView != null && autoFullscreenActive) {
                // 竖屏且残留「自动触发的全屏」：原生直接退出
                autoFullscreenActive = false;
                stopEnterFullscreenRetry();
                hideCustomView();
            }
        }
    }

    /** 横屏补进轮询：快速补进（250ms 间隔），与常驻对账并行；进入全屏或转竖屏即停。 */
    private void startEnterFullscreenRetry() {
        stopEnterFullscreenRetry();
        enterFullscreenRetryCount = 0;
        enterFullscreenRetry = new Runnable() {
            @Override public void run() {
                if (isFinishing() || isDestroyed() || rotationLocked || webView == null) return;
                if (customView != null || !postureLandscape) {
                    if (!postureLandscape) autoEnterPending = false;   // 转竖屏：撤销未消费的自动请求
                    stopEnterFullscreenRetry();
                    return;
                }
                enterFullscreenRetryCount++;
                issueAutoEnterRequest();   // 轮询补进同样置 pending，慢起播进全屏仍判为自动
                if (enterFullscreenRetryCount < 40) rotationHandler.postDelayed(this, 250);
                else enterFullscreenRetry = null;   // 兜底上限 ~10s，之后交给常驻对账继续
            }
        };
        rotationHandler.postDelayed(enterFullscreenRetry, 250);
    }

    private void stopEnterFullscreenRetry() {
        if (enterFullscreenRetry != null) {
            rotationHandler.removeCallbacks(enterFullscreenRetry);
            enterFullscreenRetry = null;
        }
    }

    /** 解锁后立即按当前实时姿态校正（横屏走补进轮询，避免单次调用卡在起播时序） */
    private void applyRotationNow() {
        applyPhysicalOrientation(postureLandscape);
    }

    /** 切换旋转锁定，写入偏好；按钮图标同步刷新 */
    private void setRotationLocked(boolean locked) {
        rotationLocked = locked;
        getSharedPreferences(PREF, MODE_PRIVATE).edit().putString(PREF_ROTATE_LOCK, locked ? "1" : "0").apply();
        if (rotateLockButton != null) rotateLockButton.setLocked(locked);
        showToast(locked ? "已锁定旋转方向" : "已解锁，旋转可自动全屏");
        if (locked) {
            autoEnterPending = false;             // 锁定后不再等待自动进全屏
            stopEnterFullscreenRetry();           // 锁定后不再补进
            stopReconcile();                      // 锁定后停止对账，冻结当前全屏态
        } else {
            applyRotationNow();                   // 解锁立即按当前方向校正
            startReconcile();                     // 解锁恢复对账
        }
    }

    /** 进入横屏沉浸式全屏 */
    private void enterFullscreenMode() {
        if (!bigScreen) setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    /** 退出全屏：回到竖屏并恢复系统界面 */
    private void exitFullscreenMode() {
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
        }
        if (!bigScreen) setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
    }

    /** 视频全屏：点击全屏按钮 → 横屏沉浸式显示，外层容器负责左右滑动切集 */
    private void showCustomView(View view, WebChromeClient.CustomViewCallback callback) {
        if (customView != null) { callback.onCustomViewHidden(); return; }
        SwipeWrapper wrapper = new SwipeWrapper(this);
        wrapper.addView(view, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        // 全屏播放器上的投屏入口：仅手机版与平板版显示；电视版彻底去掉该按钮与显示
        if (castEnabled) {
            castButton = new Button(this);
            castButton.setText("投屏");
            castButton.setTextColor(Color.argb(220, 255, 255, 255));
            castButton.setBackgroundColor(Color.argb(85, 0, 0, 0));
            castButton.setTextSize(11f);
            castButton.setPadding(dp(6), dp(2), dp(6), dp(2));
            castButton.setMinWidth(0);
            castButton.setMinHeight(0);
            castButton.setMinimumWidth(0);
            castButton.setMinimumHeight(0);
            FrameLayout.LayoutParams castLp = new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT,
                    Gravity.TOP | Gravity.START);
            castLp.setMargins(dp(6), dp(6), 0, 0);
            wrapper.addView(castButton, castLp);
            castButton.bringToFront();
            // 平板横屏版遥控器场景：投屏按钮不参与焦点导航（仍可触摸点击）
            if (bigScreen) castButton.setFocusable(false);
            castButton.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { showCastDialog(); }
            });
        }

        // 右上角旋转锁定按钮：抽象锁形、尽量小，点击切换锁定/非锁定。
        // 大屏横屏版固定横屏、无旋转自动切换，不显示该按钮。
        if (!bigScreen) {
            int lockSize = dp(26);
            rotateLockButton = new RotateLockView(this, rotationLocked);
            rotateLockButton.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { setRotationLocked(!rotationLocked); }
            });
            FrameLayout.LayoutParams lockLp = new FrameLayout.LayoutParams(lockSize, lockSize,
                    Gravity.TOP | Gravity.END);
            lockLp.setMargins(0, dp(6), dp(6), 0);
            wrapper.addView(rotateLockButton, lockLp);
            rotateLockButton.bringToFront();
        }

        customView = wrapper;
        customViewCallback = callback;
        // 用明确的 pending 标记判定是否为"旋转自动触发"：
        // 原生每次主动发起自动进全屏（方向变化/常驻对账/补进轮询）、以及前端
        // 横屏起播自动补进，都会置位；这里读取并清除。
        // 相比旧的时间窗口，慢源起播数秒后才 onShowCustomView 也能正确识别为自动，
        // 转竖屏时不再被误判成手动全屏而卡在全屏。
        // 手动点播放器全屏不经过自动请求路径，pending 为 false，仍判为手动并保留。
        autoFullscreenActive = autoEnterPending;
        autoEnterPending = false;         // 消费标记，避免后续手动全屏被误判为自动
        stopEnterFullscreenRetry();       // 全屏已真正建立，停止横屏补进轮询
        root.addView(wrapper, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        webView.setVisibility(View.GONE);
        enterFullscreenMode();
    }

    /** 退出全屏：回到竖屏并恢复系统界面 */
    private void hideCustomView() {
        if (customView == null) return;
        stopCast();
        stopEnterFullscreenRetry();
        autoFullscreenActive = false;
        autoEnterPending = false;
        castButton = null;
        rotateLockButton = null;
        rotationHandler.removeCallbacks(rotationConfirm);
        root.removeView(customView);
        customView = null;
        webView.setVisibility(View.VISIBLE);
        exitFullscreenMode();
        if (customViewCallback != null) customViewCallback.onCustomViewHidden();
        customViewCallback = null;
    }

    /**
     * 大屏横屏版：遥控器 / 键盘按键转发给前端焦点导航引擎。
     * 方向键、确定键、媒体控制键在 bigscreen 下统一由 JS 的 App.tvKey 处理：
     * 普通页面移动焦点与点击，视频全屏/聚焦视频时控制播放、快进快退与切台。
     * 返回键不在此拦截，仍走 onBackPressed 的页面返回逻辑。
     */
    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (!bigScreen || webView == null) return super.dispatchKeyEvent(event);
        String act = tvActionFor(event.getKeyCode());
        if (act == null) return super.dispatchKeyEvent(event);
        // 软解层激活时按键交给原生软解层（播放 / 暂停、快退快进、上下换台），不透传到 WebView
        if (softDecoder != null && softDecoder.isActive()) {
            if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
                softDecoder.handleKey(act);
            }
            return true;
        }
        if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
            webView.evaluateJavascript("try{App.tvKey&&App.tvKey('" + act + "')}catch(e){}", null);
        }
        return true;
    }

    private static String tvActionFor(int code) {
        switch (code) {
            case KeyEvent.KEYCODE_DPAD_UP: return "up";
            case KeyEvent.KEYCODE_DPAD_DOWN: return "down";
            case KeyEvent.KEYCODE_DPAD_LEFT: return "left";
            case KeyEvent.KEYCODE_DPAD_RIGHT: return "right";
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_NUMPAD_ENTER: return "ok";
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE: return "playpause";
            case KeyEvent.KEYCODE_MEDIA_PLAY: return "play";
            case KeyEvent.KEYCODE_MEDIA_PAUSE: return "pause";
            case KeyEvent.KEYCODE_MEDIA_REWIND: return "rewind";
            case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD: return "forward";
            case KeyEvent.KEYCODE_MEDIA_NEXT: return "next";
            case KeyEvent.KEYCODE_MEDIA_PREVIOUS: return "prev";
            default: return null;
        }
    }

    @Override
    public void onBackPressed() {
        // 软解层优先：返回键先退出软解层回到直播页
        if (softDecoder != null && softDecoder.isActive()) { softDecoder.stop(); return; }
        if (customView != null) { hideCustomView(); return; }
        if (webView.canGoBack()) { webView.goBack(); return; }
        // 页面切换由 JS 管理，WebView 历史栈始终为空；先让 JS 决定是否返回上一页
        if (webView != null) {
            webView.evaluateJavascript(
                "(function(){try{return App.handleBack()?'1':'0'}catch(e){return '0'}})()",
                new ValueCallback<String>() {
                    @Override public void onReceiveValue(String value) {
                        if (!"1".equals(value)) runOnUiThread(new Runnable() {
                            @Override public void run() { superBack(); }
                        });
                    }
                });
            return;
        }
        superBack();
    }

    // 供返回键回调调用：匿名内部类里不能直接写 super.onBackPressed()
    private void superBack() { super.onBackPressed(); }

    @Override
    protected void onPause() {
        super.onPause();
        if (orientationListener != null) orientationListener.disable();
        disableAccel();   // 后台停止姿态采样，省电
        rotationHandler.removeCallbacks(rotationConfirm);
        autoEnterPending = false;
        stopEnterFullscreenRetry();
        stopReconcile();   // 切后台停止对账，避免后台持续 evaluateJavascript
        // 切到后台时退出全屏并停止视频播放，避免声音继续
        stopCast();
        if (softDecoder != null) softDecoder.stop();   // 软解层同样停止，避免后台出声
        if (customView != null) hideCustomView();
        if (webView != null) {
            webView.evaluateJavascript("try{App.stopPlayback()}catch(e){}", null);
            webView.onPause();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) webView.onResume();
        // 锁定时也保持监听，仅用于同步物理方向（回调里按 rotationLocked 跳过切换）
        if (orientationListener != null && orientationListener.canDetectOrientation()) {
            orientationListener.enable();
        }
        enableAccel();   // 回前台恢复持续姿态采样
        // 恢复到前台后重启对账：覆盖「启动时已是横屏」与「后台期间方向变化」两类场景，
        // 让实际全屏态重新与物理方向收敛（锁定状态由 reconcileFullscreen 内部跳过）。
        startReconcile();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (orientationListener != null) orientationListener.disable();
        disableAccel();   // 注销姿态采样
        rotationHandler.removeCallbacks(rotationConfirm);
        autoEnterPending = false;
        stopEnterFullscreenRetry();
        stopReconcile();
        stopCast();
        if (softDecoder != null) { softDecoder.release(); softDecoder = null; }
        dismissCastDialogs();
        // 兜底关闭本地转发代理（stopCast 已停，这里防御性再停一次，幂等）
        if (proxy != null && proxy.isRunning()) proxy.stop();
        // 关闭投屏复用的发现/控制线程池（shutdown 不中断已提交的 Stop 命令）
        if (caster != null) caster.shutdown();
        if (pool != null) pool.shutdownNow();
        if (probePool != null) probePool.shutdownNow();
        if (speedPool != null) speedPool.shutdownNow();
        if (dispatchPool != null) dispatchPool.shutdownNow();
        // 显式释放 WebView：exitApp()→finish() 场景进程未必立即结束，
        // 不 destroy 会残留内核资源；先移除全屏视图与 WebView 再销毁。
        if (customView != null) {
            try { root.removeView(customView); } catch (Exception ignored) {}
            customView = null;
        }
        if (customViewCallback != null) {
            try { customViewCallback.onCustomViewHidden(); } catch (Exception ignored) {}
            customViewCallback = null;
        }
        if (webView != null) {
            try {
                root.removeView(webView);
                webView.destroy();
            } catch (Exception ignored) {}
            webView = null;   // fireCallback 等异步回调据此二次校验，避免派发到已销毁的 WebView
        }
    }

    /** JS 桥接：网络 + 配置 */
    public class Bridge {

        @JavascriptInterface
        public void httpGet(String url, final String callbackName, final int timeoutMs) {
            pool.execute(new Runnable() {
                @Override
                public void run() {
                    String result = request(url, null, timeoutMs);
                    fireCallback(callbackName, result);
                }
            });
        }

        @JavascriptInterface
        public void httpPost(String url, String body, final String callbackName, final int timeoutMs) {
            final String b = body;
            pool.execute(new Runnable() {
                @Override
                public void run() {
                    String result = request(url, b, timeoutMs);
                    fireCallback(callbackName, result);
                }
            });
        }

        @JavascriptInterface
        public String getPref(String key) {
            return getSharedPreferences(PREF, MODE_PRIVATE).getString(key, "");
        }

        @JavascriptInterface
        public void setPref(String key, String value) {
            getSharedPreferences(PREF, MODE_PRIVATE).edit().putString(key, value).apply();
        }

        /**
         * 当前网络概况，供前端判断是否处于弱网（无需额外权限，Manifest 已声明 ACCESS_NETWORK_STATE）。
         * 返回 {"connected":bool,"wifi":bool,"type":"wifi|cellular|...","kbps":int}
         */
        @JavascriptInterface
        public String netQuality() {
            JSONObject o = new JSONObject();
            try {
                ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
                if (cm == null) return o.toString();
                NetworkInfo ni = cm.getActiveNetworkInfo();
                boolean connected = ni != null && ni.isConnected();
                o.put("connected", connected);
                if (!connected) return o.toString();
                boolean wifi = ni.getType() == ConnectivityManager.TYPE_WIFI;
                o.put("wifi", wifi);
                o.put("type", wifi ? "wifi" : (ni.getType() == ConnectivityManager.TYPE_MOBILE ? "cellular" : "other"));
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                    Network net = cm.getActiveNetwork();
                    if (net != null) {
                        NetworkCapabilities cap = cm.getNetworkCapabilities(net);
                        if (cap != null) o.put("kbps", cap.getLinkDownstreamBandwidthKbps());
                    }
                }
            } catch (Exception e) {}
            return o.toString();
        }

        /** 是否为大屏横屏版（bigscreen flavor）：前端据此启用遥控器焦点导航与宽屏逻辑 */
        @JavascriptInterface
        public boolean isBigScreen() {
            return bigScreen;
        }

        /** 当前物理方向是否为横屏（供前端起播时决定是否自动全屏） */
        @JavascriptInterface
        public boolean isLandscape() {
            // 先按最新重力分量实时重算（覆盖"起播时采样回调尚未到达"的场景），再返回
            boolean land = computeLandscape();
            if (land != postureLandscape) postureLandscape = land;
            return postureLandscape && !rotationLocked;   // 锁定时不触发自动全屏
        }

        /**
         * 前端横屏起播自动补进全屏时调用：标记本次进全屏为"旋转自动触发"，
         * 供 showCustomView 判定。手动点播放器全屏不走 App.autoFullscreen，
         * 因此不会调用本方法，竖屏时仍保留用户的手动全屏。
         */
        @JavascriptInterface
        public void markAutoFullscreenPending() {
            boolean land = computeLandscape();
            if (land != postureLandscape) postureLandscape = land;
            if (postureLandscape && !rotationLocked && customView == null) {
                autoEnterPending = true;
            }
        }

        /** 是否正处于原生视频全屏（WebView 全屏不走 document.fullscreenElement，需原生告知） */
        @JavascriptInterface
        public boolean isFullscreen() {
            return customView != null;
        }

        /** 是否内建软解模块（bigscreen 版 true，mobile 版 false） */
        @JavascriptInterface
        public boolean softAvailable() {
            return softDecoder != null && softDecoder.isAvailable();
        }

        /** 软解层是否正在显示 / 播放 */
        @JavascriptInterface
        public boolean softActive() {
            return softDecoder != null && softDecoder.isActive();
        }

        /**
         * 启动原生软解层播放直播地址：直播源在 WebView 解不了时自动兜底，或大屏版手动点「软解」。
         * 软解层覆盖在 WebView 之上；已在软解时再次调用即切换频道（复用播放层）。
         */
        @JavascriptInterface
        public void softPlay(final String url, final String title) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (softDecoder == null || !softDecoder.isAvailable()) return;
                    if (url == null || url.length() == 0 || isFinishing() || isDestroyed()) return;
                    // 软解层占满全屏，若当前处于 WebView 视频全屏先退出，避免叠加
                    if (customView != null) hideCustomView();
                    softDecoder.play(url, title == null ? "" : title);
                }
            });
        }

        /** 停止原生软解层（切页 / 切后台 / 退出时调用） */
        @JavascriptInterface
        public void softStop() {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (softDecoder != null) softDecoder.stop();
                }
            });
        }

        /** 供前端旋转退出调用：WebView 全屏是 customView，必须由原生移除并恢复竖屏 */
        @JavascriptInterface
        public void exitFullscreen() {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (customView != null) hideCustomView();
                }
            });
        }

        /**
         * 大屏横屏版：遥控器 / 触摸点击播放器「全屏」按钮时进入视频全屏。
         *
         * 前端点击发生在桥接调用 / evaluateJavascript 上下文，没有用户手势，
         * webkitEnterFullscreen 会被内核以 "API can only be initiated by a user gesture" 拒绝；
         * 因此这里在主线程先注入一对合成触摸建立 User Activation，再回调前端对当前
         * 播放视频发起全屏请求（App.tvFullscreenNow）。大屏版固定横屏、不跑姿态对账，
         * 全屏只由用户主动触发，返回键即退出，不会自动进 / 退全屏。
         */
        @JavascriptInterface
        public void enterTvFullscreen() {
            rotationHandler.post(new Runnable() {
                @Override public void run() {
                    if (webView == null || customView != null || isFinishing() || isDestroyed()) return;
                    lastGestureArmMs = 0;   // 主动操作不受自动补进的节流窗口限制
                    armFullscreenGesture();
                    webView.evaluateJavascript("try{App.tvFullscreenNow&&App.tvFullscreenNow()}catch(e){}", null);
                }
            });
        }

        @JavascriptInterface
        public void toast(String msg) {
            final String m = msg;
            runOnUiThread(new Runnable() {
                @Override public void run() { Toast.makeText(MainActivity.this, m, Toast.LENGTH_SHORT).show(); }
            });
        }

        @JavascriptInterface
        public void exitApp() {
            runOnUiThread(new Runnable() {
                @Override public void run() { finish(); }
            });
        }

        /**
         * 批量探测 URL 可达性与耗时（16 并发）。
         * urlsJson: JSON 数组字符串 ["url1","url2",...]
         * 回调返回 JSON: {"url": {"ok": bool, "ms": int}, ...}
         */
        @JavascriptInterface
        public void probeUrls(String urlsJson, final String callbackName, final int timeoutMs) {
            final String[] urls;
            try {
                JSONArray arr = new JSONArray(urlsJson);
                urls = new String[arr.length()];
                for (int i = 0; i < arr.length(); i++) urls[i] = arr.getString(i);
            } catch (Exception e) {
                fireCallback(callbackName, "{}");
                return;
            }
            // 单条探测上限：直播只需判断"能否拿到首包"，2.5s 足够；
            // 原来最长 5s，两百频道排队时整体远超预算，是测速超时的主因。
            final int perUrl = 2500;
            // 原生总预算必须小于 JS 侧回调超时，否则 JS 先判超时、回调到达时已被注销。
            // JS 侧 probeUrls 用 timeoutMs + 4500ms 兜底，这里严格控制在上限内。
            final int cap = timeoutMs > 0 ? timeoutMs : 5000;
            final long budget = Math.min(Math.max(cap, 2500), 7000) + 1500L;
            dispatchPool.execute(new Runnable() {
                @Override
                public void run() {
                    final JSONObject result = new JSONObject();
                    final Object lock = new Object();
                    final CountDownLatch latch = new CountDownLatch(urls.length);
                    for (final String u : urls) {
                        speedPool.execute(new Runnable() {
                            @Override
                            public void run() {
                                JSONObject item = new JSONObject();
                                int ms = probeOne(u, perUrl);
                                try {
                                    item.put("ok", ms >= 0);
                                    item.put("ms", ms < 0 ? 99999 : ms);
                                    synchronized (lock) { result.put(u, item); }
                                } catch (Exception e) {}
                                latch.countDown();
                            }
                        });
                    }
                    // 到点即回调：超时的频道由 JS 侧按"未测完"处理，不写进结果，
                    // 这样它们既不会被当成可达、也不会被误判为失效而沉底。
                    try { latch.await(budget, TimeUnit.MILLISECONDS); }
                    catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                    // 到点时后台探测线程可能仍在 put：序列化必须与写入同锁，
                    // 否则 JSONObject(HashMap) 边读边写可能抛异常或产出损坏结果。
                    String payload;
                    synchronized (lock) { payload = result.toString(); }
                    fireCallback(callbackName, payload);
                }
            });
        }

        /**
         * 快速择优探测：并发探测所有线路，拿到第一条可达结果后再等 graceMs 收集更快线路，
         * 随即回调（不等待慢线路超时）。用于打开资源时秒选线路。
         */
        @JavascriptInterface
        public void probeFirst(String urlsJson, final String callbackName, final int timeoutMs, final int graceMs) {
            final String[] urls;
            try {
                JSONArray arr = new JSONArray(urlsJson);
                urls = new String[arr.length()];
                for (int i = 0; i < arr.length(); i++) urls[i] = arr.getString(i);
            } catch (Exception e) {
                fireCallback(callbackName, "{}");
                return;
            }
            final int limit = timeoutMs > 0 ? timeoutMs : 2500;
            dispatchPool.execute(new Runnable() {
                @Override
                public void run() {
                    final JSONObject result = new JSONObject();
                    final Object lock = new Object();
                    final int[] okCount = {0};
                    final long[] firstOkAt = {0};
                    final long started = System.currentTimeMillis();
                    for (final String u : urls) {
                        probePool.execute(new Runnable() {
                            @Override public void run() {
                                // 深探测：读取一段数据评估持续吞吐，耗时反映真实带宽而非仅首包
                                int[] r = probeOneDeep(u, limit);
                                int ms = r[0];
                                // 弱网下"慢但可用"的线路不应被误杀：读到数据即视为可达，
                                // 耗时只用于排序择优，不再作为可达性的硬门槛
                                boolean ok = ms >= 0 && r[1] > 0;
                                try {
                                    JSONObject item = new JSONObject();
                                    item.put("ok", ok);
                                    item.put("ms", ms < 0 ? 99999 : ms);
                                    item.put("bytes", r[1]);
                                    synchronized (lock) {
                                        result.put(u, item);
                                        if (ok) {
                                            okCount[0]++;
                                            if (firstOkAt[0] == 0) firstOkAt[0] = System.currentTimeMillis();
                                        }
                                    }
                                } catch (Exception e) {}
                            }
                        });
                    }
                    while (!Thread.currentThread().isInterrupted()) {
                        synchronized (lock) {
                            long now = System.currentTimeMillis();
                            if ((okCount[0] > 0 && now - firstOkAt[0] >= graceMs) || now - started >= limit) break;
                        }
                        try { Thread.sleep(40); } catch (InterruptedException e) { break; }
                    }
                    // 同上：等待退出时可能仍有探测线程在写，序列化纳入同一把锁
                    String payload;
                    synchronized (lock) { payload = result.toString(); }
                    fireCallback(callbackName, payload);
                }
            });
        }

        // 探测单个 URL：返回耗时毫秒，失败返回 -1
        private int probeOne(String urlStr, int timeoutMs) {
            HttpURLConnection conn = null;
            long t0 = System.currentTimeMillis();
            try {
                URL url = new URL(urlStr);
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("GET");           // 部分源不支持 HEAD，用 GET
                conn.setConnectTimeout(Math.min(timeoutMs, 5000));
                conn.setReadTimeout(Math.min(timeoutMs, 5000));
                conn.setInstanceFollowRedirects(true);
                conn.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android) LeTV");
                conn.setRequestProperty("Accept-Encoding", "identity");
                conn.setRequestProperty("Range", "bytes=0-1023");  // 只读开头，省流量
                conn.setUseCaches(true);
                int code = conn.getResponseCode();
                if (code >= 200 && code < 400) {
                    InputStream is = conn.getInputStream();
                    byte[] buf = new byte[256];
                    try { is.read(buf); } catch (Exception e) {}
                    try { is.close(); } catch (Exception e) {}
                    return (int) (System.currentTimeMillis() - t0);
                }
                return -1;
            } catch (Exception e) {
                return -1;
            } finally {
                if (conn != null) conn.disconnect();
            }
        }

        // 深探测：读取最多 64KB，用真实下载耗时衡量线路的持续吞吐能力。
        // 返回 [耗时ms, 实际读取字节数]；失败时耗时为 -1。
        // 只用于点播择优；直播测速频道数多，仍用轻量的 probeOne 避免流量暴涨。
        private int[] probeOneDeep(String urlStr, int timeoutMs) {
            HttpURLConnection conn = null;
            long t0 = System.currentTimeMillis();
            try {
                URL url = new URL(urlStr);
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("GET");
                conn.setConnectTimeout(Math.min(timeoutMs, 5000));
                conn.setReadTimeout(Math.min(timeoutMs, 5000));
                conn.setInstanceFollowRedirects(true);
                conn.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android) LeTV");
                conn.setRequestProperty("Accept-Encoding", "identity");
                conn.setRequestProperty("Range", "bytes=0-65535");   // 读 64KB 测吞吐
                conn.setUseCaches(true);
                int code = conn.getResponseCode();
                if (code >= 200 && code < 400) {
                    InputStream is = conn.getInputStream();
                    byte[] buf = new byte[4096];
                    long total = 0;
                    int n;
                    long deadline = t0 + Math.min(timeoutMs, 5000);
                    while (total < 65536 && System.currentTimeMillis() < deadline) {
                        n = is.read(buf);
                        if (n < 0) break;      // 源比 64KB 小（如 m3u8 列表），提前结束
                        total += n;
                    }
                    try { is.close(); } catch (Exception e) {}
                    return new int[]{(int) (System.currentTimeMillis() - t0), (int) total};
                }
                return new int[]{-1, 0};
            } catch (Exception e) {
                return new int[]{-1, 0};
            } finally {
                if (conn != null) conn.disconnect();
            }
        }

        // ---- 内部：发起请求，返回响应文本（失败返回 null）----
        private String request(String urlStr, String body, int timeoutMs) {
            HttpURLConnection conn = null;
            try {
                URL url = new URL(urlStr);
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod(body == null ? "GET" : "POST");
                conn.setConnectTimeout(timeoutMs > 0 ? timeoutMs : 15000);
                conn.setReadTimeout(timeoutMs > 0 ? timeoutMs : 15000);
                conn.setInstanceFollowRedirects(true);
                conn.setRequestProperty("User-Agent",
                        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                                + "(KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36");
                conn.setRequestProperty("Accept", "application/json,text/plain,*/*");
                conn.setRequestProperty("Accept-Encoding", "gzip"); // 榜单/搜索响应 gzip 回传，减少流量与等待
                if (body != null) {
                    conn.setDoOutput(true);
                    conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                    byte[] data = body.getBytes(StandardCharsets.UTF_8);
                    OutputStream os = conn.getOutputStream();
                    os.write(data);
                    os.flush();
                    os.close();
                }
                int code = conn.getResponseCode();
                InputStream raw = (code >= 200 && code < 400) ? conn.getInputStream() : conn.getErrorStream();
                if (raw == null) return null;
                InputStream is = "gzip".equalsIgnoreCase(conn.getContentEncoding()) ? new GZIPInputStream(raw) : raw;
                BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8));
                StringBuilder sb = new StringBuilder();
                // 按块读取替代逐行拼接：减少临时 String 对象，大列表解析更快、GC 压力更小
                char[] buf = new char[4096];
                int n, total = 0;
                int limit = 2 * 1024 * 1024; // 最多 2MB，防止超大列表卡死
                while ((n = br.read(buf, 0, buf.length)) != -1) {
                    sb.append(buf, 0, n);
                    total += n;
                    if (total > limit) break;
                }
                br.close();
                return sb.toString();
            } catch (Exception e) {
                return null;
            } finally {
                if (conn != null) conn.disconnect();
            }
        }

        // ---- 回调 JS：调用 window[callbackName](响应文本) ----
        private void fireCallback(final String callbackName, final String result) {
            if (callbackName == null || callbackName.isEmpty()) return;
            // 页面已销毁时不再向 WebView 派发回调，避免销毁后调用导致崩溃
            if (webView == null || isFinishing() || isDestroyed()) return;
            final String payload = result == null ? "null" : jsonQuote(result);
            final String js = "try{window['" + callbackName + "'](" + payload + ")}catch(e){}";
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    // 从派发到执行之间可能已销毁，二次校验避免销毁后调用 WebView 崩溃
                    if (webView == null || isFinishing() || isDestroyed()) return;
                    webView.evaluateJavascript(js, (ValueCallback<String>) null);
                }
            });
        }

        private static final char[] HEX = "0123456789abcdef".toCharArray();

        // 把字符串编码成 JS 字符串字面量（容量预分配 + 十六进制查表，避免 String.format 开销）
        private String jsonQuote(String s) {
            StringBuilder sb = new StringBuilder(s.length() + 16);
            sb.append('"');
            for (int i = 0; i < s.length(); i++) {
                char c = s.charAt(i);
                switch (c) {
                    case '\\': sb.append("\\\\"); break;
                    case '"': sb.append("\\\""); break;
                    case '\n': sb.append("\\n"); break;
                    case '\r': sb.append("\\r"); break;
                    case '\t': sb.append("\\t"); break;
                    // U+2028/U+2029 在 JS 字符串字面量中是非法行终止符，会导致 evaluateJavascript 语法错误
                    case 0x2028: sb.append("\\u2028"); break;
                    case 0x2029: sb.append("\\u2029"); break;
                    default:
                        if (c < 0x20) {
                            sb.append("\\u").append(HEX[(c >> 12) & 0xF]).append(HEX[(c >> 8) & 0xF])
                                    .append(HEX[(c >> 4) & 0xF]).append(HEX[c & 0xF]);
                        } else sb.append(c);
                }
            }
            sb.append('"');
            return sb.toString();
        }
    }
}
