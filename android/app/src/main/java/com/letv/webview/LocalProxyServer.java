package com.letv.webview;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.wifi.WifiManager;

import java.io.BufferedReader;
import java.io.Closeable;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URL;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ThreadFactory;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

import javax.crypto.Cipher;
import javax.crypto.spec.IvParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * 本地流转发代理（投屏用）。
 *
 * 背景：电视内置 DLNA 播放器大多不支持 m3u8(HLS)，也无法携带 Referer/UA 绕过源站防盗链，
 * 导致「App 提示投屏成功但电视黑屏」。本代理在手机局域网内启动一个轻量 HTTP 服务，
 * 推送给电视的地址改为本代理地址；电视拉流时由手机代为请求源站（带正确 Referer/UA），
 * 并把 m3u8 分片拼接成连续的 MPEG-TS 流输出，电视拿到的是普通 TS，兼容性大幅提升。
 *
 * 协议：GET /stream?<编码的原始URL>  →  200 + video/MP2T 字节流（直播为无限流，直到客户端断开）
 *      GET /ping  →  200 OK（连通性自检）
 *
 * 生命周期：start() 后绑定 0.0.0.0:PORT；stop() 关闭监听、中断所有活动请求、释放线程池。
 */
public class LocalProxyServer {

    private static final int PORT = 8899;
    private static final int CONNECT_TIMEOUT = 8000;
    private static final int READ_TIMEOUT = 12000;
    private static final int BUF_SIZE = 64 * 1024;

    // 源站请求头：伪装成浏览器，并携带 Referer 绕过防盗链
    private static final String UA =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                    + "(KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

    private final Context context;
    private final AtomicBoolean running = new AtomicBoolean(false);
    private ServerSocket serverSocket;
    private Thread acceptThread;
    private ExecutorService workers;
    private final Set<Socket> activeSockets =
            java.util.Collections.synchronizedSet(new LinkedHashSet<Socket>());

    private final ThreadFactory threadFactory = new ThreadFactory() {
        private final AtomicInteger seq = new AtomicInteger();
        @Override public Thread newThread(Runnable r) {
            Thread t = new Thread(r, "letv-proxy-" + seq.incrementAndGet());
            t.setDaemon(true);
            return t;
        }
    };

    public LocalProxyServer(Context context) {
        this.context = context.getApplicationContext();
    }

    public boolean isRunning() { return running.get(); }

    /** 获取手机在当前 Wi-Fi 局域网中的 IPv4 地址；失败返回 null */
    public String getLocalIp() {
        WifiManager wm = (WifiManager) context.getSystemService(Context.WIFI_SERVICE);
        try {
            if (wm != null) {
                int ip = wm.getConnectionInfo().getIpAddress();
                if (ip != 0) return intToIp(ip);
            }
        } catch (Exception ignored) {}
        // 回退：遍历网络接口，取第一个非回环 IPv4
        try {
            java.util.Enumeration<java.net.NetworkInterface> en =
                    java.net.NetworkInterface.getNetworkInterfaces();
            while (en != null && en.hasMoreElements()) {
                java.net.NetworkInterface ni = en.nextElement();
                java.util.Enumeration<InetAddress> adds = ni.getInetAddresses();
                while (adds.hasMoreElements()) {
                    InetAddress a = adds.nextElement();
                    if (a instanceof java.net.Inet4Address
                            && !a.isLoopbackAddress() && !a.isLinkLocalAddress()) {
                        return a.getHostAddress();
                    }
                }
            }
        } catch (Exception ignored) {}
        return null;
    }

    private static String intToIp(int ip) {
        return String.format(Locale.US, "%d.%d.%d.%d",
                ip & 0xFF, (ip >> 8) & 0xFF, (ip >> 16) & 0xFF, (ip >> 24) & 0xFF);
    }

