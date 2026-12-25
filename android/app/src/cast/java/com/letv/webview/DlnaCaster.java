package com.letv.webview;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.wifi.WifiManager;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.ThreadFactory;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import javax.xml.parsers.DocumentBuilderFactory;

import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;

/**
 * 轻量 DLNA/UPnP 投屏：SSDP 发现 MediaRenderer，通过 AVTransport 推送播放地址。
 * 不依赖第三方 SDK，电视/盒子需与手机在同一 Wi-Fi 局域网。
 */
public class DlnaCaster {

    public interface DeviceCallback {
        void onResult(List<Device> devices);
    }

    public interface ResultCallback {
        void onResult(boolean ok);
    }

    public static class Device {
        public final String name;
        public final String controlUrl;
        public final String serviceType;

        Device(String name, String controlUrl, String serviceType) {
            this.name = name;
            this.controlUrl = controlUrl;
            this.serviceType = serviceType;
        }
    }

    private static final String ST = "urn:schemas-upnp-org:device:MediaRenderer:1";
    private static final String AVTRANSPORT = "urn:schemas-upnp-org:service:AVTransport:1";

    private final Context context;
    // 发现(3.2s 阻塞扫描)与控制(SOAP)分池，均用弹性池：
    // 常驻 1 线程，忙时最多 2 线程并行（备用线程避免排队等待），
    // 空闲 30s 后核心线程也回收，不会一直挂着等任务。
    private static final int POOL_KEEP_ALIVE_SEC = 30;
    private final ThreadFactory threadFactory;
    private final ExecutorService discoverPool;
    private final ExecutorService controlPool;

    public DlnaCaster(Context context) {
        this.context = context.getApplicationContext();
        this.threadFactory = new ThreadFactory() {
            private final AtomicInteger seq = new AtomicInteger();
            @Override public Thread newThread(Runnable r) {
                return new Thread(r, "letv-dlna-" + seq.incrementAndGet());
            }
        };
        discoverPool = newPool();
        controlPool = newPool();
    }

    /** 1 核心 + 1 备用线程，空闲超时回收；队列无界，任务不会被拒绝 */
    private ExecutorService newPool() {
        ThreadPoolExecutor pool = new ThreadPoolExecutor(
                1, 2, POOL_KEEP_ALIVE_SEC, TimeUnit.SECONDS,
                new LinkedBlockingQueue<Runnable>(), threadFactory);
        pool.allowCoreThreadTimeOut(true);
        return pool;
    }

    /** Activity 销毁时释放线程池（用 shutdown 而非 shutdownNow，让已提交的 Stop 命令发完） */
    public void shutdown() {
        discoverPool.shutdown();
        controlPool.shutdown();
    }

    /** 当前是否已连接 Wi-Fi（投屏要求同一局域网；仅开启开关但未连接不算） */
    public boolean isWifiConnected() {
        ConnectivityManager cm = (ConnectivityManager) context.getSystemService(Context.CONNECTIVITY_SERVICE);
        if (cm == null) return false;
        NetworkInfo info = cm.getActiveNetworkInfo();
        return info != null && info.isConnected() && info.getType() == ConnectivityManager.TYPE_WIFI;
    }

    /** 异步搜索局域网内支持 DLNA 的播放设备 */
    public void discover(final DeviceCallback callback) {
        discoverPool.execute(new Runnable() {
            @Override public void run() {
                List<Device> result = discoverSync();
                if (callback != null) callback.onResult(result);
            }
        });
    }

