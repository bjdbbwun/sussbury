import io

A = '/workspace/susrepo/android/app/java/app/sussbury/guard/Api.java'
a = io.open(A, encoding='utf-8').read()
anchor = '''    public static final class Row {'''
fn = '''    /** The cause of the last account-deletion attempt. */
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

'''
assert anchor in a
a = a.replace(anchor, fn + anchor, 1)
io.open(A, 'w', encoding='utf-8').write(a)

M = '/workspace/susrepo/android/app/java/app/sussbury/guard/MainActivity.java'
t = io.open(M, encoding='utf-8').read()

# the settings card goes last on the dashboard, after sign out
old = '''        // 8. sign out'''
new = '''        // 8. settings
        settingsCard();

        // 9. sign out'''
assert old in t
t = t.replace(old, new, 1)

anchor = '''    /** Reads the history once per resume, off the UI thread. */'''
card = '''    /** The account, the language, and the deletion that really deletes. */
    private void settingsCard() {
        LinearLayout c = card();
        c.addView(title(getString(R.string.settings_title), 17, INK, true));
        c.addView(spacer(8));

        LinearLayout mailRow = new LinearLayout(this);
        mailRow.setOrientation(LinearLayout.VERTICAL);
        mailRow.addView(text(getString(R.string.settings_account), 13, MUTED));
        TextView mail = text(Prefs.email(this), 15, INK);
        mail.setTextDirection(View.TEXT_DIRECTION_RTL);
        mailRow.addView(mail);
        c.addView(mailRow);

        c.addView(spacer(12));
        c.addView(text(getString(R.string.settings_language), 13, MUTED));
        c.addView(text(getString(R.string.settings_language_value), 15, INK));

        c.addView(spacer(14));
        c.addView(text(getString(R.string.settings_delete_note), 13, MUTED));

        Button del = secondary(getString(R.string.settings_delete), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                confirmDelete();
            }
        });
        del.setTextColor(DANGER);
        c.addView(del);
        root.addView(c);
    }

    /** Deleting an account is not undoable, so it asks first, then says what happened. */
    private void confirmDelete() {
        new android.app.AlertDialog.Builder(this)
                .setTitle(getString(R.string.settings_delete_confirm_title))
                .setMessage(getString(R.string.settings_delete_confirm_body))
                .setNegativeButton(getString(R.string.cancel), null)
                .setPositiveButton(getString(R.string.settings_delete), new android.content.DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(android.content.DialogInterface d, int which) {
                        runDelete();
                    }
                })
                .show();
    }

    private void runDelete() {
        final TextView status = text(getString(R.string.settings_deleting), 13, MUTED);
        Toast.makeText(this, R.string.settings_deleting, Toast.LENGTH_SHORT).show();
        new Thread(new Runnable() {
            @Override
            public void run() {
                final boolean ok = Api.deleteAccount(MainActivity.this);
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        if (ok) {
                            historyRows = null;
                            scanResult = null;
                            scanText = "";
                            Toast.makeText(MainActivity.this, R.string.settings_deleted,
                                    Toast.LENGTH_LONG).show();
                            render();
                        } else {
                            String why = Api.lastDeleteMessage;
                            if (why == null || why.isEmpty()) why = getString(causeText(Api.lastDeleteCause));
                            new android.app.AlertDialog.Builder(MainActivity.this)
                                    .setTitle(getString(R.string.settings_delete_failed_title))
                                    .setMessage(why)
                                    .setPositiveButton(getString(R.string.cancel), null)
                                    .show();
                        }
                    }
                });
            }
        }).start();
    }

'''
assert anchor in t
t = t.replace(anchor, card + anchor, 1)
io.open(M, 'w', encoding='utf-8').write(t)

def add_strings(path, pairs):
    s = io.open(path, encoding='utf-8').read()
    ins = ''.join('    <string name="%s">%s</string>\n' % kv for kv in pairs if 'name="%s"' % kv[0] not in s)
    io.open(path, 'w', encoding='utf-8').write(s.replace('<resources>\n', '<resources>\n' + ins, 1))


add_strings('/workspace/susrepo/android/app/res/values/strings.xml', [
    ('settings_title', 'Settings'),
    ('settings_account', 'Account'),
    ('settings_language', 'Language'),
    ('settings_language_value', 'Arabic'),
    ('settings_delete_note', 'Deleting the account removes it and its data from the server. It cannot be undone.'),
    ('settings_delete', 'Delete the account'),
    ('settings_delete_confirm_title', 'Delete the account?'),
    ('settings_delete_confirm_body', 'This removes your account and your checks from the server. It cannot be undone.'),
    ('settings_deleting', 'Deleting...'),
    ('settings_deleted', 'The account was deleted.'),
    ('settings_delete_failed_title', 'The account was not deleted'),
    ('cancel', 'Cancel'),
])
add_strings('/workspace/susrepo/android/app/res/values-ar/strings.xml', [
    ('settings_title', 'الإعدادات'),
    ('settings_account', 'الحساب'),
    ('settings_language', 'اللغة'),
    ('settings_language_value', 'العربية'),
    ('settings_delete_note', 'حذف الحساب كيمسحو هو وبياناتو من الخادم. ما يمكنش ترجع فيه.'),
    ('settings_delete', 'احذف الحساب'),
    ('settings_delete_confirm_title', 'تحذف الحساب؟'),
    ('settings_delete_confirm_body', 'غادي يتمسح حسابك وفحوصاتك من الخادم. ما يمكنش ترجع فيه.'),
    ('settings_deleting', 'جارٍ الحذف…'),
    ('settings_deleted', 'تمسح الحساب.'),
    ('settings_delete_failed_title', 'الحساب ما تمسحش'),
    ('cancel', 'إلغاء'),
])
print('settings card added')
