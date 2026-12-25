import io
p = '/workspace/susrepo/android/app/java/app/sussbury/guard/MainActivity.java'
t = io.open(p, encoding='utf-8').read()
old = '''        if (count == 0) {
            // Reading the shipped list is a parse of thousands of lines: it runs
            // in the background and the card is redrawn when it lands.
            Blocklist.ensureLoaded(this);
            count = Blocklist.get(this).size();
        }'''
new = '''        if (count == 0) {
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
assert old in t
io.open(p, 'w', encoding='utf-8').write(t.replace(old, new, 1))
print('deferred')
