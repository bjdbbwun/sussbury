package app.sussbury.guard;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.role.RoleManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.content.pm.ServiceInfo;
import android.content.res.Configuration;
import android.graphics.drawable.GradientDrawable;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.text.InputType;
import android.view.Gravity;
import android.view.WindowManager;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import android.telephony.TelephonyManager;

import java.text.SimpleDateFormat;
import java.util.List;
import java.util.Date;
import java.util.Locale;

/** One screen: sign in, then the four switches that make the app work. */
public class MainActivity extends Activity {

    private static final int REQ_SMS = 11;
    private static final int REQ_NOTIF = 12;
    private static final int REQ_CONTACTS = 13;
    private static final int REQ_ROLE = 14;

    private static final int BG = 0xFF0E1211;
    private static final int SURFACE = 0xFF202423;
    private static final int LINE = 0xFF2B2E2D;
    private static final int INK = 0xFFF2F5F3;
    private static final int MUTED = 0xFFAEB7B3;
    private static final int ACCENT = 0xFF3DDC97;
    private static final int ON_ACCENT = 0xFF0E1211;
    private static final int DANGER = 0xFFFF7A6B;

    private LinearLayout root;
    private EditText emailField;
    private EditText passwordField;
    private TextView errorView;
    private boolean signingIn;

