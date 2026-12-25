import io

M = '/workspace/susrepo/android/app/java/app/sussbury/guard/MainActivity.java'
t = io.open(M, encoding='utf-8').read()

# 1. header() helper, placed before dashboard()
anchor = '    private void dashboard() {'
header = '''    /**
     * The top of the home screen: the mark, who is signed in, and whether
     * protection is actually on. Without it the screen opened straight onto
     * permission cards and read like a permissions page, not a home.
     */
    private void header(int callState, boolean smsOn) {
        boolean full = callState == CALLS_ON && smsOn;

        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams rlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rlp.bottomMargin = dp(6);
        row.setLayoutParams(rlp);

        ImageView mark = new ImageView(this);
        mark.setImageResource(R.drawable.ic_shield);
        mark.setColorFilter(ACCENT);
        LinearLayout.LayoutParams mlp = new LinearLayout.LayoutParams(dp(30), dp(30));
        mlp.setMarginEnd(dp(10));
        mark.setLayoutParams(mlp);
        row.addView(mark);

        LinearLayout words = new LinearLayout(this);
        words.setOrientation(LinearLayout.VERTICAL);
        words.setLayoutParams(new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        words.addView(title(getString(R.string.app_name), 20, INK, true));
        words.addView(text(full ? getString(R.string.protect_on)
                : getString(R.string.protect_partial), 13, MUTED));
        row.addView(words);
        root.addView(row);

        TextView who = text(Prefs.email(this), 12, MUTED);
        LinearLayout.LayoutParams wlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        wlp.bottomMargin = dp(16);
        who.setLayoutParams(wlp);
        root.addView(who);
    }

'''
assert anchor in t
t = t.replace(anchor, header + anchor, 1)

# 2. call header() first inside dashboard(), before the calls card
dash = '''    private void dashboard() {
        // 1. calls.'''
newdash = '''    private void dashboard() {
        renderedCount = Prefs.listCount(this);
        header(callScreeningState(), granted(Manifest.permission.RECEIVE_SMS));

        // 1. calls.'''
assert dash in t
t = t.replace(dash, newdash, 1)

# 3. a stable view tree: the blocklist finishing its load used to rebuild the
#    whole page, moving every button under the finger that was about to tap it.
old_listener = '''    private final Runnable listArrived = new Runnable() {
        @Override
        public void run() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    render();
                }
            });
        }
    };'''
new_listener = '''    private int renderedCount = -1;

    private final Runnable listArrived = new Runnable() {
        @Override
        public void run() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    // Rebuild only when the number on the card actually changed.
                    // A rebuild for nothing moves every button under the finger
                    // that was about to tap it, which is how sign-out "died".
                    if (Prefs.listCount(MainActivity.this) == renderedCount) return;
                    render();
                }
            });
        }
    };'''
assert old_listener in t
t = t.replace(old_listener, new_listener, 1)
io.open(M, 'w', encoding='utf-8').write(t)

# strings
def add_strings(path, on, partial):
    s = io.open(path, encoding='utf-8').read()
    if 'protect_on' in s:
        return
    ins = ('    <string name="protect_on">%s</string>\n'
           '    <string name="protect_partial">%s</string>\n' % (on, partial))
    s = s.replace('<resources>\n', '<resources>\n' + ins, 1)
    io.open(path, 'w', encoding='utf-8').write(s)

add_strings('/workspace/susrepo/android/app/res/values/strings.xml',
            'Protection is on', 'Protection is incomplete: finish the permissions below')
add_strings('/workspace/susrepo/android/app/res/values-ar/strings.xml',
            'الحماية مفعّلة', 'الحماية ناقصة: أكمل الأذونات أدناه')
print('header + stable listener + strings done')
