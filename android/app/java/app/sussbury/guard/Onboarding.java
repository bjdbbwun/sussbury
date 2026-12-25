package app.sussbury.guard;

import android.Manifest;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.telecom.TelecomManager;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

/**
 * The first run: welcome and the language, the three permissions with the reason
 * for each, the account, the terms, and the name. It ends on the home screen and
 * never comes back once it is finished.
 *
 * The words are the shared ones from the dictionary; nothing here is written in
 * the app's own voice.
 */
final class Onboarding {

    static final int WELCOME = 0;
    static final int PERMISSIONS = 1;
    static final int ACCOUNT = 2;
    static final int TERMS = 3;
    static final int PROFILE = 4;

    private final MainActivity a;
    private int step = -1;

    Onboarding(MainActivity activity) {
        this.a = activity;
    }

    int step() {
        if (step < 0) step = Prefs.onbStep(a);
        return step;
    }

    /** Which step is on screen right now. */
    void render() {
        // The account step is done the moment a session exists.
        if (step() == ACCOUNT && Prefs.token(a) != null) go(TERMS);
        if (step() == WELCOME) welcome();
        else if (step() == PERMISSIONS) permissions();
        else if (step() == ACCOUNT) account();
        else if (step() == TERMS) terms();
        else profile();
    }

    private int dp(float v) {
        return Ui.dp(a, v);
    }

    private void go(int next) {
        step = next;
        Prefs.setOnbStep(a, next);
        a.render();
    }

    /** The same shell for every step: a body, a title block and one action. */
    private LinearLayout page(String title, String body) {
        LinearLayout p = Ui.column(a);
        p.setPadding(dp(20), dp(28), dp(20), dp(24));
        TextView t = Ui.label(a, title, Ui.T_TITLE, Ui.INK, true);
        p.addView(t);
        if (body != null && !body.isEmpty()) {
            TextView b = Ui.label(a, body, Ui.T_LINE, Ui.MUTED, false);
            b.setPadding(0, dp(10), 0, 0);
            p.addView(b);
        }
        return p;
    }

    /** The action that moves the step on, pinned to the bottom of the screen. */
    private TextView action(String label, View.OnClickListener click) {
        TextView b = Ui.button(a, label, true, click);
        b.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return b;
    }

    /** The space that pushes the action down, so every step has the same rhythm. */
    private void push(LinearLayout page) {
        View gap = new View(a);
        gap.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        page.addView(gap);
    }

