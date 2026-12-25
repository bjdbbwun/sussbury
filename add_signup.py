import io

A = '/workspace/susrepo/android/app/java/app/sussbury/guard/Api.java'
t = io.open(A, encoding='utf-8').read()

# a distinct cause for "this address already has an account"
old = '''        static final String BAD_CREDENTIALS = "bad_credentials";'''
new = '''        static final String BAD_CREDENTIALS = "bad_credentials";
        /** The address already has an account, or the password is too weak. */
        static final String EXISTS = "exists";'''
assert old in t
t = t.replace(old, new, 1)

anchor = '''    /**
     * Asks Supabase to send the reset mail.'''
signup = '''    /** The cause of the last sign-up attempt, for the screen to name. */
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

'''
assert anchor in t
t = t.replace(anchor, signup + anchor, 1)
io.open(A, 'w', encoding='utf-8').write(t)

M = '/workspace/susrepo/android/app/java/app/sussbury/guard/MainActivity.java'
m = io.open(M, encoding='utf-8').read()

old = '''    /** The reset screen, shown instead of the sign-in card. */
    private boolean showingForgot = false;'''
new = '''    /** The reset screen, shown instead of the sign-in card. */
    private boolean showingForgot = false;
    /** The sign-up screen, shown instead of the sign-in card. */
    private boolean showingSignUp = false;'''
assert old in m
m = m.replace(old, new, 1)

old = '''            if (showingForgot) forgotCard(); else signInCard();'''
new = '''            if (showingForgot) forgotCard();
            else if (showingSignUp) signUpCard();
            else signInCard();'''
assert old in m
m = m.replace(old, new, 1)

# the "open the website" line becomes a real sign-up button
old = '''        // There is no sign-up in the app: it has sign-in only, and a button that
        // opens nothing is worse than a line that says where to go.
        TextView noAccount = text(getString(R.string.no_account_note), 11, MUTED);
        noAccount.setGravity(Gravity.CENTER);
        noAccount.setPadding(dp(6), dp(4), dp(6), 0);
        root.addView(noAccount);'''
new = '''        // The app creates the account itself. It used to send people to the
        // website, which is not an app.
        Button create = secondary(getString(R.string.sign_up), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showingSignUp = true;
                showingForgot = false;
                render();
            }
        });
        root.addView(create);'''
assert old in m
m = m.replace(old, new, 1)

# the sign-up screen
anchor = '''    /** The web page that takes a new password, when the mail's own link fails. */'''
card = '''    /**
     * The sign-up screen: the same two fields as sign-in, and an answer on the
     * first tap. Nothing here promises an account until Supabase returns one.
     */
    private void signUpCard() {
        LinearLayout c = card();
        c.addView(title(getString(R.string.sign_up_title), 16, INK, true));
        c.addView(spacer(8));
        c.addView(text(getString(R.string.sign_up_body), 13, MUTED));
        c.addView(spacer(10));

        final EditText mail = new EditText(this);
        mail.setHint(getString(R.string.email));
        mail.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        mail.setTextColor(INK);
        mail.setHintTextColor(MUTED);
        mail.setBackground(field());
        mail.setPadding(dp(12), dp(11), dp(12), dp(11));
        c.addView(mail);
        c.addView(spacer(9));

        final EditText pass = new EditText(this);
        pass.setHint(getString(R.string.password));
        pass.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        pass.setTypeface(android.graphics.Typeface.DEFAULT);
        pass.setTextColor(INK);
        pass.setHintTextColor(MUTED);
        pass.setBackground(field());
        pass.setPadding(dp(12), dp(11), dp(12), dp(11));
        c.addView(pass);

        final TextView status = text("", 13, MUTED);
        status.setPadding(dp(2), dp(10), dp(2), 0);
        c.addView(status);

        final Button create = primary(getString(R.string.sign_up_action), null);
        create.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                final String email = mail.getText().toString().trim();
                final String password = pass.getText().toString();
                if (email.isEmpty() || password.isEmpty()) {
                    status.setTextColor(DANGER);
                    status.setText(getString(R.string.sign_up_need_fields));
                    return;
                }
                create.setEnabled(false);
                status.setTextColor(MUTED);
                status.setText(getString(R.string.sign_up_working));
                new Thread(new Runnable() {
                    @Override
                    public void run() {
                        final boolean ok = Api.signUp(MainActivity.this, email, password);
                        runOnUiThread(new Runnable() {
                            @Override
                            public void run() {
                                create.setEnabled(true);
                                if (ok) {
                                    showingSignUp = false;
                                    render();
                                    return;
                                }
                                status.setTextColor(DANGER);
                                if (Api.lastSignUpNeedsMail) {
                                    status.setText(getString(R.string.sign_up_check_mail));
                                } else if (Api.Result.EXISTS.equals(Api.lastSignUpCause)) {
                                    status.setText(getString(R.string.err_sign_up_exists));
                                } else {
                                    status.setText(getString(causeText(Api.lastSignUpCause)));
                                }
                            }
                        });
                    }
                }).start();
            }
        });
        c.addView(create);

        Button back = secondary(getString(R.string.back), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showingSignUp = false;
                render();
            }
        });
        c.addView(back);
        root.addView(c);
    }

'''
assert anchor in m
m = m.replace(anchor, card + anchor, 1)
io.open(M, 'w', encoding='utf-8').write(m)


def add_strings(path, pairs):
    s = io.open(path, encoding='utf-8').read()
    ins = ''.join('    <string name="%s">%s</string>\n' % kv for kv in pairs if 'name="%s"' % kv[0] not in s)
    s = s.replace('<resources>\n', '<resources>\n' + ins, 1)
    io.open(path, 'w', encoding='utf-8').write(s)


add_strings('/workspace/susrepo/android/app/res/values/strings.xml', [
    ('sign_up', 'Create an account'),
    ('sign_up_title', 'Create your account'),
    ('sign_up_body', 'One account works in the app and on the site. Use an email you can open.'),
    ('sign_up_action', 'Create the account'),
    ('sign_up_working', 'Creating the account...'),
    ('sign_up_need_fields', 'Fill in the email and the password.'),
    ('sign_up_check_mail', 'We sent a confirmation link. Open it, then sign in.'),
    ('err_sign_up_exists', 'This email already has an account. Sign in, or reset the password.'),
])
add_strings('/workspace/susrepo/android/app/res/values-ar/strings.xml', [
    ('sign_up', 'أنشئ حساباً'),
    ('sign_up_title', 'أنشئ حسابك'),
    ('sign_up_body', 'حساب واحد يعمل في التطبيق وعلى الموقع. استعمل بريداً تقدر تفتحو.'),
    ('sign_up_action', 'أنشئ الحساب'),
    ('sign_up_working', 'جارٍ إنشاء الحساب…'),
    ('sign_up_need_fields', 'اكتب البريد وكلمة المرور.'),
    ('sign_up_check_mail', 'أرسلنا رابط تأكيد. افتحه ثم سجّل الدخول.'),
    ('err_sign_up_exists', 'هذا البريد عنده حساب من قبل. سجّل الدخول، أو استعد كلمة المرور.'),
])
print('sign-up screen added')
