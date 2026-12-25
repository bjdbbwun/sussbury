import io, re

base = '/workspace/susrepo/android/app/'

# ---------------------------------------------------------------- Blocklist
p = base + 'java/app/sussbury/guard/Blocklist.java'
t = io.open(p, encoding='utf-8').read()

old_static = '''    private static Blocklist instance;
'''
new_static = '''    private static volatile Blocklist instance;
    private static volatile boolean loading;
    private static final Blocklist EMPTY = new Blocklist();
    private static final java.util.List<Runnable> listeners =
            new java.util.concurrent.CopyOnWriteArrayList<Runnable>();
'''
assert old_static in t
t = t.replace(old_static, new_static, 1)

old_get = '''    public static synchronized Blocklist get(Context c) {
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
'''
new_get = '''    /**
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
'''
assert old_get in t
t = t.replace(old_get, new_get, 1)

old_sync_sig = '    public static synchronized int sync(Context c) {'
assert old_sync_sig in t
t = t.replace(old_sync_sig, '    public static int sync(Context c) {', 1)

old_tail = '''            Prefs.setLastSync(c, System.currentTimeMillis());
            reload(c);
            Prefs.setListCount(c, get(c).size());
            return get(c).size();'''
new_tail = '''            Prefs.setLastSync(c, System.currentTimeMillis());
            Blocklist fresh = new Blocklist();
            fresh.load(c);
            publish(fresh);
            Prefs.setListCount(c, fresh.size());
            return fresh.size();'''
assert old_tail in t
t = t.replace(old_tail, new_tail, 1)
io.open(p, 'w', encoding='utf-8').write(t)

# ---------------------------------------------------------------- MainActivity
p = base + 'java/app/sussbury/guard/MainActivity.java'
t = io.open(p, encoding='utf-8').read()

# the password hint renders in the monospace face Android forces on password
# fields, which is what makes the space in «كلمة المرور» look double.
old_pw = '''        passwordField.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
'''
new_pw = '''        passwordField.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        // A password field is drawn in a monospace face by default, and Arabic in
        // monospace reads as if every space were doubled. Keep the normal face.
        passwordField.setTypeface(android.graphics.Typeface.DEFAULT);
'''
assert old_pw in t
t = t.replace(old_pw, new_pw, 1)

# the list count must not be parsed on the UI thread
old_count = '''        if (count == 0) count = Blocklist.get(this).size();'''
new_count = '''        if (count == 0) {
            // Reading the shipped list is a parse of thousands of lines: it runs
            // in the background and the card is redrawn when it lands.
            Blocklist.ensureLoaded(this);
            count = Blocklist.get(this).size();
        }'''
assert old_count in t
t = t.replace(old_count, new_count, 1)

# redraw once when the list arrives
old_render_sig = '    private void render() {'
new_render_sig = '''    private final Runnable listArrived = new Runnable() {
        @Override
        public void run() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    render();
                }
            });
        }
    };

    private void render() {'''
assert old_render_sig in t
t = t.replace(old_render_sig, new_render_sig, 1)

old_oncreate = '    protected void onCreate(Bundle savedInstanceState) {'
new_oncreate = '''    protected void onCreate(Bundle savedInstanceState) {
        Blocklist.addListener(listArrived);'''
assert old_oncreate in t
t = t.replace(old_oncreate, new_oncreate, 1)

# remove the listener with the activity
if 'protected void onDestroy()' not in t:
    t = t.rstrip()
    assert t.endswith('}')
    t = t[:-1] + '''
    @Override
    protected void onDestroy() {
        Blocklist.removeListener(listArrived);
        super.onDestroy();
    }
}
'''
io.open(p, 'w', encoding='utf-8').write(t)

# ---------------------------------------------------------------- strings
for f, old, new in [
    ('res/values-ar/strings.xml',
     '<string name="no_account_note">لإنشاء حساب جديد، افتح الموقع: sussbury.vercel.app</string>',
     '<string name="no_account_note">لإنشاء حساب، افتح sussbury.vercel.app</string>'),
]:
    p = base + f
    t = io.open(p, encoding='utf-8').read()
    assert old in t, f
    io.open(p, 'w', encoding='utf-8').write(t.replace(old, new, 1))

print('patched ANR + typeface + copy')
