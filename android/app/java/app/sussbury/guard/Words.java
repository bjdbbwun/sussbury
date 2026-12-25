package app.sussbury.guard;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;

/**
 * The words, taken from the product itself: assets/reasons.json is generated
 * from the web app's own reason tables, so a warning on the phone says what the
 * same warning says in the app. Nothing is invented here.
 */
public final class Words {

    private static JSONObject reasons;
    private static JSONObject verdicts;

    private Words() {}

    private static synchronized void load(Context c) {
        if (reasons != null) return;
        try {
            InputStream is = c.getAssets().open("reasons.json");
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
            is.close();
            JSONObject root = new JSONObject(new String(bo.toByteArray(), StandardCharsets.UTF_8));
            reasons = root.optJSONObject("reasons");
            verdicts = root.optJSONObject("verdicts");
        } catch (Exception e) {
            reasons = new JSONObject();
            verdicts = new JSONObject();
        }
    }

    /** The product's own language names, which is what the engine expects. */
    public static String languageName(Context c) {
        // The app is Arabic only: the phone's own language must not decide what
        // a warning says. On an English phone this used to answer in English.
        if (true) return "Arabic";
        String l = Locale.getDefault().getLanguage();
        if (l.startsWith("ar")) return "Arabic";
        if (l.startsWith("fr")) return "French";
        if (l.startsWith("es")) return "Spanish";
        if (l.startsWith("de")) return "German";
        if (l.startsWith("nl")) return "Dutch";
        return "English";
    }

    /** What the engine called the danger, in the reader's language. */
    public static String threat(Context c, String threatType) {
        if ("phishing".equals(threatType)) return c.getString(R.string.threat_phishing);
        if ("scam".equals(threatType) || "fraud".equals(threatType)) return c.getString(R.string.threat_scam);
        if ("malware".equals(threatType)) return c.getString(R.string.threat_malware);
        if ("spam".equals(threatType)) return c.getString(R.string.threat_spam);
        return "";
    }

    /** What kind of thing was checked, for a history row's title. */
    public static String kind(Context c, String type) {
        if ("link".equals(type) || "url".equals(type)) return c.getString(R.string.kind_link);
        if ("message".equals(type) || "sms".equals(type) || "text".equals(type)) return c.getString(R.string.kind_message);
        if ("image".equals(type) || "photo".equals(type)) return c.getString(R.string.kind_image);
        if ("phone".equals(type) || "number".equals(type)) return c.getString(R.string.kind_phone);
        return c.getString(R.string.kind_other);
    }

    public static String verdict(Context c, String key) {
        load(c);
        // The verdict table is keyed by language name ("Arabic"), the reason
        // table by ISO code ("ar"). Mixing the two made every warning fall back
        // to English, or to "no known danger", on a phone that was not Arabic.
        String lang = languageName(c);
        String w = word(lang, key);
        if (w == null) w = word("English", key);
        return w == null ? key : w;
    }

    private static String word(String lang, String key) {
        JSONObject t = verdicts == null ? null : verdicts.optJSONObject(lang);
        if (t == null) return null;
        return t.optString(key, null);
    }

    /** Up to `max` sentences, one per warning signal, in the reader's language. */
    public static List<String> reasons(Context c, JSONArray signals, int max) {
        load(c);
        List<String> out = new ArrayList<String>();
        if (signals == null) return out;
        String lang = reasonsKey(languageName(c));
        for (int i = 0; i < signals.length() && out.size() < max; i++) {
            JSONObject s = signals.optJSONObject(i);
            if (s == null) continue;
            if ("info".equals(s.optString("severity", "info"))) continue;
            String code = s.optString("code", "");
            String line = template(lang, code);
            if (line == null) line = template("en", code);
            // The AI layer prefixes the code it agreed with: AI_MSG_ACCOUNT_THREAT
            // is the same finding as MSG_ACCOUNT_THREAT, and the table carries the
            // sentence once. Without this the reason silently disappeared.
            if (line == null && code.startsWith("AI_")) {
                String base = code.substring(3);
                line = template(lang, base);
                if (line == null) line = template("en", base);
            }
            if (line == null) continue;
            JSONObject params = s.optJSONObject("params");
            if (params != null) {
                Iterator<String> it = params.keys();
                while (it.hasNext()) {
                    String k = it.next();
                    line = line.replace("{" + k + "}", String.valueOf(params.opt(k)));
                }
            }
            out.add(line);
        }
        return out;
    }

    private static String reasonsKey(String name) {
        if ("Arabic".equals(name)) return "ar";
        if ("French".equals(name)) return "fr";
        if ("Spanish".equals(name)) return "es";
        if ("German".equals(name)) return "de";
        if ("Dutch".equals(name)) return "nl";
        return "en";
    }

    private static String template(String lang, String code) {
        JSONObject t = reasons == null ? null : reasons.optJSONObject(lang);
        if (t == null) return null;
        return t.optString(code, null);
    }
}
