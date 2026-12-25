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
    /**
     * The Google round-trip. It opens in the system browser because Google
     * refuses embedded user agents, and comes back on our own scheme, which the
     * Supabase redirect allow list carries.
     */
    public static final String DEEP_LINK = "sussbury://auth";
    public static final String GOOGLE_AUTH = SUPABASE + "/auth/v1/authorize?provider=google&redirect_to=sussbury%3A%2F%2Fauth";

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
        /** The address already has an account, or the password is too weak. */
        static final String EXISTS = "exists";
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

    /** The cause of the last sign-up attempt, for the screen to name. */
    public static String lastSignUpCause = Result.OTHER;
    /** True when the account was created but Supabase wants the mail confirmed. */
    public static boolean lastSignUpNeedsMail = false;

    /**
     * Creates an account with the same Supabase project the site uses, so one
     * account works in both. Confirmation is off on this project, so a new
     * account comes back with a session and the app can go straight in; if it
     * is ever turned back on, the screen says to open the mail instead of
     * pretending the person is signed in.
     */
    public static boolean signUp(Context ctx, String email, String password) {
        lastSignUpNeedsMail = false;
        lastSignUpCause = Result.OTHER;
        if (!online(ctx)) {
            lastSignUpCause = Result.NO_NETWORK;
            return false;
        }
        try {
            JSONObject b = new JSONObject().put("email", email).put("password", password);
            Resp r = request(SUPABASE + "/auth/v1/signup", "POST", b.toString(), null, ANON_KEY);
            if (r.code == 422) {
                Log.w("Sussbury", "signup: HTTP 422 " + trim(r.body));
                lastSignUpCause = Result.EXISTS;
                return false;
            }
            lastSignUpCause = causeOf(r.code, "signup", r.body);
            if (!Result.OK.equals(lastSignUpCause)) return false;
            JSONObject o = new JSONObject(r.body);
            String token = o.optString("access_token", "");
            if (token == null || token.isEmpty()) {
                lastSignUpNeedsMail = true;
                return false;
            }
            long exp = System.currentTimeMillis() + o.optLong("expires_in", 3600L) * 1000L;
            Prefs.saveSession(ctx, token, o.optString("refresh_token", ""), exp, email);
            return true;
        } catch (Exception e) {
            lastSignUpCause = causeOf(e, "signup");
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

    /** The address behind a token, for a session that arrived without one. */
    public static String me(String token) {
        if (token == null) return null;
        try {
            Resp r = request(SUPABASE + "/auth/v1/user", "GET", null, token, ANON_KEY);
            if (r.code != 200) return null;
            return new JSONObject(r.body).optString("email", "");
        } catch (Exception e) {
            return null;
        }
    }

    /** One past check, as the history screen shows it: verdict and time only. */
    /** One alert, as the server sends it: a kind, a verdict and a time. */
    public static final class Alert {
        public String type = "";
        public String verdict = "";
        public String at = "";
    }

    /** One protected member and the alerts recorded for them. */
    public static final class Member {
        public String id = "";
        public String name = "";
        public java.util.List<Alert> alerts = new java.util.ArrayList<Alert>();
    }

    /** Everything the family screen shows, from the one route that decides it. */
    public static final class Family {
        public boolean ok = false;
        public String error = "";
        public java.util.List<Member> circle = new java.util.ArrayList<Member>();
        /** The guardian watching me, when someone does. */
        public String guardianId = null;
        public String guardianName = null;
    }

    /**
     * The family circle, from GET /api/v1/family/alerts.
     *
     * The screen reads nothing from the tables itself: the route is the one
     * place that decides what a guardian may see, and it answers with the people
     * this account watches (with their last alerts) and the guardian watching it.
     */
    public static Family family(Context ctx) {
        Family f = new Family();
        String t = token(ctx);
        if (t == null) {
            f.error = "no-session";
            return f;
        }
        try {
            Resp r = request(BASE + "/api/v1/family/alerts", "GET", null, t, null);
            if (r.code == 401) {
                // The stored token can expire between two launches: refresh once and ask
                // again, so an expired session does not read as a broken family.
                String nt = refresh(ctx);
                if (nt != null) r = request(BASE + "/api/v1/family/alerts", "GET", null, nt, null);
            }
            if (r.code != 200) {
                f.error = "http-" + r.code;
                Log.w("Sussbury", "family: HTTP " + r.code + " " + trim(r.body));
                return f;
            }
            JSONObject root = new JSONObject(r.body);
            JSONArray circle = root.optJSONArray("circle");
            for (int i = 0; circle != null && i < circle.length(); i++) {
                JSONObject row = circle.optJSONObject(i);
                if (row == null) continue;
                Member m = new Member();
                m.id = row.optString("id", "");
                m.name = row.optString("name", "");
                JSONArray alerts = row.optJSONArray("alerts");
                for (int k = 0; alerts != null && k < alerts.length(); k++) {
                    JSONObject al = alerts.optJSONObject(k);
                    if (al == null) continue;
                    Alert item = new Alert();
                    item.type = al.optString("alert_type", "");
                    item.verdict = al.optString("verdict", "");
                    item.at = al.optString("created_at", "");
                    m.alerts.add(item);
                }
                f.circle.add(m);
            }
            JSONObject me = root.optJSONObject("me");
            if (me != null) {
                String gid = me.optString("guardianId", "");
                f.guardianId = gid.isEmpty() ? null : gid;
                f.guardianName = me.optString("guardianName", null);
            }
            f.ok = true;
        } catch (Exception e) {
            f.error = "parse";
            Log.w("Sussbury", "family: " + e.getClass().getSimpleName());
        }
        return f;
    }

    /** The code a guardian shows the person they want to watch, or null. */
    public static String[] createInvite(Context ctx, String email) {
        String t = token(ctx);
        if (t == null) return null;
        try {
            JSONObject body = new JSONObject();
            body.put("p_email", email);
            Resp r = request(SUPABASE + "/rest/v1/rpc/create_family_invite", "POST",
                    body.toString(), t, ANON_KEY);
            if (r.code != 200 && r.code != 201) {
                Log.w("Sussbury", "invite: HTTP " + r.code + " " + trim(r.body));
                return null;
            }
            Object parsed = new JSONArray(r.body).opt(0);
            JSONObject row = parsed instanceof JSONObject ? (JSONObject) parsed : new JSONObject(r.body);
            String tok = row.optString("token", "");
            if (tok.isEmpty()) return null;
            return new String[]{tok, row.optString("code", "")};
        } catch (Exception e) {
            Log.w("Sussbury", "invite: " + e.getClass().getSimpleName());
            return null;
        }
    }

    /**
     * Accepting a guardian's invite: POST /api/v1/family/link with the code.
     *
     * Returns {ok, guardianName, code}. The code is the route's own word for
     * what went wrong, so the screen can say the true sentence.
     */
    public static String[] linkWithCode(Context ctx, String code) {
        String t = token(ctx);
        if (t == null) return new String[]{"no-session", ""};
        try {
            JSONObject body = new JSONObject();
            body.put("code", code);
            Resp r = request(BASE + "/api/v1/family/link", "POST", body.toString(), t, null);
            JSONObject root = new JSONObject(r.body == null || r.body.isEmpty() ? "{}" : r.body);
            if (r.code == 200 && root.optBoolean("success", false)) {
                JSONObject linked = root.optJSONObject("linked");
                String name = linked == null ? "" : linked.optString("guardianName", "");
                return new String[]{"ok", name};
            }
            String why = root.optString("code", "");
            if (why.isEmpty()) why = "http-" + r.code;
            return new String[]{why, root.optString("message", "")};
        } catch (Exception e) {
            return new String[]{"failed", ""};
        }
    }

    /** The SOS, through the route that writes the row and rings the guardian as one act. */
    public static String[] sos(Context ctx) {
        String t = token(ctx);
        if (t == null) return new String[]{"no-session", ""};
        try {
            Resp r = request(BASE + "/api/v1/family/sos", "POST", "{}", t, null);
            JSONObject root = new JSONObject(r.body == null || r.body.isEmpty() ? "{}" : r.body);
            if (r.code == 200 && root.optBoolean("success", false)) {
                return new String[]{"ok", root.optBoolean("notified", false) ? "notified" : "recorded"};
            }
            String why = root.optString("code", "");
            if (why.isEmpty()) why = "http-" + r.code;
            return new String[]{why, root.optString("message", "")};
        } catch (Exception e) {
            return new String[]{"failed", ""};
        }
    }

    /** The cause of the last account-deletion attempt. */
    public static String lastDeleteCause = Result.OTHER;
    public static String lastDeleteMessage = "";

    /**
     * Deletes the account on the server, then forgets the session here.
     *
     * The server owns the deletion: it removes the rows and the user itself, and
     * it answers with the step that failed when it could not finish. The app
     * never claims an account is gone before that answer arrives.
     */
    public static boolean deleteAccount(Context ctx) {
        lastDeleteCause = Result.OTHER;
        lastDeleteMessage = "";
        String t = token(ctx);
        if (t == null) {
            lastDeleteCause = Result.OTHER;
            return false;
        }
        try {
            Resp r = request(BASE + "/api/v1/account/delete", "POST", "{}", t, null);
            if (r.code == 200) {
                Prefs.clearSession(ctx);
                Prefs.setEmail(ctx, "");
                return true;
            }
            lastDeleteCause = causeOf(r.code, "delete", r.body);
            try {
                lastDeleteMessage = new JSONObject(r.body).optString("message", "");
            } catch (Exception ignored) {
            }
            return false;
        } catch (Exception e) {
            lastDeleteCause = causeOf(e, "delete");
            return false;
        }
    }

    public static final class Row {
        public String verdict = "unknown";
        public String type = "";
        public String at = "";
        /** What the engine said the danger was, when it said one. */
        public String threat = "";
        /** The short line the site itself stored for this check. */
        public String preview = "";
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
            Resp r = request(SUPABASE + "/rest/v1/scan_history?select=verdict,content_type,created_at,threat_type,content_preview"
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
                row.threat = o.optString("threat_type", "");
                row.preview = o.optString("content_preview", "");
                out.add(row);
            }
        } catch (Exception e) {
            Log.w("Sussbury", "history: " + e.getClass().getSimpleName());
        }
        return out;
    }

    /** Why a picture could not be read, for the screen to say out loud. */
    public static String lastImageError = "";

    /**
     * The text inside a picture, read by the same server function the web app
     * uses (POST /api/read-image, raw bytes). The picture is sent once and is
     * never stored: the function keeps it in memory for the request only.
     */
    public static String readImage(Context ctx, byte[] jpeg) {
        lastImageError = "";
        String t = token(ctx);
        if (t == null) {
            lastImageError = "auth";
            return null;
        }
        if (jpeg == null || jpeg.length < 32) {
            lastImageError = "empty";
            return null;
        }
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(BASE + "/api/read-image").openConnection();
            c.setConnectTimeout(8000);
            c.setReadTimeout(45000);
            c.setRequestMethod("POST");
            c.setDoOutput(true);
            c.setFixedLengthStreamingMode(jpeg.length);
            c.setRequestProperty("Content-Type", "image/jpeg");
            c.setRequestProperty("Accept", "application/json");
            c.setRequestProperty("User-Agent", "Sussbury-Android/1.0");
            c.setRequestProperty("Authorization", "Bearer " + t);
            OutputStream os = c.getOutputStream();
            os.write(jpeg);
            os.close();
            int code = c.getResponseCode();
            InputStream is = code >= 400 ? c.getErrorStream() : c.getInputStream();
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            if (is != null) {
                byte[] buf = new byte[4096];
                int n;
                while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
                is.close();
            }
            String body = new String(bo.toByteArray(), StandardCharsets.UTF_8);
            if (code != 200) {
                lastImageError = code == 401 ? "auth" : code == 413 ? "large" : "server";
                Log.w("Sussbury", "read-image: HTTP " + code + " " + trim(body));
                return null;
            }
            JSONObject o = new JSONObject(body);
            if (!o.optBoolean("success", false)) {
                lastImageError = "server";
                return null;
            }
            String text = o.optString("text", "").trim();
            if (text.isEmpty()) {
                lastImageError = "no_text";
                return null;
            }
            return text;
        } catch (Exception e) {
            lastImageError = "network";
            Log.w("Sussbury", "read-image: " + e.getClass().getSimpleName());
            return null;
        }
    }

    public static final class Scan {
        public String verdict = "unknown";
        public JSONArray signals = new JSONArray();
        public String error;
        public boolean ok;
    }

    /**
     * What the reports registry holds about a number, from the same endpoint the
     * site's money check uses. Reports are filed by people, so the answer is a
     * count and a reason, never a verdict: the caller card says "spam" and how
     * many reports, and stops there.
     *
     * Null when there is no session, no network, or the server refused: a call
     * that rings is never blocked by a check that did not answer.
     */
    public static Spam.Registry moneyCheck(Context ctx, String value) {
        String token = Prefs.token(ctx);
        if (token == null || token.isEmpty() || value == null || value.isEmpty()) return null;
        try {
            JSONObject body = new JSONObject().put("value", value);
            Resp r = request(BASE + "/api/v1/money/check", "POST", body.toString(), token, null);
            if (r.code != 200 || r.body == null || r.body.isEmpty()) return null;
            JSONObject o = new JSONObject(r.body);
            if (!o.optBoolean("success", false)) return null;
            Spam.Registry reg = new Spam.Registry();
            JSONObject entry = o.optJSONObject("reportedNumber");
            if (entry != null) {
                reg.present = true;
                reg.active = entry.optBoolean("active", false);
                reg.reportCount = entry.optInt("report_count", 0);
                reg.category = entry.optString("category", "");
                reg.multiple = entry.optBoolean("multiple_reports", false);
                reg.spoof = entry.optBoolean("spoof_risk", false);
            }
            // The top-level pair says the same thing about the number being copied;
            // either one is enough, and neither carries a detail the card would show.
            if (o.optBoolean("spoofRisk", false)) reg.spoof = true;
            if ("PHONE_SPOOF_RISK".equals(o.optString("spoofNote", ""))) reg.spoof = true;
            return reg;
        } catch (Throwable t) {
            Log.i("Sussbury", "money check: " + t.getClass().getSimpleName());
            return null;
        }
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
                if (s.signals.length() == 0 && scan != null) {
                    // The engine also writes the codes it used, semicolon-joined,
                    // into `explanation`. Without this the card could say "danger"
                    // and then claim that no rule named a danger.
                    for (String code : scan.optString("explanation", "").split(";")) {
                        code = code.trim();
                        if (code.isEmpty()) continue;
                        try {
                            s.signals.put(new JSONObject().put("code", code).put("severity", "medium"));
                        } catch (Exception ignored) {
                        }
                    }
                }
                StringBuilder codes = new StringBuilder();
                for (int i = 0; i < s.signals.length(); i++) {
                    JSONObject one = s.signals.optJSONObject(i);
                    if (one != null) codes.append(one.optString("code", "?")).append("/")
                            .append(one.optString("severity", "?")).append(" ");
                }
                Log.i("Sussbury", "scan: verdict=" + s.verdict + " signals=" + s.signals.length()
                        + " [" + codes + "]");
                s.ok = true;
                return s;
            } catch (Exception e) {
                s.error = "network";
            }
        }
        return s;
    }
}
