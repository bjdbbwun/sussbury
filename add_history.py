import io

A = '/workspace/susrepo/android/app/java/app/sussbury/guard/Api.java'
a = io.open(A, encoding='utf-8').read()
anchor = '''    public static final class Scan {'''
hist = '''    /** One past check, as the history screen shows it: verdict and time only. */
    public static final class Row {
        public String verdict = "unknown";
        public String type = "";
        public String at = "";
    }

    /**
     * The last checks, read from the same table the site writes.
     *
     * Only the verdict, the kind and the time are selected: the message text is
     * never fetched, so the app cannot show it even by accident. That is the
     * privacy promise, kept in the query rather than in a comment.
     */
    public static java.util.List<Row> history(Context ctx, int limit) {
        java.util.List<Row> out = new java.util.ArrayList<Row>();
        String t = token(ctx);
        if (t == null) return out;
        try {
            Resp r = request(SUPABASE + "/rest/v1/scan_history?select=verdict,content_type,created_at"
                            + "&order=created_at.desc&limit=" + limit,
                    "GET", null, t, ANON_KEY);
            if (r.code != 200) {
                Log.w("Sussbury", "history: HTTP " + r.code + " " + trim(r.body));
                return out;
            }
            JSONArray arr = new JSONArray(r.body);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.optJSONObject(i);
                if (o == null) continue;
                Row row = new Row();
                row.verdict = o.optString("verdict", "unknown");
                row.type = o.optString("content_type", "");
                row.at = o.optString("created_at", "");
                out.add(row);
            }
        } catch (Exception e) {
            Log.w("Sussbury", "history: " + e.getClass().getSimpleName());
        }
        return out;
    }

'''
assert anchor in a
a = a.replace(anchor, hist + anchor, 1)
io.open(A, 'w', encoding='utf-8').write(a)

M = '/workspace/susrepo/android/app/java/app/sussbury/guard/MainActivity.java'
t = io.open(M, encoding='utf-8').read()

old = '''    private String scanText = "";'''
new = '''    private String scanText = "";
    /** The last checks, or null until they have been read once. */
    private java.util.List<Api.Row> historyRows = null;'''
assert old in t
t = t.replace(old, new, 1)

old = '''        if (scanResult != null && scanResult.ok) root.addView(resultCard(scanResult));
        else if (scanResult != null) {
            root.addView(card(getString(R.string.scan_failed_title),
                    getString(R.string.scan_failed_body), null, null));
        }
    }'''
new = '''        if (scanResult != null && scanResult.ok) root.addView(resultCard(scanResult));
        else if (scanResult != null) {
            root.addView(card(getString(R.string.scan_failed_title),
                    getString(R.string.scan_failed_body), null, null));
        }
        historyCard();
    }

    /** The last checks: a verdict and a time, never the message. */
    private void historyCard() {
        if (historyRows == null) return;
        LinearLayout c = card();
        c.addView(title(getString(R.string.history_title), 17, INK, true));
        c.addView(spacer(6));
        if (historyRows.isEmpty()) {
            c.addView(text(getString(R.string.history_empty), 13, MUTED));
            root.addView(c);
            return;
        }
        for (Api.Row row : historyRows) {
            LinearLayout line = new LinearLayout(this);
            line.setOrientation(LinearLayout.HORIZONTAL);
            line.setGravity(Gravity.CENTER_VERTICAL);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(8);
            line.setLayoutParams(lp);

            int color = MUTED;
            if ("dangerous".equals(row.verdict)) color = DANGER;
            else if ("suspicious".equals(row.verdict)) color = WARN;
            else if ("safe".equals(row.verdict)) color = ACCENT;

            TextView verdict = title(Words.verdict(this, row.verdict), 15, color, true);
            verdict.setLayoutParams(new LinearLayout.LayoutParams(
                    0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            line.addView(verdict);
            line.addView(text(shortDate(row.at), 12, MUTED));
            c.addView(line);
        }
        root.addView(c);
    }

    /** "2026-12-23T20:06:24.123+00:00" -> "2026/12/23 20:06", in the phone's zone. */
    private String shortDate(String iso) {
        if (iso == null || iso.length() < 19) return "";
        try {
            String base = iso.substring(0, 19);
            java.text.SimpleDateFormat in = new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US);
            in.setTimeZone(java.util.TimeZone.getTimeZone("UTC"));
            java.util.Date d = in.parse(base);
            java.text.SimpleDateFormat out = new java.text.SimpleDateFormat("yyyy/MM/dd HH:mm", Locale.US);
            return d == null ? "" : out.format(d);
        } catch (Exception e) {
            return "";
        }
    }'''
assert old in t
t = t.replace(old, new, 1)

# load the history when a signed-in screen comes up
old = '''        if (!signingIn && Prefs.token(this) != null) {
            render();'''
new = '''        if (!signingIn && Prefs.token(this) != null) {
            render();
            loadHistory();'''
assert old in t
t = t.replace(old, new, 1)

anchor2 = '''    private boolean granted(String permission) {'''
loader = '''    /** Reads the history once per resume, off the UI thread. */
    private void loadHistory() {
        new Thread(new Runnable() {
            @Override
            public void run() {
                final java.util.List<Api.Row> rows = Api.history(MainActivity.this, 20);
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        boolean first = historyRows == null;
                        historyRows = rows;
                        if (first || !rows.isEmpty()) render();
                    }
                });
            }
        }).start();
    }

'''
assert anchor2 in t
t = t.replace(anchor2, loader + anchor2, 1)
io.open(M, 'w', encoding='utf-8').write(t)

def add_strings(path, pairs):
    s = io.open(path, encoding='utf-8').read()
    ins = ''.join('    <string name="%s">%s</string>\n' % kv for kv in pairs if 'name="%s"' % kv[0] not in s)
    s = s.replace('<resources>\n', '<resources>\n' + ins, 1)
    io.open(path, 'w', encoding='utf-8').write(s)


add_strings('/workspace/susrepo/android/app/res/values/strings.xml', [
    ('history_title', 'Your last checks'),
    ('history_empty', 'No checks yet. Paste a message above.'),
])
add_strings('/workspace/susrepo/android/app/res/values-ar/strings.xml', [
    ('history_title', 'آخر الفحوصات'),
    ('history_empty', 'ما كاين حتى فحص. الصق رسالة فوق.'),
])
print('history card added')
