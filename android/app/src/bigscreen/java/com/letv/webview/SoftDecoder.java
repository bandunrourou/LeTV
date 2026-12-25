package com.letv.webview;

import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.SurfaceView;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

import org.videolan.libvlc.LibVLC;
import org.videolan.libvlc.Media;
import org.videolan.libvlc.MediaPlayer;
import org.videolan.libvlc.interfaces.IVLCVout;

import java.util.ArrayList;

/**
 * 平板 / TV 横屏版（bigscreen flavor）内置软解模块。
 *
 * 基于 libVLC（FFmpeg avcodec），强制走软件解码（关闭 MediaCodec / avcodec 硬件加速），
 * 用于兜底部分电视 / 盒子 WebView 无法播放的直播源（m3u8、MPEG-TS、各类编码变体）：
 * 缺少 H.264 / HEVC 硬件解码器、WebView 无 MSE（hls.js 不可用）、m3u8 变体不被支持等情况。
 *
 * 以全屏原生覆盖层（SurfaceView）叠加在 WebView 之上，遥控器按键由 MainActivity.dispatchKeyEvent
 * 转发到 {@link #handleKey(String)}：确定键播放 / 暂停，左右键快退 / 快进，上下键切换频道，返回键退出。
 * 所有公开方法必须在 UI 线程调用（Bridge 已通过 runOnUiThread 切回主线程）。
 */
public class SoftDecoder {

    public interface Host {
        /** 软解层退出（返回键、切页或外部停止）时回调，通知前端复位状态 */
        void onSoftExit();
        /** 软解层内按上下键 / 上一曲下一曲：delta=-1 上一个频道，+1 下一个频道 */
        void onSoftNav(int delta);
    }

    private static final int SEEK_STEP_MS = 10000;

    private final Activity activity;
    private final FrameLayout root;
    private final Host host;
    private final Handler ui = new Handler(Looper.getMainLooper());

    private LibVLC libVLC;
    private MediaPlayer player;

    private FrameLayout layer;
    private SurfaceView surface;
    private TextView titleView;
    private TextView statusView;
    private ProgressBar spinner;

    private boolean active = false;
    private int statusToken = 0;

    public SoftDecoder(Activity activity, FrameLayout root, Host host) {
        this.activity = activity;
        this.root = root;
        this.host = host;
    }

    /** bigscreen 版内置 libVLC，具备软解能力 */
    public boolean isAvailable() {
        return true;
    }

    /** 软解层是否正在显示 */
    public boolean isActive() {
        return active;
    }

    /**
     * 播放直播地址：首次调用创建引擎、播放层并起播；已激活时仅切换媒体（切台复用同一播放层）。
     */
    public void play(String url, String title) {
        if (url == null || url.length() == 0) return;
        if (!ensureLibVLC()) {
            if (!active) buildLayer(title);
            showError("软解模块初始化失败");
            return;
        }
        if (!active) buildLayer(title);
        if (titleView != null) titleView.setText(title == null ? "" : title);
        if (!createPlayerIfNeeded()) {
            showError("软解模块初始化失败");
            return;
        }
        showLoading("连接中…");
        try {
            Media media = new Media(libVLC, Uri.parse(url));
            // 强制 FFmpeg 软解：关闭 MediaCodec / OMX 硬解（libVLC 3.x 内部转为 :no-hw-dec），
            // 并禁止 avcodec 自身启用平台硬件加速 → 只走 CPU 软件解码。
            media.setHWDecoderEnabled(false, false);
            media.addOption(":avcodec-hw=none");
            media.addOption(":network-caching=1000");
            media.addOption(":live-caching=600");
            media.addOption(":no-sub-autodetect-file");
            player.setMedia(media);
            media.release();
            player.play();
        } catch (Throwable t) {
            showError("该频道软解失败，可按上下键换台或返回键退出");
        }
    }

    /** 停止并关闭软解层（返回键、切页、切后台时调用），幂等 */
    public void stop() {
        if (!active) return;
        active = false;
        statusToken++;
        releasePlayer();
        if (layer != null) {
            try { root.removeView(layer); } catch (Throwable ignored) {}
        }
        layer = null;
        surface = null;
        titleView = null;
        statusView = null;
        spinner = null;
        if (host != null) host.onSoftExit();
    }

