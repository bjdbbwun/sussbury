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
