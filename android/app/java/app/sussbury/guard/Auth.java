package app.sussbury.guard;

import android.content.Context;
import android.content.Intent;
import android.graphics.Typeface;
import android.net.Uri;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

/**
 * The three screens a person meets before they are inside the app: sign in,
 * create an account, and the way back when the password is gone.
 *
 * They are built from the same pieces as every other screen (Ui), and they call
 * the same Api methods the old cards called, so nothing about the account work
 * changed: only the shape.
 */
final class Auth {

    private final MainActivity a;

    Auth(MainActivity activity) {
        this.a = activity;
    }

    // ------------------------------------------------------------- pieces
    private int dp(float v) {
        return Ui.dp(a, v);
    }

    /** A field with its label above it, the way the mock writes it. */
    private EditText labelled(LinearLayout page, String label, String hint, int inputType) {
        TextView l = Ui.label(a, label, Ui.T_CHIP, Ui.MUTED, false);
        l.setPadding(0, dp(14), dp(4), dp(8));
        page.addView(l);
        EditText e = Ui.field(a, hint, inputType);
        e.setTypeface(Typeface.DEFAULT);
        // The hint starts where the label starts. An address is written left to
        // right even on an Arabic screen, so the field itself is LTR.
        e.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        if ((inputType & InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS) != 0) {
            e.setTextDirection(View.TEXT_DIRECTION_LTR);
            e.setTextAlignment(View.TEXT_ALIGNMENT_VIEW_START);
        }
        page.addView(e);
        return e;
    }

    private TextView link(String text, View.OnClickListener click) {
        TextView t = Ui.label(a, text, Ui.T_LINE, Ui.ACCENT, true);
        t.setClickable(true);
        t.setOnClickListener(click);
        return t;
    }

    private TextView note(String text, int color) {
        TextView t = Ui.label(a, text, Ui.T_SUB, color, false);
        t.setPadding(dp(4), dp(10), dp(4), 0);
        return t;
    }

    /** The brand block: the tile, the name, the line under it, the language. */
    private void brand(LinearLayout page) {
        LinearLayout head = Ui.column(a);
        head.setGravity(Gravity.CENTER_HORIZONTAL);
        head.setPadding(0, dp(28), 0, dp(8));
        TextView logo = Ui.icon(a, "shield", 30, Ui.ON_ACCENT);
        logo.setLayoutParams(new LinearLayout.LayoutParams(dp(60), dp(60)));
        logo.setBackground(Ui.shape(Ui.ACCENT, 0, 0, a, 20));
        head.addView(logo);

        TextView name = Ui.label(a, a.getString(R.string.app_name), Ui.T_TITLE, Ui.INK, true);
        LinearLayout.LayoutParams nlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        nlp.topMargin = dp(16);
        name.setLayoutParams(nlp);
        head.addView(name);

        TextView tag = Ui.label(a, a.getString(R.string.auth_tagline), Ui.T_LINE, Ui.MUTED, false);
        LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        tlp.topMargin = dp(6);
        tag.setLayoutParams(tlp);
        head.addView(tag);

        head.addView(languagePill());
        page.addView(head);
    }

