package app.sussbury.guard;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.provider.ContactsContract;
import android.telephony.TelephonyManager;

import io.michaelrocks.libphonenumber.android.PhoneNumberUtil;
import io.michaelrocks.libphonenumber.android.Phonenumber;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/**
 * The decision about one incoming call, made on the phone from what is on the
 * phone. No network call is made here: a screening decision has to be ready
 * before the phone rings, and it has to work with no connection.
 *
 * The order of the checks is the safety rule, not an optimisation:
 *   1. an official number is never blocked,
 *   2. a number in the contacts is never blocked,
 *   3. a short code is never blocked,
 *   4. only then does the list decide.
 */
public final class Guard {

    public static final int ALLOW = 0;
    public static final int WARN = 1;
    public static final int BLOCK = 2;

    public static final class Decision {
        public int action = ALLOW;
        public String raw = "";
        public String e164;
        public int severity;
        public int reports;
        public int devices;
        public String category = "";
        public String why = "";
        /** The contact name, when the number is in the address book. */
        public String name = "";
        /** Who carries a Moroccan number, when the plan places it. Never a name. */
        public NetworkTable.Label label;
        /** A number that parsed but is not Moroccan. */
        public boolean outside;
    }

    private Guard() {}

    private static PhoneNumberUtil phoneUtil;

    private static synchronized PhoneNumberUtil util(Context c) {
        if (phoneUtil == null) phoneUtil = PhoneNumberUtil.createInstance(c.getApplicationContext());
        return phoneUtil;
    }

    private static Set<String> officialE164;
    private static Set<String> officialNational;

    private static synchronized void loadRegistry(Context c) {
        if (officialE164 != null) return;
        officialE164 = new HashSet<String>();
        officialNational = new HashSet<String>();
        try {
            InputStream is = c.getAssets().open("official-numbers.json");
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
            is.close();
            JSONArray arr = new JSONArray(new String(bo.toByteArray(), StandardCharsets.UTF_8));
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.optJSONObject(i);
                if (o == null) continue;
                String national = o.optString("national", "");
                String e164 = o.optString("e164", "");
                if (!national.isEmpty()) officialNational.add(national);
                if (!e164.isEmpty()) officialE164.add(e164);
            }
        } catch (Exception ignored) {
        }
    }

    /** True when the number is a channel an institution publishes itself. */
    public static boolean isOfficial(Context c, String e164, String national) {
        loadRegistry(c);
        if (e164 != null && officialE164.contains(e164)) return true;
        return national != null && officialNational.contains(national);
    }

    public static String region(Context c) {
        try {
            TelephonyManager tm = (TelephonyManager) c.getSystemService(Context.TELEPHONY_SERVICE);
            if (tm != null) {
                String r = tm.getSimCountryIso();
                if (r != null && r.length() == 2) return r.toUpperCase(Locale.US);
                r = tm.getNetworkCountryIso();
                if (r != null && r.length() == 2) return r.toUpperCase(Locale.US);
            }
        } catch (Exception ignored) {
        }
        String l = Locale.getDefault().getCountry();
        if (l != null && l.length() == 2) return l.toUpperCase(Locale.US);
        return "ZZ";
    }

    public static Decision decide(Context c, String raw) {
        Decision d = new Decision();
        d.raw = raw == null ? "" : raw.trim();
        if (d.raw.isEmpty() || "null".equals(d.raw)) {
            d.why = "no_number";
            return d;
        }
        int nsnLength = 0;
        String national = null;
        try {
            PhoneNumberUtil util = util(c);
            String region = region(c);
            Phonenumber.PhoneNumber p = null;
            try {
                p = util.parse(d.raw, region);
            } catch (Exception ignored) {
            }
            if (p == null && !"ZZ".equals(region)) {
                try {
                    p = util.parse(d.raw, "ZZ");
                } catch (Exception ignored) {
                }
            }
            if (p != null) {
                nsnLength = String.valueOf(p.getNationalNumber()).length();
                if (util.isValidNumber(p)) {
                    d.e164 = util.format(p, PhoneNumberUtil.PhoneNumberFormat.E164);
                    national = util.format(p, PhoneNumberUtil.PhoneNumberFormat.NATIONAL).replaceAll("[^0-9]", "");
                }
            }
        } catch (Throwable ignored) {
        }

        if (d.e164 == null) {
            d.why = "unparsed";
            return d;
        }
        if (nsnLength > 0 && nsnLength < 7) {
            d.why = "short_code";
            return d;
        }
        // The label is context for a call that is allowed to ring: it never
        // changes the decision, and it says nothing about the caller.
        if (d.e164.startsWith("+212")) {
            d.label = Network.label(c, national);
        } else {
            d.outside = true;
        }
        if (isOfficial(c, d.e164, national)) {
            d.why = "official";
            return d;
        }
        String contact = contactName(c, d.e164);
        if (contact != null) {
            d.name = contact;
            d.why = "contact";
            return d;
        }
        Blocklist.Entry e = Blocklist.get(c).find(d.e164);
        if (e == null) {
            d.why = "not_listed";
            return d;
        }
        d.severity = e.severity;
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
        return d;
    }

    /** The name in the address book, or null when the number is not a contact. */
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
    }
}
