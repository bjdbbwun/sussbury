package app.sussbury.guard;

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
            // A sentinel, not a sentence: this activity runs in the system locale,
            // and the sign-in screen is the one that speaks Arabic.
            Prefs.setAuthError(this, error == null ? "failed" : error);
        }

        Intent next = new Intent(this, MainActivity.class);
        next.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        startActivity(next);
        finish();
    }
}
