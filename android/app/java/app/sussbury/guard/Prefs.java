package app.sussbury.guard;

import android.content.Context;
import android.content.SharedPreferences;

/** Everything the app remembers between runs, in one place. */
public final class Prefs {
    private static final String FILE = "sussbury";

    private static SharedPreferences p(Context c) {
        return c.getSharedPreferences(FILE, Context.MODE_PRIVATE);
    }

    public static String token(Context c) { return p(c).getString("token", null); }
    public static String refresh(Context c) { return p(c).getString("refresh", null); }
    public static long expiresAt(Context c) { return p(c).getLong("expires_at", 0L); }
    public static String email(Context c) { return p(c).getString("email", ""); }

    /** The name the person chose for themselves; empty until they choose one. */
    public static String name(Context c) { return p(c).getString("name", ""); }
    public static void setName(Context c, String name) { p(c).edit().putString("name", name).apply(); }

    /** The language the person chose; "ar" until they choose another. */
    public static String language(Context c) { return p(c).getString("language", "ar"); }
    public static void setLanguage(Context c, String tag) { p(c).edit().putString("language", tag).apply(); }

    /** Which onboarding step the person is on, kept across a screen change. */
    public static int onbStep(Context c) { return p(c).getInt("onb_step", 0); }
    public static void setOnbStep(Context c, int step) { p(c).edit().putInt("onb_step", step).apply(); }

    /** Whether the onboarding has been finished on this phone. */
    public static boolean onboarded(Context c) { return p(c).getBoolean("onboarded", false); }
    public static void setOnboarded(Context c, boolean v) { p(c).edit().putBoolean("onboarded", v).apply(); }

    public static void setEmail(Context c, String email) {
        p(c).edit().putString("email", email).apply();
    }

    /** A failure handed over from the browser round-trip, read once. */
    public static String takeAuthError(Context c) {
        String e = p(c).getString("auth_error", "");
        if (!e.isEmpty()) p(c).edit().remove("auth_error").apply();
        return e;
    }

    public static void setAuthError(Context c, String message) {
        // commit, not apply: the sign-in screen reads this the moment the
        // activity it starts comes to the front.
        p(c).edit().putString("auth_error", message).commit();
    }

    public static void saveSession(Context c, String token, String refresh, long expiresAt, String email) {
        p(c).edit()
                .putString("token", token)
                .putString("refresh", refresh == null ? "" : refresh)
                .putLong("expires_at", expiresAt)
                .putString("email", email)
                .apply();
    }

    public static void clearSession(Context c) {
        p(c).edit().remove("token").remove("refresh").remove("expires_at").apply();
    }

    public static long lastSync(Context c) { return p(c).getLong("last_sync", 0L); }
    public static void setLastSync(Context c, long v) { p(c).edit().putLong("last_sync", v).apply(); }
    public static int listCount(Context c) { return p(c).getInt("list_count", 0); }
    public static void setListCount(Context c, int v) { p(c).edit().putInt("list_count", v).apply(); }

    /** A one-shot flag, used to warn about a thing once instead of every time. */
    public static boolean seen(Context c, String key) { return p(c).getBoolean("seen_" + key, false); }
    public static void markSeen(Context c, String key) { p(c).edit().putBoolean("seen_" + key, true).apply(); }
}
