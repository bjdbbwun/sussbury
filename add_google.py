import io

REPO = '/workspace/susrepo/android/app'

# --- 1. WARN colour -------------------------------------------------------
M = REPO + '/java/app/sussbury/guard/MainActivity.java'
t = io.open(M, encoding='utf-8').read()
old = '    private static final int DANGER = 0xFFFF7A6B;'
new = '    private static final int DANGER = 0xFFFF7A6B;\n    private static final int WARN = 0xFFF0B24A;'
assert old in t
t = t.replace(old, new, 1)

# --- 2. the Google button on the sign-in card ----------------------------
old = '''        // The app creates the account itself.'''
new = '''        // Google, through the system browser. Google refuses embedded agents,
        // so this opens Chrome and comes back on sussbury://auth.
        Button google = secondary(getString(R.string.sign_in_google), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(Api.GOOGLE_AUTH)));
                } catch (Exception e) {
                    android.util.Log.w("Sussbury", "google: " + e.getClass().getSimpleName());
                    Toast.makeText(MainActivity.this, R.string.err_other, Toast.LENGTH_SHORT).show();
                }
            }
        });
        root.addView(google);

        // The app creates the account itself.'''
assert old in t
t = t.replace(old, new, 1)

# --- 3. a failed Google round-trip is shown, not swallowed ---------------
old = '''        if (Prefs.token(this) == null) {
            hero();'''
new = '''        if (Prefs.token(this) == null) {
            hero();
            String authError = Prefs.takeAuthError(this);
            if (authError != null && !authError.isEmpty()) {
                TextView note = text(authError, 13, DANGER);
                note.setGravity(Gravity.CENTER);
                note.setPadding(dp(4), 0, dp(4), dp(12));
                root.addView(note);
            }'''
assert old in t
t = t.replace(old, new, 1)

# --- 4. a session that arrived without an email fills it in --------------
old = '''    @Override
    protected void onResume() {
        super.onResume();
        if (!signingIn && Prefs.token(this) != null) render();
    }'''
new = '''    @Override
    protected void onResume() {
        super.onResume();
        if (!signingIn && Prefs.token(this) != null) {
            render();
            // A session that came back from Google has no email in it yet.
            if (Prefs.email(this).isEmpty()) {
                new Thread(new Runnable() {
                    @Override
                    public void run() {
                        final String mail = Api.me(Prefs.token(MainActivity.this));
                        if (mail != null && !mail.isEmpty()) {
                            runOnUiThread(new Runnable() {
                                @Override
                                public void run() {
                                    Prefs.setEmail(MainActivity.this, mail);
                                    render();
                                }
                            });
                        }
                    }
                }).start();
            }
        }
    }'''
assert old in t
t = t.replace(old, new, 1)
io.open(M, 'w', encoding='utf-8').write(t)

# --- 5. Api: the authorize URL and the user lookup ------------------------
A = REPO + '/java/app/sussbury/guard/Api.java'
a = io.open(A, encoding='utf-8').read()
old = '''    public static final String RESET_REDIRECT = "https://sussbury.vercel.app/reset-password";'''
new = '''    public static final String RESET_REDIRECT = "https://sussbury.vercel.app/reset-password";
    /**
     * The Google round-trip. It opens in the system browser because Google
     * refuses embedded user agents, and comes back on our own scheme, which the
     * Supabase redirect allow list carries.
     */
    public static final String DEEP_LINK = "sussbury://auth";
    public static final String GOOGLE_AUTH = SUPABASE + "/auth/v1/authorize?provider=google&redirect_to=sussbury%3A%2F%2Fauth";'''
assert old in a
a = a.replace(old, new, 1)

anchor = '''    public static final class Scan {'''
me = '''    /** The address behind a token, for a session that arrived without one. */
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

'''
assert anchor in a
a = a.replace(anchor, me + anchor, 1)
io.open(A, 'w', encoding='utf-8').write(a)

