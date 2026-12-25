import io

M = '/workspace/susrepo/android/app/java/app/sussbury/guard/MainActivity.java'
t = io.open(M, encoding='utf-8').read()

old = '''    /** The last checks, or null until they have been read once. */
    private java.util.List<Api.Row> historyRows = null;'''
new = '''    /** The last checks, or null until they have been read once. */
    private java.util.List<Api.Row> historyRows = null;
    /** The radar: the entries shipped with the app, and which one is open. */
    private org.json.JSONArray radarEntries = null;
    private boolean showingRadar = false;
    private int radarOpen = -1;'''
assert old in t
t = t.replace(old, new, 1)

# render(): the radar replaces the dashboard while it is open
old = '''        } else {
            dashboard();
        }'''
new = '''        } else if (showingRadar) {
            radarScreen();
        } else {
            dashboard();
        }'''
assert old in t
t = t.replace(old, new, 1)

# a card on the dashboard that opens it
old = '''        // 8. settings
        settingsCard();'''
new = '''        // 8. the radar
        radarCard();

        // 9. settings
        settingsCard();'''
assert old in t
t = t.replace(old, new, 1)

anchor = '''    /** The account, the language, and the deletion that really deletes. */'''
code = '''    /** The radar, as a card on the home screen that opens the list. */
    private void radarCard() {
        loadRadar();
        if (radarEntries == null || radarEntries.length() == 0) return;
        LinearLayout c = card();
        c.addView(title(getString(R.string.radar_title), 17, INK, true));
        c.addView(spacer(6));
        c.addView(text(getString(R.string.radar_card_body), 13, MUTED));
        c.addView(primary(getString(R.string.radar_open), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showingRadar = true;
                radarOpen = -1;
                render();
            }
        }));
        root.addView(c);
    }

    /** The entries that ship with the app. No network, so it works offline. */
    private void loadRadar() {
        if (radarEntries != null) return;
        try {
            java.io.InputStream in = getAssets().open("radar.json");
            java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
            in.close();
            radarEntries = new org.json.JSONArray(new String(bo.toByteArray(), "UTF-8"));
        } catch (Exception e) {
            android.util.Log.w("Sussbury", "radar: " + e.getClass().getSimpleName());
            radarEntries = new org.json.JSONArray();
        }
    }

    /** The list, or one entry opened. */
    private void radarScreen() {
        loadRadar();
        if (radarOpen >= 0) {
            radarEntry(radarOpen);
            return;
        }
        LinearLayout head = new LinearLayout(this);
        head.setOrientation(LinearLayout.VERTICAL);
        head.addView(title(getString(R.string.radar_title), 24, INK, true));
        head.addView(spacer(4));
        head.addView(text(getString(R.string.radar_lead), 13, MUTED));
        head.addView(spacer(12));
        root.addView(head);

        for (int i = 0; i < radarEntries.length(); i++) {
            org.json.JSONObject e = radarEntries.optJSONObject(i);
            if (e == null) continue;
            final int index = i;
            LinearLayout c = card();
            c.addView(text(region(e.optString("region", "GLOBAL")) + " · " + e.optString("date", ""),
                    12, MUTED));
            c.addView(spacer(4));
            c.addView(title(e.optString("title", ""), 17, INK, true));
            c.addView(spacer(6));
            c.addView(text(e.optString("what", ""), 13, MUTED));
            c.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    radarOpen = index;
                    render();
                }
            });
            root.addView(c);
        }
        root.addView(secondary(getString(R.string.back), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showingRadar = false;
                radarOpen = -1;
                render();
            }
        }));
    }

    /** One entry: what it is, how it reaches you, the tell, and what to do. */
    private void radarEntry(int index) {
        org.json.JSONObject e = radarEntries.optJSONObject(index);
        if (e == null) {
            showingRadar = false;
            render();
            return;
        }
        LinearLayout c = card();
        c.addView(text(region(e.optString("region", "GLOBAL")) + " · " + e.optString("date", ""),
                12, MUTED));
        c.addView(spacer(6));
        c.addView(title(e.optString("title", ""), 22, INK, true));
        c.addView(spacer(12));
        section(c, R.string.radar_what, e.optString("what", ""), false);
        section(c, R.string.radar_channel, e.optString("channel", ""), false);
        section(c, R.string.radar_tell, e.optString("tell", ""), true);
        section(c, R.string.radar_action, e.optString("action", ""), false);
        org.json.JSONArray src = e.optJSONArray("sources");
        if (src != null && src.length() > 0) {
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < src.length(); i++) {
                if (i > 0) sb.append(" · ");
                sb.append(src.optString(i, ""));
            }
            section(c, R.string.radar_source, sb.toString(), false);
        }
        root.addView(c);

        root.addView(primary(getString(R.string.radar_check), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showingRadar = false;
                radarOpen = -1;
                render();
            }
        }));
        root.addView(secondary(getString(R.string.back), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                radarOpen = -1;
                render();
            }
        }));
    }

    /** A titled block inside the entry card; the tell is the line people keep. */
    private void section(LinearLayout c, int label, String body, boolean big) {
        if (body == null || body.isEmpty()) return;
        c.addView(spacer(10));
        c.addView(text(getString(label), 12, MUTED));
        c.addView(spacer(3));
        c.addView(text(body, big ? 17 : 14, INK));
    }

    private String region(String code) {
        return "MA".equals(code) ? getString(R.string.radar_region_ma)
                : getString(R.string.radar_region_global);
    }

'''
assert anchor in t
t = t.replace(anchor, code + anchor, 1)
io.open(M, 'w', encoding='utf-8').write(t)


def add_strings(path, pairs):
    s = io.open(path, encoding='utf-8').read()
    ins = ''.join('    <string name="%s">%s</string>\n' % kv for kv in pairs if 'name="%s"' % kv[0] not in s)
    io.open(path, 'w', encoding='utf-8').write(s.replace('<resources>\n', '<resources>\n' + ins, 1))


add_strings('/workspace/susrepo/android/app/res/values/strings.xml', [
    ('radar_title', 'The radar'),
    ('radar_card_body', 'The scam methods going round now, with the tell and what to do.'),
    ('radar_open', 'Open the radar'),
    ('radar_lead', 'One entry at a time. The tell is the line to keep.'),
    ('radar_what', 'What it is'),
    ('radar_channel', 'How it reaches you'),
    ('radar_tell', 'The tell'),
    ('radar_action', 'What to do'),
    ('radar_source', 'Source'),
    ('radar_check', 'Did a link like this reach you? Check it'),
    ('radar_region_ma', 'Morocco'),
    ('radar_region_global', 'Global'),
])
add_strings('/workspace/susrepo/android/app/res/values-ar/strings.xml', [
    ('radar_title', 'الرادار'),
    ('radar_card_body', 'طرق النصب المنتشرة الآن، مع العلامة وما تفعله.'),
    ('radar_open', 'افتح الرادار'),
    ('radar_lead', 'مقال واحد فكل مرة. العلامة هي السطر اللي كتحفظ.'),
    ('radar_what', 'ما هو'),
    ('radar_channel', 'كيف يصل'),
    ('radar_tell', 'العلامة'),
    ('radar_action', 'ما تفعله'),
    ('radar_source', 'المصدر'),
    ('radar_check', 'هل وصلك رابط مثل هذا؟ افحصه'),
    ('radar_region_ma', 'المغرب'),
    ('radar_region_global', 'عالمي'),
])
print('radar screen added')