    /** The language, in the one place a person can change it before signing in. */
    private LinearLayout languagePill() {
        LinearLayout pill = Ui.row(a);
        pill.setGravity(Gravity.CENTER);
        pill.setPadding(dp(14), dp(10), dp(14), dp(10));
        pill.setBackground(Ui.shape(android.graphics.Color.TRANSPARENT, Ui.STROKE, 1, a, 999));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(16);
        pill.setLayoutParams(lp);
        pill.addView(Ui.icon(a, "language", 18, Ui.INK));
        TextView label = Ui.label(a, Lang.NAMES[indexOf(Lang.current(a))], Ui.T_CHIP, Ui.INK, false);
        label.setPadding(dp(6), 0, dp(6), 0);
        pill.addView(label);
        pill.addView(Ui.icon(a, "expand_more", 18, Ui.MUTED));
        pill.setClickable(true);
        pill.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                a.languageSheet();
            }
        });
        return pill;
    }

    private int indexOf(String tag) {
        for (int i = 0; i < Lang.TAGS.length; i++) if (Lang.TAGS[i].equals(tag)) return i;
        return 0;
    }

    private void google(LinearLayout page) {
        TextView b = Ui.button(a, a.getString(R.string.auth_google), false, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                try {
                    a.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(Api.GOOGLE_AUTH)));
                } catch (Exception e) {
                    Toast.makeText(a, R.string.err_other, Toast.LENGTH_SHORT).show();
                }
            }
        });
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(16);
        b.setLayoutParams(lp);
        page.addView(b);
    }

    private void orDivider(LinearLayout page) {
        LinearLayout row = Ui.row(a);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(20);
        row.setLayoutParams(lp);
        View left = new View(a);
        left.setLayoutParams(new LinearLayout.LayoutParams(0, dp(1), 1f));
        left.setBackgroundColor(Ui.STROKE);
        View right = new View(a);
        right.setLayoutParams(new LinearLayout.LayoutParams(0, dp(1), 1f));
        right.setBackgroundColor(Ui.STROKE);
        TextView word = Ui.label(a, a.getString(R.string.auth_or), Ui.T_CHIP, Ui.MUTED, false);
        word.setPadding(dp(12), 0, dp(12), 0);
        row.addView(left);
        row.addView(word);
        row.addView(right);
        page.addView(row);
    }

    private void footer(LinearLayout page, String question, String action, View.OnClickListener click) {
        LinearLayout row = Ui.row(a);
        row.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(28);
        row.setLayoutParams(lp);
        // The question and the action are two different things: the question is
        // grey and does nothing, the action is green and is the only thing that
        // can be pressed. The gap keeps them from reading as one sentence.
        TextView q = Ui.label(a, question, Ui.T_CHIP, Ui.MUTED, false);
        q.setPadding(0, 0, dp(10), 0);
        row.addView(q);
        TextView action2 = link(action, click);
        action2.setPadding(dp(2), dp(2), dp(2), dp(2));
        row.addView(action2);
        page.addView(row);
    }

    // -------------------------------------------------------------- screens
    /** Sign in: the mock's order, top to bottom. */
    void signIn() {
        LinearLayout page = Ui.column(a);
        page.setPadding(dp(20), dp(24), dp(20), dp(24));
        brand(page);

        final EditText mail = labelled(page, a.getString(R.string.profile_email),
                "name@example.com", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        mail.setText(a.emailField == null ? "" : a.emailField.getText().toString());

        final EditText pass = labelled(page, a.getString(R.string.password),
                a.getString(R.string.auth_pass_hint), InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);

        TextView forgot = link(a.getString(R.string.forgot_password), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                a.showingForgot = true;
                a.render();
            }
        });
        forgot.setPadding(0, dp(14), dp(4), dp(4));
        page.addView(forgot);

        final TextView go = Ui.button(a, a.getString(R.string.sign_in), true, null);
        LinearLayout.LayoutParams glp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        glp.topMargin = dp(16);
        go.setLayoutParams(glp);
        go.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                a.authSignIn(go, mail, pass);
            }
        });
        page.addView(go);

        if (a.authError != null && !a.authError.isEmpty()) page.addView(note(a.authError, Ui.DANGER));

        orDivider(page);
        google(page);
        footer(page, a.getString(R.string.auth_no_account), a.getString(R.string.auth_create_link),
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        a.showingSignUp = true;
                        a.showingForgot = false;
                        a.render();
                    }
                });
        a.authPage(page);
    }

    /** Create an account: name, email, password twice, then the consent line. */
    void signUp() {
        LinearLayout page = Ui.column(a);
        page.setPadding(dp(20), dp(16), dp(20), dp(24));

        LinearLayout bar = Ui.row(a);
        bar.setPadding(0, dp(4), 0, dp(8));
        bar.addView(Ui.iconButton(a, "arrow_forward", Ui.INK, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                a.showingSignUp = false;
                a.render();
            }
        }));
        TextView title = Ui.label(a, a.getString(R.string.auth_create), Ui.T_TITLE, Ui.INK, true);
        title.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        title.setGravity(Gravity.CENTER);
        bar.addView(title);
        View gap = new View(a);
        gap.setLayoutParams(new LinearLayout.LayoutParams(dp(40), dp(1)));
        bar.addView(gap);
        page.addView(bar);
        page.addView(languagePill());

        final EditText name = labelled(page, a.getString(R.string.auth_name),
                a.getString(R.string.edit_name_hint), InputType.TYPE_CLASS_TEXT);
        final EditText mail = labelled(page, a.getString(R.string.profile_email),
                "name@example.com", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        final EditText pass = labelled(page, a.getString(R.string.password),
                a.getString(R.string.auth_pass_hint), InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        final EditText pass2 = labelled(page, a.getString(R.string.auth_pass_confirm),
                a.getString(R.string.auth_pass_confirm_hint), InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);

        TextView consent = Ui.label(a, a.getString(R.string.auth_consent), Ui.T_SUB, Ui.MUTED, false);
        consent.setPadding(dp(4), dp(14), dp(4), 0);
        page.addView(consent);

        final TextView go = Ui.button(a, a.getString(R.string.auth_create), true, null);
        LinearLayout.LayoutParams glp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        glp.topMargin = dp(16);
        go.setLayoutParams(glp);
        go.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                a.authSignUp(go, name, mail, pass, pass2);
            }
        });
        page.addView(go);

        if (a.authError != null && !a.authError.isEmpty()) page.addView(note(a.authError, Ui.DANGER));
        footer(page, a.getString(R.string.auth_have), a.getString(R.string.auth_signin_link),
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        a.showingSignUp = false;
                        a.render();
                    }
                });
        a.authPage(page);
    }

    /** Forgot the password: the mail, one button, and the page that takes a new one. */
    void forgot() {
        LinearLayout page = Ui.column(a);
        page.setPadding(dp(20), dp(16), dp(20), dp(24));

        LinearLayout bar = Ui.row(a);
        bar.setPadding(0, dp(4), 0, dp(8));
        bar.addView(Ui.iconButton(a, "arrow_forward", Ui.INK, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                a.showingForgot = false;
                a.render();
            }
        }));
        TextView title = Ui.label(a, a.getString(R.string.forgot_title), Ui.T_TITLE, Ui.INK, true);
        title.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        title.setGravity(Gravity.CENTER);
        bar.addView(title);
        View gap = new View(a);
        gap.setLayoutParams(new LinearLayout.LayoutParams(dp(40), dp(1)));
        bar.addView(gap);
        page.addView(bar);

        TextView body = Ui.label(a, a.getString(R.string.forgot_body), Ui.T_CHIP, Ui.MUTED, false);
        body.setPadding(dp(4), dp(8), dp(4), 0);
        page.addView(body);

        final EditText mail = labelled(page, a.getString(R.string.profile_email),
                "name@example.com", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);

        final TextView go = Ui.button(a, a.getString(R.string.forgot_send), true, null);
        LinearLayout.LayoutParams glp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        glp.topMargin = dp(20);
        go.setLayoutParams(glp);
        go.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                a.authRequestReset(go, mail);
            }
        });
        page.addView(go);

        if (a.authError != null && !a.authError.isEmpty()) page.addView(note(a.authError, Ui.DANGER));

        TextView page2 = link(a.getString(R.string.forgot_open_page), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                a.openResetPagePublic();
            }
        });
        page2.setPadding(0, dp(18), 0, 0);
        page.addView(page2);
        a.authPage(page);
    }
}