    // ------------------------------------------------------------- welcome
    void welcome() {
        LinearLayout p = Ui.column(a);
        p.setPadding(dp(20), dp(48), dp(20), dp(24));
        p.setGravity(Gravity.CENTER_HORIZONTAL);

        TextView logo = Ui.icon(a, "shield", 34, Ui.ON_ACCENT);
        logo.setLayoutParams(new LinearLayout.LayoutParams(dp(72), dp(72)));
        logo.setBackground(Ui.shape(Ui.ACCENT, 0, 0, a, 22));
        p.addView(logo);

        TextView name = Ui.label(a, a.getString(R.string.app_name), Ui.T_TITLE, Ui.INK, true);
        LinearLayout.LayoutParams nlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        nlp.topMargin = dp(18);
        name.setLayoutParams(nlp);
        p.addView(name);

        TextView body = Ui.label(a, a.getString(R.string.onboarding_onboardingcopy__welcomeBody), Ui.T_LINE, Ui.MUTED, false);
        body.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        blp.topMargin = dp(10);
        body.setLayoutParams(blp);
        p.addView(body);

        // The six languages, the ones the product speaks.
        LinearLayout list = Ui.cardGroup(a);
        LinearLayout.LayoutParams llp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        llp.topMargin = dp(28);
        list.setLayoutParams(llp);
        for (int i = 0; i < Lang.TAGS.length; i++) {
            final String tag = Lang.TAGS[i];
            final boolean on = tag.equals(Lang.current(a));
            LinearLayout row = Ui.row(a);
            row.setPadding(dp(16), dp(14), dp(16), dp(14));
            TextView word = Ui.label(a, Lang.NAMES[i], Ui.T_LINE, on ? Ui.ACCENT : Ui.INK, on);
            word.setLayoutParams(new LinearLayout.LayoutParams(0,
                    ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            row.addView(word);
            if (on) row.addView(Ui.icon(a, "check", 20, Ui.ACCENT));
            row.setClickable(true);
            row.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    Lang.set(a, tag);
                    a.recreate();
                }
            });
            list.addView(row);
            if (i < Lang.TAGS.length - 1) list.addView(Ui.divider(a));
        }
        p.addView(list);
        a.onboardingPage(p, action(a.getString(R.string.onboarding_onboardingcopy__onboardingContinue),
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        go(PERMISSIONS);
                    }
                }));
    }

    // --------------------------------------------------------- permissions
    void permissions() {
        LinearLayout p = page(a.getString(R.string.onboarding_onboardingcopy__permissionTitle), null);
        p.addView(permissionCard("call", a.getString(R.string.onboarding_onboardingcopy__permissionCallsTitle),
                a.getString(R.string.onboarding_onboardingcopy__permissionCallsBody) + "\n\n"
                        + a.getString(R.string.calls_settings_hint), callsAllowed(), new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        a.askForCallRole();
                        go(PERMISSIONS);
                    }
                }));

        p.addView(permissionCard("notifications", a.getString(R.string.onboarding_onboardingcopy__permissionNotificationsTitle),
                a.getString(R.string.onboarding_onboardingcopy__permissionNotificationsBody), notifsAllowed(), new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        if (Build.VERSION.SDK_INT >= 33) {
                            a.askForPermission(Manifest.permission.POST_NOTIFICATIONS, MainActivity.REQ_NOTIF);
                        } else {
                            a.startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                                    .putExtra(Settings.EXTRA_APP_PACKAGE, a.getPackageName()));
                        }
                    }
                }));
        a.onboardingPage(p, action(a.getString(R.string.onboarding_onboardingcopy__onboardingContinue),
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        go(ACCOUNT);
                    }
                }));
    }

    /** One permission: what it is for, and the button that asks for it. */
    private View permissionCard(String icon, String title, String body, boolean granted,
                                View.OnClickListener ask) {
        LinearLayout card = Ui.cardGroup(a);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(12);
        card.setLayoutParams(lp);
        card.setPadding(dp(16), dp(16), dp(16), dp(16));

        LinearLayout head = Ui.row(a);
        head.addView(Ui.iconTile(a, icon, Ui.INK));
        TextView t = Ui.label(a, title, Ui.T_BODY, Ui.INK, true);
        LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        tlp.rightMargin = dp(14);
        t.setLayoutParams(tlp);
        head.addView(t);
        if (granted) head.addView(Ui.pill(a, a.getString(R.string.onboarding_onboardingcopy__permissionDone), Ui.ACCENT));
        card.addView(head);

        TextView b = Ui.label(a, body, Ui.T_SUB, Ui.MUTED, false);
        b.setPadding(0, dp(10), 0, 0);
        card.addView(b);

        if (!granted) {
            TextView ask2 = Ui.button(a, a.getString(R.string.onboarding_onboardingcopy__permissionAllow), false, ask);
            LinearLayout.LayoutParams alp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            alp.topMargin = dp(12);
            ask2.setLayoutParams(alp);
            card.addView(ask2);
        }
        return card;
    }

    private boolean callsAllowed() {
        // The system cannot tell us on these versions, so the card never claims
        // the permission is on when it cannot be checked.
        if (Build.VERSION.SDK_INT < 29) return false;
        try {
            TelecomManager tm = (TelecomManager) a.getSystemService(android.content.Context.TELECOM_SERVICE);
            return tm != null && tm.getDefaultDialerPackage() != null
                    && a.grantedPublic(Manifest.permission.READ_PHONE_STATE);
        } catch (Throwable t) {
            return false;
        }
    }

    private boolean smsAllowed() {
        return a.grantedPublic(Manifest.permission.RECEIVE_SMS);
    }

    private boolean notifsAllowed() {
        return Build.VERSION.SDK_INT < 33 || a.grantedPublic(Manifest.permission.POST_NOTIFICATIONS);
    }

    // ------------------------------------------------------------- account
    void account() {
        LinearLayout p = page(a.getString(R.string.profile_account), null);
        p.addView(action(a.getString(R.string.auth_create), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                a.showingSignUp = true;
                a.onboardingAccountPending = true;
                a.render();
            }
        }));
        TextView signIn = Ui.button(a, a.getString(R.string.sign_in), false, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                a.showingSignUp = false;
                a.onboardingAccountPending = true;
                a.render();
            }
        });
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(12);
        signIn.setLayoutParams(lp);
        p.addView(signIn);
        a.onboardingPage(p, action(a.getString(R.string.onboarding_onboardingcopy__onboardingContinue),
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        go(TERMS);
                    }
                }));
    }

    // --------------------------------------------------------------- terms
    void terms() {
        LinearLayout p = page(a.getString(R.string.onboarding_onboardingcopy__termsTitle), null);
        TextView read = Ui.button(a, a.getString(R.string.onboarding_onboardingcopy__termsRead), false, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                try {
                    a.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(Api.BASE + "/terms")));
                } catch (Exception e) {
                    Toast.makeText(a, R.string.err_other, Toast.LENGTH_SHORT).show();
                }
            }
        });
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(20);
        read.setLayoutParams(lp);
        p.addView(read);
        final boolean[] agreed = {false};
        final LinearLayout row = Ui.row(a);
        row.setPadding(0, dp(20), 0, 0);
        final TextView box = Ui.icon(a, "check_box_outline_blank", 24, Ui.MUTED);
        row.addView(box);
        TextView word = Ui.label(a, a.getString(R.string.onboarding_onboardingcopy__termsAccept),
                Ui.T_CHIP, Ui.INK, false);
        word.setPadding(dp(10), 0, 0, 0);
        row.addView(word);
        final TextView go = action(a.getString(R.string.onboarding_onboardingcopy__termsAccept), null);
        row.setClickable(true);
        row.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                agreed[0] = !agreed[0];
                box.setText(agreed[0] ? "check_box" : "check_box_outline_blank");
                box.setTextColor(agreed[0] ? Ui.ACCENT : Ui.MUTED);
                go.setEnabled(agreed[0]);
                go.setAlpha(agreed[0] ? 1f : 0.4f);
            }
        });
        go.setEnabled(false);
        go.setAlpha(0.4f);
        go.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (agreed[0]) go(PROFILE);
            }
        });
        p.addView(row);
        a.onboardingPage(p, go);
    }

    // ------------------------------------------------------------- profile
    void profile() {
        LinearLayout p = page(a.getString(R.string.onboarding_onboardingcopy__profileSetupTitle), a.getString(R.string.onboarding_onboardingcopy__profileSetupBody));
        final EditText name = Ui.field(a, a.getString(R.string.edit_name_hint),
                android.text.InputType.TYPE_CLASS_TEXT);
        name.setText(Prefs.name(a));
        LinearLayout.LayoutParams nlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        nlp.topMargin = dp(18);
        name.setLayoutParams(nlp);
        p.addView(name);

        final EditText phone = Ui.field(a, a.getString(R.string.onboarding_onboardingcopy__profilePhoneLabel),
                android.text.InputType.TYPE_CLASS_PHONE);
        LinearLayout.LayoutParams plp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        plp.topMargin = dp(12);
        phone.setLayoutParams(plp);
        p.addView(phone);

        a.onboardingPage(p, action(a.getString(R.string.onboarding_onboardingcopy__profileFinish), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                Prefs.setName(a, name.getText().toString().trim());
                Prefs.setOnboarded(a, true);
                a.onboardingAccountPending = false;
                a.render();
            }
        }));
    }
}
