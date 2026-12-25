import io

M = '/workspace/susrepo/android/app/java/app/sussbury/guard/MainActivity.java'
t = io.open(M, encoding='utf-8').read()

# --- state fields ---------------------------------------------------------
old = '''    /** The sign-up screen, shown instead of the sign-in card. */
    private boolean showingSignUp = false;'''
new = '''    /** The sign-up screen, shown instead of the sign-in card. */
    private boolean showingSignUp = false;
    /** The scan card: what was typed, what came back, and whether it is in flight. */
    private String scanText = "";
    private Api.Scan scanResult = null;
    private String scanStatus = "";
    private boolean scanBusy = false;'''
assert old in t
t = t.replace(old, new, 1)

# --- the scan card goes first on the home screen --------------------------
old = '''        header(callScreeningState(), granted(Manifest.permission.RECEIVE_SMS));'''
new = '''        header(callScreeningState(), granted(Manifest.permission.RECEIVE_SMS));

        // The product is a check, so the check comes first. The permission
        // cards explain what the app still needs; this one does the work.
        scanCard();'''
assert old in t
t = t.replace(old, new, 1)

anchor = '''    private boolean granted(String permission) {'''
card = '''    /** Paste a message or a link, get the engine's verdict and its reasons. */
    private void scanCard() {
        LinearLayout c = card();
        c.addView(title(getString(R.string.scan_title), 17, INK, true));
        c.addView(spacer(6));
        c.addView(text(getString(R.string.scan_body), 13, MUTED));
        c.addView(spacer(8));

        final EditText input = new EditText(this);
        input.setHint(getString(R.string.scan_hint));
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        input.setMinLines(3);
        input.setGravity(Gravity.TOP | Gravity.START);
        input.setTextColor(INK);
        input.setHintTextColor(MUTED);
        input.setText(scanText);
        input.setBackground(field());
        input.setPadding(dp(12), dp(11), dp(12), dp(11));
        c.addView(input);

        if (!scanStatus.isEmpty()) {
            TextView status = text(scanStatus, 13, MUTED);
            status.setPadding(dp(2), dp(8), dp(2), 0);
            c.addView(status);
        }

        Button go = primary(getString(scanBusy ? R.string.scan_working : R.string.scan_action), null);
        go.setEnabled(!scanBusy);
        go.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                final String content = input.getText().toString().trim();
                if (content.isEmpty()) {
                    scanStatus = getString(R.string.scan_need_text);
                    render();
                    return;
                }
                scanText = content;
                scanBusy = true;
                scanStatus = getString(R.string.scan_working);
                scanResult = null;
                render();
                new Thread(new Runnable() {
                    @Override
                    public void run() {
                        final Api.Scan r = Api.scanMessage(MainActivity.this, content, "ar");
                        runOnUiThread(new Runnable() {
                            @Override
                            public void run() {
                                scanBusy = false;
                                scanResult = r;
                                scanStatus = r.ok ? "" : getString(R.string.scan_failed);
                                render();
                            }
                        });
                    }
                }).start();
            }
        });
        c.addView(go);
        root.addView(c);

        if (scanResult != null && scanResult.ok) root.addView(resultCard(scanResult));
        else if (scanResult != null) {
            root.addView(card(getString(R.string.scan_failed_title),
                    getString(R.string.scan_failed_body), null, null));
        }
    }

    /** The verdict, its reasons in plain Arabic, and what to do now. */
    private View resultCard(Api.Scan s) {
        LinearLayout c = card();
        int color = MUTED;
        if ("dangerous".equals(s.verdict)) color = DANGER;
        else if ("suspicious".equals(s.verdict)) color = WARN;
        else if ("safe".equals(s.verdict)) color = ACCENT;

        c.addView(title(Words.verdict(this, s.verdict), 22, color, true));
        c.addView(spacer(8));

        java.util.List<String> reasons = Words.reasons(this, s.signals, 4);
        if (reasons.isEmpty()) {
            c.addView(text(getString(R.string.result_no_reasons), 14, MUTED));
        } else {
            for (String line : reasons) c.addView(text("• " + line, 14, INK));
        }

        c.addView(spacer(10));
        c.addView(title(getString(R.string.result_next), 15, INK, true));
        c.addView(spacer(4));
        int[] steps;
        if ("dangerous".equals(s.verdict)) {
            steps = new int[]{R.string.step_danger_1, R.string.step_danger_2, R.string.step_danger_3};
        } else if ("suspicious".equals(s.verdict)) {
            steps = new int[]{R.string.step_warn_1, R.string.step_warn_2};
        } else {
            steps = new int[]{R.string.step_safe_1};
        }
        for (int i = 0; i < steps.length; i++) {
            c.addView(text((i + 1) + ". " + getString(steps[i]), 14, MUTED));
        }
        return c;
    }

'''
assert anchor in t
t = t.replace(anchor, card + anchor, 1)
io.open(M, 'w', encoding='utf-8').write(t)