    /** 是否已连接 Wi-Fi（代理要求手机与电视同网段） */
    public boolean isWifiConnected() {
        ConnectivityManager cm =
                (ConnectivityManager) context.getSystemService(Context.CONNECTIVITY_SERVICE);
        if (cm == null) return false;
        NetworkInfo info = cm.getActiveNetworkInfo();
        return info != null && info.isConnected()
                && info.getType() == ConnectivityManager.TYPE_WIFI;
    }

    /**
     * 把原始播放地址包装成本地代理地址，供 DLNA 推送给电视。
     * 例：http://192.168.1.23:8899/stream?u=https%3A%2F%2F...%2Fa.m3u8
     */
    public String proxyUrlFor(String originalUrl) {
        String ip = getLocalIp();
        if (ip == null) return null;
        return "http://" + ip + ":" + PORT + "/stream?u=" + urlEncode(originalUrl);
    }

    static String urlEncode(String s) {
        try { return URLEncoder.encode(s, "UTF-8"); }
        catch (Exception e) { return s; }
    }

    static String urlDecode(String s) {
        try { return URLDecoder.decode(s, "UTF-8"); }
        catch (Exception e) { return s; }
    }

    /** 启动本地服务；重复调用安全 */
    public synchronized boolean start() {
        if (running.get()) return true;
        try {
            serverSocket = new ServerSocket();
            serverSocket.setReuseAddress(true);
            // 绑定所有网卡，允许局域网内电视访问
            serverSocket.bind(new InetSocketAddress("0.0.0.0", PORT), 32);
        } catch (IOException e) {
            closeQuietly(serverSocket);
            serverSocket = null;
            return false;
        }
        running.set(true);
        workers = Executors.newCachedThreadPool(threadFactory);
        acceptThread = threadFactory.newThread(new Runnable() {
            @Override public void run() { acceptLoop(); }
        });
        acceptThread.start();
        return true;
    }

    /** 停止服务：关闭监听与所有活动连接，中断正在进行的转发 */
    public synchronized void stop() {
        if (!running.get() && serverSocket == null) return;
        running.set(false);
        closeQuietly(serverSocket);
        serverSocket = null;
        // 关闭所有活动 socket，令阻塞中的 read/write 立即抛异常而结束
        synchronized (activeSockets) {
            for (Socket s : activeSockets) closeQuietly(s);
            activeSockets.clear();
        }
        if (workers != null) {
            workers.shutdownNow();
            workers = null;
        }
        acceptThread = null;
    }

    private void acceptLoop() {
        while (running.get()) {
            Socket client = null;
            try {
                client = serverSocket.accept();
                client.setTcpNoDelay(true);
                final Socket c = client;
                synchronized (activeSockets) { activeSockets.add(c); }
                workers.execute(new Runnable() {
                    @Override public void run() {
                        try { handleClient(c); }
                        catch (Throwable ignored) {}
                        finally {
                            synchronized (activeSockets) { activeSockets.remove(c); }
                            closeQuietly(c);
                        }
                    }
                });
                client = null;
            } catch (IOException e) {
                if (!running.get()) break;
            } finally {
                if (client != null) closeQuietly(client);
            }
        }
    }

    private void handleClient(Socket client) throws IOException {
        client.setSoTimeout(10000);
        InputStream in = client.getInputStream();
        BufferedReader reader = new BufferedReader(
                new InputStreamReader(in, StandardCharsets.ISO_8859_1));
        String requestLine = reader.readLine();
        if (requestLine == null || requestLine.isEmpty()) return;
        // 读完请求头（本服务不关心 header，包括 Range）
        int headerLines = 0;
        String line;
        while ((line = reader.readLine()) != null && !line.isEmpty()
                && headerLines++ < 64) { /* skip */ }

        String[] parts = requestLine.split(" ");
        String path = parts.length >= 2 ? parts[1] : "";

        if (path.startsWith("/ping")) {
            writePing(client.getOutputStream());
            return;
        }
        if (!path.startsWith("/stream")) {
            writeError(client.getOutputStream(), 404, "Not Found");
            return;
        }

        String original = extractParam(path, "u");
        original = urlDecode(original);
        if (original == null || !(original.startsWith("http://")
                || original.startsWith("https://"))) {
            writeError(client.getOutputStream(), 400, "Bad URL");
            return;
        }

        OutputStream out = client.getOutputStream();
        // 电视来拉流时是一次长连接；用 200 + video/MP2T 头把分片拼成裸 TS 回吐
        writeTsHeader(out);
        try {
            if (isHls(original)) {
                streamHls(original, out, client);
            } else {
                streamDirect(original, out, client);
            }
        } finally {
            try { out.flush(); } catch (Exception ignored) {}
        }
    }

