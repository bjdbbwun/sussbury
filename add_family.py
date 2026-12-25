import io

A = '/workspace/susrepo/android/app/java/app/sussbury/guard/Api.java'
a = io.open(A, encoding='utf-8').read()
anchor = '''    /** The cause of the last account-deletion attempt. */'''
fam = '''    /** One protected member and the alerts recorded for them. */
    public static final class Member {
        public String id = "";
        public String name = "";
        /** Each alert as {type, iso-time}. Never the message text. */
        public java.util.List<String[]> alerts = new java.util.ArrayList<String[]>();
    }

    /** My own id, from the token. */
    public static String userId(Context ctx) {
        String t = token(ctx);
        if (t == null) return null;
        try {
            Resp r = request(SUPABASE + "/auth/v1/user", "GET", null, t, ANON_KEY);
            if (r.code != 200) return null;
            return new JSONObject(r.body).optString("id", null);
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * The people this account guards, and the alerts recorded for each.
     *
     * Same shape as the site: profiles where guardian_id is me, then the last
     * five family_alerts for that member. Only alert_type and created_at are
     * selected: the message column is never fetched, so no text of the protected
     * person's messages can reach the guardian's screen.
     */
    public static java.util.List<Member> family(Context ctx) {
        java.util.List<Member> out = new java.util.ArrayList<Member>();
        String t = token(ctx);
        if (t == null) return out;
        String uid = userId(ctx);
        if (uid == null) return out;
        try {
            Resp r = request(SUPABASE + "/rest/v1/profiles?select=id,full_name&guardian_id=eq."
                    + java.net.URLEncoder.encode(uid, "UTF-8"), "GET", null, t, ANON_KEY);
            if (r.code != 200) {
                Log.w("Sussbury", "family: HTTP " + r.code + " " + trim(r.body));
                return out;
            }
            JSONArray rows = new JSONArray(r.body);
            for (int i = 0; i < rows.length(); i++) {
                JSONObject row = rows.optJSONObject(i);
                if (row == null) continue;
                Member m = new Member();
                m.id = row.optString("id", "");
                m.name = row.optString("full_name", "");
                if (m.name.isEmpty()) m.name = "—";
                Resp ar = request(SUPABASE + "/rest/v1/family_alerts?select=alert_type,created_at"
                                + "&senior_id=eq." + java.net.URLEncoder.encode(m.id, "UTF-8")
                                + "&order=created_at.desc&limit=5",
                        "GET", null, t, ANON_KEY);
                if (ar.code == 200) {
                    JSONArray alerts = new JSONArray(ar.body);
                    for (int k = 0; k < alerts.length(); k++) {
                        JSONObject al = alerts.optJSONObject(k);
                        if (al == null) continue;
                        m.alerts.add(new String[]{al.optString("alert_type", ""),
                                al.optString("created_at", "")});
                    }
                }
                out.add(m);
            }
        } catch (Exception e) {
            Log.w("Sussbury", "family: " + e.getClass().getSimpleName());
        }
        return out;
    }

'''
assert anchor in a
a = a.replace(anchor, fam + anchor, 1)
io.open(A, 'w', encoding='utf-8').write(a)

M = '/workspace/susrepo/android/app/java/app/sussbury/guard/MainActivity.java'
t = io.open(M, encoding='utf-8').read()

old = '''    private int radarOpen = -1;'''
new = '''    private int radarOpen = -1;
    /** The people this account guards, or null until they have been read once. */
    private java.util.List<Api.Member> familyRows = null;'''
assert old in t
t = t.replace(old, new, 1)

old = '''        // 8. the radar
        radarCard();'''
new = '''        // 8. family
        familyCard();

        // 9. the radar
        radarCard();'''
assert old in t
t = t.replace(old, new, 1)

old = '''        // 9. settings
        settingsCard();'''
new = '''        // 10. settings
        settingsCard();'''
assert old in t
t = t.replace(old, new, 1)

anchor = '''    /** The radar, as a card on the home screen that opens the list. */'''
code = '''    /**
     * The guardian's view: who they protect, and the last five alerts for each.
     * A verdict and a time, never the message.
     */
    private void familyCard() {
        if (familyRows == null) return;
        LinearLayout c = card();
        c.addView(title(getString(R.string.family_title), 17, INK, true));
        c.addView(spacer(6));
        if (familyRows.isEmpty()) {
            c.addView(text(getString(R.string.family_empty), 13, MUTED));
            root.addView(c);
            return;
        }
        for (Api.Member m : familyRows) {
            c.addView(spacer(10));
            c.addView(title(m.name, 15, INK, true));
            if (m.alerts.isEmpty()) {
                c.addView(text(getString(R.string.family_no_alerts), 13, MUTED));
                continue;
            }
            for (String[] al : m.alerts) {
                c.addView(text("• " + alertName(al[0]) + " · " + shortDate(al[1]), 13, MUTED));
            }
        }
        root.addView(c);
    }

    private String alertName(String type) {
        return "sos_manual".equals(type) ? getString(R.string.family_sos)
                : getString(R.string.family_alert);
    }

    /** Reads the family once per resume, off the UI thread. */
    private void loadFamily() {
        new Thread(new Runnable() {
            @Override
            public void run() {
                final java.util.List<Api.Member> rows = Api.family(MainActivity.this);
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        boolean first = familyRows == null;
                        familyRows = rows;
                        if (first) render();
                    }
                });
            }
        }).start();
    }

'''
assert anchor in t
t = t.replace(anchor, code + anchor, 1)

old = '''            render();
            loadHistory();'''
new = '''            render();
            loadHistory();
            loadFamily();'''
assert old in t
t = t.replace(old, new, 1)

old = '''                            render();
                            loadHistory();
                            refreshListQuietly();'''
new = '''                            render();
                            loadHistory();
                            loadFamily();
                            refreshListQuietly();'''
assert old in t
t = t.replace(old, new, 1)
io.open(M, 'w', encoding='utf-8').write(t)


def add_strings(path, pairs):
    s = io.open(path, encoding='utf-8').read()
    ins = ''.join('    <string name="%s">%s</string>\n' % kv for kv in pairs if 'name="%s"' % kv[0] not in s)
    io.open(path, 'w', encoding='utf-8').write(s.replace('<resources>\n', '<resources>\n' + ins, 1))


add_strings('/workspace/susrepo/android/app/res/values/strings.xml', [
    ('family_title', 'Family'),
    ('family_empty', 'No one is linked to this account yet. A family member links from the site.'),
    ('family_no_alerts', 'No alerts.'),
    ('family_sos', 'SOS'),
    ('family_alert', 'Threat alert'),
])
add_strings('/workspace/susrepo/android/app/res/values-ar/strings.xml', [
    ('family_title', 'العائلة'),
    ('family_empty', 'ما كاين حتى واحد مربوط بهاد الحساب. الربط كيتدار من الموقع.'),
    ('family_no_alerts', 'ما كاين حتى تنبيه.'),
    ('family_sos', 'طلب نجدة'),
    ('family_alert', 'تنبيه خطر'),
])
print('family card added')
