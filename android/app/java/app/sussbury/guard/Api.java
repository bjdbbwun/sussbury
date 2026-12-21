package app.sussbury.guard;

import android.content.Context;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * The only place the app talks to the network.
 *
 * Sign-in goes to Supabase with the same public client key the web app uses;
 * the message check goes to the Sussbury engine with the token that came back.
 * Nothing here decides a verdict: the engine answers, and the app repeats it.
 */
public final class Api {

    public static final String SUPABASE = "https://hiyaggqmnshuaypafucu.supabase.co";
    public static final String ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhpeWFnZ3FtbnNodWF5cGFmdWN1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc5MjQzMDMsImV4cCI6MjA5MzUwMDMwM30.XeCvj9UkgEnuTH7PpS_KRMKEtH0E1hg2wIhkR6SPk9k";
    public static final String BASE = "https://sussbury.vercel.app";
    /**
     * Where the reset mail lands. The site's own page, because the app has no
     * deep-link intent filter for its scheme; Supabase's allow list carries
     * "https://sussbury.vercel.app/**", so this URL is accepted.
     */
    public static final String RESET_REDIRECT = "https://sussbury.vercel.app/reset-password";

    private Api() {}

    static final class Resp {
        int code;
        String body;
    }

    /**
     * Why a call did not work, in the terms the screen can act on.
     *
     * A single "it failed" is what made the last bug expensive: a wrong key, a
     * dead VPN and a rate limit all looked the same. Every failure now carries
     * one of these, and the HTTP code goes to the log.
     */
    static final class Result {
        static final String OK = "ok";
        static final String NO_NETWORK = "no_network";
        static final String TIMEOUT = "timeout";
        static final String RATE_LIMITED = "rate_limited";
        static final String BAD_CREDENTIALS = "bad_credentials";
        static final String SERVER = "server";
        static final String OTHER = "other";
        String cause = OK;
        int code;
        boolean ok() { return OK.equals(cause); }
    }

    /** Turns an exception into a cause, and says which class it was in the log. */
    private static String causeOf(Exception e, String where) {
        String name = e == null ? "null" : e.getClass().getSimpleName();
        if (e instanceof java.net.SocketTimeoutException) {
            Log.w("Sussbury", where + ": timeout (" + name + ")");
            return Result.TIMEOUT;
        }
        if (e instanceof java.net.UnknownHostException || e instanceof java.net.ConnectException) {
            Log.w("Sussbury", where + ": no network (" + name + ")");
            return Result.NO_NETWORK;
        }
        if (e instanceof java.io.IOException || e instanceof java.net.SocketException) {
            // "Network is unreachable", a dropped VPN, a dead DNS server: the
            // person is offline, and must be told that and not that their
            // password is wrong.
            Log.w("Sussbury", where + ": no network (" + name + ": " + e.getMessage() + ")");
            return Result.NO_NETWORK;
        }
        if (e instanceof javax.net.ssl.SSLException) {
            Log.w("Sussbury", where + ": tls (" + name + ")");
            return Result.NO_NETWORK;
        }
        Log.w("Sussbury", where + ": failed (" + name + ": " + e.getMessage() + ")");
        return Result.OTHER;
    }

    /** The HTTP answer, read as a cause the screen can name. */
    private static String causeOf(int code, String where, String body) {
        if (code >= 200 && code < 300) return Result.OK;
        if (code == 429) {
            Log.w("Sussbury", where + ": HTTP 429 rate limited");
            return Result.RATE_LIMITED;
        }
        if (code == 400 || code == 401 || code == 403 || code == 422) {
            Log.w("Sussbury", where + ": HTTP " + code + " " + trim(body));
            return Result.BAD_CREDENTIALS;
        }
        Log.w("Sussbury", where + ": HTTP " + code + " " + trim(body));
        return Result.SERVER;
    }

    private static String trim(String body) {
        if (body == null) return "";
        return body.length() > 240 ? body.substring(0, 240) : body;
    }