# --- 6. Prefs: the pending auth error and the email setter ---------------
P = REPO + '/java/app/sussbury/guard/Prefs.java'
p = io.open(P, encoding='utf-8').read()
old = '''    public static String email(Context c) { return p(c).getString("email", ""); }'''
new = '''    public static String email(Context c) { return p(c).getString("email", ""); }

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
        p(c).edit().putString("auth_error", message).apply();
    }'''
assert old in p
p = p.replace(old, new, 1)
io.open(P, 'w', encoding='utf-8').write(p)

# --- 7. the activity that receives sussbury://auth ----------------------
io.open(REPO + '/java/app/sussbury/guard/AuthLinkActivity.java', 'w', encoding='utf-8').write('''package app.sussbury.guard;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

/**
 * The other end of the browser round-trip.
 *
 * Supabase sends the person back to sussbury://auth#access_token=... after
 * Google. The browser hands that to this activity; it saves the session, or
 * keeps the error for the sign-in screen to say out loud, and then opens the
 * app proper.
 */
public class AuthLinkActivity extends Activity {

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Intent in = getIntent();
        Uri uri = in == null ? null : in.getData();

        String token = null;
        String refresh = null;
        long expires = 0;
        String error = null;

        if (uri != null) {
            String fragment = uri.getFragment();
            if (fragment != null) {
                for (String pair : fragment.split("&")) {
                    int eq = pair.indexOf('=');
                    if (eq <= 0) continue;
                    String key = pair.substring(0, eq);
                    String value = Uri.decode(pair.substring(eq + 1));
                    if ("access_token".equals(key)) token = value;
                    else if ("refresh_token".equals(key)) refresh = value;
                    else if ("expires_in".equals(key)) {
                        try { expires = Long.parseLong(value); } catch (Exception ignored) { }
                    } else if ("error_description".equals(key) || "error_code".equals(key)) {
                        if (error == null) error = value.replace('+', ' ');
                    }
                }
            }
        }

        if (token != null && !token.isEmpty()) {
            long at = System.currentTimeMillis() + (expires > 0 ? expires : 3600L) * 1000L;
            Prefs.saveSession(this, token, refresh == null ? "" : refresh, at, "");
        } else {
            Prefs.setAuthError(this, error == null ? getString(R.string.auth_failed) : error);
        }

        Intent next = new Intent(this, MainActivity.class);
        next.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        startActivity(next);
        finish();
    }
}
''')

# --- 8. manifest: the filter, and the real version -----------------------
MF = REPO + '/AndroidManifest.xml'
mf = io.open(MF, encoding='utf-8').read()
if 'sussbury://auth' not in mf and 'android:host="auth"' not in mf:
    activity = '''        <activity
            android:name=".AuthLinkActivity"
            android:exported="true"
            android:launchMode="singleTask"
            android:noHistory="true">
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="sussbury" android:host="auth" />
            </intent-filter>
        </activity>
'''
    i = mf.rfind('</application>')
    assert i > 0
    mf = mf[:i] + activity + mf[i:]
    io.open(MF, 'w', encoding='utf-8').write(mf)

def add_strings(path, pairs):
    s = io.open(path, encoding='utf-8').read()
    ins = ''.join('    <string name="%s">%s</string>\n' % kv for kv in pairs if 'name="%s"' % kv[0] not in s)
    s = s.replace('<resources>\n', '<resources>\n' + ins, 1)
    io.open(path, 'w', encoding='utf-8').write(s)


add_strings(REPO + '/res/values/strings.xml', [
    ('sign_in_google', 'Continue with Google'),
    ('auth_failed', 'Sign-in with Google did not complete. Try again.'),
])
add_strings(REPO + '/res/values-ar/strings.xml', [
    ('sign_in_google', 'الدخول بـGoogle'),
    ('auth_failed', 'الدخول بـGoogle لم يكتمل. أعد المحاولة.'),
])
print('deep link + google button added')
