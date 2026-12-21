package app.sussbury.guard;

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
 * published by Sussbury and downloaded from GitHub. It is read here, on the
 * phone, and never through our API: the point is that a call is screened when
 * the server is down. A failed download changes nothing, because the last copy
 * on disk stays where it is.
 */
public final class Blocklist {

    public static final String URL =
            "https://raw.githubusercontent.com/bjdbbwun/sussbury/main/blocklist/list.csv";
    private static final String FILE = "list.csv";
    private static final String SEED = "seed.csv";

    public static final class Entry {
        public int severity;
        public String category = "";
        public int reports;
        public int devices;
        public String sources = "";
    }

    private static Blocklist instance;

    private final HashMap<String, Entry> exact = new HashMap<String, Entry>();
    private final List<Prefix> prefixes = new ArrayList<Prefix>();
    private int size;

    private static final class Prefix {
        String value;
        Entry entry;
    }

    public static synchronized Blocklist get(Context c) {
        if (instance == null) {
            instance = new Blocklist();
            instance.load(c);
        }
        return instance;
    }

    public static synchronized void reload(Context c) {
        instance = null;
        get(c);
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
            if (e164.startsWith(p.value)) return p.entry;
        }
        return null;
    }

    /**
     * Download the list and keep it. Returns the number of entries, or -1 when
     * the download failed and the copy on disk was left alone.
     */
    public static synchronized int sync(Context c) {
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) new URL(URL).openConnection();
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(30000);
            conn.setRequestProperty("User-Agent", "Sussbury-Android/1.0");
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
            reload(c);
            Prefs.setListCount(c, get(c).size());
            return get(c).size();
        } catch (Exception e) {
            return -1;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }
}