    private List<Device> discoverSync() {
        List<Device> devices = new ArrayList<Device>();
        WifiManager wm = (WifiManager) context.getSystemService(Context.WIFI_SERVICE);
        WifiManager.MulticastLock lock = null;
        DatagramSocket socket = null;
        try {
            if (wm != null) {
                lock = wm.createMulticastLock("letv_cast");
                // 保持默认引用计数：弹性池允许两次发现并发，acquire/release 必须配对，
                // 否则先完成者 release 会提前释放锁，令另一路收不到 SSDP 响应。
                lock.acquire();
            }
            socket = new DatagramSocket(null);
            socket.setReuseAddress(true);
            socket.bind(new InetSocketAddress(0));
            socket.setBroadcast(true);

            String req = "M-SEARCH * HTTP/1.1\r\n"
                    + "HOST: 239.255.255.250:1900\r\n"
                    + "MAN: \"ssdp:discover\"\r\n"
                    + "MX: 2\r\n"
                    + "ST: " + ST + "\r\n"
                    + "\r\n";
            byte[] bytes = req.getBytes(StandardCharsets.UTF_8);
            InetAddress group = InetAddress.getByName("239.255.255.250");
            for (int i = 0; i < 2; i++) {
                socket.send(new DatagramPacket(bytes, bytes.length, group, 1900));
            }

            Set<String> locations = new LinkedHashSet<String>();
            socket.setSoTimeout(600);
            long deadline = System.currentTimeMillis() + 3200;
            byte[] buf = new byte[8192];
            while (System.currentTimeMillis() < deadline) {
                try {
                    DatagramPacket packet = new DatagramPacket(buf, buf.length);
                    socket.receive(packet);
                    String text = new String(packet.getData(), 0, packet.getLength(), StandardCharsets.UTF_8);
                    String location = header(text, "location");
                    if (location != null && location.toLowerCase().startsWith("http")) {
                        locations.add(location.trim());
                    }
                } catch (java.net.SocketTimeoutException ignored) {
                    // 继续等下一条响应
                }
            }

            for (String location : locations) {
                Device d = parseDevice(location);
                if (d != null) devices.add(d);
            }
        } catch (Exception e) {
            // 搜索失败时返回空列表，由调用方提示用户
        } finally {
            if (socket != null) socket.close();
            if (lock != null) {
                try { lock.release(); } catch (Exception ignored) {}
            }
        }
        return devices;
    }

    private static String header(String text, String name) {
        String[] lines = text.split("\\r?\\n");
        for (String line : lines) {
            int p = line.indexOf(':');
            if (p > 0 && line.substring(0, p).trim().equalsIgnoreCase(name)) {
                return line.substring(p + 1).trim();
            }
        }
        return null;
    }

    private static Device parseDevice(String location) {
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) new URL(location).openConnection();
            conn.setConnectTimeout(2500);
            conn.setReadTimeout(2500);
            conn.setRequestProperty("User-Agent", "LeTV DLNA Client");
            DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
            factory.setNamespaceAware(true);
            // 禁止 DTD/外部实体，避免局域网设备返回的 XML 触发本地文件读取
            try {
                factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
                factory.setFeature("http://xml.org/sax/features/external-general-entities", false);
                factory.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
            } catch (Exception ignored) {}
            Document doc = factory.newDocumentBuilder().parse(conn.getInputStream());

            String name = "未知设备";
            NodeList names = doc.getElementsByTagName("friendlyName");
            if (names.getLength() > 0 && names.item(0).getTextContent() != null) {
                name = names.item(0).getTextContent().trim();
            }