    /** 从请求路径的 query 中取值（不引入 android.net.Uri，便于纯逻辑复用） */
    static String extractParam(String path, String key) {
        int q = path.indexOf('?');
        if (q < 0) return null;
        String query = path.substring(q + 1);
        String[] pairs = query.split("&");
        String prefix = key + "=";
        for (String p : pairs) {
            if (p.startsWith(prefix)) return p.substring(prefix.length());
        }
        return null;
    }

    static boolean isHls(String url) {
        String u = url.toLowerCase(Locale.US);
        return u.contains(".m3u8") || u.contains("m3u8?");
    }

    // ---------------- HTTP 响应头 ----------------

    private static void writeTsHeader(OutputStream out) throws IOException {
        StringBuilder sb = new StringBuilder();
        sb.append("HTTP/1.1 200 OK\r\n");
        sb.append("Content-Type: video/MP2T\r\n");
        sb.append("Cache-Control: no-cache\r\n");
        sb.append("Connection: close\r\n");
        sb.append("Access-Control-Allow-Origin: *\r\n");
        sb.append("\r\n");
        out.write(sb.toString().getBytes(StandardCharsets.US_ASCII));
        out.flush();
    }

    private static void writePing(OutputStream out) throws IOException {
        byte[] body = "ok".getBytes(StandardCharsets.US_ASCII);
        StringBuilder sb = new StringBuilder();
        sb.append("HTTP/1.1 200 OK\r\n");
        sb.append("Content-Type: text/plain\r\n");
        sb.append("Content-Length: ").append(body.length).append("\r\n");
        sb.append("Connection: close\r\n\r\n");
        out.write(sb.toString().getBytes(StandardCharsets.US_ASCII));
        out.write(body);
        out.flush();
    }

    private static void writeError(OutputStream out, int code, String msg) throws IOException {
        byte[] body = msg.getBytes(StandardCharsets.US_ASCII);
        StringBuilder sb = new StringBuilder();
        sb.append("HTTP/1.1 ").append(code).append(" ").append(msg).append("\r\n");
        sb.append("Content-Type: text/plain\r\n");
        sb.append("Content-Length: ").append(body.length).append("\r\n");
        sb.append("Connection: close\r\n\r\n");
        out.write(sb.toString().getBytes(StandardCharsets.US_ASCII));
        out.write(body);
        out.flush();
    }

    // ---------------- 源站请求 ----------------

    /** 打开一个带防盗链头的源站连接 */
    private static HttpURLConnection openSource(String url) throws IOException {
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setRequestMethod("GET");
        conn.setConnectTimeout(CONNECT_TIMEOUT);
        conn.setReadTimeout(READ_TIMEOUT);
        conn.setInstanceFollowRedirects(true);
        conn.setRequestProperty("User-Agent", UA);
        conn.setRequestProperty("Referer", refererOf(url));
        conn.setRequestProperty("Accept", "*/*");
        // HLS 清单/分片不要 gzip 之类的内容编码，避免解密/拼接错乱
        conn.setRequestProperty("Accept-Encoding", "identity");
        return conn;
    }

    /** 由视频地址推导 Referer（取 scheme://host/），多数防盗链只校验来源域名 */
    static String refererOf(String url) {
        try {
            URL u = new URL(url);
            int port = u.getPort();
            String authority = u.getHost() + (port > 0 ? ":" + port : "");
            return u.getProtocol() + "://" + authority + "/";
        } catch (Exception e) {
            return "";
        }
    }

