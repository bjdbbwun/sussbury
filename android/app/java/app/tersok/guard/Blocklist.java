package app.tersok.guard;

import android.content.Context;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;

/**
 * The number list, on the device.
 *
 * One file, `number,severity,category,report_count,distinct_installations,sources`,
 * published by Tersok and downloaded from the app's own host. It is read here, on the
 * phone, and never through our API: the point is that a call is screened when
 * the server is down. A failed download changes nothing, because the last copy
 * on disk stays where it is.
 */
public final class Blocklist {

    /**
     * The list comes from the app's own host, not from GitHub. It used to be a
     * link to the repository's raw file, which stopped answering the day the
     * repository went private - and a private repository is where this app's
     * source belongs. The host is the one the API already talks to, so there is
     * one address to change if the app ever moves.
     */
    public static final String URL = Api.BASE + "/blocklist/list.csv";
    private static final String FILE = "list.csv";
    private static final String SEED = "seed.csv";

    public static final class Entry {
        public int severity;
        public String category = "";
        public int reports;
        public int devices;
        public String sources = "";
        /** Matched by a prefix entry, not by the number itself. */
        public boolean byPrefix;
    }

    private static volatile Blocklist instance;
    private static volatile boolean loading;
    private static final Blocklist EMPTY = new Blocklist();
    private static final java.util.List<Runnable> listeners =
            new java.util.concurrent.CopyOnWriteArrayList<Runnable>();

    private final HashMap<String, Entry> exact = new HashMap<String, Entry>();
    private final List<Prefix> prefixes = new ArrayList<Prefix>();
    private int size;

    private static final class Prefix {
        String value;
        Entry entry;
    }

    /**
     * The list as it stands. Never blocks and never parses on the caller's
     * thread: if it is not loaded yet the caller gets an empty list and the
     * load runs in the background. Screening a call must never wait for it -
     * a number that is not in the list is never blocked anyway.
     */
    public static Blocklist get(Context c) {
        Blocklist b = instance;
        if (b != null) return b;
        ensureLoaded(c);
        return EMPTY;
    }

    /** Loads the list once, off the calling thread. Safe from the UI thread. */
    public static void ensureLoaded(Context c) {
        if (instance != null || loading) return;
        synchronized (Blocklist.class) {
            if (instance != null || loading) return;
            loading = true;
        }
        final Context app = c.getApplicationContext();
        Thread t = new Thread(new Runnable() {
            @Override
            public void run() {
                Blocklist b = new Blocklist();
                try {
                    b.load(app);
                } catch (Throwable ignored) {
                }
                publish(b);
            }
        }, "blocklist-load");
        t.setPriority(Thread.MIN_PRIORITY);
        t.start();
    }

    private static void publish(Blocklist b) {
        instance = b;
        loading = false;
        for (int i = 0; i < listeners.size(); i++) {
            try {
                listeners.get(i).run();
            } catch (Throwable ignored) {
            }
        }
    }

    /** Called after the list arrives, on the loading thread. */
    public static void addListener(Runnable r) {
        if (r != null && !listeners.contains(r)) listeners.add(r);
    }

    public static void removeListener(Runnable r) {
        listeners.remove(r);
    }

    /** Blocks the calling thread until the list is there, for workers only. */
    public static Blocklist await(Context c, long ms) {
        Blocklist b = get(c);
        long end = System.currentTimeMillis() + ms;
        while (instance == null && System.currentTimeMillis() < end) {
            try {
                Thread.sleep(20);
            } catch (InterruptedException e) {
                break;
            }
        }
        return instance != null ? instance : b;
    }

    public int size() { return size; }

    private void load(Context c) {
        exact.clear();
        prefixes.clear();
        size = 0;
        File f = new File(c.getFilesDir(), FILE);
        if (f.exists() && f.length() > 0) {
            if (parse(readFile(f))) return;
        }
        try {
            InputStream is = c.getAssets().open(SEED);
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
            is.close();
            parse(new String(bo.toByteArray(), StandardCharsets.UTF_8));
        } catch (Exception ignored) {
        }
    }

    private static String readFile(File f) {
        try {
            InputStream is = new java.io.FileInputStream(f);
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
            is.close();
            return new String(bo.toByteArray(), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return "";
        }
    }

    private boolean parse(String text) {
        if (text == null || text.isEmpty()) return false;
        String[] lines = text.split("\n");
        for (String raw : lines) {
            String line = raw.trim();
            if (line.isEmpty() || line.startsWith("#")) continue;
            if (line.startsWith("number,")) continue; // the header
            String[] f = line.split(",");
            if (f.length < 2) continue;
            String number = f[0].trim();
            if (number.isEmpty()) continue;
            Entry e = new Entry();
            try {
                e.severity = Integer.parseInt(f[1].trim());
            } catch (Exception ex) {
                continue;
            }
            if (f.length > 2) e.category = f[2].trim();
            if (f.length > 3) e.reports = parseInt(f[3]);
            if (f.length > 4) e.devices = parseInt(f[4]);
            if (f.length > 5) e.sources = f[5].trim();
            if (number.endsWith("*")) {
                Prefix p = new Prefix();
                p.value = number.substring(0, number.length() - 1);
                p.entry = e;
                prefixes.add(p);
            } else {
                exact.put(number, e);
            }
            size++;
        }
        Collections.sort(prefixes, new Comparator<Prefix>() {
            public int compare(Prefix a, Prefix b) {
                return b.value.length() - a.value.length();
            }
        });
        return size > 0;
    }

    private static int parseInt(String s) {
        try {
            return Integer.parseInt(s.trim());
        } catch (Exception e) {
            return 0;
        }
    }

    /** The entry for a number in E.164 form, exact first and then the widest prefix. */
    public Entry find(String e164) {
        if (e164 == null) return null;
        Entry e = exact.get(e164);
        if (e != null) return e;
        for (int i = 0; i < prefixes.size(); i++) {
            Prefix p = prefixes.get(i);
            if (e164.startsWith(p.value)) {
                Entry e2 = p.entry;
                if (e2 != null) e2.byPrefix = true;
                return e2;
            }
        }
        return null;
    }

    /**
     * Download the list and keep it. Returns the number of entries, or -1 when
     * the download failed and the copy on disk was left alone.
     */
    public static int sync(Context c) {
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) new URL(URL).openConnection();
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(30000);
            conn.setRequestProperty("User-Agent", "Tersok-Android/1.0");
            if (conn.getResponseCode() != 200) return -1;
            InputStream is = conn.getInputStream();
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
            is.close();
            String text = new String(bo.toByteArray(), StandardCharsets.UTF_8);
            if (!text.contains(",") || text.length() < 20) return -1;
            File tmp = new File(c.getFilesDir(), FILE + ".tmp");
            FileOutputStream out = new FileOutputStream(tmp);
            out.write(text.getBytes(StandardCharsets.UTF_8));
            out.close();
            File target = new File(c.getFilesDir(), FILE);
            if (target.exists() && !target.delete()) return -1;
            if (!tmp.renameTo(target)) return -1;
            Prefs.setLastSync(c, System.currentTimeMillis());
            Blocklist fresh = new Blocklist();
            fresh.load(c);
            publish(fresh);
            Prefs.setListCount(c, fresh.size());
            return fresh.size();
        } catch (Exception e) {
            return -1;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }
}
