import io, re

A = '/workspace/susrepo/android/app/java/app/sussbury/guard/Api.java'
a = io.open(A, encoding='utf-8').read()

start = a.index('    /** One protected member and the alerts recorded for them. */')
end = a.index('    /** The cause of the last account-deletion attempt. */')
new_api = '''    /** One alert, as the server sends it: a kind, a verdict and a time. */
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

'''
a = a[:start] + new_api + a[end:]
io.open(A, 'w', encoding='utf-8').write(a)

M = '/workspace/susrepo/android/app/java/app/sussbury/guard/MainActivity.java'
t = io.open(M, encoding='utf-8').read()

old_state = '''    /** The people this account guards, or null until they have been read once. */
    private java.util.List<Api.Member> familyRows = null;'''
new_state = '''    /** The family circle, or null until it has been read once. */
    private Api.Family family = null;
    private String inviteEmail = "";
    private String inviteCodeShown = "";
    private String inviteStatus = "";
    private String acceptCode = "";
    private String acceptStatus = "";
    private boolean familyBusy = false;'''
assert old_state in t
t = t.replace(old_state, new_state, 1)

start = t.index('    /**\n     * The guardian\'s view: who they protect, and the last five alerts for each.')
end = t.index('    /** The radar, as a card on the home screen that opens the list. */')
new_ui = '''    /** A text field, styled like the scan box. */
    private EditText input(String hint, String value, int minLines) {
        EditText e = new EditText(this);
        e.setHint(hint);
        e.setInputType(InputType.TYPE_CLASS_TEXT);
        e.setMinLines(minLines);
        e.setTextColor(INK);
        e.setHintTextColor(MUTED);
        e.setText(value);
        e.setBackground(field());
        e.setPadding(dp(12), dp(11), dp(12), dp(11));
        e.setTypeface(android.graphics.Typeface.DEFAULT);
        return e;
    }

    /** The button that does the frightening thing. */
    private Button danger(String label, View.OnClickListener onClick) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextSize(15);
        b.setTextColor(0xFFFFFFFF);
        GradientDrawable g = new GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                new int[]{0xFFE2564B, 0xFFC2372D});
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

    /** The two callbacks a field needs, so a one-line listener stays one line. */
    private abstract static class SimpleWatcher implements android.text.TextWatcher {
        @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
        @Override public void afterTextChanged(android.text.Editable e) {}
    }

    /**
     * The family screen: the people this account watches, the code that links a
     * new one, the code a person accepts, and the SOS.
     *
     * Every write goes to the server route, never to the tables: the route holds
     * the service role and decides what a family write may do. Alerts show a
     * verdict and a time, never the message the person received.
     */
    private void familyCard() {
        LinearLayout c = card();
        c.addView(title(getString(R.string.family_title), 17, INK, true));
        c.addView(spacer(6));

        if (family == null) {
            c.addView(text(getString(R.string.family_loading), 13, MUTED));
        } else if (!family.ok) {
            c.addView(text(getString(R.string.family_failed), 13, MUTED));
        } else if (family.circle.isEmpty()) {
            c.addView(text(getString(R.string.family_empty), 13, MUTED));
        } else {
            for (Api.Member m : family.circle) {
                c.addView(spacer(10));
                c.addView(title(m.name == null || m.name.isEmpty() ? "—" : m.name, 15, INK, true));
                if (m.alerts.isEmpty()) {
                    c.addView(text(getString(R.string.family_no_alerts), 13, MUTED));
                    continue;
                }
                int shown = 0;
                for (Api.Alert al : m.alerts) {
                    if (shown++ >= 5) break;
                    c.addView(text("• " + alertLine(al), 13, MUTED));
                }
            }
        }

        if (family == null || !family.ok) {
            root.addView(c);
            return;
        }

        // 1. invite someone to be watched
        c.addView(spacer(14));
        c.addView(title(getString(R.string.family_invite_title), 14, INK, true));
        c.addView(text(getString(R.string.family_invite_body), 13, MUTED));
        c.addView(spacer(6));
        final EditText email = input(getString(R.string.family_invite_hint), inviteEmail, 1);
        email.setTextDirection(TextView.TEXT_DIRECTION_LTR);
        email.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        email.addTextChangedListener(new SimpleWatcher() {
            @Override public void onTextChanged(CharSequence s, int a2, int b, int d) {
                inviteEmail = s.toString();
            }
        });
        c.addView(email);
        c.addView(spacer(8));
        Button invite = primary(getString(R.string.family_invite_action), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                final String addr = inviteEmail.trim();
                if (addr.isEmpty() || familyBusy) {
                    inviteStatus = getString(R.string.family_invite_need_email);
                    render();
                    return;
                }
                familyBusy = true;
                inviteStatus = getString(R.string.family_working);
                render();
                new Thread(new Runnable() {
                    @Override
                    public void run() {
                        final String[] made = Api.createInvite(MainActivity.this, addr);
                        runOnUiThread(new Runnable() {
                            @Override
                            public void run() {
                                familyBusy = false;
                                if (made == null) {
                                    inviteStatus = getString(R.string.family_invite_failed);
                                } else {
                                    inviteCodeShown = made[1].isEmpty() ? made[0] : made[1];
                                    inviteStatus = "";
                                }
                                render();
                            }
                        });
                    }
                }).start();
            }
        });
        invite.setEnabled(!familyBusy);
        c.addView(invite);
        if (!inviteStatus.isEmpty()) {
            TextView st = text(inviteStatus, 13, MUTED);
            st.setPadding(dp(2), dp(8), dp(2), 0);
            c.addView(st);
        }
        if (!inviteCodeShown.isEmpty()) {
            TextView code = text(inviteCodeShown, 22, ACCENT);
            code.setGravity(Gravity.CENTER);
            code.setTextDirection(TextView.TEXT_DIRECTION_LTR);
            code.setTypeface(android.graphics.Typeface.create("monospace", android.graphics.Typeface.BOLD));
            code.setPadding(0, dp(10), 0, dp(2));
            c.addView(code);
            c.addView(text(getString(R.string.family_invite_code_hint), 12, MUTED));
        }

        // 2. accept a code
        c.addView(spacer(14));
        c.addView(title(getString(R.string.family_accept_title), 14, INK, true));
        c.addView(text(getString(R.string.family_accept_body), 13, MUTED));
        c.addView(spacer(6));
        final EditText codeIn = input(getString(R.string.family_accept_hint), acceptCode, 1);
        codeIn.setTextDirection(TextView.TEXT_DIRECTION_LTR);
        codeIn.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
        codeIn.addTextChangedListener(new SimpleWatcher() {
            @Override public void onTextChanged(CharSequence s, int a2, int b, int d) {
                acceptCode = s.toString();
            }
        });
        c.addView(codeIn);
        c.addView(spacer(8));
        Button accept = primary(getString(R.string.family_accept_action), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                final String value = acceptCode.trim();
                if (value.isEmpty() || familyBusy) {
                    acceptStatus = getString(R.string.family_accept_need_code);
                    render();
                    return;
                }
                familyBusy = true;
                acceptStatus = getString(R.string.family_working);
                render();
                new Thread(new Runnable() {
                    @Override
                    public void run() {
                        final String[] res = Api.linkWithCode(MainActivity.this, value);
                        runOnUiThread(new Runnable() {
                            @Override
                            public void run() {
                                familyBusy = false;
                                if ("ok".equals(res[0])) {
                                    acceptStatus = res[1].isEmpty()
                                            ? getString(R.string.family_accept_done)
                                            : getString(R.string.family_accept_done_name, res[1]);
                                    acceptCode = "";
                                } else {
                                    acceptStatus = linkError(res[0]);
                                }
                                render();
                                loadFamily();
                            }
                        });
                    }
                }).start();
            }
        });
        accept.setEnabled(!familyBusy);
        c.addView(accept);
        if (!acceptStatus.isEmpty()) {
            TextView st = text(acceptStatus, 13, MUTED);
            st.setPadding(dp(2), dp(8), dp(2), 0);
            c.addView(st);
        }

        // 3. the SOS, only for someone who has a guardian to tell
        if (family.guardianId != null) {
            c.addView(spacer(14));
            c.addView(title(getString(R.string.family_sos_title), 14, INK, true));
            c.addView(text(family.guardianName == null || family.guardianName.isEmpty()
                    ? getString(R.string.family_sos_body)
                    : getString(R.string.family_sos_body_name, family.guardianName), 13, MUTED));
            c.addView(spacer(8));
            Button help = danger(getString(R.string.family_sos_action), new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    new AlertDialog.Builder(MainActivity.this)
                            .setMessage(getString(R.string.family_sos_confirm))
                            .setNegativeButton(getString(R.string.family_cancel), null)
                            .setPositiveButton(getString(R.string.family_sos_action), new android.content.DialogInterface.OnClickListener() {
                                @Override
                                public void onClick(android.content.DialogInterface d, int which) { sendSos(); }
                            })
                            .show();
                }
            });
            c.addView(help);
        }
        root.addView(c);
    }

    private void sendSos() {
        Toast.makeText(this, R.string.family_sos_sending, Toast.LENGTH_SHORT).show();
        new Thread(new Runnable() {
            @Override
            public void run() {
                final String[] res = Api.sos(MainActivity.this);
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        String msg;
                        if ("ok".equals(res[0])) {
                            msg = getString("notified".equals(res[1]) ? R.string.family_sos_sent
                                    : R.string.family_sos_recorded);
                        } else if ("no_circle".equals(res[0])) {
                            msg = getString(R.string.family_sos_no_circle);
                        } else if ("too_many".equals(res[0])) {
                            msg = getString(R.string.family_sos_too_many);
                        } else {
                            msg = getString(R.string.family_sos_failed);
                        }
                        Toast.makeText(MainActivity.this, msg, Toast.LENGTH_LONG).show();
                    }
                });
            }
        }).start();
    }

    /** One alert, in words: what kind, the verdict when there is one, and when. */
    private String alertLine(Api.Alert al) {
        StringBuilder b = new StringBuilder();
        b.append("sos_manual".equals(al.type) ? getString(R.string.family_sos)
                : getString(R.string.family_alert));
        if (al.verdict != null && !al.verdict.isEmpty() && !"unknown".equals(al.verdict)) {
            b.append(" · ").append(Words.verdict(MainActivity.this, al.verdict));
        }
        b.append(" · ").append(shortDate(al.at));
        return b.toString();
    }

    /** The route's own code, said as the sentence the person needs. */
    private String linkError(String code) {
        if ("invalid_invite".equals(code)) return getString(R.string.family_err_invite);
        if ("already_linked".equals(code)) return getString(R.string.family_err_linked);
        if ("self_link".equals(code)) return getString(R.string.family_err_self);
        if ("not_a_senior".equals(code)) return getString(R.string.family_err_not_senior);
        if ("not_a_guardian".equals(code)) return getString(R.string.family_err_not_guardian);
        if ("not_found".equals(code)) return getString(R.string.family_err_not_found);
        if ("missing_target".equals(code)) return getString(R.string.family_accept_need_code);
        return getString(R.string.family_err_other);
    }

    /** Reads the circle once per resume, off the UI thread. */
    private void loadFamily() {
        new Thread(new Runnable() {
            @Override
            public void run() {
                final Api.Family f = Api.family(MainActivity.this);
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        boolean first = family == null;
                        family = f;
                        if (first) render();
                    }
                });
            }
        }).start();
    }

'''
t = t[:start] + new_ui + t[end:]
io.open(M, 'w', encoding='utf-8').write(t)
print('ui replaced')