    /** 释放 LibVLC 引擎（Activity 销毁时调用） */
    public void release() {
        stop();
        if (libVLC != null) {
            try { libVLC.release(); } catch (Throwable ignored) {}
            libVLC = null;
        }
    }

    /**
     * 遥控器 / 键盘按键处理。软解层激活时返回 true 表示已消费（吞掉全部导航键，避免穿透到 WebView）。
     * action 取值与 JS App.tvKey 一致：up/down/left/right/ok/playpause/play/pause/rewind/forward/next/prev。
     */
    public boolean handleKey(String action) {
        if (!active) return false;
        if (action == null) return true;
        if ("ok".equals(action) || "playpause".equals(action)) {
            togglePlayback();
            return true;
        }
        if ("play".equals(action)) {
            if (player != null && !player.isPlaying()) player.play();
            return true;
        }
        if ("pause".equals(action)) {
            if (player != null && player.isPlaying()) {
                player.pause();
                showPaused();
            }
            return true;
        }
        if ("left".equals(action) || "rewind".equals(action)) {
            seek(-SEEK_STEP_MS);
            return true;
        }
        if ("right".equals(action) || "forward".equals(action)) {
            seek(SEEK_STEP_MS);
            return true;
        }
        if ("up".equals(action) || "prev".equals(action)) {
            if (host != null) host.onSoftNav(-1);
            return true;
        }
        if ("down".equals(action) || "next".equals(action)) {
            if (host != null) host.onSoftNav(1);
            return true;
        }
        return true;
    }

    // ---------- 引擎与播放层 ----------

    private boolean ensureLibVLC() {
        if (libVLC != null) return true;
        try {
            ArrayList<String> args = new ArrayList<String>();
            args.add("--audio-time-stretch");
            args.add("--network-caching=1000");
            args.add("--live-caching=600");
            args.add("--avcodec-hw=none");
            args.add("--no-sub-autodetect-file");
            libVLC = new LibVLC(activity.getApplicationContext(), args);
            return true;
        } catch (Throwable t) {
            libVLC = null;
            return false;
        }
    }

    private boolean createPlayerIfNeeded() {
        if (player != null) return true;
        try {
            player = new MediaPlayer(libVLC);
            player.setEventListener(new MediaPlayer.EventListener() {
                @Override
                public void onEvent(final MediaPlayer.Event event) {
                    if (event == null) return;
                    final int type = event.type;
                    float b = 0f;
                    if (type == MediaPlayer.Event.Buffering) {
                        try { b = event.getBuffering(); } catch (Throwable ignored) {}
                    }
                    final float buffering = b;
                    ui.post(new Runnable() {
                        @Override public void run() { onPlayerEvent(type, buffering); }
                    });
                }
            });
            IVLCVout vout = player.getVLCVout();
            vout.setVideoView(surface);
            vout.attachViews();
            return true;
        } catch (Throwable t) {
            releasePlayer();
            return false;
        }
    }

    private void releasePlayer() {
        if (player == null) return;
        try { player.stop(); } catch (Throwable ignored) {}
        try { player.getVLCVout().detachViews(); } catch (Throwable ignored) {}
        try { player.release(); } catch (Throwable ignored) {}
        player = null;
    }

    private void buildLayer(String title) {
        active = true;
        layer = new FrameLayout(activity);
        layer.setBackgroundColor(Color.BLACK);
        layer.setClickable(true);
        layer.setFocusable(true);

        surface = new SurfaceView(activity);
        layer.addView(surface, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        titleView = new TextView(activity);
        titleView.setText(title == null ? "" : title);
        titleView.setTextColor(Color.WHITE);
        titleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
        titleView.setPadding(dp(28), dp(18), dp(28), dp(18));
        titleView.setBackgroundColor(Color.argb(120, 0, 0, 0));
        layer.addView(titleView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP));

        LinearLayout center = new LinearLayout(activity);
        center.setOrientation(LinearLayout.VERTICAL);
        center.setGravity(Gravity.CENTER);
        spinner = new ProgressBar(activity);
        center.addView(spinner, new LinearLayout.LayoutParams(dp(56), dp(56)));
        statusView = new TextView(activity);
        statusView.setTextColor(Color.WHITE);
        statusView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        statusView.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams slp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        slp.topMargin = dp(14);
        center.addView(statusView, slp);
        layer.addView(center, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER));

