import io

M = '/workspace/susrepo/android/app/java/app/sussbury/guard/MainActivity.java'
t = io.open(M, encoding='utf-8').read()

# --- imports ---------------------------------------------------------------
if 'import android.content.Intent;' not in t:
    t = t.replace('import android.content.Context;',
                  'import android.content.Context;\nimport android.content.Intent;', 1)
if 'import android.net.Uri;' not in t:
    t = t.replace('import android.os.Bundle;', 'import android.net.Uri;\nimport android.os.Bundle;', 1)

# --- field -----------------------------------------------------------------
old_field = '    private TextView errorView;'
new_field = '''    private TextView errorView;
    /** The reset screen, shown instead of the sign-in card. */
    private boolean showingForgot = false;'''
assert old_field in t
t = t.replace(old_field, new_field, 1)

# --- render branch ---------------------------------------------------------
old_render = '''        if (Prefs.token(this) == null) {
            hero();
            signInCard();
        } else {'''
new_render = '''        if (Prefs.token(this) == null) {
            hero();
            if (showingForgot) forgotCard(); else signInCard();
        } else {'''
assert old_render in t
t = t.replace(old_render, new_render, 1)

# --- the link becomes a button that opens a real screen --------------------
old_link = '''        // A way back in for someone who forgot the password. The mail comes from
        // Supabase's built-in sender, so the sentence never promises it will
        // arrive: it says to look in spam and to expect a delay.
        // Green is the verdict and the action, nothing else: a link is neither.
        TextView forgot = title(getString(R.string.forgot_password), 13, MUTED, false);
        forgot.setGravity(Gravity.CENTER);
        forgot.setPadding(dp(4), dp(12), dp(4), dp(4));
        forgot.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                requestReset();
            }
        });
        c.addView(forgot);'''
new_link = '''        // A way back in for someone who forgot the password. It used to be a
        // quiet line that fired a request with no visible answer, which on a
        // locked-out phone reads as a dead button. It now opens its own screen
        // and answers on the first tap.
        Button forgot = secondary(getString(R.string.forgot_password), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showingForgot = true;
                render();
            }
        });
        c.addView(forgot);'''
assert old_link in t
t = t.replace(old_link, new_link, 1)

# --- secondary button + the reset screen -----------------------------------
anchor = '    private void requestReset() {'
addition = '''    /** A quiet button: the shape of the action without its green. */
    private Button secondary(String label, View.OnClickListener onClick) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextSize(14);
        b.setTextColor(INK);
        GradientDrawable g = new GradientDrawable();
        g.setColor(0x00000000);
        g.setCornerRadius(dp(14));
        g.setStroke(dp(1), LINE);
        b.setBackground(g);
        b.setPadding(dp(14), dp(10), dp(14), dp(10));
        b.setOnClickListener(onClick);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(10);
        b.setLayoutParams(lp);
        return b;
    }

    /**
     * The reset screen.
     *
     * It says what it does before it does it, and it answers in the same frame
     * the button is tapped ("sending..."), so a slow network can never look
     * like a button that does nothing. A failure names its cause; a success
     * does not promise mail, because Supabase's built-in sender is limited and
     * its mail often lands in spam.
     */
    private void forgotCard() {
        LinearLayout c = card();
        c.addView(title(getString(R.string.forgot_title), 16, INK, true));
        c.addView(spacer(8));
        c.addView(text(getString(R.string.forgot_body), 13, MUTED));
        c.addView(spacer(10));

        final EditText mail = new EditText(this);
        mail.setHint(getString(R.string.email));
        mail.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        mail.setTextColor(INK);
        mail.setHintTextColor(MUTED);
        mail.setText(Prefs.email(this));
        mail.setBackground(field());
        mail.setPadding(dp(12), dp(11), dp(12), dp(11));
        c.addView(mail);

        final TextView status = text("", 13, MUTED);
        status.setPadding(dp(2), dp(10), dp(2), 0);
        c.addView(status);

        final Button send = primary(getString(R.string.forgot_send), null);
        send.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                final String email = mail.getText().toString().trim();
                if (email.isEmpty()) {
                    status.setTextColor(DANGER);
                    status.setText(getString(R.string.forgot_need_email));
                    return;
                }
                send.setEnabled(false);
                status.setTextColor(MUTED);
                status.setText(getString(R.string.forgot_sending));
                new Thread(new Runnable() {
                    @Override
                    public void run() {
                        final Api.Result result = Api.requestPasswordReset(email);
                        runOnUiThread(new Runnable() {
                            @Override
                            public void run() {
                                send.setEnabled(true);
                                if (result.ok()) {
                                    status.setTextColor(MUTED);
                                    status.setText(getString(R.string.forgot_sent));
                                } else {
                                    status.setTextColor(DANGER);
                                    status.setText(getString(causeText(result.cause)));
                                }
                            }
                        });
                    }
                }).start();
            }
        });
        c.addView(send);

        Button open = secondary(getString(R.string.forgot_open_page), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openResetPage();
            }
        });
        c.addView(open);

        Button back = secondary(getString(R.string.back), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showingForgot = false;
                render();
            }
        });
        c.addView(back);
        root.addView(c);
    }

    /** The web page that takes a new password, when the mail's own link fails. */
    private void openResetPage() {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(Api.RESET_REDIRECT)));
        } catch (Exception e) {
            android.util.Log.w("Sussbury", "reset page: " + e.getClass().getSimpleName());
            Toast.makeText(this, R.string.err_other, Toast.LENGTH_SHORT).show();
        }
    }

'''
assert anchor in t
t = t.replace(anchor, addition + anchor, 1)
io.open(M, 'w', encoding='utf-8').write(t)


def add_strings(path, pairs):
    s = io.open(path, encoding='utf-8').read()
    ins = ''.join('    <string name="%s">%s</string>\n' % kv for kv in pairs if 'name="%s"' % kv[0] not in s)
    s = s.replace('<resources>\n', '<resources>\n' + ins, 1)
    io.open(path, 'w', encoding='utf-8').write(s)


add_strings('/workspace/susrepo/android/app/res/values/strings.xml', [
    ('forgot_title', 'Reset your password'),
    ('forgot_body', 'Type your email. We send a link you open to set a new password.'),
    ('forgot_send', 'Send the reset link'),
    ('forgot_sending', 'Sending...'),
    ('forgot_open_page', 'Open the reset page'),
    ('back', 'Back'),
])
add_strings('/workspace/susrepo/android/app/res/values-ar/strings.xml', [
    ('forgot_title', 'استعادة كلمة المرور'),
    ('forgot_body', 'اكتب بريدك الإلكتروني، ونرسل لك رابطاً تفتحه لتضع كلمة مرور جديدة.'),
    ('forgot_send', 'أرسل رابط الاستعادة'),
    ('forgot_sending', 'جارٍ الإرسال…'),
    ('forgot_open_page', 'افتح صفحة إعادة التعيين'),
    ('back', 'رجوع'),
])
print('forgot-password screen added')