    /**
     * The app speaks Arabic on every phone, whatever language the phone is set
     * to. This was missing in 1.1.0 and 1.1.1: the screen followed the device
     * locale, so an English phone showed an English sign-in and a left-to-right
     * layout. The strings were never hardcoded; the language was simply never
     * chosen. It is chosen here, before anything reads a string.
     */
    @Override
    protected void attachBaseContext(Context base) {
        Locale arabic = new Locale("ar", "MA");
        Locale.setDefault(arabic);
        Configuration config = new Configuration(base.getResources().getConfiguration());
        config.setLocale(arabic);
        config.setLayoutDirection(arabic);
        super.attachBaseContext(base.createConfigurationContext(config));
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        Blocklist.addListener(listArrived);
        super.onCreate(savedInstanceState);
        Notify.ensureChannels(this);
        SyncJob.schedule(this);
        getWindow().getDecorView().setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        // Nothing takes focus on launch: the keyboard used to open in the
        // password field and cover the card, including the reset link.
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN);
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(BG);
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(20), dp(28), dp(20), dp(28));
        scroll.addView(root);
        setContentView(scroll);
        render();
        root.setFocusableInTouchMode(true);
        root.requestFocus();
        if (Prefs.token(this) != null) refreshListQuietly();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (!signingIn && Prefs.token(this) != null) render();
    }

    private boolean isArabic() {
        return Locale.getDefault().getLanguage().startsWith("ar");
    }

    private int dp(int v) {
        return Math.round(getResources().getDisplayMetrics().density * v);
    }

    // ---------------------------------------------------------------- layout

    private final Runnable listArrived = new Runnable() {
        @Override
        public void run() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    render();
                }
            });
        }
    };

    private void render() {
        if (root == null) return;
        root.removeAllViews();
        if (Prefs.token(this) == null) {
            hero();
            signInCard();
        } else {
            dashboard();
        }
    }

    private View spacer(int h) {
        View v = new View(this);
        v.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(h)));
        return v;
    }

    private TextView title(String s, int size, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(size);
        t.setTextColor(color);
        if (bold) t.setTypeface(t.getTypeface(), android.graphics.Typeface.BOLD);
        return t;
    }

    private TextView text(String s, int size, int color) {
        TextView t = title(s, size, color, false);
        t.setLineSpacing(dp(4), 1f);
        return t;
    }

    private LinearLayout card() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable g = new GradientDrawable();
        g.setColor(SURFACE);
        g.setCornerRadius(dp(18));
        g.setStroke(dp(1), LINE);
        l.setBackground(g);
        l.setPadding(dp(16), dp(14), dp(16), dp(14));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(12);
        l.setLayoutParams(lp);
        return l;
    }

    /** A field with the site's quiet border, not the platform's underline. */
    private GradientDrawable field() {
        GradientDrawable g = new GradientDrawable();
        g.setColor(0xFF262A29);
        g.setCornerRadius(dp(12));
        g.setStroke(dp(1), 0xFF2B2E2D);
        return g;
    }

    /** The shield in its light-blue disc, the wordmark, and the one line under it. */
    private void hero() {
        LinearLayout block = new LinearLayout(this);
        block.setOrientation(LinearLayout.VERTICAL);
        block.setGravity(Gravity.CENTER_HORIZONTAL);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(22);
        block.setLayoutParams(lp);

        ImageView mark = new ImageView(this);
        mark.setImageResource(R.drawable.ic_shield);
        mark.setColorFilter(ACCENT);
        mark.setLayoutParams(new LinearLayout.LayoutParams(dp(52), dp(52)));
        block.addView(mark);

        TextView word = title(getString(R.string.app_name), 30, INK, true);
        word.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams wlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        wlp.topMargin = dp(10);
        word.setLayoutParams(wlp);
        block.addView(word);

        TextView tag = text(getString(R.string.tagline), 13, MUTED);
        tag.setGravity(Gravity.CENTER);
        block.addView(tag);
        root.addView(block);
    }

    private Button primary(String label, View.OnClickListener onClick) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextSize(15);
        b.setTextColor(ON_ACCENT);
        GradientDrawable g = new GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                new int[]{0xFF6FE8B4, 0xFF2FBF85});
        g.setCornerRadius(dp(14));
        b.setBackground(g);
        b.setPadding(dp(14), dp(10), dp(14), dp(10));
        b.setOnClickListener(onClick);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(10);
        b.setLayoutParams(lp);
        return b;
    }

    private View card(String heading, String body, String action, View.OnClickListener onClick) {
        LinearLayout c = card();
        c.addView(title(heading, 17, INK, true));
        c.addView(spacer(6));
        c.addView(text(body, 14, MUTED));
        if (action != null) c.addView(primary(action, onClick));
        return c;
    }

    // ------------------------------------------------------------- sign in

    private void signInCard() {
        LinearLayout c = card();
        c.addView(title(getString(R.string.sign_in_title), 16, INK, true));
        c.addView(spacer(10));

        emailField = new EditText(this);
        emailField.setHint(getString(R.string.email));
        emailField.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        emailField.setTextColor(INK);
        emailField.setHintTextColor(MUTED);
        emailField.setText(Prefs.email(this));
        emailField.setBackground(field());
        emailField.setPadding(dp(12), dp(11), dp(12), dp(11));
        c.addView(emailField);
        c.addView(spacer(9));

        passwordField = new EditText(this);
        passwordField.setHint(getString(R.string.password));
        passwordField.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        // A password field is drawn in a monospace face by default, and Arabic in
        // monospace reads as if every space were doubled. Keep the normal face.
        passwordField.setTypeface(android.graphics.Typeface.DEFAULT);
        passwordField.setTextColor(INK);
        passwordField.setHintTextColor(MUTED);
        passwordField.setBackground(field());
        passwordField.setPadding(dp(12), dp(11), dp(12), dp(11));
        c.addView(passwordField);

        errorView = text("", 13, DANGER);
        c.addView(errorView);

        final Button go = primary(getString(R.string.sign_in), null);
        go.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                signIn(go);
            }
        });
        c.addView(go);

        // A way back in for someone who forgot the password. The mail comes from
        // Supabase's built-in sender, so the sentence never promises it will
        // arrive: it says to look in spam and to expect a delay.
        TextView forgot = title(getString(R.string.forgot_password), 13, ACCENT, false);
        forgot.setGravity(Gravity.CENTER);
        forgot.setPadding(dp(4), dp(12), dp(4), dp(4));
        forgot.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                requestReset();
            }
        });
        c.addView(forgot);

        root.addView(c);

        // There is no sign-up in the app: it has sign-in only, and a button that
        // opens nothing is worse than a line that says where to go.
        TextView noAccount = text(getString(R.string.no_account_note), 11, MUTED);
        noAccount.setGravity(Gravity.CENTER);
        noAccount.setPadding(dp(6), dp(4), dp(6), 0);
        root.addView(noAccount);
    }

    private void requestReset() {
        String email = emailField == null ? "" : emailField.getText().toString().trim();
        if (email.isEmpty()) {
            errorView.setText(getString(R.string.forgot_need_email));
            return;
        }
        errorView.setText("");
        final TextView note = errorView;
        new Thread(new Runnable() {
            @Override
            public void run() {
                final Api.Result result = Api.requestPasswordReset(email);
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        boolean ok = result.ok();
                        note.setTextColor(ok ? MUTED : DANGER);
                        note.setText(getString(ok ? R.string.forgot_sent : causeText(result.cause)));
                    }
                });
            }
        }).start();
    }

    /** The sentence for a cause, so a failure names what the person can act on. */
    private int causeText(String cause) {
        if (Api.Result.NO_NETWORK.equals(cause)) return R.string.err_no_network;
        if (Api.Result.TIMEOUT.equals(cause)) return R.string.err_timeout;
        if (Api.Result.RATE_LIMITED.equals(cause)) return R.string.err_rate_limited;
        if (Api.Result.BAD_CREDENTIALS.equals(cause)) return R.string.err_bad_email;
        if (Api.Result.SERVER.equals(cause)) return R.string.err_server;
        return R.string.err_other;
    }

    private void signIn(final Button button) {
        final String email = emailField.getText().toString().trim();
        final String password = passwordField.getText().toString();
        if (email.isEmpty() || password.isEmpty()) {
            errorView.setText(getString(R.string.sign_in_failed));
            return;
        }
        signingIn = true;
        button.setEnabled(false);
        button.setText(getString(R.string.signing_in));
        errorView.setText("");
        new Thread(new Runnable() {
            @Override
            public void run() {
                final boolean ok = Api.signIn(MainActivity.this, email, password);
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        signingIn = false;
                        if (ok) {
                            Prefs.markSeen(MainActivity.this, "signin");
                            render();
                            refreshListQuietly();
                            askForCallRole();
                        } else {
                            button.setEnabled(true);
                            button.setText(getString(R.string.sign_in));
                            String cause = Api.lastSignInCause;
                            int line;
                            if (Api.Result.BAD_CREDENTIALS.equals(cause)) line = R.string.err_bad_credentials;
                            else if (Api.Result.NO_NETWORK.equals(cause)) line = R.string.err_no_network;
                            else if (Api.Result.TIMEOUT.equals(cause)) line = R.string.err_timeout;
                            else if (Api.Result.RATE_LIMITED.equals(cause)) line = R.string.err_rate_limited;
                            else if (Api.Result.SERVER.equals(cause)) line = R.string.err_server;
                            else line = R.string.err_other;
                            errorView.setText(getString(line));
                        }
                    }
                });
            }
        }).start();
    }

    // ------------------------------------------------------------ dashboard

    private void dashboard() {
        // 1. calls. The card reads the system every time it is drawn: the role
        // can be taken away in Settings while the app sits in the background,
        // and a card that says "on" when nothing is bound is the one lie that
        // makes the whole app untrustworthy.
        int callState = callScreeningState();
        boolean callsOn = callState == CALLS_ON;
        LinearLayout calls = card();
        if (callsOn) {
            calls.addView(title(getString(R.string.calls_title), 17, INK, true));
            calls.addView(spacer(6));
            calls.addView(text(getString(R.string.calls_on), 14, INK));
            calls.addView(text(getString(R.string.calls_hint), 13, MUTED));
        } else {
            calls.addView(title(getString(R.string.calls_missing_title), 17, INK, true));
            calls.addView(spacer(6));
            calls.addView(text(callStateReason(callState), 13, MUTED));
        }
        if (!callsOn) calls.addView(primary(getString(R.string.calls_grant), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                requestCalls();
            }
        }));
        root.addView(calls);

        // 2. messages
        boolean smsOn = granted(Manifest.permission.RECEIVE_SMS);
        LinearLayout sms = card();
        sms.addView(title(getString(R.string.sms_title), 17, INK, true));
        sms.addView(spacer(6));
        sms.addView(text(smsOn ? getString(R.string.sms_on) : getString(R.string.sms_off), 14, smsOn ? INK : MUTED));
        sms.addView(text(getString(R.string.sms_hint), 13, MUTED));
        if (!smsOn) sms.addView(primary(getString(R.string.allow_sms), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                request(new String[]{Manifest.permission.RECEIVE_SMS}, REQ_SMS);
            }
        }));
        root.addView(sms);

        // 3. notifications
        boolean notifOn = Build.VERSION.SDK_INT < 33 || granted(Manifest.permission.POST_NOTIFICATIONS);
        if (!notifOn) {
            root.addView(card(getString(R.string.notif_title), getString(R.string.notif_off),
                    getString(R.string.allow_notif), new View.OnClickListener() {
                        @Override
                        public void onClick(View v) {
                            request(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF);
                        }
                    }));
        }

        // 4. contacts
        boolean contactsOn = granted(Manifest.permission.READ_CONTACTS);
        root.addView(card(getString(R.string.contacts_title),
                contactsOn ? getString(R.string.contacts_on) : getString(R.string.contacts_off),
                contactsOn ? null : getString(R.string.allow_contacts),
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        request(new String[]{Manifest.permission.READ_CONTACTS}, REQ_CONTACTS);
                    }
                }));

        // 5. the list
        int count = Prefs.listCount(this);
        if (count == 0) {
            // get() never parses on this thread: it hands back the list if it is
            // already there, and starts the load in the background if it is not.
            // The card is redrawn when the list lands.
            count = Blocklist.get(this).size();
            if (count == 0) {
                new android.os.Handler(getMainLooper()).post(new Runnable() {
                    @Override
                    public void run() {
                        Blocklist.ensureLoaded(MainActivity.this);
                    }
                });
            }
        }
        long last = Prefs.lastSync(this);
        String stamp = last == 0 ? getString(R.string.list_empty)
                : new SimpleDateFormat("yyyy/MM/dd HH:mm", Locale.US).format(new Date(last));
        LinearLayout list = card();
        list.addView(title(getString(R.string.list_title), 17, INK, true));
        list.addView(spacer(6));
        if (last == 0) {
            // Nothing has been downloaded yet. The count is the copy that ships
            // inside the app, so it is said as that and not as the real list.
            list.addView(text(getString(R.string.list_builtin, count), 14, INK));
            list.addView(text(getString(R.string.list_not_downloaded), 13, MUTED));
        } else {
            list.addView(text(getString(R.string.list_status, count, stamp), 14, INK));
        }
        list.addView(text(getString(R.string.list_hint), 13, MUTED));
        list.addView(primary(getString(R.string.sync_now), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                syncNow();
            }
        }));
        root.addView(list);

        // 6. what it does
        root.addView(card(getString(R.string.how_title), getString(R.string.how_body), null, null));

        // 7. a sample
        root.addView(card(getString(R.string.test_title), getString(R.string.offline_note),
                getString(R.string.test_button), new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        Notify.demo(MainActivity.this);
                        Toast.makeText(MainActivity.this, R.string.test_button, Toast.LENGTH_SHORT).show();
                    }
                }));

        // 8. sign out
        Button out = primary(getString(R.string.sign_out), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                Prefs.clearSession(MainActivity.this);
                render();
            }
        });
        root.addView(out);

        TextView who = text(Prefs.email(this), 12, MUTED);
        who.setGravity(Gravity.CENTER);
        root.addView(who);
    }

    private boolean granted(String permission) {
        return checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
    }

    private static final int CALLS_ON = 0;
    private static final int CALLS_NO_ROLE = 1;
    private static final int CALLS_NO_SERVICE = 2;
    private static final int CALLS_NO_DEVICE = 3;
    private static final int CALLS_OLDER = 4;

    /**
     * What is actually true about call screening right now.
     *
     * Three things have to hold, and each has its own sentence when it does
     * not: the device can receive calls, our screening service is present and
     * enabled, and the system has given us the call-screening role. Anything
     * short of all three is "not enabled", said plainly.
     */
    private int callScreeningState() {
        try {
            PackageManager pm = getPackageManager();
            if (!pm.hasSystemFeature(PackageManager.FEATURE_TELEPHONY)) return CALLS_NO_DEVICE;
            TelephonyManager tm = (TelephonyManager) getSystemService(Context.TELEPHONY_SERVICE);
            if (tm != null && tm.getPhoneType() == TelephonyManager.PHONE_TYPE_NONE) return CALLS_NO_DEVICE;
            if (!screeningServiceEnabled()) return CALLS_NO_SERVICE;
            // Below Android 10 there is no role to ask about: the system has no
            // way to tell an app whether it is the screening app, and guessing
            // "yes" is how the card came to claim a feature that was not on.
            if (Build.VERSION.SDK_INT < 29) return CALLS_OLDER;
            RoleManager rm = getSystemService(RoleManager.class);
            if (rm == null || !rm.isRoleHeld(RoleManager.ROLE_CALL_SCREENING)) return CALLS_NO_ROLE;
            return CALLS_ON;
        } catch (Throwable t) {
            return CALLS_NO_SERVICE;
        }
    }

    /** Our CallGuardService, declared and switched on, not merely in the manifest. */
    private boolean screeningServiceEnabled() {
        try {
            Intent probe = new Intent("android.telecom.CallScreeningService");
            List<ResolveInfo> all = getPackageManager().queryIntentServices(probe, 0);
            if (all == null) return false;
            for (ResolveInfo ri : all) {
                ServiceInfo si = ri.serviceInfo;
                if (si == null || !getPackageName().equals(si.packageName)) continue;
                if (!si.enabled) return false;
                if (si.applicationInfo != null && !si.applicationInfo.enabled) return false;
                return CallGuardService.class.getName().equals(si.name);
            }
        } catch (Throwable ignored) {
        }
        return false;
    }

    private String callStateReason(int state) {
        if (state == CALLS_NO_SERVICE) return getString(R.string.calls_missing_service);
        if (state == CALLS_NO_DEVICE) return getString(R.string.calls_missing_device);
        if (state == CALLS_OLDER) return getString(R.string.calls_missing_older);
        return getString(R.string.calls_missing_body);
    }

    private boolean callsEnabled() {
        if (Build.VERSION.SDK_INT >= 29) {
            try {
                RoleManager rm = getSystemService(RoleManager.class);
                return rm != null && rm.isRoleHeld(RoleManager.ROLE_CALL_SCREENING);
            } catch (Exception e) {
                return false;
            }
        }
        return true;
    }

    /**
     * Asked once the person is signed in, never on the login screen: someone
     * who has no account yet cannot act on it. The explanation says what the
     * permission does and what happens if it is refused, before the system
     * dialog appears.
     */
    private void askForCallRole() {
        if (callsEnabled() || Build.VERSION.SDK_INT < 29) return;
        try {
            RoleManager rm = getSystemService(RoleManager.class);
            if (rm == null || !rm.isRoleAvailable(RoleManager.ROLE_CALL_SCREENING)) return;
        } catch (Exception e) {
            return;
        }
        if (isFinishing() || isDestroyed()) return;
        new AlertDialog.Builder(this)
                .setTitle(R.string.role_dialog_title)
                .setMessage(R.string.role_dialog_body)
                .setPositiveButton(R.string.role_dialog_continue, new android.content.DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(android.content.DialogInterface dialog, int which) {
                        requestCalls();
                    }
                })
                .setNegativeButton(R.string.role_dialog_later, null)
                .show();
    }

    private void requestCalls() {
        if (Build.VERSION.SDK_INT >= 29) {
            try {
                RoleManager rm = getSystemService(RoleManager.class);
                if (rm != null && rm.isRoleAvailable(RoleManager.ROLE_CALL_SCREENING)) {
                    startActivityForResult(rm.createRequestRoleIntent(RoleManager.ROLE_CALL_SCREENING), REQ_ROLE);
                    return;
                }
            } catch (Exception ignored) {
            }
        }
        try {
            startActivity(new Intent(Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS));
        } catch (Exception e) {
            Toast.makeText(this, R.string.calls_hint, Toast.LENGTH_LONG).show();
        }
    }

    private void request(String[] permissions, int code) {
        requestPermissions(permissions, code);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        render();
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        render();
    }

    private void syncNow() {
        Toast.makeText(this, R.string.syncing, Toast.LENGTH_SHORT).show();
        new Thread(new Runnable() {
            @Override
            public void run() {
                final int n = Blocklist.sync(MainActivity.this);
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        if (n >= 0) {
                            Toast.makeText(MainActivity.this, getString(R.string.list_status, n,
                                    new SimpleDateFormat("yyyy/MM/dd HH:mm", Locale.US).format(new Date())),
                                    Toast.LENGTH_SHORT).show();
                        } else {
                            Toast.makeText(MainActivity.this, R.string.list_empty, Toast.LENGTH_SHORT).show();
                        }
                        render();
                    }
                });
            }
        }).start();
    }

    private void refreshListQuietly() {
        new Thread(new Runnable() {
            @Override
            public void run() {
                long last = Prefs.lastSync(MainActivity.this);
                if (System.currentTimeMillis() - last < 6L * 60L * 60L * 1000L) return;
                Blocklist.sync(MainActivity.this);
            }
        }).start();
    }

    @Override
    protected void onDestroy() {
        Blocklist.removeListener(listArrived);
        super.onDestroy();
    }
}