        TextView hintView = new TextView(activity);
        hintView.setText("内置软解 · 确定键 播放/暂停 · 左右键 快退/快进 · 上下键 换台 · 返回键 退出");
        hintView.setTextColor(Color.parseColor("#DDDDDD"));
        hintView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        hintView.setGravity(Gravity.CENTER);
        hintView.setPadding(dp(12), dp(12), dp(12), dp(12));
        hintView.setBackgroundColor(Color.argb(120, 0, 0, 0));
        layer.addView(hintView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM));

        root.addView(layer, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        layer.requestFocus();
    }

    // ---------- 播放事件与状态 ----------

    private void onPlayerEvent(int type, float buffering) {
        if (!active || layer == null) return;
        if (type == MediaPlayer.Event.Opening) {
            showLoading("连接中…");
        } else if (type == MediaPlayer.Event.Buffering) {
            if (buffering > 0f && buffering < 1f) {
                showLoading("缓冲中 " + (int) (buffering * 100f) + "%");
            } else {
                showLoading("缓冲中…");
            }
        } else if (type == MediaPlayer.Event.Playing) {
            hideCenter();
        } else if (type == MediaPlayer.Event.Paused) {
            showPaused();
        } else if (type == MediaPlayer.Event.EndReached) {
            showError("播放结束，可按上下键换台或返回键退出");
        } else if (type == MediaPlayer.Event.EncounteredError) {
            showError("该频道软解失败，可按上下键换台或返回键退出");
        }
    }

    private void togglePlayback() {
        if (player == null) return;
        try {
            if (player.isPlaying()) {
                player.pause();
                showPaused();
            } else {
                showLoading("连接中…");
                player.play();
            }
        } catch (Throwable ignored) {}
    }

    private void seek(long deltaMs) {
        if (player == null) return;
        boolean seekable = false;
        try { seekable = player.isSeekable(); } catch (Throwable ignored) {}
        if (!seekable) {
            flashStatus("直播频道不支持快进/快退");
            return;
        }
        try {
            long t = player.getTime() + deltaMs;
            if (t < 0) t = 0;
            player.setTime(t);
            flashStatus(deltaMs < 0 ? "快退 10 秒" : "快进 10 秒");
        } catch (Throwable ignored) {}
    }

    private void showLoading(String text) {
        if (spinner != null) spinner.setVisibility(android.view.View.VISIBLE);
        if (statusView != null) {
            statusView.setVisibility(android.view.View.VISIBLE);
            statusView.setText(text);
        }
    }

    private void hideCenter() {
        statusToken++;
        if (spinner != null) spinner.setVisibility(android.view.View.GONE);
        if (statusView != null) statusView.setVisibility(android.view.View.GONE);
    }

    private void showPaused() {
        statusToken++;
        if (spinner != null) spinner.setVisibility(android.view.View.GONE);
        if (statusView != null) {
            statusView.setVisibility(android.view.View.VISIBLE);
            statusView.setText("已暂停 · 按确定键继续");
        }
    }

    private void showError(String text) {
        statusToken++;
        if (spinner != null) spinner.setVisibility(android.view.View.GONE);
        if (statusView != null) {
            statusView.setVisibility(android.view.View.VISIBLE);
            statusView.setText(text);
        }
    }

    /** 短暂提示（快进快退 / 不支持 seek），播放中 1.6 秒后自动隐藏 */
    private void flashStatus(String text) {
        final int token = ++statusToken;
        if (spinner != null) spinner.setVisibility(android.view.View.GONE);
        if (statusView != null) {
            statusView.setVisibility(android.view.View.VISIBLE);
            statusView.setText(text);
        }
        ui.postDelayed(new Runnable() {
            @Override public void run() {
                if (!active || token != statusToken || statusView == null) return;
                boolean playing = false;
                try { playing = player != null && player.isPlaying(); } catch (Throwable ignored) {}
                if (playing) {
                    statusView.setVisibility(android.view.View.GONE);
                } else if (statusView != null) {
                    statusView.setText("已暂停 · 按确定键继续");
                }
            }
        }, 1600);
    }

    private int dp(int v) {
        return (int) (v * activity.getResources().getDisplayMetrics().density + 0.5f);
    }
}