    static Resp request(String url, String method, String body, String bearer, String apiKey) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(8000);
        c.setReadTimeout(15000);
        c.setRequestMethod(method);
        c.setRequestProperty("Accept", "application/json");
        c.setRequestProperty("User-Agent", "Sussbury-Android/1.0");
        if (bearer != null) c.setRequestProperty("Authorization", "Bearer " + bearer);
        if (apiKey != null) c.setRequestProperty("apikey", apiKey);
        if (body != null) {
            c.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            c.setDoOutput(true);
            OutputStream os = c.getOutputStream();
            os.write(body.getBytes(StandardCharsets.UTF_8));
            os.close();
        }
        Resp r = new Resp();
        r.code = c.getResponseCode();
        InputStream is = r.code >= 400 ? c.getErrorStream() : c.getInputStream();
        if (is != null) {
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
            is.close();
            r.body = new String(bo.toByteArray(), StandardCharsets.UTF_8);
        } else {
            r.body = "";
        }
        c.disconnect();
        return r;
    }

    /** The cause of the last sign-in attempt, for the screen to name. */
    public static String lastSignInCause = Result.OTHER;

    /** Whether the phone has a network at all, before anything is attempted. */
    static boolean online(Context c) {
        try {
            android.net.ConnectivityManager cm =
                    (android.net.ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return true;
            android.net.Network n = cm.getActiveNetwork();
            if (n == null) return false;
            android.net.NetworkCapabilities caps = cm.getNetworkCapabilities(n);
            return caps != null && caps.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_INTERNET);
        } catch (Throwable t) {
            return true;
        }
    }

    public static boolean signIn(Context ctx, String email, String password) {
        if (!online(ctx)) {
            lastSignInCause = Result.NO_NETWORK;
            return false;
        }
        try {
            JSONObject b = new JSONObject().put("email", email).put("password", password);
            Resp r = request(SUPABASE + "/auth/v1/token?grant_type=password", "POST", b.toString(), null, ANON_KEY);
            lastSignInCause = causeOf(r.code, "signin", r.body);
            if (!Result.OK.equals(lastSignInCause)) return false;
            JSONObject o = new JSONObject(r.body);
            long exp = System.currentTimeMillis() + o.optLong("expires_in", 3600L) * 1000L;
            Prefs.saveSession(ctx, o.getString("access_token"), o.optString("refresh_token", ""), exp, email);
            return true;
        } catch (Exception e) {
            lastSignInCause = causeOf(e, "signin");
            return false;
        }
    }

    /**
     * Asks Supabase to send the reset mail.
     *
     * The link in that mail lands on the web reset page, which exists and can
     * take a new password. The app has no deep-link handler for its own scheme,
     * so pointing the mail at app.sussbury.guard:// would open nothing; this is
     * the path that actually works today.
     *
     * The caller must not promise that a mail arrives: Supabase's built-in
     * sender is rate limited and its mail often lands in spam.
     */
    public static Result requestPasswordReset(String email) {
        Result out = new Result();
        try {
            JSONObject b = new JSONObject().put("email", email);
            Resp r = request(SUPABASE + "/auth/v1/recover?redirect_to=" + RESET_REDIRECT,
                    "POST", b.toString(), null, ANON_KEY);
            out.code = r.code;
            out.cause = causeOf(r.code, "recover", r.body);
        } catch (Exception e) {
            out.cause = causeOf(e, "recover");
        }
        return out;
    }

    static String refresh(Context ctx) {
        String rt = Prefs.refresh(ctx);
        if (rt == null || rt.isEmpty()) return null;
        try {
            JSONObject b = new JSONObject().put("refresh_token", rt);
            Resp r = request(SUPABASE + "/auth/v1/token?grant_type=refresh_token", "POST", b.toString(), null, ANON_KEY);
            if (r.code != 200) return null;
            JSONObject o = new JSONObject(r.body);
            long exp = System.currentTimeMillis() + o.optLong("expires_in", 3600L) * 1000L;
            Prefs.saveSession(ctx, o.getString("access_token"), o.optString("refresh_token", rt), exp, Prefs.email(ctx));
            return o.getString("access_token");
        } catch (Exception e) {
            return null;
        }
    }

    /** A token that is good for the next couple of minutes, refreshed when it is not. */
    public static String token(Context ctx) {
        String t = Prefs.token(ctx);
        if (t == null) return null;
        if (Prefs.expiresAt(ctx) - System.currentTimeMillis() < 120000L) {
            String nt = refresh(ctx);
            if (nt != null) return nt;
        }
        return t;
    }

    public static final class Scan {
        public String verdict = "unknown";
        public JSONArray signals = new JSONArray();
        public String error;
        public boolean ok;
    }

    public static Scan scanMessage(Context ctx, String content, String language) {
        Scan s = new Scan();
        String t = token(ctx);
        if (t == null) {
            s.error = "no_token";
            return s;
        }
        for (int attempt = 0; attempt < 2; attempt++) {
            try {
                JSONObject b = new JSONObject()
                        .put("contentType", "message")
                        .put("content", content)
                        .put("language", language);
                Resp r = request(BASE + "/api/v1/scans/analyze", "POST", b.toString(), t, null);
                if (r.code == 401 && attempt == 0) {
                    t = refresh(ctx);
                    if (t == null) {
                        s.error = "no_token";
                        return s;
                    }
                    continue;
                }
                if (r.code != 200) {
                    s.error = "http_" + r.code;
                    return s;
                }
                JSONObject o = new JSONObject(r.body);
                JSONObject scan = o.optJSONObject("scan");
                if (scan != null) s.verdict = scan.optString("verdict", "unknown");
                JSONObject ev = o.optJSONObject("evidence");
                if (ev != null && ev.optJSONArray("signals") != null) s.signals = ev.getJSONArray("signals");
                s.ok = true;
                return s;
            } catch (Exception e) {
                s.error = "network";
            }
        }
        return s;
    }
}
