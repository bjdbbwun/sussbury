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
import android.net.Uri;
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

    static final int REQ_SMS = 11;
    static final int REQ_NOTIF = 12;
    private static final int REQ_CONTACTS = 13;
    private static final int REQ_ROLE = 14;
    private static final int REQ_IMAGE = 15;

    private static final int BG = 0xFF0E1211;
    private static final int SURFACE = 0xFF202423;
    private static final int LINE = 0xFF2B2E2D;
    private static final int INK = 0xFFF2F5F3;
    private static final int MUTED = 0xFFAEB7B3;
    private static final int ACCENT = 0xFF3DDC97;
    private static final int ON_ACCENT = 0xFF0E1211;
    private static final int DANGER = 0xFFFF7A6B;
    private static final int WARN = 0xFFF0B24A;

    private LinearLayout root;
    private LinearLayout navSlot;
    /** The signed-in body; onboarding swaps the whole content view instead. */
    private ScrollView mainScroll;
    private View mainRoot;
    /** Which bottom-bar tab is showing: 0 home, 1 check, 2 history, 3 family, 4 profile. */
    private int tab = 0;
    EditText emailField;
    /** The line under the auth form: the reason it did not work. */
    String authError = "";
    private EditText passwordField;
    private TextView errorView;
    /** The reset screen, shown instead of the sign-in card. */
    boolean showingForgot = false;
    Onboarding onboarding;
    boolean onboardingAccountPending = false;
    /** The sign-up screen, shown instead of the sign-in card. */
    boolean showingSignUp = false;
    /** The scan card: what was typed, what came back, and whether it is in flight. */
    private String scanText = "";
    private String checkKind = "link";
    private EditText checkBox;
    private boolean showingSettings = false;
    /** What the person typed in the search on home; filters the checks under it. */
    private String homeQuery = "";
    private boolean imageBusy = false;
    private String imageStatus = "";
    /** The last checks, or null until they have been read once. */
    private java.util.List<Api.Row> historyRows = null;
    /** The radar: the entries shipped with the app, and which one is open. */
    private org.json.JSONArray radarEntries = null;
    private boolean showingRadar = false;
    private int radarOpen = -1;
    /** The family circle, or null until it has been read once. */
    private Api.Family family = null;
    private String inviteEmail = "";
    private String inviteCodeShown = "";
    private String inviteStatus = "";
    private String acceptCode = "";
    private String acceptStatus = "";
    private boolean familyBusy = false;
    private Api.Scan scanResult = null;
    private String scanStatus = "";
    private boolean scanBusy = false;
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
        super.attachBaseContext(Lang.wrap(base));
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        Blocklist.addListener(listArrived);
        super.onCreate(savedInstanceState);
        Notify.ensureChannels(this);
        SyncJob.schedule(this);
        getWindow().getDecorView().setLayoutDirection(Lang.isRtl(this)
                ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        // Nothing takes focus on launch: the keyboard used to open in the
        // password field and cover the card, including the reset link.
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN);
        LinearLayout outer = new LinearLayout(this);
        outer.setOrientation(LinearLayout.VERTICAL);
        outer.setBackgroundColor(Ui.BG);
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Ui.BG);
        scroll.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(20), dp(28), dp(20), dp(28));
        scroll.addView(root);
        navSlot = new LinearLayout(this);
        navSlot.setOrientation(LinearLayout.VERTICAL);
        outer.addView(scroll);
        mainScroll = scroll;
        mainRoot = outer;
        outer.addView(navSlot);
        setContentView(outer);
        render();
        root.setFocusableInTouchMode(true);
        root.requestFocus();
        if (Prefs.token(this) != null) refreshListQuietly();
    }

    @Override
    protected void onResume() {
        super.onResume();
        // Coming back from a system screen: re-read the real permission state, so a card
        // never keeps saying "done" for something the person just turned off, or the reverse.
        if (!signingIn && Prefs.token(this) == null) {
            if (onboarding != null && !Prefs.onboarded(this)) render();
            return;
        }
        if (!signingIn && Prefs.token(this) != null) {
            render();
            loadHistory();
            loadFamily();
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
    }

    private boolean isArabic() {
        return Locale.getDefault().getLanguage().startsWith("ar");
    }

    int screenHeight() {
        android.util.DisplayMetrics m = new android.util.DisplayMetrics();
        getWindowManager().getDefaultDisplay().getMetrics(m);
        return m.heightPixels - dp(72);
    }

    private int dp(int v) {
        return Math.round(getResources().getDisplayMetrics().density * v);
    }

    // ---------------------------------------------------------------- layout

    private int renderedCount = -1;

    private final Runnable listArrived = new Runnable() {
        @Override
        public void run() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    // Rebuild only when the number on the card actually changed.
                    // A rebuild for nothing moves every button under the finger
                    // that was about to tap it, which is how sign-out "died".
                    if (Prefs.listCount(MainActivity.this) == renderedCount) return;
                    render();
                }
            });
        }
    };

    /** The signed-out screens put their body here. */
    void authPage(LinearLayout page) {
        // Back from an onboarding step, which swapped the whole content view.
        if (mainRoot != null && mainRoot.getParent() == null) setContentView(mainRoot);
        root.setPadding(0, 0, 0, 0);
        if (navSlot != null) navSlot.removeAllViews();
        root.addView(page);
    }

    /**
     * An onboarding step: the body scrolls, the action is pinned to the bottom
     * and never moves with the content, and there is always 16dp above it.
     */
    void onboardingPage(LinearLayout body, View action) {
        LinearLayout outer = new LinearLayout(this);
        outer.setOrientation(LinearLayout.VERTICAL);
        outer.setBackgroundColor(Ui.BG);
        ScrollView scroller = new ScrollView(this);
        scroller.setFillViewport(true);
        scroller.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        scroller.addView(body);
        outer.addView(scroller);
        if (action != null) {
            LinearLayout holder = new LinearLayout(this);
            holder.setOrientation(LinearLayout.VERTICAL);
            holder.setPadding(dp(20), dp(16), dp(20), dp(16));
            holder.setBackgroundColor(Ui.BG);
            holder.addView(action, new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
            outer.addView(holder);
        }
        setContentView(outer);
    }

    void authSignIn(TextView button, EditText mail, EditText pass) {
        emailField = mail;
        passwordField = pass;
        authError = "";
        signInText(button, mail.getText().toString().trim(), pass.getText().toString());
    }

    void authRequestReset(TextView button, EditText mail) {
        final String email = mail.getText().toString().trim();
        if (email.isEmpty()) {
            authError = getString(R.string.forgot_need_email);
            render();
            return;
        }
        button.setEnabled(false);
        button.setText(getString(R.string.forgot_sending));
        new Thread(new Runnable() {
            @Override
            public void run() {
                final Api.Result r = Api.requestPasswordReset(email);
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        authError = r.ok() ? getString(R.string.forgot_sent) : getString(R.string.forgot_failed);
                        render();
                    }
                });
            }
        }).start();
    }

    void authSignUp(TextView button, EditText name, EditText mail, EditText pass, EditText pass2) {
        final String who = name.getText().toString().trim();
        final String email = mail.getText().toString().trim();
        final String password = pass.getText().toString();
        final String again = pass2.getText().toString();
        if (who.isEmpty()) { authError = getString(R.string.auth_need_name); render(); return; }
        if (email.isEmpty() || password.isEmpty()) { authError = getString(R.string.sign_up_need_fields); render(); return; }
        if (password.length() < 8) { authError = getString(R.string.auth_short_pass); render(); return; }
        if (!password.equals(again)) { authError = getString(R.string.auth_mismatch); render(); return; }
        button.setEnabled(false);
        button.setText(getString(R.string.sign_up_working));
        new Thread(new Runnable() {
            @Override
            public void run() {
                final boolean ok = Api.signUp(MainActivity.this, email, password);
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        button.setEnabled(true);
                        if (ok) {
                            Prefs.setName(MainActivity.this, who);
                            showingSignUp = false;
                            authError = "";
                            render();
                            return;
                        }
                        if (Api.lastSignUpNeedsMail) authError = getString(R.string.sign_up_check_mail);
                        else if (Api.Result.EXISTS.equals(Api.lastSignUpCause)) authError = getString(R.string.err_sign_up_exists);
                        else authError = getString(causeText(Api.lastSignUpCause));
                        render();
                    }
                });
            }
        }).start();
    }

    void render() {
        if (root == null) return;
        root.removeAllViews();
        if (Prefs.token(this) != null && !Prefs.onboarded(this)) {
            if (onboarding == null) onboarding = new Onboarding(this);
            onboarding.render();
            return;
        }
        if (Prefs.token(this) == null) {
            Auth auth = new Auth(this);
            if (showingForgot) auth.forgot();
            else if (showingSignUp) auth.signUp();
            else auth.signIn();
            return;
        }
        if (false) {
            hero();
            String authError = Prefs.takeAuthError(this);
            if ("failed".equals(authError)) authError = getString(R.string.auth_failed);
            if (authError != null && !authError.isEmpty()) {
                TextView note = text(authError, 13, DANGER);
                note.setGravity(Gravity.CENTER);
                note.setPadding(dp(4), 0, dp(4), dp(12));
                root.addView(note);
            }
            if (showingForgot) forgotCard();
            else if (showingSignUp) signUpCard();
            else signInCard();
        } else if (showingRadar) {
            radarScreen();
        } else {
            shell();
        }
    }

    /** The signed-in app: one scrolling body per tab plus the bottom bar. */
    private void shell() {
        root.setPadding(0, 0, 0, 0);
        if (navSlot != null) {
            navSlot.removeAllViews();
            navSlot.addView(Ui.bottomBar(this, tab, new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    Object t = v.getTag();
                    if (t instanceof Integer && ((Integer) t) != tab) {
                        tab = (Integer) t;
                        render();
                    }
                }
            }));
        }
        if (showingSettings) settingsScreen();
        else if (tab == 0) homeScreen();
        else if (tab == 1) checkScreen();
        else if (tab == 2) historyScreen();
        else if (tab == 3) familyScreen();
        else profileScreen();
    }

    /** Home, as the mock draws it: brand, search, the last checks, five tabs. */
    private void homeScreen() {
        LinearLayout page = Ui.page(this);

        LinearLayout bar = Ui.row(this);
        bar.setPadding(0, dp(6), 0, dp(14));
        TextView logo = Ui.icon(this, "shield", 24, Ui.ON_ACCENT);
        logo.setLayoutParams(new LinearLayout.LayoutParams(dp(44), dp(44)));
        logo.setBackground(Ui.shape(Ui.ACCENT, 0, 0, this, 14));
        bar.addView(logo);
        TextView name = Ui.label(this, getString(R.string.app_name), Ui.T_TITLE, Ui.INK, true);
        LinearLayout.LayoutParams nlp = new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        nlp.rightMargin = dp(12);
        nlp.leftMargin = dp(12);
        name.setLayoutParams(nlp);
        bar.addView(name);
        bar.addView(Ui.iconButton(this, "notifications", Ui.INK, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                tab = 4;
                render();
            }
        }));
        page.addView(bar);

        // A real field: it filters the checks under it as the person types.
        LinearLayout search = Ui.row(this);
        search.setPadding(dp(16), 0, dp(16), 0);
        search.setBackground(Ui.shape(Ui.CARD, Ui.STROKE, 1, this, 16));
        search.setMinimumHeight(dp(54));
        search.addView(Ui.icon(this, "search", 24, Ui.MUTED));
        final EditText query = new EditText(this);
        query.setHint(getString(R.string.home_search_hint));
        query.setText(homeQuery);
        query.setSingleLine(true);
        query.setTextSize(15);
        query.setTextColor(Ui.INK);
        query.setHintTextColor(Ui.MUTED);
        query.setBackground(null);
        query.setImeOptions(android.view.inputmethod.EditorInfo.IME_ACTION_SEARCH);
        LinearLayout.LayoutParams qlp = new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        qlp.rightMargin = dp(12);
        query.setLayoutParams(qlp);
        search.addView(query);
        page.addView(search);

        sortHistory();
        page.addView(Ui.sectionCaption(this, getString(R.string.copy_copy__recent)));
        if (historyRows == null) {
            page.addView(Ui.label(this, getString(R.string.history_empty), Ui.T_CHIP, Ui.MUTED, false));
        } else if (historyRows.isEmpty()) {
            page.addView(Ui.label(this, getString(R.string.history_empty), Ui.T_CHIP, Ui.MUTED, false));
        } else {
            final java.util.List<View> rows = new java.util.ArrayList<View>();
            final java.util.List<String> keys = new java.util.ArrayList<String>();
            int n = 0;
            for (Api.Row r : historyRows) {
                if (n++ >= 40) break;
                View v = homeRow(r);
                rows.add(v);
                keys.add(searchText(r));
                page.addView(v);
            }
            applyHomeFilter(rows, keys);
            query.addTextChangedListener(new android.text.TextWatcher() {
                @Override
                public void beforeTextChanged(CharSequence s, int a, int b, int c) { }

                @Override
                public void onTextChanged(CharSequence s, int a, int b, int c) {
                    homeQuery = s == null ? "" : s.toString();
                    applyHomeFilter(rows, keys);
                }

                @Override
                public void afterTextChanged(android.text.Editable s) { }
            });
        }
        root.addView(page);
    }


    /** Everything a row can be found by: what it says, its verdict and the line under it. */
    private String searchText(Api.Row r) {
        String title = Words.threat(this, r.threat);
        if (title.isEmpty()) title = Words.kind(this, r.type);
        return (title + " " + Words.kind(this, r.type) + " " + verdictLabel(r.verdict) + " "
                + (r.preview == null ? "" : r.preview)).toLowerCase(Locale.getDefault());
    }

    /**
     * Five rows when nothing is typed, and every match when something is. A row that
     * does not match is hidden, not removed, so the list keeps its scroll position.
     */
    private void applyHomeFilter(java.util.List<View> rows, java.util.List<String> keys) {
        String q = homeQuery == null ? "" : homeQuery.trim().toLowerCase(Locale.getDefault());
        int shown = 0;
        for (int i = 0; i < rows.size(); i++) {
            boolean match = q.isEmpty() ? shown < 5 : keys.get(i).contains(q);
            rows.get(i).setVisibility(match ? View.VISIBLE : View.GONE);
            if (match) shown++;
        }
    }

    /** Newest first: the server order is not trusted for what the person reads. */
    private void sortHistory() {
        if (historyRows == null || historyRows.size() < 2) return;
        java.util.Collections.sort(historyRows, new java.util.Comparator<Api.Row>() {
            @Override
            public int compare(Api.Row a, Api.Row b) {
                return String.valueOf(b.at).compareTo(String.valueOf(a.at));
            }
        });
    }

    /** A relative time for a row: today shows the hour, older shows the day. */
    private String shortWhen(String iso) {
        if (iso == null || iso.length() < 19) return "";
        try {
            java.text.SimpleDateFormat in = new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US);
            in.setTimeZone(java.util.TimeZone.getTimeZone("UTC"));
            Date d = in.parse(iso.substring(0, 19));
            if (d == null) return "";
            long mins = (System.currentTimeMillis() - d.getTime()) / 60000L;
            if (mins < 60) return getString(R.string.when_now);
            if (mins < 60 * 24) {
                java.text.SimpleDateFormat hm = new java.text.SimpleDateFormat("HH:mm", Locale.US);
                hm.setTimeZone(java.util.TimeZone.getDefault());
                return hm.format(d);
            }
            java.text.SimpleDateFormat dm = new java.text.SimpleDateFormat("dd/MM", Locale.US);
            dm.setTimeZone(java.util.TimeZone.getDefault());
            return dm.format(d);
        } catch (Exception e) {
            return "";
        }
    }

    /** Check, as the mock draws it: one big box, the four kinds, one green button. */
    private void checkScreen() {
        LinearLayout page = Ui.page(this);
        page.addView(Ui.topBar(this, getString(R.string.check_title), null));

        final EditText box = Ui.field(this, getString(R.string.check_hint),
                InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        box.setMinHeight(dp(122));
        box.setGravity(Gravity.TOP | Gravity.RIGHT);
        box.setPadding(dp(16), dp(16), dp(16), dp(16));
        if (scanText != null && !scanText.isEmpty()) box.setText(scanText);
        checkBox = box;
        page.addView(box);
        page.addView(Ui.spacer(this, Ui.S3));

        LinearLayout chips = Ui.row(this);
        String[][] kinds = {
                {"link", getString(R.string.check_type_link), "link"},
                {"message", getString(R.string.check_type_message), "sms"},
                {"image", getString(R.string.check_type_image), "image"},
                {"phone", getString(R.string.check_type_phone), "phone"},
        };
        for (int i = 0; i < kinds.length; i++) {
            final String kind = kinds[i][0];
            LinearLayout chip = Ui.chip(this, kinds[i][2], kinds[i][1], kind.equals(checkKind),
                    new View.OnClickListener() {
                        @Override
                        public void onClick(View v) {
                            checkKind = kind;
                            render();
                        }
                    });
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, dp(44));
            lp.leftMargin = dp(i == 0 ? 0 : 8);
            chip.setLayoutParams(lp);
            chips.addView(chip);
        }
        page.addView(chips);
        page.addView(Ui.spacer(this, Ui.S5));

        TextView go = Ui.button(this, scanBusy ? getString(R.string.scan_working)
                : getString(R.string.check_now), true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (scanBusy) return;
                startScan(box.getText().toString().trim());
            }
        });
        page.addView(go);
        if (scanStatus != null && !scanStatus.isEmpty()) {
            TextView note = Ui.label(this, scanStatus, Ui.T_SUB,
                    getString(R.string.scan_failed).equals(scanStatus) ? Ui.DANGER : Ui.MUTED, false);
            note.setPadding(0, dp(12), 0, 0);
            page.addView(note);
        }

        if (scanResult != null) {
            page.addView(Ui.spacer(this, Ui.S5));
            page.addView(resultBlock(scanResult));
        }

        page.addView(Ui.sectionCaption(this, getString(R.string.check_shortcuts)));
        page.addView(Ui.listRow(this, "content_paste", Ui.INK,
                getString(R.string.check_paste_title), getString(R.string.check_paste_sub),
                Ui.MUTED, Ui.icon(this, "chevron_left", 20, Ui.MUTED), new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        pasteFromClipboard(box);
                    }
                }));
        page.addView(Ui.listRow(this, "image", Ui.INK,
                getString(R.string.check_image_title), getString(R.string.check_image_sub),
                Ui.MUTED, Ui.icon(this, "chevron_left", 20, Ui.MUTED), new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        if (!imageBusy) pickImage();
                    }
                }));
        if (imageStatus != null && !imageStatus.isEmpty()) {
            TextView note = Ui.label(this, imageStatus, Ui.T_SUB, Ui.MUTED, false);
            note.setPadding(0, dp(8), 0, 0);
            page.addView(note);
        }
        root.addView(page);
    }

    /** Pick a picture; the server reads the text out of it, exactly as the web app does. */
    private void pickImage() {
        try {
            Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
            pick.setType("image/*");
            startActivityForResult(Intent.createChooser(pick, getString(R.string.check_image_title)),
                    REQ_IMAGE);
        } catch (Exception e) {
            imageStatus = getString(R.string.image_no_picker);
            render();
        }
    }

    private void onImagePicked(int resultCode, Intent data) {
        if (resultCode != RESULT_OK || data == null || data.getData() == null) return;
        final Uri uri = data.getData();
        imageBusy = true;
        imageStatus = getString(R.string.image_reading);
        render();
        new Thread(new Runnable() {
            @Override
            public void run() {
                byte[] bytes = null;
                try {
                    bytes = shrink(uri);
                } catch (Exception e) {
                    bytes = null;
                }
                final String text = bytes == null ? null : Api.readImage(MainActivity.this, bytes);
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        imageBusy = false;
                        if (text == null) {
                            imageStatus = getString("large".equals(Api.lastImageError)
                                    ? R.string.image_too_large : R.string.image_failed);
                            render();
                            return;
                        }
                        imageStatus = getString(R.string.image_read);
                        scanText = text;
                        // The text goes in the box and is not checked by itself: a
                        // reading can be wrong, and a verdict on a wrong reading
                        // is worse than no verdict. The person reads it, fixes it,
                        // then presses the green button.
                        render();
                    }
                });
            }
        }).start();
    }

    /** The picture, downscaled the way the web app does it before the upload. */
    private byte[] shrink(Uri uri) throws Exception {
        android.graphics.BitmapFactory.Options probe = new android.graphics.BitmapFactory.Options();
        probe.inJustDecodeBounds = true;
        java.io.InputStream in = getContentResolver().openInputStream(uri);
        android.graphics.BitmapFactory.decodeStream(in, null, probe);
        if (in != null) in.close();
        int longest = Math.max(probe.outWidth, probe.outHeight);
        int sample = 1;
        while (longest / sample > 1600) sample *= 2;
        android.graphics.BitmapFactory.Options opts = new android.graphics.BitmapFactory.Options();
        opts.inSampleSize = sample;
        in = getContentResolver().openInputStream(uri);
        android.graphics.Bitmap bm = android.graphics.BitmapFactory.decodeStream(in, null, opts);
        if (in != null) in.close();
        if (bm == null) return null;
        java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
        bm.compress(android.graphics.Bitmap.CompressFormat.JPEG, 85, bo);
        bm.recycle();
        return bo.toByteArray();
    }

    private void pasteFromClipboard(EditText box) {
        try {
            android.content.ClipboardManager cm = (android.content.ClipboardManager)
                    getSystemService(Context.CLIPBOARD_SERVICE);
            CharSequence text = cm == null || cm.getPrimaryClip() == null
                    || cm.getPrimaryClip().getItemCount() == 0
                    ? null : cm.getPrimaryClip().getItemAt(0).coerceToText(this);
            if (text == null || text.toString().trim().isEmpty()) {
                Toast.makeText(this, getString(R.string.clip_empty), Toast.LENGTH_SHORT).show();
                return;
            }
            box.setText(text.toString().trim());
            box.setSelection(box.getText().length());
        } catch (Exception e) {
            Toast.makeText(this, getString(R.string.clip_empty), Toast.LENGTH_SHORT).show();
        }
    }

    /** One scan, the same path the old card used. */
    private void startScan(String content) {
        if (content == null || content.isEmpty()) {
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
                        if (r.ok) loadHistory();
                    }
                });
            }
        }).start();
    }

    /** The verdict, in the mock's shape: a tinted card, the reasons, one report row. */
    private View resultBlock(Api.Scan s) {
        int color = Ui.MUTED;
        String icon = "more_horiz";
        if ("dangerous".equals(s.verdict)) {
            color = Ui.DANGER;
            icon = "gpp_bad";
        } else if ("suspicious".equals(s.verdict)) {
            color = Ui.WARN;
            icon = "help";
        } else if ("safe".equals(s.verdict)) {
            color = Ui.ACCENT;
            icon = "verified_user";
        }
        LinearLayout card = Ui.column(this);
        card.setPadding(dp(16), dp(16), dp(16), dp(16));
        card.setBackground(Ui.shape(Ui.soft(color), color, 1, this, 20));

        LinearLayout head = Ui.row(this);
        head.addView(Ui.iconTile(this, icon, color));
        TextView v = Ui.label(this, verdictLabel(s.verdict), Ui.T_HEAD, color, true);
        LinearLayout.LayoutParams vlp = new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        vlp.rightMargin = dp(14);
        v.setLayoutParams(vlp);
        head.addView(v);
        card.addView(head);

        List<String> reasons = Words.reasons(this, s.signals, 4);
        if (!reasons.isEmpty()) {
            TextView cap = Ui.label(this, getString(R.string.check_reasons), Ui.T_CHIP, Ui.MUTED, false);
            cap.setPadding(0, dp(16), 0, dp(4));
            card.addView(cap);
            for (String r : reasons) {
                TextView line = Ui.label(this, "• " + r, Ui.T_SUB, Ui.INK, false);
                line.setPadding(0, dp(4), 0, 0);
                card.addView(line);
            }
        }
        return card;
    }

    /** السجل: every check, newest first, in the same row shape as home. */
    private void historyScreen() {
        LinearLayout page = Ui.page(this);
        page.addView(Ui.topBar(this, getString(R.string.tab_history), null));
        sortHistory();
        if (historyRows == null || historyRows.isEmpty()) {
            page.addView(Ui.label(this, getString(R.string.history_empty), Ui.T_CHIP, Ui.MUTED, false));
        } else {
            for (Api.Row r : historyRows) page.addView(homeRow(r));
        }
        root.addView(page);
    }

    /** حسابي: who you are, what the app remembers, and the way out. */
    private void profileScreen() {
        LinearLayout page = Ui.page(this);

        LinearLayout bar = Ui.row(this);
        bar.setPadding(0, dp(6), 0, dp(14));
        TextView t = Ui.label(this, getString(R.string.profile_title), Ui.T_TITLE, Ui.INK, true);
        t.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        bar.addView(t);
        bar.addView(Ui.iconButton(this, "edit", Ui.INK, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                editName();
            }
        }));
        page.addView(bar);

        LinearLayout head = Ui.column(this);
        head.setGravity(Gravity.CENTER_HORIZONTAL);
        TextView avatar = Ui.icon(this, "person", 44, Ui.MUTED);
        avatar.setLayoutParams(new LinearLayout.LayoutParams(dp(88), dp(88)));
        avatar.setBackground(Ui.shape(Ui.TILE, 0, 0, this, 999));
        head.addView(avatar);
        TextView who = Ui.label(this, displayName(), Ui.T_HEAD, Ui.INK, true);
        LinearLayout.LayoutParams wlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        wlp.topMargin = dp(12);
        who.setLayoutParams(wlp);
        head.addView(who);
        TextView mail = Ui.label(this, Prefs.email(this), Ui.T_SUB, Ui.MUTED, false);
        LinearLayout.LayoutParams mlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        mlp.topMargin = dp(6);
        mail.setLayoutParams(mlp);
        head.addView(mail);

        LinearLayout chips = Ui.row(this);
        chips.setGravity(Gravity.CENTER_HORIZONTAL);
        LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        clp.topMargin = dp(14);
        chips.setLayoutParams(clp);
        chips.addView(Ui.pill(this, getString(R.string.profile_verified), Ui.ACCENT));
        int count = family == null ? 0 : family.circle.size();
        // The number is a weak-direction run: without an isolate the colon drifts to the
        // wrong side of the words, so the pill reads back to front.
        TextView famPill = Ui.pill(this, "\u202B"
                + getString(R.string.profile_family, arabicNumber(count)) + "\u202C", Ui.MUTED);
        LinearLayout.LayoutParams flp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        flp.rightMargin = dp(8);
        famPill.setLayoutParams(flp);
        chips.addView(famPill);
        head.addView(chips);
        page.addView(head);

        page.addView(Ui.sectionCaption(this, getString(R.string.profile_account)));
        LinearLayout account = Ui.cardGroup(this);
        account.addView(Ui.cardRow(this, "mail", Ui.INK, getString(R.string.profile_email),
                Prefs.email(this), Ui.MUTED, null, null));
        account.addView(Ui.divider(this));
        account.addView(Ui.cardRow(this, "group", Ui.INK, getString(R.string.profile_family_row),
                getString(R.string.profile_family_sub), Ui.MUTED,
                Ui.icon(this, "chevron_left", 20, Ui.MUTED), new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        tab = 3;
                        render();
                    }
                }));
        account.addView(Ui.divider(this));
        account.addView(Ui.cardRow(this, "language", Ui.INK, getString(R.string.profile_language),
                getString(R.string.settings_language_value), Ui.MUTED,
                Ui.icon(this, "chevron_left", 20, Ui.MUTED), new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        languageSheet();
                    }
                }));
        account.addView(Ui.divider(this));
        account.addView(Ui.cardRow(this, "settings", Ui.INK,
                getString(R.string.settings_settingscopy__title), null, Ui.MUTED,
                Ui.icon(this, "chevron_left", 20, Ui.MUTED), new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        showingSettings = true;
                        render();
                    }
                }));
        page.addView(account);

        page.addView(Ui.sectionCaption(this, getString(R.string.profile_prefs)));
        LinearLayout prefs = Ui.cardGroup(this);
        final boolean notifOn = granted(Manifest.permission.POST_NOTIFICATIONS);
        prefs.addView(Ui.cardRow(this, "notifications", Ui.INK, getString(R.string.profile_notifs),
                getString(R.string.profile_notifs_sub), Ui.MUTED,
                Ui.label(this, getString(notifOn ? R.string.profile_on : R.string.profile_off),
                        Ui.T_CHIP, notifOn ? Ui.ACCENT : Ui.MUTED, false),
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        if (notifOn) {
                            startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                                    .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
                        } else {
                            askForNotifs();
                        }
                    }
                }));
        page.addView(prefs);

        page.addView(Ui.sectionCaption(this, getString(R.string.profile_danger)));
        LinearLayout danger = Ui.cardGroup(this);
        danger.setBackground(Ui.shape(Ui.soft(Ui.DANGER), Ui.DANGER, 1, this, 20));
        danger.addView(Ui.cardRow(this, "delete", Ui.DANGER, getString(R.string.profile_delete),
                getString(R.string.profile_delete_sub), Ui.MUTED,
                Ui.icon(this, "chevron_left", 20, Ui.MUTED), new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        confirmDelete();
                    }
                }));
        page.addView(danger);
        root.addView(page);
    }

    /** The name on the profile: the one they chose, else the part before @. */
    private String displayName() {
        String n = Prefs.name(this);
        if (!n.isEmpty()) return n;
        String mail = Prefs.email(this);
        int at = mail.indexOf('@');
        return at > 0 ? mail.substring(0, at) : getString(R.string.app_name);
    }

    private void editName() {
        final EditText in = Ui.field(this, getString(R.string.edit_name_hint), InputType.TYPE_CLASS_TEXT);
        in.setText(Prefs.name(this));
        new AlertDialog.Builder(this)
                .setTitle(getString(R.string.edit_name_title))
                .setView(in)
                .setPositiveButton(getString(R.string.save), new android.content.DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(android.content.DialogInterface d, int which) {
                        Prefs.setName(MainActivity.this, in.getText().toString().trim());
                        render();
                    }
                })
                .setNegativeButton(getString(R.string.cancel), null)
                .show();
    }

    /** Arabic-Indic digits, the way the mock writes a count. */
    private String arabicNumber(int n) {
        String digits = String.valueOf(n);
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < digits.length(); i++) {
            char ch = digits.charAt(i);
            sb.append(ch >= '0' && ch <= '9' ? (char) (0x0660 + (ch - '0')) : ch);
        }
        return sb.toString();
    }

    /** Six languages, the ones the product speaks. The choice is remembered. */
    void languageSheet() {
        final String[] names = Lang.NAMES;
        int selected = 0;
        String now = Lang.current(this);
        for (int i = 0; i < Lang.TAGS.length; i++) if (Lang.TAGS[i].equals(now)) selected = i;
        new AlertDialog.Builder(this)
                .setTitle(getString(R.string.profile_language))
                .setSingleChoiceItems(names, selected, new android.content.DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(android.content.DialogInterface d, int which) {
                        Lang.set(MainActivity.this, Lang.TAGS[which]);
                        d.dismiss();
                        recreate();
                    }
                })
                .setNegativeButton(getString(R.string.cancel), null)
                .show();
    }

    /** الإعدادات: the same switches, in the mock's three groups. */
    private void settingsScreen() {
        LinearLayout page = Ui.page(this);
        LinearLayout bar = Ui.row(this);
        bar.setPadding(0, dp(6), 0, dp(14));
        TextView t = Ui.label(this, getString(R.string.settings_title), Ui.T_TITLE, Ui.INK, true);
        t.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        bar.addView(t);
        bar.addView(Ui.iconButton(this, "arrow_forward", Ui.INK, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showingSettings = false;
                render();
            }
        }));
        page.addView(bar);

        page.addView(Ui.sectionCaption(this, getString(R.string.settings_account)));
        LinearLayout account = Ui.cardGroup(this);
        account.addView(Ui.cardRow(this, "person", Ui.INK, getString(R.string.settings_profile_row),
                getString(R.string.settings_profile_sub), Ui.MUTED,
                Ui.icon(this, "chevron_left", 20, Ui.MUTED), new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        showingSettings = false;
                        tab = 4;
                        render();
                    }
                }));
        account.addView(Ui.divider(this));
        account.addView(Ui.cardRow(this, "group", Ui.INK, getString(R.string.profile_family_row),
                getString(R.string.profile_family_sub), Ui.MUTED,
                Ui.icon(this, "chevron_left", 20, Ui.MUTED), new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        showingSettings = false;
                        tab = 3;
                        render();
                    }
                }));
        account.addView(Ui.divider(this));
        account.addView(Ui.cardRow(this, "lock", Ui.INK, getString(R.string.settings_privacy),
                getString(R.string.settings_privacy_sub), Ui.MUTED,
                Ui.icon(this, "chevron_left", 20, Ui.MUTED), new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        privacySheet();
                    }
                }));
        page.addView(account);

        page.addView(Ui.sectionCaption(this, getString(R.string.settings_alerts)));
        LinearLayout alerts = Ui.cardGroup(this);
        final boolean notifOn = granted(Manifest.permission.POST_NOTIFICATIONS);
        alerts.addView(Ui.cardRow(this, "notifications", Ui.INK, getString(R.string.settings_notifs),
                getString(R.string.settings_notifs_sub), Ui.MUTED,
                Ui.label(this, getString(notifOn ? R.string.profile_on : R.string.profile_off),
                        Ui.T_CHIP, notifOn ? Ui.ACCENT : Ui.MUTED, false),
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        if (notifOn) {
                            startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                                    .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
                        } else {
                            askForNotifs();
                        }
                    }
                }));
        alerts.addView(Ui.divider(this));
        alerts.addView(Ui.cardRow(this, "radar", Ui.INK, getString(R.string.settings_radar),
                getString(R.string.settings_radar_sub), Ui.MUTED,
                Ui.icon(this, "chevron_left", 20, Ui.MUTED), new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        showingSettings = false;
                        showingRadar = true;
                        loadRadar();
                        render();
                    }
                }));
        page.addView(alerts);

        page.addView(Ui.sectionCaption(this, getString(R.string.settings_about)));
        LinearLayout about = Ui.cardGroup(this);
        about.addView(Ui.cardRow(this, "info", Ui.INK, getString(R.string.settings_version),
                versionName(), Ui.MUTED, null, null));
        about.addView(Ui.divider(this));
        about.addView(Ui.cardRow(this, "description", Ui.INK, getString(R.string.settings_terms),
                "", Ui.MUTED, Ui.icon(this, "chevron_left", 20, Ui.MUTED),
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        openTerms();
                    }
                }));
        page.addView(about);
        root.addView(page);
    }

    private String versionName() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "";
        }
    }

    private void privacySheet() {
        new AlertDialog.Builder(this)
                .setTitle(getString(R.string.settings_privacy))
                .setMessage(getString(R.string.privacy_body))
                .setPositiveButton(getString(R.string.cancel), null)
                .show();
    }

    private void openTerms() {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(Api.BASE + "/terms")));
        } catch (Exception e) {
            Toast.makeText(this, getString(R.string.err_other), Toast.LENGTH_SHORT).show();
        }
    }

    private void askForNotifs() {
        if (Build.VERSION.SDK_INT >= 33) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF);
        }
    }

    /** العائلة: the circle, and the two ways in and out of it. */
    private void familyScreen() {
        LinearLayout page = Ui.page(this);
        page.addView(Ui.topBar(this, getString(R.string.tab_family), null));

        if (family == null) {
            page.addView(Ui.label(this, getString(R.string.family_loading), Ui.T_CHIP, Ui.MUTED, false));
        } else if (!family.ok) {
            page.addView(Ui.label(this, getString(R.string.family_failed), Ui.T_CHIP, Ui.MUTED, false));
            if (family.error != null && !family.error.isEmpty()) {
                page.addView(Ui.label(this, family.error, Ui.T_CHIP, Ui.MUTED, false));
            }
            TextView retry = Ui.button(this, getString(R.string.copy_copy__retry), false,
                    new View.OnClickListener() {
                        @Override
                        public void onClick(View v) {
                            family = null;
                            render();
                            loadFamily();
                        }
                    });
            LinearLayout.LayoutParams rlp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            rlp.topMargin = dp(10);
            retry.setLayoutParams(rlp);
            page.addView(retry);
        } else {
            page.addView(Ui.sectionCaption(this, getString(R.string.family_circle)));
            if (family.circle.isEmpty()) {
                page.addView(Ui.label(this, getString(R.string.family_circle_empty),
                        Ui.T_CHIP, Ui.MUTED, false));
            } else {
                for (Api.Member m : family.circle) {
                    String sub = m.alerts.isEmpty()
                            ? getString(R.string.family_no_alerts)
                            : alertLine(m.alerts.get(0));
                    int color = m.alerts.isEmpty() ? Ui.MUTED
                            : ("dangerous".equals(m.alerts.get(0).verdict) ? Ui.DANGER : Ui.WARN);
                    page.addView(Ui.listRow(this, "person", Ui.INK, m.name, sub, color,
                            Ui.pill(this, getString(R.string.family_ok), Ui.MUTED), null));
                }
            }
        }

        page.addView(Ui.sectionCaption(this, getString(R.string.family_add_section)));
        LinearLayout add = Ui.cardGroup(this);
        add.addView(Ui.cardRow(this, "person_add", Ui.ACCENT, getString(R.string.family_add_row),
                getString(R.string.family_add_sub), Ui.MUTED,
                Ui.icon(this, "chevron_left", 20, Ui.MUTED), new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        inviteDialog();
                    }
                }));
        add.addView(Ui.divider(this));
        add.addView(Ui.cardRow(this, "qr_code_2", Ui.INK, getString(R.string.family_accept_row),
                getString(R.string.family_accept_sub), Ui.MUTED,
                Ui.icon(this, "chevron_left", 20, Ui.MUTED), new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        acceptDialog();
                    }
                }));
        page.addView(add);

        root.addView(page);
    }

    private void inviteDialog() {
        final EditText in = Ui.field(this, getString(R.string.family_invite_hint), InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        new AlertDialog.Builder(this)
                .setTitle(getString(R.string.family_invite_title))
                .setMessage(getString(R.string.family_invite_body))
                .setView(in)
                .setPositiveButton(getString(R.string.family_invite_action),
                        new android.content.DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(android.content.DialogInterface d, int which) {
                                createInvite(in.getText().toString().trim());
                            }
                        })
                .setNegativeButton(getString(R.string.family_cancel), null)
                .show();
    }

    private void acceptDialog() {
        final EditText in = Ui.field(this, getString(R.string.family_accept_hint), InputType.TYPE_CLASS_TEXT);
        new AlertDialog.Builder(this)
                .setTitle(getString(R.string.family_accept_title))
                .setMessage(getString(R.string.family_accept_body))
                .setView(in)
                .setPositiveButton(getString(R.string.family_accept_action),
                        new android.content.DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(android.content.DialogInterface d, int which) {
                                linkCode(in.getText().toString().trim());
                            }
                        })
                .setNegativeButton(getString(R.string.family_cancel), null)
                .show();
    }

    private void createInvite(final String email) {
        if (email.isEmpty()) {
            Toast.makeText(this, getString(R.string.family_invite_need_email), Toast.LENGTH_SHORT).show();
            return;
        }
        familyBusy = true;
        new Thread(new Runnable() {
            @Override
            public void run() {
                final String[] res = Api.createInvite(MainActivity.this, email);
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        familyBusy = false;
                        if ("ok".equals(res[0])) {
                            new AlertDialog.Builder(MainActivity.this)
                                    .setTitle(getString(R.string.family_invite_title))
                                    .setMessage(res[1] + "\n\n" + getString(R.string.family_invite_code_hint))
                                    .setPositiveButton(getString(R.string.save), null)
                                    .show();
                        } else {
                            Toast.makeText(MainActivity.this, getString(R.string.family_invite_failed),
                                    Toast.LENGTH_LONG).show();
                        }
                    }
                });
            }
        }).start();
    }

    private void linkCode(final String code) {
        if (code.isEmpty()) {
            Toast.makeText(this, getString(R.string.family_accept_need_code), Toast.LENGTH_SHORT).show();
            return;
        }
        familyBusy = true;
        new Thread(new Runnable() {
            @Override
            public void run() {
                final String[] res = Api.linkWithCode(MainActivity.this, code);
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        familyBusy = false;
                        if ("ok".equals(res[0])) {
                            Toast.makeText(MainActivity.this, getString(R.string.family_accept_done),
                                    Toast.LENGTH_SHORT).show();
                            loadFamily();
                            render();
                        } else {
                            Toast.makeText(MainActivity.this, getString(R.string.family_err_invite),
                                    Toast.LENGTH_LONG).show();
                        }
                    }
                });
            }
        }).start();
    }


    /** The verdict in the chosen language, from the one shared dictionary. */
    private String verdictLabel(String verdict) {
        if ("dangerous".equals(verdict)) return getString(R.string.copy_copy__dangerous);
        if ("suspicious".equals(verdict)) return getString(R.string.copy_copy__suspicious);
        if ("safe".equals(verdict)) return getString(R.string.copy_copy__safe);
        return getString(R.string.copy_copy__unknown);
    }

    private View homeRow(Api.Row r) {
        int color = Ui.MUTED;
        String icon = "more_horiz";
        if ("dangerous".equals(r.verdict)) {
            color = Ui.DANGER;
            icon = "gpp_bad";
        } else if ("suspicious".equals(r.verdict)) {
            color = Ui.WARN;
            icon = "help";
        } else if ("safe".equals(r.verdict)) {
            color = Ui.ACCENT;
            icon = "verified_user";
        }
        String title = Words.threat(this, r.threat);
        if (title.isEmpty()) title = Words.kind(this, r.type);
        TextView badge = Ui.pill(this, verdictLabel(r.verdict), color);
        return Ui.listRow(this, icon, color, title, shortWhen(r.at) + " · " + Words.kind(this, r.type), Ui.MUTED, badge,
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        tab = 2;
                        render();
                    }
                });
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
        // Nothing in this app is heavier than 600: at 700 the Arabic face turns
        // into a slab and the screen starts shouting. "sans-serif-medium" is the
        // system's own 500 face and it exists on every version we support.
        if (bold) {
            t.setTypeface(android.graphics.Typeface.create("sans-serif-medium",
                    android.graphics.Typeface.NORMAL));
        }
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
        // The approved mark: a green hexagon with the S cut through it. It is
        // already the right green, so it is never tinted.
        mark.setImageResource(R.drawable.ic_mark);
        mark.setLayoutParams(new LinearLayout.LayoutParams(dp(64), dp(64)));
        block.addView(mark);

        TextView word = title(getString(R.string.app_name), 24, INK, true);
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

        // A way back in for someone who forgot the password. It used to be a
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
        c.addView(forgot);

        root.addView(c);

        // Google, through the system browser. Google refuses embedded agents,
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

        // The app creates the account itself. It used to send people to the
        // website, which is not an app.
        Button create = secondary(getString(R.string.sign_up), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showingSignUp = true;
                showingForgot = false;
                render();
            }
        });
        root.addView(create);
    }

    /** A quiet button: the shape of the action without its green. */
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

    /**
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

    /** The web page that takes a new password, when the mail's own link fails. */
    void openResetPagePublic() {
        openResetPage();
    }

    private void openResetPage() {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(Api.RESET_REDIRECT)));
        } catch (Exception e) {
            android.util.Log.w("Sussbury", "reset page: " + e.getClass().getSimpleName());
            Toast.makeText(this, R.string.err_other, Toast.LENGTH_SHORT).show();
        }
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

    /** The same sign-in, from the new form: the words come back to the screen. */
    void signInText(final TextView button, final String email, final String password) {
        if (email.isEmpty() || password.isEmpty()) {
            authError = getString(R.string.sign_in_failed);
            render();
            return;
        }
        signingIn = true;
        button.setEnabled(false);
        button.setText(getString(R.string.signing_in));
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
                            authError = "";
                            render();
                            loadHistory();
                            loadFamily();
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
                            authError = getString(line);
                            render();
                        }
                    }
                });
            }
        }).start();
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
                            loadHistory();
                            loadFamily();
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

    /**
     * The top of the home screen: the mark, who is signed in, and whether
     * protection is actually on. Without it the screen opened straight onto
     * permission cards and read like a permissions page, not a home.
     */
    private void header(int callState, boolean smsOn) {
        boolean full = callState == CALLS_ON && smsOn;

        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams rlp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rlp.bottomMargin = dp(6);
        row.setLayoutParams(rlp);

        ImageView mark = new ImageView(this);
        mark.setImageResource(R.drawable.ic_mark);
        LinearLayout.LayoutParams mlp = new LinearLayout.LayoutParams(dp(34), dp(34));
        mlp.setMarginEnd(dp(10));
        mark.setLayoutParams(mlp);
        row.addView(mark);

        LinearLayout words = new LinearLayout(this);
        words.setOrientation(LinearLayout.VERTICAL);
        words.setLayoutParams(new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        words.addView(title(getString(R.string.app_name), 20, INK, true));
        words.addView(text(full ? getString(R.string.protect_on)
                : getString(R.string.protect_partial), 13, MUTED));
        // The account belongs with the name, not on a line of its own at the
        // left edge, where a Latin address in an RTL screen looked dropped.
        TextView mail = text(Prefs.email(this), 12, MUTED);
        // A Latin address in an RTL screen aligns itself to the left; keep it
        // on the same edge as the name.
        mail.setTextDirection(View.TEXT_DIRECTION_RTL);
        words.addView(mail);
        row.addView(words);
        LinearLayout.LayoutParams rlp2 = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rlp2.bottomMargin = dp(16);
        row.setLayoutParams(rlp2);
        root.addView(row);
    }

    private void dashboard() {
        renderedCount = Prefs.listCount(this);
        header(callScreeningState(), granted(Manifest.permission.RECEIVE_SMS));

        // The product is a check, so the check comes first. The permission
        // cards explain what the app still needs; this one does the work.
        scanCard();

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

        // 8. family
        familyCard();

        // 9. the radar
        radarCard();

        // 10. settings
        settingsCard();

        // 9. sign out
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

    /** Paste a message or a link, get the engine's verdict and its reasons. */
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
                                if (r.ok) loadHistory();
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
        historyCard();
    }

    /** The last checks: a verdict and a time, never the message. */
    private void historyCard() {
        if (historyRows == null) return;
        LinearLayout c = card();
        c.addView(title(getString(R.string.history_title), 17, INK, true));
        c.addView(spacer(6));
        if (historyRows.isEmpty()) {
            c.addView(text(getString(R.string.history_empty), 13, MUTED));
            root.addView(c);
            return;
        }
        for (Api.Row row : historyRows) {
            LinearLayout line = new LinearLayout(this);
            line.setOrientation(LinearLayout.HORIZONTAL);
            line.setGravity(Gravity.CENTER_VERTICAL);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(8);
            line.setLayoutParams(lp);

            int color = MUTED;
            if ("dangerous".equals(row.verdict)) color = DANGER;
            else if ("suspicious".equals(row.verdict)) color = WARN;
            else if ("safe".equals(row.verdict)) color = ACCENT;

            TextView verdict = title(Words.verdict(this, row.verdict), 15, color, true);
            verdict.setLayoutParams(new LinearLayout.LayoutParams(
                    0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            line.addView(verdict);
            line.addView(text(shortDate(row.at), 12, MUTED));
            c.addView(line);
        }
        root.addView(c);
    }

    /** "2026-12-23T20:06:24.123+00:00" -> "2026/12/23 20:06", in the phone's zone. */
    private String shortDate(String iso) {
        if (iso == null || iso.length() < 19) return "";
        try {
            String base = iso.substring(0, 19);
            java.text.SimpleDateFormat in = new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US);
            in.setTimeZone(java.util.TimeZone.getTimeZone("UTC"));
            java.util.Date d = in.parse(base);
            java.text.SimpleDateFormat out = new java.text.SimpleDateFormat("yyyy/MM/dd HH:mm", Locale.US);
            return d == null ? "" : out.format(d);
        } catch (Exception e) {
            return "";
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
            c.addView(text(getString("unknown".equals(s.verdict)
                    ? R.string.result_no_reasons : R.string.result_unnamed_reason), 14, MUTED));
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

    /** A text field, styled like the scan box. */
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


        root.addView(c);
    }


    /** One alert, in words: what kind, the verdict when there is one, and when. */
    private String alertLine(Api.Alert al) {
        StringBuilder b = new StringBuilder();
        // A verdict says more than the kind does, so it stands in for it when
        // there is one: "خطر" alone, not "تنبيه خطر · خطر".
        boolean hasVerdict = al.verdict != null && !al.verdict.isEmpty() && !"unknown".equals(al.verdict);
        if (hasVerdict) {
            b.append(Words.verdict(MainActivity.this, al.verdict));
        } else {
            b.append("sos_manual".equals(al.type) ? getString(R.string.family_familycopy__sosManual)
                    : getString(R.string.family_alert));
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

    /** The radar, as a card on the home screen that opens the list. */
    private void radarCard() {
        loadRadar();
        if (radarEntries == null || radarEntries.length() == 0) return;
        LinearLayout c = card();
        c.addView(title(getString(R.string.radar_title), 17, INK, true));
        c.addView(spacer(6));
        c.addView(text(getString(R.string.radar_card_body), 13, MUTED));
        c.addView(primary(getString(R.string.radar_open), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showingRadar = true;
                radarOpen = -1;
                render();
            }
        }));
        root.addView(c);
    }

    /** The entries that ship with the app. No network, so it works offline. */
    private void loadRadar() {
        if (radarEntries != null) return;
        try {
            java.io.InputStream in = getAssets().open("radar.json");
            java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
            in.close();
            radarEntries = new org.json.JSONArray(new String(bo.toByteArray(), "UTF-8"));
        } catch (Exception e) {
            android.util.Log.w("Sussbury", "radar: " + e.getClass().getSimpleName());
            radarEntries = new org.json.JSONArray();
        }
    }

    /** The list, or one entry opened. */
    private void radarScreen() {
        loadRadar();
        if (radarOpen >= 0) {
            radarEntry(radarOpen);
            return;
        }
        LinearLayout head = new LinearLayout(this);
        head.setOrientation(LinearLayout.VERTICAL);
        head.addView(title(getString(R.string.radar_title), 24, INK, true));
        head.addView(spacer(4));
        head.addView(text(getString(R.string.radar_lead), 13, MUTED));
        head.addView(spacer(12));
        root.addView(head);

        for (int i = 0; i < radarEntries.length(); i++) {
            org.json.JSONObject e = radarEntries.optJSONObject(i);
            if (e == null) continue;
            final int index = i;
            LinearLayout c = card();
            c.addView(text(region(e.optString("region", "GLOBAL")) + " · " + e.optString("date", ""),
                    12, MUTED));
            c.addView(spacer(4));
            c.addView(title(e.optString("title", ""), 17, INK, true));
            c.addView(spacer(6));
            c.addView(text(e.optString("what", ""), 13, MUTED));
            c.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    radarOpen = index;
                    render();
                }
            });
            root.addView(c);
        }
        root.addView(secondary(getString(R.string.back), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showingRadar = false;
                radarOpen = -1;
                render();
            }
        }));
    }

    /** One entry: what it is, how it reaches you, the tell, and what to do. */
    private void radarEntry(int index) {
        org.json.JSONObject e = radarEntries.optJSONObject(index);
        if (e == null) {
            showingRadar = false;
            render();
            return;
        }
        LinearLayout c = card();
        c.addView(text(region(e.optString("region", "GLOBAL")) + " · " + e.optString("date", ""),
                12, MUTED));
        c.addView(spacer(6));
        c.addView(title(e.optString("title", ""), 22, INK, true));
        c.addView(spacer(12));
        section(c, R.string.radar_what, e.optString("what", ""), false);
        section(c, R.string.radar_channel, e.optString("channel", ""), false);
        section(c, R.string.radar_tell, e.optString("tell", ""), true);
        section(c, R.string.radar_action, e.optString("action", ""), false);
        org.json.JSONArray src = e.optJSONArray("sources");
        if (src != null && src.length() > 0) {
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < src.length(); i++) {
                if (i > 0) sb.append(" · ");
                sb.append(src.optString(i, ""));
            }
            section(c, R.string.radar_source, sb.toString(), false);
        }
        root.addView(c);

        root.addView(primary(getString(R.string.radar_check), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showingRadar = false;
                radarOpen = -1;
                render();
            }
        }));
        root.addView(secondary(getString(R.string.back), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                radarOpen = -1;
                render();
            }
        }));
    }

    /** A titled block inside the entry card; the tell is the line people keep. */
    private void section(LinearLayout c, int label, String body, boolean big) {
        if (body == null || body.isEmpty()) return;
        c.addView(spacer(10));
        c.addView(text(getString(label), 12, MUTED));
        c.addView(spacer(3));
        c.addView(text(body, big ? 17 : 14, INK));
    }

    private String region(String code) {
        return "MA".equals(code) ? getString(R.string.radar_region_ma)
                : getString(R.string.radar_region_global);
    }

    /** The account, the language, and the deletion that really deletes. */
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

    /** Reads the history once per resume, off the UI thread. */
    private void loadHistory() {
        new Thread(new Runnable() {
            @Override
            public void run() {
                final java.util.List<Api.Row> rows = Api.history(MainActivity.this, 20);
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        boolean first = historyRows == null;
                        historyRows = rows;
                        if (first || !rows.isEmpty()) render();
                    }
                });
            }
        }).start();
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
        // Before Android 10 there is no role to hold, and a declared service is
        // not the same as an app that screens calls: the old build answered true
        // here, so the card looked done and its button did nothing.
        return screeningServiceEnabled() && telecomKnowsUs();
    }

    /**
     * Asked once the person is signed in, never on the login screen: someone
     * who has no account yet cannot act on it. The explanation says what the
     * permission does and what happens if it is refused, before the system
     * dialog appears.
     */
    /** The same permission check, for the onboarding cards. */
    boolean grantedPublic(String permission) {
        return granted(permission);
    }

    void askForPermission(String permission, int code) {
        if (Build.VERSION.SDK_INT >= 23) requestPermissions(new String[]{permission}, code);
    }

    void askForCallRole() {
        // Before Android 10 there is no role to hold and no reliable way to ask
        // the system whether this app screens calls: the switch lives in the
        // phone app's own settings. So the button always takes the person there.
        if (Build.VERSION.SDK_INT < 29) {
            openCallerIdSettings();
            return;
        }
        if (callsEnabled()) return;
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

    /** Where a phone before Android 10 turns call screening on. */
    private void openCallerIdSettings() {
        try {
            Intent intent = new Intent(android.telecom.TelecomManager.ACTION_CHANGE_PHONE_ACCOUNTS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
            Toast.makeText(this, R.string.calls_settings_hint, Toast.LENGTH_LONG).show();
            return;
        } catch (Exception ignored) {
            // Fall through to the app's own settings page.
        }
        try {
            startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.parse("package:" + getPackageName())));
        } catch (Exception e) {
            Toast.makeText(this, R.string.calls_settings_hint, Toast.LENGTH_LONG).show();
        }
    }

    /** Whether the system has a dialer at all, so the settings route exists. */
    private boolean telecomKnowsUs() {
        try {
            android.telecom.TelecomManager tm =
                    (android.telecom.TelecomManager) getSystemService(TELECOM_SERVICE);
            return tm != null && tm.getDefaultDialerPackage() != null;
        } catch (Throwable t) {
            return false;
        }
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
        if (code == REQ_IMAGE) {
            onImagePicked(result, data);
            return;
        }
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
