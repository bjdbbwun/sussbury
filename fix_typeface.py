import io
p = '/workspace/susrepo/android/app/java/app/sussbury/guard/MainActivity.java'
t = io.open(p, encoding='utf-8').read()
old = '''        // Nothing in this app is heavier than 600: at 700 the Arabic face turns
        // into a slab and the screen starts shouting.
        if (bold) {
            t.setTypeface(android.graphics.Typeface.create(
                    android.graphics.Typeface.DEFAULT, 600, false));
        }'''
new = '''        // Nothing in this app is heavier than 600: at 700 the Arabic face turns
        // into a slab and the screen starts shouting. "sans-serif-medium" is the
        // system's own 500 face and it exists on every version we support.
        if (bold) {
            t.setTypeface(android.graphics.Typeface.create("sans-serif-medium",
                    android.graphics.Typeface.NORMAL));
        }'''
assert old in t
io.open(p, 'w', encoding='utf-8').write(t.replace(old, new, 1))
print('typeface fixed')