def add_strings(path, pairs):
    s = io.open(path, encoding='utf-8').read()
    ins = ''.join('    <string name="%s">%s</string>\n' % kv for kv in pairs if 'name="%s"' % kv[0] not in s)
    s = s.replace('<resources>\n', '<resources>\n' + ins, 1)
    io.open(path, 'w', encoding='utf-8').write(s)


add_strings('/workspace/susrepo/android/app/res/values/strings.xml', [
    ('scan_title', 'Check a message'),
    ('scan_body', 'Paste the text or the link. The check runs on our engine, not on the phone.'),
    ('scan_hint', 'Paste a message or a link here'),
    ('scan_action', 'Check now'),
    ('scan_working', 'Checking...'),
    ('scan_need_text', 'Paste a message or a link first.'),
    ('scan_failed', 'The check did not finish. Try again.'),
    ('scan_failed_title', 'Could not check'),
    ('scan_failed_body', 'The engine did not answer. Check the connection and try again.'),
    ('result_no_reasons', 'No single rule named a danger. That is not proof that it is safe.'),
    ('result_next', 'What to do now'),
    ('step_danger_1', 'Do not open the link and do not reply.'),
    ('step_danger_2', 'Do not give any code, password or card number.'),
    ('step_danger_3', 'Tell someone you trust before you do anything.'),
    ('step_warn_1', 'Check the sender another way: call the institution on its official number.'),
    ('step_warn_2', 'Do not pay and do not give a code until you are sure.'),
    ('step_safe_1', 'Nothing known was found. Stay careful: a new scam can pass.'),
])
add_strings('/workspace/susrepo/android/app/res/values-ar/strings.xml', [
    ('scan_title', 'افحص رسالة'),
    ('scan_body', 'الصق النص أو الرابط. الفحص يجري في محرّكنا، لا في الهاتف.'),
    ('scan_hint', 'الصق رسالة أو رابطاً هنا'),
    ('scan_action', 'افحص الآن'),
    ('scan_working', 'جارٍ الفحص…'),
    ('scan_need_text', 'الصق رسالة أو رابطاً أولاً.'),
    ('scan_failed', 'الفحص لم يكتمل. أعد المحاولة.'),
    ('scan_failed_title', 'تعذّر الفحص'),
    ('scan_failed_body', 'المحرّك لم يجب. تحقّق من الاتصال ثم أعد المحاولة.'),
    ('result_no_reasons', 'لا قاعدة سمّت خطراً هنا. وهذا ليس دليلاً على أنها آمنة.'),
    ('result_next', 'ما تفعله الآن'),
    ('step_danger_1', 'لا تفتح الرابط ولا تجب.'),
    ('step_danger_2', 'لا تعطِ أي رمز أو كلمة مرور أو رقم بطاقة.'),
    ('step_danger_3', 'أخبر شخصاً تثق به قبل أن تفعل أي شيء.'),
    ('step_warn_1', 'تحقّق من المرسل بطريقة أخرى: اتصل بالمؤسسة على رقمها الرسمي.'),
    ('step_warn_2', 'لا تدفع ولا تعطِ رمزاً حتى تتأكد.'),
    ('step_safe_1', 'لم نجد شيئاً معروفاً. ابق حذراً: قد يمرّ نصّ احتيال جديد.'),
])
print('scan + result cards added')
