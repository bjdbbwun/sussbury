import io
p = '/workspace/susrepo/android/app/java/app/sussbury/guard/MainActivity.java'
t = io.open(p, encoding='utf-8').read()
old = '''        if (count == 0) {
            // Reading the shipped list is a parse of thousands of lines. It runs
            // in the background, and only once the first frame is up, so it
            // cannot slow the launch; the card is redrawn when it lands.
            count = 0;
            new android.os.Handler(getMainLooper()).post(new Runnable() {
                @Override
                public void run() {
                    Blocklist.ensureLoaded(MainActivity.this);
                }
            });
        }'''
new = '''        if (count == 0) {
            // get() never parses on this thread: it hands back the list if it is
            // already there, and starts the load in the background if it is not.
            // The card is redrawn when the list lands.
            count = Blocklist.get(this).size();
            if (count == 0) {
                new android.os.Handler(getMainLooper()).post(new Runnable() {
                    @Override
                    public void run() {
                        Blocklist.ensureLoaded(MainActivity.this);
                    }
                });
            }
        }'''
assert old in t
io.open(p, 'w', encoding='utf-8').write(t.replace(old, new, 1))
print('count fixed')