    /** 读取一个纯文本资源（m3u8 清单或 key），失败返回 null */
    private static byte[] fetchBytes(String url) {
        HttpURLConnection conn = null;
        try {
            conn = openSource(url);
            int code = conn.getResponseCode();
            if (code < 200 || code >= 300) return null;
            InputStream is = conn.getInputStream();
            byte[] data = readAll(is, 4 * 1024 * 1024);
            is.close();
            return data;
        } catch (Exception e) {
            return null;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    /** 解析相对路径：以 playlistUrl 为基准解析 segment 引用 */
    static String resolveUrl(String base, String ref) {
        try {
            return new URL(new URL(base), ref).toString();
        } catch (Exception e) {
            return ref;
        }
    }

    // ---------------- HLS → 连续 TS ----------------

    /**
     * 拉取主清单并选出真正含分片的 media playlist。
     * 若为 master（含 EXT-X-STREAM-INF），选带宽最高的一条子清单。
     */
    static String resolvePlaylistUrl(String url) {
        byte[] first = fetchBytesLimited(url);
        if (first == null) return url;
        String text = new String(first, StandardCharsets.UTF_8);
        if (!text.contains("#EXT-X-STREAM-INF")) return url;
        String bestRef = null;
        long bestBw = -1;
        String[] lines = text.split("\\r?\\n");
        for (int i = 0; i < lines.length; i++) {
            String l = lines[i].trim();
            if (l.startsWith("#EXT-X-STREAM-INF")) {
                long bw = parseBandwidth(l);
                String ref = nextNonComment(lines, i + 1);
                if (ref != null && bw > bestBw) { bestBw = bw; bestRef = ref; }
            }
        }
        return bestRef == null ? url : resolveUrl(url, bestRef);
    }

    private static byte[] fetchBytesLimited(String url) {
        HttpURLConnection conn = null;
        try {
            conn = openSource(url);
            int code = conn.getResponseCode();
            if (code < 200 || code >= 300) return null;
            InputStream is = conn.getInputStream();
            byte[] data = readAll(is, 512 * 1024);
            is.close();
            return data;
        } catch (Exception e) {
            return null;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    static long parseBandwidth(String streamInfLine) {
        // 注意 AVERAGE-BANDWIDTH 也含 "BANDWIDTH=" 子串，必须取独立的 BANDWIDTH 属性
        // （其前置字符不能是 '-' 或字母），否则会把平均带宽误当峰值带宽用于选路。
        String needle = "BANDWIDTH=";
        int p = -1, from = 0;
        while ((p = streamInfLine.indexOf(needle, from)) >= 0) {
            boolean standalone = p == 0 || !(streamInfLine.charAt(p - 1) == '-'
                    || Character.isLetter(streamInfLine.charAt(p - 1)));
            if (standalone) break;
            from = p + needle.length();
        }
        if (p < 0) return 0;
        int start = p + needle.length();
        int end = start;
        while (end < streamInfLine.length()
                && Character.isDigit(streamInfLine.charAt(end))) end++;
        try { return Long.parseLong(streamInfLine.substring(start, end)); }
        catch (Exception e) { return 0; }
    }

    private static String nextNonComment(String[] lines, int from) {
        for (int i = from; i < lines.length; i++) {
            String l = lines[i].trim();
            if (l.isEmpty()) continue;
            if (l.startsWith("#")) return null; // 紧跟的必须是 URI 行
            return l;
        }
        return null;
    }

    /** 一个分片及其解密信息 */
    static class Segment {
        final String url;
        final String keyUrl;   // null = 不加密 / METHOD=NONE
        final String ivHex;    // 可选 IV（0x 开头）
        final long sequence;   // 用于默认 IV（media sequence）
        final float duration;  // EXTINF 时长

        Segment(String url, String keyUrl, String ivHex, long sequence, float duration) {
            this.url = url;
            this.keyUrl = keyUrl;
            this.ivHex = ivHex;
            this.sequence = sequence;
            this.duration = duration;
        }
    }

    /** 解析 media playlist，返回分片列表（URL 已解析为绝对地址） */
    static List<Segment> parseSegments(String playlistText, String playlistUrl) {
        List<Segment> result = new ArrayList<Segment>();
        String[] lines = playlistText.split("\\r?\\n");
        String curKeyUrl = null, curIv = null;
        long mediaSeq = 0;
        float curDuration = 0f;
        long seq = 0;
        for (String raw : lines) {
            String l = raw.trim();
            if (l.startsWith("#EXT-X-MEDIA-SEQUENCE:")) {
                try { mediaSeq = Long.parseLong(l.substring(l.indexOf(':') + 1).trim()); }
                catch (Exception ignored) {}
            } else if (l.startsWith("#EXT-X-KEY:")) {
                String method = attr(l, "METHOD");
                if (method == null || "NONE".equalsIgnoreCase(method)) {
                    curKeyUrl = null; curIv = null;
                } else {
                    String uri = attr(l, "URI");
                    curIv = attr(l, "IV");
                    curKeyUrl = uri == null ? null : resolveUrl(playlistUrl, uri);
                }
            } else if (l.startsWith("#EXTINF:")) {
                String dur = l.substring(l.indexOf(':') + 1).trim();
                int comma = dur.indexOf(',');
                if (comma > 0) dur = dur.substring(0, comma);
                try { curDuration = Float.parseFloat(dur); }
                catch (Exception ignored) { curDuration = 0f; }
            } else if (!l.isEmpty() && !l.startsWith("#")) {
                String abs = resolveUrl(playlistUrl, l);
                result.add(new Segment(abs, curKeyUrl, curIv, mediaSeq + seq, curDuration));
                seq++;
                curDuration = 0f;
            }
        }
        return result;
    }

    /** 从 #EXT-X-KEY / #EXT-X-STREAM-INF 行中取 ATTRIBUTE=VALUE（VALUE 去引号） */
    static String attr(String line, String name) {
        String needle = name + "=";
        int p = line.indexOf(needle);
        if (p < 0) return null;
        int start = p + needle.length();
        if (start >= line.length()) return null;
        char c = line.charAt(start);
        if (c == '"') {
            int end = line.indexOf('"', start + 1);
            return end > start ? line.substring(start + 1, end) : null;
        }
        int end = start;
        while (end < line.length()) {
            char ch = line.charAt(end);
            if (ch == ',' || ch == ' ' || ch == '\r' || ch == '\n') break;
            end++;
        }
        return line.substring(start, end);
    }

    /** 构造 AES-128 解密 IV：显式 IV 优先，否则用 media sequence 的 16 字节大端表示 */
    static byte[] buildIv(String ivHex, long sequence) {
        byte[] iv = new byte[16];
        if (ivHex != null && ivHex.length() >= 32) {
            String h = ivHex.startsWith("0x") || ivHex.startsWith("0X")
                    ? ivHex.substring(2) : ivHex;
            if (h.length() >= 32) h = h.substring(0, 32);
            for (int i = 0; i < 16; i++) {
                try {
                    iv[i] = (byte) Integer.parseInt(h.substring(i * 2, i * 2 + 2), 16);
                } catch (Exception e) { return new byte[16]; }
            }
            return iv;
        }
        for (int i = 15; i >= 0 && sequence > 0; i--) {
            iv[i] = (byte) (sequence & 0xFF);
            sequence >>= 8;
        }
        return iv;
    }

    /** AES-128-CBC 解密一个分片；失败返回原字节 */
    static byte[] decryptSegment(byte[] data, byte[] key, byte[] iv) {
        if (key == null || key.length != 16) return data;
        try {
            Cipher cipher = Cipher.getInstance("AES/CBC/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(key, "AES"),
                    new IvParameterSpec(iv));
            byte[] out = cipher.doFinal(data);
            return out == null ? data : out;
        } catch (Exception e) {
            return data; // 解密失败就原样输出，至少不中断直播
        }
    }

    private static byte[] loadKey(String keyUrl) {
        if (keyUrl == null) return null;
        byte[] k = fetchBytes(keyUrl);
        return (k != null && k.length == 16) ? k : null;
    }

    /**
     * HLS 流式转发：解析清单 → 逐分片写出。
     * 直播（无 ENDLIST）持续轮询新分片；点播播完结束。客户端断开或 stop() 时立即停止。
     */
    private void streamHls(String url, OutputStream out, Socket client) throws IOException {
        String playlist = resolvePlaylistUrl(url);
        byte[] plBytes = fetchBytes(playlist);
        if (plBytes == null) return;
        String text = new String(plBytes, StandardCharsets.UTF_8);
        boolean live = !text.contains("#EXT-X-ENDLIST");
        // 已发送分片的 URL 去重（直播清单是滑动窗口，新清单会重复旧分片）
        Set<String> sent = new LinkedHashSet<String>();

        java.util.concurrent.atomic.AtomicInteger round = new java.util.concurrent.atomic.AtomicInteger();
        while (running.get() && !client.isClosed()) {
            List<Segment> segs = parseSegments(text, playlist);
            boolean wroteAny = false;
            for (Segment s : segs) {
                if (!running.get() || client.isClosed()) return;
                if (sent.contains(s.url)) continue;
                byte[] chunk = fetchBytes(s.url);
                if (chunk == null) continue;
                byte[] key = loadKey(s.keyUrl);
                if (key != null) {
                    chunk = decryptSegment(chunk, key, buildIv(s.ivHex, s.sequence));
                }
                out.write(chunk);
                out.flush();
                sent.add(s.url);
                wroteAny = true;
            }
            if (!live) return; // 点播：一轮结束
            // 控制去重集合大小，避免长时间直播无限增长
            if (sent.size() > 2000) {
                List<String> keep = new ArrayList<String>(sent);
                sent.clear();
                sent.addAll(keep.subList(keep.size() - 1000, keep.size()));
            }
            try {
                long waitMs = 2500;
                if (!segs.isEmpty() && segs.get(segs.size() - 1).duration > 0) {
                    waitMs = (long) (segs.get(segs.size() - 1).duration * 1000);
                    if (waitMs < 300) waitMs = 300;
                    if (waitMs > 6000) waitMs = 6000;
                }
                Thread.sleep(waitMs);
            } catch (InterruptedException e) {
                return;
            }
            byte[] next = fetchBytes(playlist);
            if (next == null) continue;
            text = new String(next, StandardCharsets.UTF_8);
            if (round.incrementAndGet() > 100000) break; // 防御性上限
        }
    }

    /** 非 HLS 直链（mp4/ts/flv 等）：边下边转发，手机带防盗链头 */
    private void streamDirect(String url, OutputStream out, Socket client) {
        HttpURLConnection conn = null;
        try {
            conn = openSource(url);
            int code = conn.getResponseCode();
            if (code < 200 || code >= 400) return;
            InputStream is = conn.getInputStream();
            byte[] buf = new byte[BUF_SIZE];
            int n;
            while (running.get() && !client.isClosed()
                    && (n = is.read(buf)) != -1) {
                out.write(buf, 0, n);
                out.flush();
            }
            is.close();
        } catch (IOException e) {
            // 客户端断开属正常结束
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    // ---------------- 工具 ----------------

    private static byte[] readAll(InputStream is, int limit) throws IOException {
        java.io.ByteArrayOutputStream bos = new java.io.ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n, total = 0;
        while ((n = is.read(buf)) != -1) {
            bos.write(buf, 0, n);
            total += n;
            if (total > limit) break;
        }
        return bos.toByteArray();
    }

    private static void closeQuietly(Closeable c) {
        if (c == null) return;
        try { c.close(); } catch (Exception ignored) {}
    }
}