            NodeList services = doc.getElementsByTagName("service");
            for (int i = 0; i < services.getLength(); i++) {
                Element s = (Element) services.item(i);
                String type = childText(s, "serviceType");
                String control = childText(s, "controlURL");
                if (type == null || control == null || !type.contains("AVTransport")) continue;
                if (!control.startsWith("http")) {
                    control = new URL(new URL(location), control).toString();
                }
                return new Device(name, control, AVTRANSPORT);
            }
        } catch (Exception e) {
            return null;
        } finally {
            if (conn != null) conn.disconnect();
        }
        return null;
    }

    private static String childText(Element parent, String tag) {
        NodeList nodes = parent.getElementsByTagName(tag);
        if (nodes.getLength() == 0 || nodes.item(0).getTextContent() == null) return null;
        return nodes.item(0).getTextContent().trim();
    }

    /** 把当前播放地址推送到设备并开始播放 */
    public void play(final Device device, final String url, final ResultCallback callback) {
        execute(new Runnable() {
            @Override public void run() {
                boolean ok = false;
                try {
                    // 部分电视要求 DIDL-Lite 元数据才肯起播：
                    // - 本地代理(/stream)输出的是连续 MPEG-TS 流，声明 video/MP2T 兼容性最好
                    // - 原始 m3u8 用 x-mpegURL，其余按 mp4
                    String lower = url.toLowerCase();
                    String mime;
                    if (lower.contains("/stream?")) mime = "video/MP2T";
                    else if (lower.contains(".m3u8")) mime = "application/x-mpegURL";
                    else mime = "video/mp4";
                    String meta = "<DIDL-Lite xmlns=\"urn:schemas-upnp-org:metadata-1-0/DIDL-Lite/\">"
                            + "<item id=\"0\" parentID=\"-1\" restricted=\"1\">"
                            + "<res protocolInfo=\"http-get:*:" + mime + ":*\">" + escape(url) + "</res>"
                            + "<dc:title xmlns:dc=\"http://purl.org/dc/elements/1.1/\">LeTV</dc:title>"
                            + "</item></DIDL-Lite>";
                    ok = soap(device, "SetAVTransportURI",
                            "<InstanceID>0</InstanceID>"
                                    + "<CurrentURI>" + escape(url) + "</CurrentURI>"
                                    + "<CurrentURIMetaData>" + escape(meta) + "</CurrentURIMetaData>")
                            && soap(device, "Play",
                            "<InstanceID>0</InstanceID><Speed>1</Speed>");
                } catch (Exception ignored) {}
                if (callback != null) callback.onResult(ok);
            }
        });
    }

    /** 停止设备上的播放 */
    public void stop(final Device device) {
        if (device == null) return;
        execute(new Runnable() {
            @Override public void run() {
                try {
                    soap(device, "Stop", "<InstanceID>0</InstanceID>");
                } catch (Exception ignored) {}
            }
        });
    }

    private void execute(Runnable r) {
        controlPool.execute(r);
    }

    private static boolean soap(Device device, String action, String args) throws Exception {
        String xml = "<?xml version=\"1.0\" encoding=\"utf-8\"?>"
                + "<s:Envelope xmlns:s=\"http://schemas.xmlsoap.org/soap/envelope/\" "
                + "s:encodingStyle=\"http://schemas.xmlsoap.org/soap/encoding/\">"
                + "<s:Body>"
                + "<u:" + action + " xmlns:u=\"" + device.serviceType + "\">"
                + args
                + "</u:" + action + ">"
                + "</s:Body></s:Envelope>";
        HttpURLConnection conn = (HttpURLConnection) new URL(device.controlUrl).openConnection();
        try {
            conn.setRequestMethod("POST");
            conn.setConnectTimeout(5000);
            conn.setReadTimeout(5000);
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", "text/xml; charset=\"utf-8\"");
            conn.setRequestProperty("SOAPACTION", "\"" + device.serviceType + "#" + action + "\"");
            OutputStream os = conn.getOutputStream();
            os.write(xml.getBytes(StandardCharsets.UTF_8));
            os.flush();
            os.close();
            int code = conn.getResponseCode();
            InputStream is = code >= 200 && code < 300 ? conn.getInputStream() : conn.getErrorStream();
            if (is != null) {
                BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8));
                while (br.readLine() != null) { /* 读完便于连接复用 */ }
                br.close();
            }
            return code >= 200 && code < 300;
        } finally {
            conn.disconnect();
        }
    }

    private static String escape(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                .replace("\"", "&quot;").replace("'", "&apos;");
    }
}
