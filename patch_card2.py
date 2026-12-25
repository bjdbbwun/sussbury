import io

J = '/workspace/susrepo/android/app/java/app/sussbury/guard/'

# ---------------------------------------------------------------- Blocklist
p = J + 'Blocklist.java'
t = io.open(p, encoding='utf-8').read()
if 'byPrefix' not in t:
    t = t.replace('''        public String sources = "";
    }''', '''        public String sources = "";
        /** Matched by a prefix entry, not by the number itself. */
        public boolean byPrefix;
    }''', 1)
    t = t.replace('''            if (e164.startsWith(p.value)) return p.entry;''',
                  '''            if (e164.startsWith(p.value)) {
                Entry e2 = p.entry;
                if (e2 != null) e2.byPrefix = true;
                return e2;
            }''', 1)
io.open(p, 'w', encoding='utf-8').write(t)

# -------------------------------------------------------------------- Guard
p = J + 'Guard.java'
t = io.open(p, encoding='utf-8').read()
if 'public String name' not in t:
    t = t.replace('''        public String why = "";''',
                  '''        public String why = "";
        /** The contact name, when the number is in the address book. */
        public String name = "";''', 1)

old = '''        d.severity = e.severity;
        d.category = e.category;
        d.reports = e.reports;
        d.devices = e.devices;
        d.action = e.severity >= 3 ? BLOCK : WARN;
        d.why = "listed";
        return d;'''
new = '''        d.severity = e.severity;
        d.category = e.category;
        d.reports = e.reports;
        d.devices = e.devices;
        // Only a confirmed number blocks. Confirmed means the evidence is in the
        // row itself - three separate phones, or ten reports - and not only a
        // severity field that a bad import could set by mistake. A prefix match
        // never blocks: a prefix can catch an honest number behind it.
        boolean confirmed = !e.byPrefix
                && (e.severity >= 5 || (e.severity >= 3 && (e.devices >= 3 || e.reports >= 10)));
        d.action = confirmed ? BLOCK : WARN;
        d.why = e.byPrefix ? "listed_prefix" : "listed";
        return d;'''
if old in t:
    t = t.replace(old, new, 1)

old = '''        if (inContacts(c, d.e164)) {
            d.why = "contact";
            return d;
        }'''
new = '''        String contact = contactName(c, d.e164);
        if (contact != null) {
            d.name = contact;
            d.why = "contact";
            return d;
        }'''
if old in t:
    t = t.replace(old, new, 1)

old = '''    private static boolean inContacts(Context c, String number) {
        if (c.checkSelfPermission(Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) return false;
        Cursor cur = null;
        try {
            Uri uri = Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(number));
            cur = c.getContentResolver().query(uri, new String[]{ContactsContract.PhoneLookup._ID}, null, null, null);
            return cur != null && cur.moveToFirst();
        } catch (Exception e) {
            return false;
        } finally {
            if (cur != null) cur.close();
        }
    }'''
new = '''    /** The name in the address book, or null when the number is not a contact. */
    private static String contactName(Context c, String number) {
        if (c.checkSelfPermission(Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) return null;
        Cursor cur = null;
        try {
            Uri uri = Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(number));
            cur = c.getContentResolver().query(uri,
                    new String[]{ContactsContract.PhoneLookup.DISPLAY_NAME}, null, null, null);
            if (cur != null && cur.moveToFirst()) {
                String n = cur.getString(0);
                return n == null ? "" : n;
            }
            return null;
        } catch (Exception e) {
            return null;
        } finally {
            if (cur != null) cur.close();
        }
    }'''
if old in t:
    t = t.replace(old, new, 1)
io.open(p, 'w', encoding='utf-8').write(t)

# -------------------------------------------------------------- MainActivity
p = J + 'MainActivity.java'
t = io.open(p, encoding='utf-8').read()

old = '''        if (bold) t.setTypeface(t.getTypeface(), android.graphics.Typeface.BOLD);'''
new = '''        // Nothing in this app is heavier than 600: at 700 the Arabic face turns
        // into a slab and the screen starts shouting.
        if (bold) {
            t.setTypeface(android.graphics.Typeface.create(
                    android.graphics.Typeface.DEFAULT, 600, false));
        }'''
if old in t:
    t = t.replace(old, new, 1)

t = t.replace('''TextView word = title(getString(R.string.app_name), 30, INK, true);''',
              '''TextView word = title(getString(R.string.app_name), 24, INK, true);''', 1)

t = t.replace('''        TextView forgot = title(getString(R.string.forgot_password), 13, ACCENT, false);''',
              '''        // Green is the verdict and the action, nothing else: a link is neither.
        TextView forgot = title(getString(R.string.forgot_password), 13, MUTED, false);''', 1)

io.open(p, 'w', encoding='utf-8').write(t)
print('guard/blocklist/main patched')
